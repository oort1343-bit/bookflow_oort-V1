import { useEffect, useRef, useState } from "react";
import { useBookflow, resolveLead, chatLogsOf } from "./data/db.js";
import { formatDateTime, formatPhone, localDate, localTime } from "./data/time.js";
import { Header, report, ui, AMBER, GREEN } from "./ui.jsx";

// ② AI 상담: 왼쪽은 대화 목록, 오른쪽은 대화 내용(말풍선)과 손님 정보
// 긴급(환불·부작용 등)은 목록 맨 위에 오고, 대화 위에 [확인 완료] 줄이 떠요.

const LOCALE_KO = { ko: "한국어", en: "영어", ja: "일본어", zh: "중국어" };

// 목록에 쓰는 짧은 시각: 오늘이면 "14:30", 아니면 "12월 17일"
function shortWhen(iso) {
  if (localDate(iso) === localDate()) return localTime(iso);
  const [, m, d] = localDate(iso).split("-").map(Number);
  return `${m}월 ${d}일`;
}
const nameOf = (l) => l.lead_name ?? "이름 없는 손님";

export default function Leads({ store, say }) {
  const { db } = useBookflow();
  const leads = db.leads
    .filter((l) => l.store_id === store.id)
    .sort((a, b) => (a.status === "NEEDS_OWNER" ? 0 : 1) - (b.status === "NEEDS_OWNER" ? 0 : 1) || b.last_message_at.localeCompare(a.last_message_at));
  const [pickedId, setPickedId] = useState(null);
  const lead = leads.find((l) => l.id === pickedId) ?? leads[0];
  const logs = lead ? chatLogsOf(db, store.id, lead.session_id) : [];
  const urgentCount = leads.filter((l) => l.status === "NEEDS_OWNER").length;
  const end = useRef(null);

  // 대화를 바꾸거나 새 메시지가 오면 맨 아래로
  useEffect(() => {
    if (end.current) end.current.scrollTop = end.current.scrollHeight;
  }, [lead?.id, logs.length]);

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

  const urgent = lead.status === "NEEDS_OWNER";

  return (
    <div style={s.wrap}>
      {/* 왼쪽: 대화 목록 */}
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
            return (
              <li key={l.id}>
                <button className="bf-row" style={{ ...s.item, ...(on ? s.itemOn : {}) }} onClick={() => setPickedId(l.id)} aria-current={on ? "true" : undefined}>
                  <Avatar lead={l} />
                  <span style={s.itemText}>
                    <span style={s.itemTop}>
                      <b style={s.itemName}>{nameOf(l)}</b>
                      <span style={s.itemWhen}>{shortWhen(l.last_message_at)}</span>
                    </span>
                    <span style={s.itemSub}>
                      {l.status === "NEEDS_OWNER" && <span style={{ color: AMBER, fontWeight: 600 }}>긴급 · </span>}
                      {l.summary ?? l.interested_treatment ?? "대화 중"}
                    </span>
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      </aside>

      {/* 오른쪽: 대화 내용 */}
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

        {urgent && (
          <div className="bf-rise" role="alert" style={s.urgent}>
            <span style={{ flex: 1 }}>
              <b style={{ fontWeight: 650 }}>원장님 확인이 필요해요</b>
              <span style={s.urgentSub}>민감한 문의라 AI가 답변을 멈췄어요. 직접 연락한 뒤 눌러 주세요.</span>
            </span>
            <button style={{ ...ui.primary, height: 36, background: AMBER }} onClick={() => report(resolveLead(lead.id), say, "확인 완료로 처리했어요.")}>확인 완료</button>
          </div>
        )}

        <dl style={s.facts}>
          <Fact label="관심 시술" value={lead.interested_treatment ?? "미정"} />
          <Fact label="연락처" value={lead.lead_phone ? formatPhone(lead.lead_phone) : "미입력"} strong={!!lead.lead_phone} />
          <Fact label="요약" value={lead.summary ?? "—"} wide />
        </dl>

        <div ref={end} style={s.bubbles}>
          {logs.length === 0 ? (
            <p style={{ ...ui.sub, textAlign: "center", marginTop: 30 }}>대화 내용이 저장되지 않은 상담이에요.</p>
          ) : (
            logs.map((m, i) => {
              const mine = m.role === "assistant"; // AI(매장 쪽)는 오른쪽, 손님은 왼쪽
              const prev = logs[i - 1];
              const newDay = !prev || localDate(prev.created_at) !== localDate(m.created_at);
              return (
                <div key={m.id} style={{ display: "contents" }}>
                  {newDay && <p style={s.dayMark}>{formatDateTime(m.created_at)}</p>}
                  <div style={{ ...s.line, justifyContent: mine ? "flex-end" : "flex-start", marginTop: prev && prev.role === m.role ? 2 : 10 }}>
                    <p style={{ ...s.bubble, ...(mine ? s.bubbleAi : s.bubbleUser), ...(m.is_complaint ? s.bubbleFlag : {}) }}>{m.content}</p>
                  </div>
                  {m.is_complaint && <p style={s.flagNote}>민감 문의로 감지된 메시지</p>}
                </div>
              );
            })
          )}
        </div>

        <p style={s.foot}>보라색 말풍선은 AI가 보낸 답이에요 · 메시지 {lead.message_count}개</p>
      </section>
    </div>
  );
}

function Avatar({ lead }) {
  const urgent = lead.status === "NEEDS_OWNER";
  return (
    <span style={{ ...s.avatar, ...(urgent ? { background: AMBER, color: "#fff" } : {}) }} aria-hidden="true">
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
  itemName: { flex: 1, minWidth: 0, fontSize: 14.5, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  itemWhen: { flex: "none", fontSize: 11.5, color: "var(--sub)", fontVariantNumeric: "tabular-nums" },
  itemSub: { fontSize: 12.5, color: "var(--sub)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  avatar: { width: 40, height: 40, flex: "none", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "50%", background: "var(--accent-soft)", color: "var(--accent)", fontSize: 15.5, fontWeight: 600 },

  chatCol: { flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" },
  chatHead: { flex: "none", display: "flex", alignItems: "center", gap: 12, padding: "16px 24px", borderBottom: "1px solid var(--line)" },
  chatName: { display: "block", fontSize: 15.5, fontWeight: 650 },
  chatSub: { display: "block", marginTop: 1, fontSize: 12.5, color: "var(--sub)" },

  urgent: { flex: "none", display: "flex", alignItems: "center", gap: 12, margin: "12px 24px 0", padding: "10px 10px 10px 16px", borderRadius: 14, background: "rgba(194,113,12,0.11)", fontSize: 14 },
  urgentSub: { display: "block", marginTop: 1, fontSize: 12.5, color: "var(--sub)" },

  facts: { flex: "none", display: "flex", flexWrap: "wrap", gap: "8px 22px", margin: "12px 24px 0", padding: "12px 16px", borderRadius: 14, background: "var(--side)" },
  fact: { flex: "1 1 110px", minWidth: 0 },
  factLabel: { fontSize: 11.5, color: "var(--sub)" },
  factValue: { margin: "2px 0 0", fontSize: 13.5, fontWeight: 550, lineHeight: 1.45 },

  bubbles: { flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", marginTop: 12, padding: "4px 24px 16px", borderTop: "1px solid var(--line)" },
  dayMark: { margin: "12px 0 2px", fontSize: 11.5, color: "var(--sub)", textAlign: "center" },
  line: { display: "flex", flex: "none" },
  bubble: { margin: 0, maxWidth: "72%", padding: "9px 13px", borderRadius: 19, fontSize: 14, lineHeight: 1.5, whiteSpace: "pre-wrap", wordBreak: "break-word", userSelect: "text" },
  bubbleUser: { background: "var(--hover)", color: "var(--text)", borderBottomLeftRadius: 6 },
  bubbleAi: { background: "var(--accent-btn)", color: "#fff", borderBottomRightRadius: 6 },
  bubbleFlag: { boxShadow: `0 0 0 1.5px ${AMBER}` },
  flagNote: { margin: "4px 4px 0", fontSize: 11.5, fontWeight: 550, color: AMBER },
  foot: { flex: "none", margin: 0, padding: "9px 24px 12px", borderTop: "1px solid var(--line)", fontSize: 12, color: "var(--sub)", textAlign: "center" },
};
