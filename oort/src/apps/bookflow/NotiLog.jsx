import { useState } from "react";
import { useBookflow, notificationsOf } from "./data/db.js";
import { formatDateTime, formatPhone } from "./data/time.js";
import { Group, Modal, Row, ui, AMBER, GREEN } from "./ui.jsx";

// 🔔 알림톡 발송 기록 (예약 화면 아래에 있어요. 오르트 · 쉬운 모드가 같이 써요)
// 줄을 누르면 손님에게 나간 문구가 보여요.

const NOTI_KIND = {
  CONFIRMED: "예약 확정 안내",
  REMIND_D1: "방문 하루 전 리마인드",
  REMIND_2H: "방문 2시간 전 리마인드",
  AFTERCARE_D1: "사후관리 D+1",
  AFTERCARE_D3: "사후관리 D+3",
  AFTERCARE_D7: "사후관리 D+7",
};

export default function NotiLog({ store, title = "알림톡 발송 기록" }) {
  const { db } = useBookflow();
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState(null);
  const notis = notificationsOf(db, store.id);

  return (
    <>
      <Group title={title} footer="지금은 실제로 보내지 않고 보낸 것으로 기록만 남겨요. 줄을 누르면 보낸 내용이 보여요.">
        {notis.length === 0 ? (
          <p style={{ ...ui.sub, ...ui.pad }}>아직 보낸 알림톡이 없어요.</p>
        ) : (
          <>
            {notis.slice(0, all ? 60 : 3).map((n, i) => (
              <Row
                key={n.id}
                first={i === 0}
                label={NOTI_KIND[n.kind] ?? n.kind}
                sub={`${formatPhone(n.to_phone) || "번호 없음"} · ${formatDateTime(n.created_at)}`}
                right={<span style={{ flex: "none", fontSize: 13, fontWeight: 550, color: n.status === "SENT" ? GREEN : AMBER }}>{n.status === "SENT" ? "발송" : "건너뜀"}</span>}
                onClick={() => setOpen(n)}
              />
            ))}
            {notis.length > 3 && (
              <button className="bf-row" style={{ ...ui.row, ...ui.rowBtn, ...ui.rowLine, justifyContent: "center", color: "var(--sub)", fontSize: 13.5, fontWeight: 500 }} onClick={() => setAll(!all)} aria-expanded={all}>
                {all ? "접기" : `전체 ${notis.length}건 보기`}
              </button>
            )}
          </>
        )}
      </Group>
      {open && (
        <Modal title={NOTI_KIND[open.kind] ?? open.kind} desc={`${formatPhone(open.to_phone) || "번호 없음"} · ${formatDateTime(open.created_at)}${open.error ? ` · ${open.error}` : ""}`} onClose={() => setOpen(null)} width={400}>
          <p style={talk}>{open.content}</p>
        </Modal>
      )}
    </>
  );
}

const talk = { margin: 0, padding: "12px 14px", borderRadius: 16, borderBottomLeftRadius: 6, background: "#fee500", color: "#191600", fontSize: 13.5, lineHeight: 1.6, whiteSpace: "pre-wrap", userSelect: "text" };
