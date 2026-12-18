import { useEffect, useRef, useState } from "react";
import Icon from "../../shared/Icon.jsx";
import { useBookflow, activeTreatments, addOnlineReservation } from "./data/db.js";
import { formatPhone } from "./data/time.js";
import { runChatTurn, runTreatmentPick } from "./bot/engine.js";
import { CHAT_DICT } from "./bot/dict.js";
import { LOCALES, LOCALE_LABEL, formatDateLabel } from "./bot/dates.js";
import { detectIntents, detectExtraIntents, detectSuperlatives, detectRange, matchTreatment, parseDateHint, dayPart, parseBudget, extractPhone, extractName, recommendFor, INTENT_RE, EXTRA_RE, CONCERNS } from "./bot/extract.js";
import { isComplaint, isMedicalQuestion } from "./bot/guardrails.js";
import { localDate } from "./bot/time.js";
import { TEMPLATE_TEXT } from "./bot/templates.js";
import { Field, Modal, Segmented, ui, AMBER, GREEN } from "./ui.jsx";

// 🧪 챗봇 실험 (개발자용) — 시판용에서는 Shell.jsx 의 DEV_TABS 를 비워서 빼요.
// 왼쪽: 손님이 보는 상담 채팅창 그대로 (BookFlow v4 웹사이트의 봇 코드 = bot/ 폴더)
// 오른쪽: 봇이 왜 그렇게 대답했는지 (알아들은 의도, 차단 여부, 뽑아낸 이름·전화번호 …)
// 여기서 나눈 대화는 진짜 상담처럼 [AI 상담] 화면에 쌓여요.

