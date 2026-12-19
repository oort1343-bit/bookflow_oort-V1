import { useState } from "react";
import Icon from "../../../shared/Icon.jsx";
import { useBookflow, resolveLead } from "../data/db.js";
import { formatDateTime, formatPhone } from "../data/time.js";
import { Thread } from "../Leads.jsx";
import { Modal, Stat, report, ui, AMBER, BLUE, GREEN } from "./ui.jsx";

// ② AI 상담 (쉬운 모드): 손님이 AI와 나눈 상담 요약. 긴급(환불·부작용 등)은 맨 위에 크게 보여요.

const LOCALE_KO = { ko: "한국어", en: "영어", ja: "일본어", zh: "중국어" };

function Contact({ lead }) {
  return (
    <p style={s.contact}>
      <span style={s.who}><Icon name="user" size={14} /> {lead.lead_name ?? "이름 미입력"}</span>
      {lead.lead_phone ? (
        <span style={{ ...s.who, color: BLUE }}><Icon name="phone" size={14} /> {formatPhone(lead.lead_phone)}</span>
      ) : (
        <span style={{ color: "var(--sub)" }}>연락처 미입력</span>
      )}
    </p>
  );
}

export default function Leads({ store, say }) {
  const { db } = useBookflow();
  const [openId, setOpenId] = useState(null);
  const leads = db.leads.filter((l) => l.store_id === store.id).sort((a, b) => b.last_message_at.localeCompare(a.last_message_at));
  const urgent = leads.filter((l) => l.status === "NEEDS_OWNER");
  const others = leads.filter((l) => l.status !== "NEEDS_OWNER");
  const opened = leads.find((l) => l.id === openId);
  const talkBtn = (l) => <button style={ui.ghost} onClick={() => setOpenId(l.id)}><Icon name="chat" size={16} /> 대화 보기 · 답장</button>;
  const alertsOf = (lead) => db.alerts.filter((a) => a.store_id === store.id && a.session_id === lead.session_id);

  return (
    <div style={ui.page}>
      <header>
        <h1 style={ui.h1}>AI 상담</h1>
        <p style={{ ...ui.sub, marginTop: 4 }}>예약 없이 상담만 하고 나간 손님도 관심 시술·연락처·질문 요약이 남아요.</p>
      </header>

      <div style={ui.stats}>
        <Stat label="전체 상담" value={leads.length} />
        <Stat label="연락처 확보" value={leads.filter((l) => l.lead_phone).length} color={BLUE} />
        <Stat label="긴급 확인" value={urgent.length} color={urgent.length ? AMBER : "var(--sub)"} />
      </div>

      {urgent.length > 0 && (
        <section style={s.urgent} role="alert">
          <h2 style={s.urgentTitle}><Icon name="alert" size={19} /> 긴급 · 원장님 확인이 필요해요 ({urgent.length}건)</h2>
          <p style={s.urgentDesc}>환불·부작용 같은 민감한 문의라 AI가 답변을 멈췄어요. 직접 연락하신 뒤 [확인 완료]를 눌러 주세요.</p>
          <ul style={s.list}>
            {urgent.map((l) => {
              const msgs = alertsOf(l);
              return (
                <li key={l.id} style={s.urgentItem}>
                  <div style={{ flex: "1 1 240px", minWidth: 0 }}>
                    {msgs.length > 0 ? msgs.map((a) => <p key={a.id} style={s.quote}>“{a.message}”</p>) : <p style={s.quote}>{l.summary ?? "컴플레인 감지"}</p>}
                    <Contact lead={l} />
                    <p style={s.when}>{formatDateTime(l.escalated_at ?? l.last_message_at)}{l.interested_treatment ? ` · ${l.interested_treatment}` : ""}</p>
                  </div>
                  {talkBtn(l)}
                  <button style={ui.primary} onClick={() => report(resolveLead(l.id), say, "확인 완료로 처리했어요.")}>
                    <Icon name="done" size={16} stroke={2.4} /> 확인 완료
                  </button>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {leads.length === 0 ? (
        <div style={ui.empty}>
          <b style={ui.emptyTitle}>아직 상담이 없어요</b>
          손님 예약창의 [24시간 AI 시술/가격 문의]로 들어온 상담이 여기에 쌓여요.
        </div>
      ) : (
        <ul style={{ ...s.list, ...ui.grid2 }}>
          {others.map((l) => (
            <li key={l.id} style={{ ...s.item, opacity: l.status === "RESOLVED" ? 0.7 : 1 }}>
              <div style={s.itemTop}>
                <b style={s.treat}><Icon name="sparkle" size={16} /> {l.interested_treatment ?? "관심 시술 미정"}</b>
                {l.status === "RESOLVED" ? (
                  <span style={{ ...ui.badge, color: GREEN, background: "rgba(22,163,74,0.13)" }}>처리 완료</span>
                ) : (
                  <span style={s.when}>{formatDateTime(l.last_message_at)}</span>
                )}
              </div>
              <Contact lead={l} />
              {l.summary && <p style={s.summary}>{l.summary}</p>}
              <p style={s.when}>메시지 {l.message_count}개 · {LOCALE_KO[l.locale]}</p>
              <div style={{ marginTop: 10 }}>{talkBtn(l)}</div>
            </li>
          ))}
        </ul>
      )}

      {opened && (
        <Modal title={`${opened.lead_name ?? "이름 없는 손님"} 님과의 대화`} desc="회색은 손님, 보라색은 AI, 초록색은 원장님이 보낸 답장이에요." onClose={() => setOpenId(null)} width={560}>
          <div style={s.thread}><Thread store={store} lead={opened} say={say} /></div>
        </Modal>
      )}
    </div>
  );
}

const s = {
  thread: { height: 420, display: "flex", flexDirection: "column", margin: "0 -22px -22px", borderTop: "1px solid var(--line)" },
  list: { margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 8 },
  urgent: { padding: 16, borderRadius: 18, border: `2px solid ${AMBER}`, background: "rgba(217,119,6,0.1)" },
  urgentTitle: { margin: 0, display: "flex", alignItems: "center", gap: 8, fontSize: 16, fontWeight: 800, color: AMBER },
  urgentDesc: { margin: "4px 0 12px", fontSize: 13, lineHeight: 1.5 },
  urgentItem: { display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", padding: 14, borderRadius: 14, background: "var(--win)", border: "1px solid var(--line)" },
  quote: { margin: 0, fontSize: 15, fontWeight: 700, lineHeight: 1.5 },
  contact: { margin: "8px 0 0", display: "flex", alignItems: "center", gap: "4px 14px", flexWrap: "wrap", fontSize: 13.5 },
  who: { display: "inline-flex", alignItems: "center", gap: 5, fontWeight: 700 },
  when: { margin: "6px 0 0", fontSize: 12, color: "var(--sub)" },
  item: { display: "flex", flexDirection: "column", padding: 16, borderRadius: 16, background: "var(--side)", },
  itemTop: { display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 },
  treat: { display: "inline-flex", alignItems: "center", gap: 6, fontSize: 15, color: "var(--text)" },
  summary: { margin: "10px 0 0", padding: "9px 12px", borderRadius: 12, background: "var(--hover)", fontSize: 13.5, lineHeight: 1.55 },
};
