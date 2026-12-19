import { useEffect, useRef, useState } from "react";
import Icon from "../../shared/Icon.jsx";
import { useBookflow, resolveLead, chatLogsOf, sendOwnerReply } from "./data/db.js";
import { formatPhone, localDate, localTime } from "./data/time.js";
import { Header, report, ui, AMBER, GREEN } from "./ui.jsx";

// ② AI 상담: 왼쪽은 대화 목록, 오른쪽은 대화 내용(말풍선). 메신저 DM 처럼 써요.
// 긴급(환불·부작용 등)은 목록 맨 위에 오고, 대화 위에 [확인 완료] 줄이 떠요.
// 아래 입력창으로 원장님이 직접 답장할 수 있어요 (임시데이터라 실제 손님에게는 안 가요).

const LOCALE_KO = { ko: "한국어", en: "영어", ja: "일본어", zh: "중국어" };
const nameOf = (l) => l.lead_name ?? "이름 없는 손님";

// 목록에 쓰는 짧은 시각: 오늘이면 "14:30", 아니면 "12월 17일"
function shortWhen(iso) {
  if (localDate(iso) === localDate()) return localTime(iso);
  const [, m, d] = localDate(iso).split("-").map(Number);
  return `${m}월 ${d}일`;
}
// 대화 중간 날짜 표시: "오늘" / "어제" / "12월 17일"
function dayMark(iso) {
  const d = localDate(iso);
  const today = localDate();
  if (d === today) return "오늘";
  if (d === localDate(Date.now() - 86400000)) return "어제";
  const [, m, day] = d.split("-").map(Number);
  return `${m}월 ${day}일`;
}

