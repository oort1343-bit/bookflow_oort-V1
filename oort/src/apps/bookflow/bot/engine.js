// 🤖 BookFlow v4 웹사이트의 상담 봇 코드를 그대로 옮긴 파일이에요 (원본: src/lib/chat/engine.ts)
// 봇의 말투·규칙을 고치려면 여기를 고치면 돼요.
import { windowAvailability } from "./availability.js";
import { computeSlots, bookingDates } from "./slots.js";
import { addDays, localDate, localTime, zonedToUtc } from "./time.js";
import { getRepository } from "./repo.js";
import { CHAT_DICT } from "./dict.js";
import { withWording } from "./wording.js";
import { formatDateLabel } from "./dates.js";
import { notifyOperator } from "./repo.js";
import { formatHours, ruleBrain } from "./brain.js";
// Claude 방식(API 키 필요)은 Oort 임시데이터 모드에서 꺼 둬요. 항상 규칙 방식(ruleBrain)으로 답해요.
const claudeEnabled = () => false;
const claudeBrain = async () => { throw new Error("Claude 방식은 꺼져 있어요"); };
const describeClaudeError = (e) => String(e?.message || e);
import { dayPart, detectSuperlatives, extractName, filterDayPart, extractPhone, INTENT_RE, matchTreatment, parseDateHint, pickSuperlative } from "./extract.js";
import { isComplaint, isMedicalQuestion, isUnsafeAnswer } from "./guardrails.js";
const HISTORY_LIMIT = 20;
const MAX_SLOT_BUTTONS = 8;
/** 시술이 정해지지 않았을 때 빈 시간 계산 기준 소요시간 */
const DEFAULT_BASIS_MINUTES = 30;
/** AI 상담 컨텍스트에 넣는 날짜별 빈 시간 기간 */
const CHAT_AVAIL_DAYS = 14;
/** 시술·날짜로 실제 빈 시간 찾기. 그날이 막혀 있으면 2주 안에서 가장 빠른 날 */
async function suggestSlots(store, treatment, date, locale, part = null) {
    const repo = getRepository();
    const days = bookingDates(store).filter((d) => d.status === "OPEN").map((d) => d.date);
    const ordered = date ? [date, ...days.filter((d) => d > date)] : days;
    for (const d of ordered.slice(0, 15)) {
        if (!days.includes(d))
            continue;
        const from = zonedToUtc(d, "00:00", store.timezone).toISOString();
        const to = zonedToUtc(addDays(d, 1), "00:00", store.timezone).toISOString();
        const busy = await repo.listBusyIntervals(store.id, from, to);
        const open = filterDayPart(computeSlots({ store, durationMin: treatment.duration_min, date: d, busy }).filter((s) => s.available), part);
        if (open.length) {
            return {
                treatment: { id: treatment.id, name: treatment.name, duration_min: treatment.duration_min },
                date: d,
                dateLabel: formatDateLabel(d, locale).monthDay,
                requestedDate: date && d !== date ? date : null,
                slots: open.slice(0, MAX_SLOT_BUTTONS).map((s) => ({ time: s.time, starts_at: s.starts_at })),
            };
        }
    }
    return null;
}
/** 규칙 기반 리드 요약 (Claude 요약이 없을 때) */
function ruleSummary(lead, treatmentName, message) {
    const q = message.replace(/\s+/g, " ").trim().slice(0, 60);
    const prev = lead?.summary && !lead.summary.startsWith("관심:") ? lead.summary : null;
    const parts = [treatmentName ? `관심: ${treatmentName}` : null, `최근 질문: "${q}"`];
    return [prev, ...parts].filter(Boolean).join(" · ").slice(0, 200);
}
/** 채팅창에서 시술 칩을 눌렀을 때: AI 없이 바로 빈 시간 버튼 */
export async function runTreatmentPick(input) {
    const { store, treatment, sessionId, locale } = input;
    const repo = getRepository();
    const t = withWording(CHAT_DICT[locale], store.industry, locale);
    const lead = await repo.getChatLead(store.id, sessionId);
    const base = { escalated: false, treatmentChips: null, chipDate: null, source: "rules" };
    if (lead?.status === "NEEDS_OWNER") {
        return { ...base, reply: t.pausedReply, paused: true, guardrail: "PAUSED", slots: null, suggestBooking: false };
    }
    const today = localDate(new Date(), store.timezone);
    const date = input.date && /^\d{4}-\d{2}-\d{2}$/.test(input.date) && input.date >= today ? input.date : null;
    const slots = await suggestSlots(store, treatment, date, locale);
    const intro = slots ? t.slotsIntro(treatment.name, slots.dateLabel) : t.noSlots;
    const moved = slots?.requestedDate ? `${t.slotsMoved(formatDateLabel(slots.requestedDate, locale).monthDay, slots.dateLabel)}\n` : "";
    const reply = `${moved}${intro}`;
    await repo.appendChatLogs([
        { store_id: store.id, session_id: sessionId, role: "user", content: `[시술 선택] ${treatment.name}`, is_complaint: false, lead_name: null, lead_phone: null, lead_summary: null },
        { store_id: store.id, session_id: sessionId, role: "assistant", content: reply, is_complaint: false, lead_name: null, lead_phone: null, lead_summary: null },
    ]);
    await repo.upsertChatLead(store.id, sessionId, {
        locale,
        add_messages: 2,
        interested_treatment: treatment.name,
        summary: ruleSummary(lead, treatment.name, `${treatment.name} 예약 가능 시간 확인`),
    });
    return { ...base, reply, paused: false, guardrail: null, slots, suggestBooking: !slots };
}
/**
 * 손님 메시지 1건 처리
 *  ① 이미 원장님 확인 대기(NEEDS_OWNER)면 AI 중단 → 고정 안내
 *  ② 컴플레인 단어 → AI 중단 + 리드 NEEDS_OWNER + 긴급 알림 기록
 *  ③ 진단·처방·완치 보장 질문 → 고정 문구 (AI 미호출)
 *  ④ 일반 질문 → Claude(또는 규칙) → 출력 가드레일 → 빈 시간 버튼
 *  ⑤ 대화·리드(관심 시술/연락처/요약) 저장
 */