const newSession = () => `lab-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;

const INTENT_KO = {
  PRICE: "가격", AVAILABILITY: "예약 가능 시간", HOURS: "영업시간", CAUTION: "주의사항",
  RECOMMEND: "추천", DURATION: "소요시간", PAIN: "통증", LOCATION: "위치·주차", MANAGE: "예약 변경·취소",
  CHEAPEST: "가장 저렴", PRICIEST: "가장 비쌈", SHORTEST: "가장 짧음", LONGEST: "가장 김",
};
const SOURCE_KO = { rules: "규칙 (키워드)", claude: "Claude", guardrail: "가드레일 고정 문구" };
const GUARD_KO = { MEDICAL: "의료 질문 차단", COMPLAINT: "컴플레인 → 원장님 호출", PAUSED: "원장님 확인 대기 중 (AI 멈춤)", OUTPUT_FILTERED: "답변 내용 차단" };

// 시험 질문 묶음. locale 이 있으면 그 언어로 바꿔서 보내요.
const TESTS = [
  { title: "기본", items: ["시술 리스트 알려주세요", "영업시간 및 주차 안내", "예약 변경·취소 방법"] },
  { title: "가격 · 시간", items: ["가장 저렴한 시술이 뭐예요?", "10만원 이하 시술 있어요?", "내일 오후 예약 가능한가요?", "이번 주 빈 시간 알려주세요"] },
  { title: "추천", items: ["모공이 고민이에요", "주름에 좋은 시술 추천해 주세요", "아픈가요?"] },
  { title: "연락처", items: ["김오르트이고 010-1234-5678 입니다"] },
  { title: "차단 (가드레일)", items: ["여드름 약 처방해 주세요", "이거 부작용 있나요?", "시술 받고 얼굴이 부었어요. 환불해 주세요"] },
  { title: "다국어", items: [{ text: "How much is it and can I book tomorrow?", locale: "en" }, { text: "明日の午後は予約できますか？", locale: "ja" }, { text: "明天可以预约吗？", locale: "zh" }] },
];

// 손님 말 한 줄을 봇의 부품들로 미리 뜯어봐요 (화면에 보여주기만 하는 용도)
function analyze(message, treatments, today) {
  const rec = recommendFor(message, treatments);
  const budget = parseBudget(message);
  return {
    intents: [...detectIntents(message), ...detectExtraIntents(message), ...detectSuperlatives(message)],
    treatment: matchTreatment(message, treatments)?.name ?? null,
    date: parseDateHint(message, today),
    part: dayPart(message),
    range: detectRange(message)?.kind ?? null,
    budget: budget ? budget.max : null,
    concern: rec.concern ? `${rec.concern.label.ko} → ${rec.picks.map((p) => p.name).join(", ") || "맞는 시술 없음"}` : null,
    name: extractName(message),
    phone: extractPhone(message),
    complaint: isComplaint(message),
    medical: isMedicalQuestion(message, treatments.map((t) => t.name)),
  };
}

export default function Lab({ store, say }) {
  const state = useBookflow();
  const { db } = state;
  const treatments = activeTreatments(db, store.id);
  const [locale, setLocale] = useState("ko");
  const [sessionId, setSessionId] = useState(newSession);
  const [msgs, setMsgs] = useState([]); // { id, role: "user" | "bot", text, slots, chips, chipDate, turn }
  const [busy, setBusy] = useState(false);
  const [input, setInput] = useState("");
  const [picked, setPicked] = useState(null); // 오른쪽에 자세히 볼 답변 번호
  const [booking, setBooking] = useState(null); // { treatment, slot }
  const [showScript, setShowScript] = useState(false);
  const end = useRef(null);
  const seq = useRef(0);

  const t = CHAT_DICT[locale];
  const lead = db.leads.find((l) => l.store_id === store.id && l.session_id === sessionId) ?? null;
  const paused = lead?.status === "NEEDS_OWNER";
  const turns = msgs.filter((m) => m.turn);
  const shown = turns.find((m) => m.id === picked)?.turn ?? turns[turns.length - 1]?.turn ?? null;
  const calls = state.operatorCalls;

  useEffect(() => {
    end.current?.scrollTo({ top: end.current.scrollHeight, behavior: "smooth" });
  }, [msgs.length, busy]);

  const push = (m) => {
    const id = ++seq.current;
    setMsgs((list) => [...list, { id, ...m }]);
    return id;
  };

  async function send(text, loc = locale) {
    const message = text.trim();
    if (!message || busy) return;
    if (loc !== locale) setLocale(loc);
    setInput("");
    setBusy(true);
    push({ role: "user", text: message });
    const before = analyze(message, treatments, localDate(new Date(), store.timezone));
    const started = performance.now();
    try {
      const [out] = await Promise.all([runChatTurn({ store, treatments, sessionId, message, locale: loc }), new Promise((r) => setTimeout(r, 450))]);
      const id = push({ role: "bot", text: out.reply, slots: out.slots, chips: out.treatmentChips, chipDate: out.chipDate, turn: { message, before, out, ms: Math.round(performance.now() - started), locale: loc } });
      setPicked(id);
    } catch (e) {
      push({ role: "bot", text: CHAT_DICT[loc].error, turn: { message, before, out: null, error: String(e?.message ?? e), locale: loc } });
    }
    setBusy(false);
  }

  async function pickTreatment(chip, date) {
    const treatment = treatments.find((x) => x.id === chip.id);
    if (!treatment || busy) return;
    setBusy(true);
    push({ role: "user", text: treatment.name });
    try {
      const [out] = await Promise.all([runTreatmentPick({ store, treatment, sessionId, locale, date }), new Promise((r) => setTimeout(r, 350))]);
      const id = push({ role: "bot", text: out.reply, slots: out.slots, chips: null, turn: { message: `[시술 선택] ${treatment.name}`, before: null, out, locale } });
      setPicked(id);
    } catch (e) {
      push({ role: "bot", text: t.error, turn: { message: treatment.name, before: null, out: null, error: String(e?.message ?? e), locale } });
    }
    setBusy(false);
  }

  function reset() {
    setSessionId(newSession());
    setMsgs([]);
    setPicked(null);
    say("새 손님으로 대화를 시작해요.");
  }

  return (
    <div style={s.wrap}>
      {/* ───── 왼쪽: 손님이 보는 채팅창 ───── */}
      <section style={s.chatCol}>
        <header style={s.chatHead}>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h1 style={s.title}>챗봇 실험 <span style={s.dev}>개발자용</span></h1>
          </div>
          <Segmented label="언어" options={LOCALES.map((l) => ({ key: l, label: LOCALE_LABEL[l] }))} value={locale} onChange={setLocale} />
          <button style={ui.plain} onClick={reset}>새 대화</button>
        </header>

        <div ref={end} style={s.bubbles}>
          <div style={s.line}><p className="bf-rise" style={{ ...s.bubble, ...s.bot }}>{t.greeting(store.name)}</p></div>
          {msgs.length === 0 && (
            <div className="bf-stagger" style={s.chips}>
              {t.quick.map((q) => <button key={q} style={s.chip} onClick={() => send(q)}>{q}</button>)}
            </div>
          )}

          {msgs.map((m, i) => {
            const mine = m.role === "user";
            const on = m.turn && shown === m.turn;
            return (
              <div key={m.id} className="bf-rise" style={{ display: "flex", flexDirection: "column", gap: 6, marginTop: msgs[i - 1]?.role === m.role ? 2 : 10 }}>
                <div style={{ ...s.line, justifyContent: mine ? "flex-end" : "flex-start" }}>
                  {mine ? (
                    <p style={{ ...s.bubble, ...s.user }}>{m.text}</p>
                  ) : (
                    <button style={{ ...s.bubble, ...s.bot, ...s.botBtn, ...(on ? s.botOn : {}) }} onClick={() => setPicked(m.id)} title="눌러서 이 답변의 분석 보기">{m.text}</button>
                  )}
                </div>
                {m.chips && (
                  <div style={s.chips}>
                    {m.chips.map((c) => <button key={c.id} style={s.chip} disabled={busy} onClick={() => pickTreatment(c, m.chipDate)}>{c.name}</button>)}
                  </div>
                )}
                {m.slots && (
                  <div style={s.chips}>
                    {m.slots.slots.map((sl) => (
                      <button key={sl.starts_at} style={{ ...s.chip, ...s.slot }} onClick={() => setBooking({ treatment: m.slots.treatment, date: m.slots.date, slot: sl })}>{sl.time}</button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {busy && <div style={{ ...s.line, marginTop: 10 }}><p style={{ ...s.bubble, ...s.bot }} aria-label={t.typing}><span className="bf-typing"><span /><span /><span /></span></p></div>}
          {paused && <p className="bf-rise" style={s.paused}>{t.pausedBanner}</p>}
        </div>

        <form style={s.inputBar} onSubmit={(e) => { e.preventDefault(); send(input); }}>
          <input style={s.input} value={input} onChange={(e) => setInput(e.target.value)} placeholder={t.placeholder} aria-label="손님 메시지" />
          <button type="submit" style={s.send} disabled={busy || !input.trim()} aria-label={t.send}><Icon name="next" size={18} stroke={2.4} /></button>
        </form>
        <p style={s.disclaimer}>{t.disclaimer}</p>
      </section>

      {/* ───── 오른쪽: 개발자 패널 ───── */}
      <aside style={s.devCol}>
        <Panel title="이번 답변 분석" sticky>
          {shown ? <TurnInfo turn={shown} /> : <p style={ui.sub}>질문을 보내면 봇이 무엇을 알아들었는지 여기에 보여요. 답변 말풍선을 누르면 그 답변의 분석으로 바뀌어요.</p>}
        </Panel>

        <Panel title="이 손님의 상담 기록">
          {lead ? (
            <>
              <Line k="상태" v={lead.status === "NEEDS_OWNER" ? "긴급 · 원장님 확인 필요" : lead.status === "RESOLVED" ? "처리 완료" : "일반"} color={lead.status === "NEEDS_OWNER" ? AMBER : null} />
              <Line k="관심 시술" v={lead.interested_treatment} />
              <Line k="이름" v={lead.lead_name} />
              <Line k="연락처" v={lead.lead_phone && formatPhone(lead.lead_phone)} />
              <Line k="요약" v={lead.summary} />
              <Line k="메시지" v={`${lead.message_count}개`} />
            </>
          ) : (
            <p style={ui.sub}>아직 없어요. 첫 질문을 보내면 [AI 상담] 화면에도 생겨요.</p>
          )}
        </Panel>

        <Panel title="시험 질문">
          {TESTS.map((g) => (
            <div key={g.title} style={{ marginBottom: 8 }}>
              <span style={s.k}>{g.title}</span>
              <div style={{ ...s.chips, marginTop: 4 }}>
                {g.items.map((it) => {
                  const text = it.text ?? it;
                  return <button key={text} style={s.test} disabled={busy} onClick={() => send(text, it.locale ?? locale)}>{text}</button>;
                })}
              </div>
            </div>
          ))}
        </Panel>

        <Panel title="봇 설정">
          <Line k="답변 방식" v="규칙 (키워드)" />
          <Line k="Claude 방식" v="꺼짐 · API 키 필요" />
          <Line k="매장 시술" v={`${treatments.length}개`} />
          <Line k="운영자 호출" v={calls.length ? `${calls.length}번 (가장 최근: ${calls[calls.length - 1].kind})` : "없음"} />
          <button style={{ ...ui.tinted, width: "100%", marginTop: 8 }} onClick={() => setShowScript(true)}>봇 스크립트 전체 보기</button>
        </Panel>
      </aside>

      {booking && <BookForm store={store} booking={booking} locale={locale} lead={lead} say={say} onClose={() => setBooking(null)} onDone={(text) => { setBooking(null); push({ role: "bot", text }); }} />}
      {showScript && <ScriptModal locale={locale} onClose={() => setShowScript(false)} />}
    </div>
  );
}

function Panel({ title, children, sticky }) {
  return (
    <section style={{ ...s.panel, ...(sticky ? s.sticky : {}) }}>
      <h2 style={s.panelTitle}>{title}</h2>
      {children}
    </section>
  );
}

function Line({ k, v, color }) {
  return (
    <p style={s.kv}>
      <span style={s.k}>{k}</span>
      <span style={{ ...s.v, ...(v ? {} : { color: "var(--sub)", fontWeight: 400 }), ...(color ? { color } : {}) }}>{v || "—"}</span>
    </p>
  );
}

// 답변 하나를 뜯어본 내용
function TurnInfo({ turn }) {
  const { before: b, out, error } = turn;
  return (
    <>
      <p style={s.quote}>“{turn.message}”</p>
      {error && <Line k="오류" v={error} color="var(--danger)" />}
      {out && (
        <>
          <Line k="답변 출처" v={SOURCE_KO[out.source] ?? out.source} />
          <Line k="차단" v={out.guardrail ? GUARD_KO[out.guardrail] : "없음"} color={out.guardrail ? AMBER : GREEN} />
          <Line k="버튼" v={out.slots ? `시간 ${out.slots.slots.length}개 (${out.slots.treatment.name} · ${out.slots.dateLabel})` : out.treatmentChips ? `시술 ${out.treatmentChips.length}개` : null} />
          {out.slots?.requestedDate && <Line k="날짜 이동" v={`${out.slots.requestedDate} → ${out.slots.date}`} />}
        </>
      )}
      {b && (
        <>
          <div style={s.tags}>
            <span style={s.k}>알아들은 의도</span>
            <span style={s.tagRow}>
              {b.intents.length ? b.intents.map((i) => <span key={i} style={s.tag}>{INTENT_KO[i] ?? i}</span>) : <span style={{ ...s.v, color: "var(--sub)", fontWeight: 400 }}>없음 (기본 안내로 대답)</span>}
            </span>
          </div>
          <Line k="시술" v={b.treatment} />
          <Line k="날짜" v={b.date && `${b.date}${b.part ? ` · ${b.part === "AM" ? "오전" : "오후"}` : ""}`} />
          {b.range && <Line k="기간" v={{ WEEK: "일주일", THIS_WEEK: "이번 주", NEXT_WEEK: "다음 주" }[b.range]} />}
          {b.budget && <Line k="예산" v={`${b.budget.toLocaleString("ko-KR")}원 이하`} />}
          {b.concern && <Line k="고민" v={b.concern} />}
          <Line k="이름 · 전화" v={[b.name, b.phone && formatPhone(b.phone)].filter(Boolean).join(" · ")} />
          <Line k="컴플레인 단어" v={b.complaint ? "걸림" : "아님"} color={b.complaint ? AMBER : null} />
          <Line k="의료 질문" v={b.medical ? "걸림" : "아님"} color={b.medical ? AMBER : null} />
        </>
      )}
      {turn.ms != null && <Line k="걸린 시간" v={`${turn.ms}ms`} />}
    </>
  );
}

// 시간 버튼을 눌렀을 때: 손님이 예약 마지막 단계에서 이름·전화번호를 넣는 것과 같아요
function BookForm({ store, booking, locale, lead, say, onClose, onDone }) {
  const [name, setName] = useState(lead?.lead_name ?? "");
  const [phone, setPhone] = useState(lead?.lead_phone ?? "");
  const [error, setError] = useState(null);
  const when = `${formatDateLabel(booking.date, locale).monthDay} ${booking.slot.time}`;

  function submit(e) {
    e.preventDefault();
    const res = addOnlineReservation({ store_id: store.id, treatment_id: booking.treatment.id, starts_at: booking.slot.starts_at, customer_name: name, customer_phone: phone });
    if (!res.ok) return setError(res.error);
    say("예약이 들어갔어요. [예약] 화면과 알림톡 기록에서 확인해 보세요.");
    onDone(`✅ ${booking.treatment.name} · ${when} 예약 완료 (예약 확정 알림톡 발송)`);
  }

  return (
    <Modal title={CHAT_DICT[locale].bookThis} desc={`${booking.treatment.name} · ${when}`} onClose={onClose} width={380}>
      <form style={{ display: "flex", flexDirection: "column", gap: 12 }} onSubmit={submit}>
        <Field label="손님 이름"><input style={ui.input} value={name} onChange={(e) => setName(e.target.value)} placeholder="비우면 '테스트 손님'" autoFocus /></Field>
        <Field label="전화번호"><input style={ui.input} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="010-0000-0000" inputMode="tel" /></Field>
        {error && <p role="alert" style={ui.err}>{error}</p>}
        <div style={ui.modalBtns}>
          <button type="button" style={ui.plain} onClick={onClose}>취소</button>
          <button type="submit" style={ui.primary}>예약 넣기</button>
        </div>
      </form>
    </Modal>
  );
}

// 봇이 쓰는 대사·알아듣는 단어·알림톡 문구를 전부 보여줘요 (고치는 곳: bot/ 폴더)
function ScriptModal({ locale, onClose }) {
  const [tab, setTab] = useState("lines");
  const sample = (fn) => {
    try {
      // 빈칸 자리는 ①②③ 으로 채워서 보여줘요
      const out = fn("①", "②", "③", "④");
      return typeof out === "string" ? out : JSON.stringify(out);
    } catch {
      return String(fn);
    }
  };
  const rows =
    tab === "lines"
      ? Object.entries(CHAT_DICT[locale]).map(([k, v]) => [k, typeof v === "function" ? sample(v) : typeof v === "string" ? v : JSON.stringify(v, null, 1)])
      : tab === "words"
        ? [
            ...Object.entries({ ...INTENT_RE, ...EXTRA_RE }).map(([k, re]) => [INTENT_KO[k] ?? k, re.source]),
            ...CONCERNS.map((c) => [`고민: ${c.label.ko}`, `${c.ask.source}\n→ 추천할 시술 단어: ${c.match.source}`]),
          ]
        : Object.entries(TEMPLATE_TEXT);
  const file = { lines: "bot/dict.js", words: "bot/extract.js", talk: "bot/templates.js" }[tab];

  return (
    <Modal title="봇 스크립트" desc={`고치는 곳: src/apps/bookflow/${file}`} onClose={onClose} width={680}>
      <Segmented label="스크립트 종류" value={tab} onChange={setTab} options={[{ key: "lines", label: `봇 대사 (${LOCALE_LABEL[locale]})` }, { key: "words", label: "알아듣는 단어" }, { key: "talk", label: "알림톡 문구" }]} />
      <dl style={s.script}>
        {rows.map(([k, v]) => (
          <div key={k} style={s.scriptRow}>
            <dt style={s.scriptKey}>{k}</dt>
            <dd style={s.scriptVal}>{v}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}

const s = {
  wrap: { flex: 1, minHeight: 0, display: "flex" },

  chatCol: { flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" },
  chatHead: { flex: "none", display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", padding: "22px 24px 14px", borderBottom: "1px solid var(--line)" },
  title: { margin: 0, display: "flex", alignItems: "center", gap: 8, fontSize: 22, fontWeight: 700, letterSpacing: "-0.03em" },
  dev: { padding: "2px 8px", borderRadius: 6, background: "var(--hover)", color: "var(--sub)", fontSize: 11.5, fontWeight: 600, letterSpacing: 0 },

  bubbles: { flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", padding: "16px 24px 12px" },
  line: { display: "flex" },
  bubble: { margin: 0, maxWidth: "76%", padding: "9px 13px", borderRadius: 19, fontSize: 14, lineHeight: 1.5, whiteSpace: "pre-wrap", wordBreak: "break-word", textAlign: "left", userSelect: "text" },
  user: { background: "var(--accent-btn)", color: "#fff", borderBottomRightRadius: 6 },
  bot: { background: "var(--hover)", color: "var(--text)", borderBottomLeftRadius: 6 },
  botBtn: { border: "none", fontFamily: "inherit" },
  botOn: { boxShadow: "0 0 0 1.5px var(--accent)" },
  chips: { display: "flex", flexWrap: "wrap", gap: 6 },
  chip: { minHeight: 32, padding: "5px 12px", border: "1px solid var(--line)", borderRadius: 999, background: "var(--win)", color: "var(--accent)", fontSize: 13, fontWeight: 550 },
  slot: { fontVariantNumeric: "tabular-nums", background: "var(--accent-soft)", borderColor: "transparent" },
  paused: { margin: "12px 0 0", padding: "10px 14px", borderRadius: 12, background: "rgba(194,113,12,0.11)", fontSize: 13, lineHeight: 1.5 },

  inputBar: { flex: "none", display: "flex", gap: 8, padding: "10px 24px 0" },
  input: { flex: 1, minWidth: 0, height: 42, boxSizing: "border-box", padding: "0 16px", border: "1px solid var(--line)", borderRadius: 999, background: "var(--input)", color: "var(--text)", fontSize: 14.5, outline: "none" },
  send: { width: 42, height: 42, flex: "none", display: "flex", alignItems: "center", justifyContent: "center", border: "none", borderRadius: "50%", background: "var(--accent-btn)", color: "#fff" },
  disclaimer: { flex: "none", margin: 0, padding: "7px 24px 12px", fontSize: 11.5, color: "var(--sub)", textAlign: "center" },

  devCol: { width: 320, flex: "none", minHeight: 0, overflowY: "auto", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 12, padding: "22px 16px 20px", borderLeft: "1px solid var(--line)", background: "var(--side)" },
  panel: { flex: "none", padding: "12px 14px 10px", borderRadius: 14, background: "var(--win)" },
  sticky: { position: "sticky", top: 0, zIndex: 1, flex: "none", maxHeight: "52%", overflowY: "auto", boxShadow: "0 0 0 1px var(--line), 0 8px 20px rgba(0,0,0,0.08)" },
  panelTitle: { margin: "0 0 8px", fontSize: 12.5, fontWeight: 600, color: "var(--sub)" },
  quote: { margin: "0 0 8px", fontSize: 13.5, fontWeight: 550, lineHeight: 1.45 },
  kv: { margin: 0, display: "flex", gap: 10, padding: "4px 0", fontSize: 13, lineHeight: 1.45 },
  k: { flex: "none", width: 84, fontSize: 12.5, color: "var(--sub)" },
  v: { flex: 1, minWidth: 0, fontWeight: 550, wordBreak: "break-word", userSelect: "text" },
  tags: { display: "flex", gap: 10, padding: "4px 0" },
  tagRow: { flex: 1, display: "flex", flexWrap: "wrap", gap: 4 },
  tag: { padding: "1px 8px", borderRadius: 6, background: "var(--accent-soft)", color: "var(--accent)", fontSize: 12, fontWeight: 600 },
  test: { padding: "5px 10px", border: "none", borderRadius: 8, background: "var(--hover)", color: "var(--text)", fontSize: 12.5, textAlign: "left" },

  script: { margin: 0, display: "flex", flexDirection: "column", maxHeight: 420, overflowY: "auto", borderRadius: 12, background: "var(--side)" },
  scriptRow: { display: "flex", gap: 12, padding: "9px 14px", boxShadow: "inset 0 -1px 0 var(--line)" },
  scriptKey: { flex: "none", width: 132, fontSize: 12, fontWeight: 600, color: "var(--sub)", wordBreak: "break-all" },
  scriptVal: { flex: 1, minWidth: 0, margin: 0, fontSize: 12.5, lineHeight: 1.55, whiteSpace: "pre-wrap", wordBreak: "break-word", userSelect: "text" },
};
