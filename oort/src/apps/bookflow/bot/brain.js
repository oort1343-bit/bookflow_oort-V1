// 🤖 BookFlow v4 웹사이트의 상담 봇 코드를 그대로 옮긴 파일이에요 (원본: src/lib/chat/brain.ts)
// 봇의 말투·규칙을 고치려면 여기를 고치면 돼요.
import { holidayName } from "../data/holidays.js";
import { BOOKING_WINDOW_DAYS, dayStatus, MANAGE_CUTOFF_HOURS } from "./slots.js";
import { addDays } from "./time.js";
import { priceLabel } from "../data/price.js";
import { formatDateLabel } from "./dates.js";
import { detectExtraIntents, detectIntents, detectRange, detectSuperlatives, dayPart, filterDayPart, EXTRA_RE, extractName, extractPhone, firstIndex, INTENT_RE, LIST_RE, matchTreatment, parseBudget, parseDateHint, pickSuperlative, RANGE_RE, rangeDates, recommendFor, SUPERLATIVE_RE, } from "./extract.js";
const DAY_ORDER = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];
const DAY_LABEL = {
    ko: { mon: "월", tue: "화", wed: "수", thu: "목", fri: "금", sat: "토", sun: "일" },
    en: { mon: "Mon", tue: "Tue", wed: "Wed", thu: "Thu", fri: "Fri", sat: "Sat", sun: "Sun" },
    ja: { mon: "月", tue: "火", wed: "水", thu: "木", fri: "金", sat: "土", sun: "日" },
    zh: { mon: "周一", tue: "周二", wed: "周三", thu: "周四", fri: "周五", sat: "周六", sun: "周日" },
};
/** 같은 영업시간이 이어지는 요일을 묶어 "월~금 10:00-20:00" 형태로 */
export function formatHours(hours, locale, closedLabel) {
    const groups = [];
    for (const day of DAY_ORDER) {
        const h = hours[day];
        const text = h ? `${h.open}-${h.close}` : closedLabel;
        const last = groups[groups.length - 1];
        if (last && last.text === text)
            last.to = day;
        else
            groups.push({ from: day, to: day, text });
    }
    const L = DAY_LABEL[locale];
    return groups.map((g) => `${g.from === g.to ? L[g.from] : `${L[g.from]}~${L[g.to]}`} ${g.text}`).join("\n");
}
const RANGE_DAY_TIMES = 4;
const DATE_TIMES = 8;
const MAX_LIST = 12;
const MAX_RECOMMEND = 5;
/** 빈 시간 텍스트 기준 (어떤 소요시간으로 계산했는지) */
export function basisText(input) {
    const { basis } = input.availability;
    return basis.name ? input.t.basisTreatment(basis.name, basis.duration) : input.t.basisDefault(basis.duration);
}
/**
 * 키 없이도 동작하는 규칙 기반 상담 (로컬 테스트·AI 장애 대비).
 * 의도: ① 고민별 추천 ② 가격 ③ 빈 시간 ④ 소요시간·통증·주의사항
 *      ⑤ 오시는 길·주차·영업시간·점심 ⑥ 변경·취소 방법  (⑦ 의료 ⑧ 컴플레인은 engine 가드레일)
 * 한 메시지에 여러 질문이 있으면 각각 답을 만들어 질문 순서대로 번호를 붙여 합친다.
 */