export async function runChatTurn(input) {
    const { store, treatments, sessionId, message, locale } = input;
    const repo = getRepository();
    const t = withWording(CHAT_DICT[locale], store.industry, locale);
    const lead = await repo.getChatLead(store.id, sessionId);
    const phone = extractPhone(message);
    const name = extractName(message);
    const contactPatch = {
        ...(phone ? { lead_phone: phone } : {}),
        ...(name ? { lead_name: name } : {}),
    };
    const complaint = isComplaint(message);
    const save = async (reply, patch, flags) => {
        const leadPhone = patch.lead_phone ?? null;
        const leadName = patch.lead_name ?? null;
        await repo.appendChatLogs([
            {
                store_id: store.id,
                session_id: sessionId,
                role: "user",
                content: message,
                is_complaint: flags.complaint,
                lead_name: leadName,
                lead_phone: leadPhone,
                lead_summary: patch.summary ?? null,
            },
            {
                store_id: store.id,
                session_id: sessionId,
                role: "assistant",
                content: reply,
                is_complaint: false,
                lead_name: null,
                lead_phone: null,
                lead_summary: null,
            },
        ]);
        await repo.upsertChatLead(store.id, sessionId, { locale, add_messages: 2, ...patch });
    };
    const empty = { slots: null, treatmentChips: null, chipDate: null, suggestBooking: false };
    // ⓪ 1순위: 약·처방·진단·병명·치료·부작용 질문 → 답변 시도 없이 고정 안내 문구만
    const matchedNow = matchTreatment(message, treatments);
    if (isMedicalQuestion(message, treatments.map((x) => x.name))) {
        const reply = t.medicalGuard;
        // 불만(부작용 생김·환불 등)이 섞여 있으면 화면 문구는 그대로 두고 원장님 긴급 호출은 뒤에서 계속한다
        const escalate = complaint && lead?.status !== "NEEDS_OWNER";
        const now = new Date().toISOString();
        await save(reply, {
            ...contactPatch,
            ...(matchedNow ? { interested_treatment: matchedNow.name } : {}),
            ...(escalate
                ? { status: "NEEDS_OWNER", escalated_at: now, summary: `🚨 컴플레인 감지: "${message.replace(/\s+/g, " ").slice(0, 80)}"` }
                : { summary: ruleSummary(lead, matchedNow?.name ?? lead?.interested_treatment ?? null, message) }),
        }, { complaint });
        if (escalate) {
            await repo.createOwnerAlert({ store_id: store.id, session_id: sessionId, kind: "COMPLAINT", message: message.slice(0, 500) });
            await notifyOperator("OWNER_URGENT", `[BookFlow] 매장 긴급 확인 필요: ${store.name} — ${message.slice(0, 80)}`, {
                store_code: store.store_code,
                session_id: sessionId,
                contact: phone ?? lead?.lead_phone ?? null,
            });
        }
        const paused = escalate || lead?.status === "NEEDS_OWNER";
        return { ...empty, reply, escalated: escalate, paused, guardrail: "MEDICAL", source: "guardrail" };
    }
    // ① 원장님 확인 대기 중: AI 응답 중단
    if (lead?.status === "NEEDS_OWNER") {
        const reply = t.pausedReply;
        await save(reply, contactPatch, { complaint });
        return { ...empty, reply, escalated: false, paused: true, guardrail: "PAUSED", source: "guardrail" };
    }
    // ② 컴플레인 → 즉시 중단 + 긴급 호출
    if (complaint) {
        const reply = t.complaintHandoff(store.name);
        const now = new Date().toISOString();
        const summary = `🚨 컴플레인 감지: "${message.replace(/\s+/g, " ").slice(0, 80)}"`;
        await save(reply, { ...contactPatch, status: "NEEDS_OWNER", escalated_at: now, summary }, { complaint: true });
        await repo.createOwnerAlert({ store_id: store.id, session_id: sessionId, kind: "COMPLAINT", message: message.slice(0, 500) });
        await notifyOperator("OWNER_URGENT", `[BookFlow] 매장 긴급 확인 필요: ${store.name} — ${message.slice(0, 80)}`, {
            store_code: store.store_code,
            session_id: sessionId,
            contact: phone ?? lead?.lead_phone ?? null,
        });
        return { ...empty, reply, escalated: true, paused: true, guardrail: "COMPLAINT", source: "guardrail" };
    }
    // ④ 일반 상담 — 빈 시간은 실제 예약을 반영해 서버가 먼저 계산 (AI 든 규칙이든 이 데이터만 근거로 답함)
    const now = new Date();
    const today = localDate(now, store.timezone);
    const knownTreatment = lead?.interested_treatment ? treatments.find((x) => x.name === lead.interested_treatment) : undefined;
    const superPick = detectSuperlatives(message)
        .map((k) => pickSuperlative(k, treatments)[0])
        .find(Boolean);
    const focus = matchedNow ?? superPick ?? knownTreatment ?? null;
    const basisDuration = focus?.duration_min ?? DEFAULT_BASIS_MINUTES;
    const [history, availDays] = await Promise.all([
        repo.listChatHistory(store.id, sessionId, HISTORY_LIMIT),
        // 상담에는 앞쪽 2주만 요약 (그 뒤 날짜는 suggestSlots 가 그날을 직접 계산)
        windowAvailability(store, basisDuration, { now, days: CHAT_AVAIL_DAYS }),
    ]);
    const brainInput = {
        store,
        treatments,
        message,
        history,
        locale,
        today,
        nowText: `${today} ${localTime(now, store.timezone)}`,
        hoursText: formatHours(store.business_hours, locale, t.closedDay),
        knownTreatment: lead?.interested_treatment ?? null,
        availability: { basis: { name: focus?.name ?? null, duration: basisDuration }, days: availDays },
        t,
    };
    let out;
    if (claudeEnabled()) {
        try {
            out = await claudeBrain(brainInput);
        }
        catch (err) {
            console.error(`[chat] Claude 실패 → 규칙 엔진으로 대체 (${describeClaudeError(err)})`);
            out = ruleBrain(brainInput);
        }
    }
    else {
        out = ruleBrain(brainInput);
    }
    let guardrail = null;
    let reply = out.reply;
    if (isUnsafeAnswer(reply)) {
        reply = t.medicalGuard;
        guardrail = "OUTPUT_FILTERED";
    }
    // 관심 시술: 두뇌 판단 → 이번 메시지 매칭 → 이전 대화
    const treatment = treatments.find((x) => x.id === out.treatmentId) ??
        matchedNow ??
        (lead?.interested_treatment ? treatments.find((x) => x.name === lead.interested_treatment) : undefined) ??
        null;
    const date = out.date ?? parseDateHint(message, today);
    let slots = null;
    let treatmentChips = null;
    if (out.wantsSlots && guardrail === null) {
        if (treatment) {
            slots = await suggestSlots(store, treatment, date, locale, dayPart(message));
            if (slots) {
                const intro = t.slotsIntro(treatment.name, slots.dateLabel);
                const moved = slots.requestedDate ? `${t.slotsMoved(formatDateLabel(slots.requestedDate, locale).monthDay, slots.dateLabel)}\n` : "";
                reply = [reply, `${moved}${intro}`].filter(Boolean).join("\n\n");
            }
            else {
                reply = [reply, t.noSlots].filter(Boolean).join("\n");
            }
        }
        else {
            const pool = out.chipIds?.length ? treatments.filter((x) => out.chipIds.includes(x.id)) : treatments;
            treatmentChips = pool.slice(0, 8).map((x) => ({ id: x.id, name: x.name }));
            reply = reply ? (out.source === "rules" ? `${reply}\n\n${t.pickForButtons}` : reply) : t.askTreatment;
        }
    }
    // 추천·가격 문의 답변 뒤: 고른 시술로 바로 빈 시간 → 예약
    if (!slots && !treatmentChips && guardrail === null && out.chipIds?.length) {
        treatmentChips = treatments
            .filter((x) => out.chipIds.includes(x.id))
            .slice(0, 8)
            .map((x) => ({ id: x.id, name: x.name }));
    }
    // Claude 가 가격 문의에 답했는데 시술이 정해지지 않았으면 시술 칩
    if (out.source === "claude" && !slots && !treatmentChips && guardrail === null && !treatment && INTENT_RE.PRICE.test(message)) {
        treatmentChips = treatments.slice(0, 8).map((x) => ({ id: x.id, name: x.name }));
    }
    const leadPhone = phone ?? (out.leadPhone ? extractPhone(out.leadPhone) : null);
    const leadName = name ?? out.leadName;
    await save(reply, {
        ...(leadPhone ? { lead_phone: leadPhone } : {}),
        ...(leadName ? { lead_name: leadName.slice(0, 40) } : {}),
        ...(treatment ? { interested_treatment: treatment.name } : {}),
        summary: out.summary ?? ruleSummary(lead, treatment?.name ?? lead?.interested_treatment ?? null, message),
    }, { complaint: false });
    return {
        reply,
        escalated: false,
        paused: false,
        guardrail,
        slots,
        treatmentChips,
        chipDate: treatmentChips ? date : null,
        suggestBooking: Boolean(treatment) && !slots,
        source: out.source,
    };
}