export default function Leads({ store, say }) {
  const { db } = useBookflow();
  const leads = db.leads
    .filter((l) => l.store_id === store.id)
    .sort((a, b) => (a.status === "NEEDS_OWNER" ? 0 : 1) - (b.status === "NEEDS_OWNER" ? 0 : 1) || b.last_message_at.localeCompare(a.last_message_at));
  const [pickedId, setPickedId] = useState(null);
  const lead = leads.find((l) => l.id === pickedId) ?? leads[0];
  const urgentCount = leads.filter((l) => l.status === "NEEDS_OWNER").length;

  if (leads.length === 0) {
    return (
      <div style={ui.page}>
        <Header title="AI 상담" />
        <div style={ui.empty}>
          <b style={ui.emptyTitle}>아직 상담이 없어요</b>
          손님이 예약창에서 AI와 나눈 대화가 여기에 쌓여요.
        </div>
      </div>
    );
  }

  // 목록 미리보기: 마지막 메시지 한 줄
  const preview = (l) => {
    const logs = chatLogsOf(db, store.id, l.session_id);
    const last = logs[logs.length - 1];
    if (!last) return l.summary ?? "대화 중";
    return `${last.role === "owner" ? "나: " : last.role === "assistant" ? "AI: " : ""}${last.content.replace(/\s+/g, " ")}`;
  };

  return (
    <div style={s.wrap}>
      <aside style={s.listCol}>
        <div style={s.listHead}>
          <h1 style={ui.h1}>AI 상담</h1>
          <p style={{ ...ui.sub, marginTop: 4 }}>
            대화 {leads.length}개{urgentCount > 0 && <span style={{ color: AMBER, fontWeight: 600 }}> · 긴급 {urgentCount}</span>}
          </p>
        </div>
        <ul className="bf-stagger" style={s.list}>
          {leads.map((l) => {
            const on = l.id === lead.id;
            const urgent = l.status === "NEEDS_OWNER";
            return (
              <li key={l.id}>
                <button className="bf-row" style={{ ...s.item, ...(on ? s.itemOn : {}) }} onClick={() => setPickedId(l.id)} aria-current={on ? "true" : undefined}>
                  <Avatar lead={l} />
                  <span style={s.itemText}>
                    <span style={s.itemTop}>
                      <b style={{ ...s.itemName, fontWeight: urgent ? 700 : 600 }}>{nameOf(l)}</b>
                      <span style={s.itemWhen}>{shortWhen(l.last_message_at)}</span>
                    </span>
                    <span style={{ ...s.itemSub, ...(urgent ? { color: "var(--text)", fontWeight: 550 } : {}) }}>{preview(l)}</span>
                  </span>
                  {urgent && <span style={s.unread} aria-label="긴급" />}
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      <section key={lead.id} className="bf-fade" style={s.chatCol}>
        <header style={s.chatHead}>
          <Avatar lead={lead} />
          <div style={{ flex: 1, minWidth: 0 }}>
            <b style={s.chatName}>{nameOf(lead)}</b>
            <span style={s.chatSub}>
              {lead.lead_phone ? formatPhone(lead.lead_phone) : "연락처 없음"} · {LOCALE_KO[lead.locale] ?? lead.locale}
              {lead.status === "RESOLVED" && <span style={{ color: GREEN }}> · 처리 완료</span>}
            </span>
          </div>
        </header>
        <Thread store={store} lead={lead} say={say} />
      </section>
    </div>
  );
}

// 대화 한 개: 긴급 줄 + 손님 정보 + 말풍선 + 답장 입력창. (쉬운 모드에서도 같이 써요)
export function Thread({ store, lead, say }) {
  const { db } = useBookflow();
  const logs = chatLogsOf(db, store.id, lead.session_id);
  const [text, setText] = useState("");
  const box = useRef(null);
  const urgent = lead.status === "NEEDS_OWNER";

  // 새 메시지가 오면 맨 아래로
  useEffect(() => {
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [logs.length]);

  function send(e) {
    e.preventDefault();
    if (!text.trim()) return;
    const res = sendOwnerReply(lead.id, text);
    if (!res.ok) return say(res.error, false);
    setText("");
  }

  return (
    <>
      {urgent && (
        <div className="bf-rise" role="alert" style={s.urgent}>
          <span style={{ flex: 1 }}>
            <b style={{ fontWeight: 650 }}>원장님 확인이 필요해요</b>
            <span style={s.urgentSub}>민감한 문의라 AI가 답변을 멈췄어요. 연락한 뒤 눌러 주세요.</span>
          </span>
          <button style={{ ...ui.primary, height: 36, background: AMBER }} onClick={() => report(resolveLead(lead.id), say, "확인 완료로 처리했어요.")}>확인 완료</button>
        </div>
      )}

      <dl style={s.facts}>
        <Fact label="관심 시술" value={lead.interested_treatment ?? "미정"} />
        <Fact label="연락처" value={lead.lead_phone ? formatPhone(lead.lead_phone) : "미입력"} strong={!!lead.lead_phone} />
        <Fact label="요약" value={lead.summary ?? "—"} wide />
      </dl>

      <div ref={box} style={s.bubbles}>
        {logs.length === 0 && <p style={{ ...ui.sub, textAlign: "center", marginTop: 30 }}>대화 내용이 저장되지 않은 상담이에요.</p>}
        {logs.map((m, i) => {
          const mine = m.role !== "user"; // 매장 쪽(AI·원장님)은 오른쪽, 손님은 왼쪽
          const owner = m.role === "owner";
          const prev = logs[i - 1];
          const next = logs[i + 1];
          const newDay = !prev || localDate(prev.created_at) !== localDate(m.created_at);
          const first = newDay || prev.role !== m.role; // 같은 사람이 이어서 보낸 묶음의 첫 번째
          const last = !next || next.role !== m.role || localDate(next.created_at) !== localDate(m.created_at);
          return (
            <div key={m.id} className={i >= logs.length - 1 ? "bf-rise" : undefined} style={{ display: "flex", flexDirection: "column", flex: "none" }}>
              {newDay && <p style={s.dayMark}>{dayMark(m.created_at)}</p>}
              {first && mine && <p style={{ ...s.who, textAlign: "right" }}>{owner ? "원장님" : "AI"}</p>}
              <div style={{ ...s.line, justifyContent: mine ? "flex-end" : "flex-start", marginTop: first ? (mine ? 2 : 10) : 2 }}>
                {!mine && <span style={s.miniSlot}>{last && <Avatar lead={lead} size={26} />}</span>}
                {mine && last && <span style={s.time}>{localTime(m.created_at)}</span>}
                <p style={{ ...s.bubble, ...(owner ? s.bubbleOwner : mine ? s.bubbleAi : s.bubbleUser), ...(last ? (mine ? { borderBottomRightRadius: 6 } : { borderBottomLeftRadius: 6 }) : {}), ...(m.is_complaint ? s.bubbleFlag : {}) }}>{m.content}</p>
                {!mine && last && <span style={s.time}>{localTime(m.created_at)}</span>}
              </div>
              {m.is_complaint && <p style={s.flagNote}>민감 문의로 감지된 메시지</p>}
            </div>
          );
        })}
      </div>

      <form style={s.inputBar} onSubmit={send}>
        <input style={s.input} value={text} onChange={(e) => setText(e.target.value)} placeholder={`${nameOf(lead)} 님에게 답장…`} aria-label="답장 입력" maxLength={500} />
        <button type="submit" style={s.send} disabled={!text.trim()} aria-label="보내기"><Icon name="next" size={18} stroke={2.4} /></button>
      </form>
      <p style={s.foot}>임시데이터 모드라 답장은 이 화면에만 남고, 실제 손님에게는 전달되지 않아요.</p>
    </>
  );
}

function Avatar({ lead, size = 40 }) {
  const urgent = lead.status === "NEEDS_OWNER";
  return (
    <span style={{ ...s.avatar, width: size, height: size, fontSize: size * 0.39, ...(urgent ? { background: AMBER, color: "#fff" } : {}) }} aria-hidden="true">
      {lead.lead_name ? lead.lead_name.slice(0, 1) : "?"}
    </span>
  );
}

function Fact({ label, value, strong, wide }) {
  return (
    <div style={{ ...s.fact, ...(wide ? { flex: "3 1 220px" } : {}) }}>
      <dt style={s.factLabel}>{label}</dt>
      <dd style={{ ...s.factValue, ...(strong ? { color: "var(--accent)" } : {}) }}>{value}</dd>
    </div>
  );
}

const s = {
  wrap: { flex: 1, minHeight: 0, display: "flex" },

  listCol: { width: 280, flex: "none", display: "flex", flexDirection: "column", minHeight: 0, borderRight: "1px solid var(--line)" },
  listHead: { padding: "26px 20px 14px" },
  list: { flex: 1, minHeight: 0, overflowY: "auto", margin: 0, padding: "0 8px 12px", listStyle: "none", display: "flex", flexDirection: "column", gap: 2 },
  item: { width: "100%", display: "flex", alignItems: "center", gap: 11, padding: "9px 10px", border: "none", borderRadius: 12, background: "transparent", color: "var(--text)", textAlign: "left" },
  itemOn: { background: "var(--hover)" },
  itemText: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 },
  itemTop: { display: "flex", alignItems: "baseline", gap: 6 },
  itemName: { flex: 1, minWidth: 0, fontSize: 14.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  itemWhen: { flex: "none", fontSize: 11.5, color: "var(--sub)", fontVariantNumeric: "tabular-nums" },
  itemSub: { fontSize: 12.5, color: "var(--sub)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  unread: { width: 9, height: 9, flex: "none", borderRadius: "50%", background: AMBER },
  avatar: { flex: "none", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "50%", background: "var(--accent-soft)", color: "var(--accent)", fontWeight: 600 },

  chatCol: { flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" },
  chatHead: { flex: "none", display: "flex", alignItems: "center", gap: 12, padding: "14px 24px", borderBottom: "1px solid var(--line)" },
  chatName: { display: "block", fontSize: 15.5, fontWeight: 650 },
  chatSub: { display: "block", marginTop: 1, fontSize: 12.5, color: "var(--sub)" },

  urgent: { flex: "none", display: "flex", alignItems: "center", gap: 12, margin: "12px 20px 0", padding: "10px 10px 10px 16px", borderRadius: 14, background: "rgba(194,113,12,0.11)", fontSize: 14 },
  urgentSub: { display: "block", marginTop: 1, fontSize: 12.5, color: "var(--sub)" },

  facts: { flex: "none", display: "flex", flexWrap: "wrap", gap: "6px 22px", margin: "12px 20px 0", padding: "10px 16px", borderRadius: 14, background: "var(--side)" },
  fact: { flex: "1 1 110px", minWidth: 0 },
  factLabel: { fontSize: 11.5, color: "var(--sub)" },
  factValue: { margin: "1px 0 0", fontSize: 13.5, fontWeight: 550, lineHeight: 1.45 },

  bubbles: { flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", marginTop: 10, padding: "0 20px 12px" },
  dayMark: { alignSelf: "center", margin: "14px 0 2px", padding: "2px 10px", borderRadius: 999, background: "var(--hover)", fontSize: 11.5, color: "var(--sub)" },
  who: { margin: "10px 4px 0", fontSize: 11, color: "var(--sub)" },
  line: { display: "flex", alignItems: "flex-end", gap: 6 },
  miniSlot: { width: 26, flex: "none", display: "flex" },
  time: { flex: "none", marginBottom: 2, fontSize: 10.5, color: "var(--sub)", fontVariantNumeric: "tabular-nums" },
  bubble: { margin: 0, maxWidth: "68%", padding: "8px 13px", borderRadius: 19, fontSize: 14, lineHeight: 1.5, whiteSpace: "pre-wrap", wordBreak: "break-word", userSelect: "text" },
  bubbleUser: { background: "var(--hover)", color: "var(--text)" },
  bubbleAi: { background: "var(--accent-btn)", color: "#fff" },
  bubbleOwner: { background: GREEN, color: "#fff" },
  bubbleFlag: { boxShadow: `0 0 0 1.5px ${AMBER}` },
  flagNote: { margin: "4px 0 0 34px", fontSize: 11.5, fontWeight: 550, color: AMBER },

  inputBar: { flex: "none", display: "flex", gap: 8, padding: "10px 20px 0", borderTop: "1px solid var(--line)" },
  input: { flex: 1, minWidth: 0, height: 40, boxSizing: "border-box", padding: "0 16px", border: "1px solid var(--line)", borderRadius: 999, background: "var(--input)", color: "var(--text)", fontSize: 14.5, outline: "none" },
  send: { width: 40, height: 40, flex: "none", display: "flex", alignItems: "center", justifyContent: "center", border: "none", borderRadius: "50%", background: GREEN, color: "#fff" },
  foot: { flex: "none", margin: 0, padding: "6px 20px 10px", fontSize: 11.5, color: "var(--sub)", textAlign: "center" },
};