export function ruleBrain(input) {
    const { message, treatments, t, store, locale } = input;
    const intents = detectIntents(message);
    const extra = detectExtraIntents(message);
    const matched = matchTreatment(message, treatments);
    const known = input.knownTreatment ? treatments.find((x) => x.name === input.knownTreatment) : undefined;
    // "예약 변경/취소 방법"은 빈 시간 문의가 아니다
    const managing = extra.has("MANAGE");
    if (managing)
        intents.delete("AVAILABILITY");
    const date = managing ? null : parseDateHint(message, input.today);
    const phone = extractPhone(message);
    const name = extractName(message);
    const supers = detectSuperlatives(message);
    const budget = parseBudget(message);
    const range = date || managing ? null : detectRange(message);
    const price = (x) => priceLabel(x, t);
    const item = (x) => t.treatmentItem(x.name, x.duration_min, price(x));
    const dayLabel = (d) => formatDateLabel(d, locale).monthDay;
    const closedWord = (s, d) => {
        if (s === "CLOSED_TEMP")
            return t.dayTempClosedWord;
        if (s !== "CLOSED_HOLIDAY")
            return t.closedDay;
        const hn = d && locale === "ko" ? holidayName(d) : null; // 공휴일 이름은 한국어로만 보유
        return hn ? `${t.dayHolidayWord} · ${hn}` : t.dayHolidayWord;
    };
    const sections = [];
    const add = (at, text) => sections.push({ at: at < 0 ? Number.MAX_SAFE_INTEGER : at, text });
    let wantsSlots = false;
    let focus = matched ?? null;
    let chipIds = null;
    const lang = locale;
    // ① 고민·부위별 추천
    const rec = recommendFor(message, treatments);
    const recommendAt = Math.max(firstIndex(message, EXTRA_RE.RECOMMEND), 0);
    if (!matched && (extra.has("RECOMMEND") || rec.concern)) {
        if (rec.concern) {
            const picks = rec.picks.slice(0, MAX_RECOMMEND);
            if (picks.length) {
                add(recommendAt, t.recommend(rec.concern.label[lang], picks.map((x) => `· ${item(x)}${x.description ? ` — ${x.description}` : ""}`).join("\n")));
                chipIds = picks.map((x) => x.id);
            }
            else
                add(recommendAt, t.recommendNone(rec.concern.label[lang]));
        }
        else if (extra.has("RECOMMEND")) {
            add(recommendAt, t.recommendAsk);
        }
    }
    // 비교 질문: 가장 싼/비싼/짧은/긴 시술
    for (const kind of supers) {
        const picks = pickSuperlative(kind, treatments);
        if (!picks.length)
            continue;
        focus ??= picks[0];
        add(firstIndex(message, SUPERLATIVE_RE[kind]), t.superlativeLine(t.superlativeLabel[kind], picks.map(item).join(", ")));
    }
    // 예산: "10만원 이하"
    if (budget) {
        const within = treatments.filter((x) => x.price > 0 && x.price <= budget.max).sort((a, b) => a.price - b.price);
        const cheapest = pickSuperlative("CHEAPEST", treatments)[0];
        add(budget.index, within.length
            ? t.budgetList(t.won(budget.max), within.map((x) => `· ${item(x)}`).join("\n"))
            : cheapest
                ? t.budgetNone(t.won(budget.max), item(cheapest))
                : t.fallback);
        if (within.length)
            chipIds = within.slice(0, 8).map((x) => x.id);
    }
    // ④ 특정 시술: 주의사항 / 통증 / 소요시간 / 가격(+ 시간 버튼)
    const subject = matched ?? (extra.has("PAIN") || extra.has("DURATION") || intents.has("CAUTION") || intents.has("PRICE") ? known : undefined);
    if (subject) {
        const at = matched ? Math.max(0, message.replace(/\s/g, "").indexOf(matched.name.replace(/\(.*?\)/g, "").replace(/\s/g, ""))) : 0;
        let said = false;
        if (intents.has("CAUTION")) {
            add(firstIndex(message, INTENT_RE.CAUTION), subject.caution ? t.caution(subject.name, subject.caution) : t.noCaution(subject.name));
            said = true;
        }
        if (extra.has("PAIN")) {
            add(firstIndex(message, EXTRA_RE.PAIN), t.pain(subject.name));
            said = true;
        }
        if (intents.has("PRICE")) {
            add(firstIndex(message, INTENT_RE.PRICE), t.price(subject.name, subject.duration_min, price(subject), subject.description ?? ""));
            wantsSlots = true; // 이 시술로 바로 시간을 골라 금액까지 확인하도록
            focus = subject;
            said = true;
        }
        else if (extra.has("DURATION") || (!said && matched)) {
            add(extra.has("DURATION") ? firstIndex(message, EXTRA_RE.DURATION) : at, t.duration(subject.name, subject.duration_min, subject.description ?? ""));
        }
    }
    // ② 가격 문의(시술 미정) → 전체 가격표 + 시술 칩
    if (intents.has("PRICE") && !subject && !supers.length && !budget) {
        add(firstIndex(message, INTENT_RE.PRICE), t.priceList(store.name, treatments.map((x) => `· ${item(x)}`).join("\n")));
        chipIds ??= treatments.slice(0, 8).map((x) => x.id);
    }
    else if (firstIndex(message, LIST_RE) >= 0 && !rec.concern) {
        // 시술 리스트·메뉴: 시술명 + 소요시간 + 한 줄 설명 (가격은 확정 직전 화면에서)
        add(firstIndex(message, LIST_RE), t.treatmentList(store.name, treatments.map((x) => `· ${item(x)}${x.description ? ` — ${x.description}` : ""}`).join("\n")));
        chipIds ??= treatments.slice(0, 8).map((x) => x.id);
    }
    // ④ 시술 미정 소요시간·통증·주의사항
    if (!subject && extra.has("DURATION")) {
        add(firstIndex(message, EXTRA_RE.DURATION), t.durationList(treatments.slice(0, MAX_LIST).map((x) => `· ${item(x)}`).join("\n")));
    }
    if (!subject && extra.has("PAIN"))
        add(firstIndex(message, EXTRA_RE.PAIN), t.pain(null));
    if (!subject && intents.has("CAUTION")) {
        const withCaution = treatments.filter((x) => x.caution).slice(0, MAX_RECOMMEND);
        add(firstIndex(message, INTENT_RE.CAUTION), withCaution.length ? t.aftercareList(withCaution.map((x) => `· ${x.name}: ${x.caution}`).join("\n")) : t.aftercareAsk);
    }
    // ③ 빈 시간: 특정 날짜(오늘·내일·주말·요일·날짜) → 그날 요약, 기간(이번 주·일주일) → 날짜별 요약
    const days = input.availability.days;
    const basis = basisText(input);
    const availAt = Math.max(firstIndex(message, RANGE_RE), firstIndex(message, /(예약|자리|언제|오늘|내일|모레|주말|요일|available|book|tomorrow|today|weekend|予約|空き|预约)/i));
    if (date) {
        const day = days.find((d) => d.date === date);
        wantsSlots = true;
        if (!day) {
            // 요약 기간(2주) 밖이라도 예약 기간 안이면 engine 이 그날 버튼을 직접 계산. 휴무·공휴일이면 이유를 먼저 안내
            if (date < input.today || date > addDays(input.today, BOOKING_WINDOW_DAYS - 1))
                add(availAt, t.outsideWindow(BOOKING_WINDOW_DAYS));
            else {
                const st = dayStatus(store, date);
                if (st !== "OPEN")
                    add(availAt, t.dateClosed(dayLabel(date), closedWord(st, date)));
            }
        }
        else if (day.status !== "OPEN")
            add(availAt, t.dateClosed(dayLabel(date), closedWord(day.status, date)));
        else if (!day.times.length)
            add(availAt, t.dateFull(dayLabel(date)));
        else {
            const times = filterDayPart(day.times, dayPart(message));
            if (!times.length)
                add(availAt, t.dateFull(dayLabel(date)));
            else
                add(availAt, t.dateSummary(dayLabel(date), basis, times.slice(0, DATE_TIMES).join(", "), Math.max(0, times.length - DATE_TIMES)));
        }
    }
    else if (range || (intents.has("AVAILABILITY") && !focus && !input.knownTreatment)) {
        const [from, to] = rangeDates(range?.kind ?? "WEEK", input.today);
        const inRange = days.filter((d) => d.date >= from && d.date <= to);
        const lines = inRange.map((d) => d.status !== "OPEN"
            ? t.dayClosed(dayLabel(d.date), closedWord(d.status, d.date))
            : d.times.length
                ? t.dayLine(dayLabel(d.date), d.times.slice(0, RANGE_DAY_TIMES).join(", "), Math.max(0, d.times.length - RANGE_DAY_TIMES))
                : t.dayClosed(dayLabel(d.date), t.dayFullWord));
        const anyOpen = inRange.some((d) => d.times.length);
        add(range?.index ?? availAt, inRange.length && anyOpen
            ? `${t.rangeHeader(dayLabel(inRange[0].date), dayLabel(inRange[inRange.length - 1].date), basis)}\n${lines.join("\n")}`
            : inRange.length
                ? t.rangeNone
                : t.outsideWindow(BOOKING_WINDOW_DAYS));
        // 시술이 정해져 있으면 가장 빠른 날의 예약 버튼, 아니면 시술 선택 칩
        wantsSlots = true;
    }
    else if (intents.has("AVAILABILITY")) {
        wantsSlots = true; // 시술은 정해졌고 날짜만 없음 → 가장 빠른 날 버튼 (engine 이 안내문 추가)
    }
    // ⑤ 오시는 길·주차 / 영업시간·점심
    if (extra.has("LOCATION")) {
        add(firstIndex(message, EXTRA_RE.LOCATION), t.location(store.name, store.address ?? null, store.parking_info ?? null, store.phone));
    }
    if (intents.has("HOURS")) {
        const lunch = store.lunch_start && store.lunch_end ? `${store.lunch_start}~${store.lunch_end}` : "";
        add(firstIndex(message, INTENT_RE.HOURS), t.hours(input.hoursText, lunch));
    }
    // ⑥ 예약 변경·취소 방법
    if (managing)
        add(firstIndex(message, EXTRA_RE.MANAGE), t.manageHow(MANAGE_CUTOFF_HOURS, store.phone));
    const base = { treatmentId: focus?.id ?? null, date, leadName: name, leadPhone: phone, summary: null, source: "rules" };
    if (!sections.length) {
        if (wantsSlots)
            return { ...base, chipIds, wantsSlots, reply: "" };
        if (phone || name)
            return { ...base, chipIds, wantsSlots: false, reply: t.leadThanks };
        // 목록에 없는 시술 이름을 물으면: 받을 수 있는 시술 목록으로 안내
        if (/(시술|관리|treatment|施術|项目)/i.test(message)) {
            return {
                ...base,
                chipIds: treatments.slice(0, 8).map((x) => x.id),
                wantsSlots: false,
                reply: t.treatmentList(store.name, treatments.map((x) => `· ${item(x)}${x.description ? ` — ${x.description}` : ""}`).join("\n")),
            };
        }
        return { ...base, chipIds, wantsSlots: false, reply: t.fallback };
    }
    sections.sort((a, b) => a.at - b.at);
    let reply = sections.length === 1 ? sections[0].text : sections.map((s, i) => `${i + 1}) ${s.text}`).join("\n\n");
    // 시술 하나만 물었으면 예약 유도 한 줄
    if (sections.length === 1 && matched && !wantsSlots && !intents.has("CAUTION") && !extra.has("PAIN"))
        reply += `\n${t.bookingNudge}`;
    return { ...base, chipIds, wantsSlots, reply };
}
