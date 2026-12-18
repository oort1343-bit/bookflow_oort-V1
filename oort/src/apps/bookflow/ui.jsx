import { useEffect, useState } from "react";
import Icon from "../../shared/Icon.jsx";
import { STATUS_LABEL } from "./data/rules.js";

// 🧩 예약 관리 앱 화면들이 같이 쓰는 작은 부품과 모양(스타일)

export const BLUE = "#2563eb";
export const GREEN = "#16a34a";
export const GRAY = "#6b7280";
export const AMBER = "#d97706";

// 구독 상태 배지 색
const STATUS_TONE = {
  ACTIVE: { color: GREEN, bg: "rgba(22,163,74,0.13)" },
  TRIAL: { color: BLUE, bg: "rgba(37,99,235,0.12)" },
  PENDING_PAYMENT: { color: AMBER, bg: "rgba(217,119,6,0.14)" },
  GRACE_PERIOD: { color: AMBER, bg: "rgba(217,119,6,0.14)" },
  EXPIRED: { color: GRAY, bg: "rgba(107,114,128,0.16)" },
};

export function ddayText(access) {
  if (access.days_left > 0) return `D-${access.days_left}`;
  if (access.days_left === 0) return "D-DAY";
  return `만료 ${-access.days_left}일 지남`;
}

export function StatusBadge({ access, withDday = true }) {
  const tone = STATUS_TONE[access.status];
  const showDday = withDday && access.status !== "GRACE_PERIOD" && access.status !== "EXPIRED";
  return (
    <span style={{ ...ui.badge, color: tone.color, background: tone.bg }}>
      {STATUS_LABEL[access.status]}
      {showDday && ` · ${ddayText(access)}`}
    </span>
  );
}

// 숫자 하나를 크게 보여주는 칸
export function Stat({ label, value, color = "var(--text)" }) {
  return (
    <div style={ui.stat}>
      <b style={{ ...ui.statNum, color }}>{value}</b>
      <span style={ui.statLabel}>{label}</span>
    </div>
  );
}

// 제목이 있는 카드
export function Card({ icon, title, desc, children, style }) {
  return (
    <section style={{ ...ui.card, ...style }}>
      <h3 style={ui.cardTitle}>
        {icon && <span style={ui.cardIcon}><Icon name={icon} size={18} /></span>}
        {title}
      </h3>
      {desc && <p style={ui.cardDesc}>{desc}</p>}
      <div style={{ marginTop: 12 }}>{children}</div>
    </section>
  );
}

export function Field({ label, children, style }) {
  return (
    <label style={{ ...ui.field, ...style }}>
      <span style={ui.label}>{label}</span>
      {children}
    </label>
  );
}

// 켜고 끄는 스위치
export function Toggle({ on, onChange, label, disabled }) {
  return (
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} style={{ ...ui.toggle, background: on ? BLUE : "var(--hover)" }}>
      <span style={{ ...ui.knob, left: on ? 22 : 2 }} />
    </button>
  );
}

// 가운데 뜨는 창 (바깥을 누르거나 Esc 로 닫기)
export function Modal({ title, desc, onClose, children, width = 520 }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div style={ui.modalBg} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div style={{ ...ui.modal, width: `min(${width}px, 94%)` }} role="dialog" aria-label={title}>
        <div style={ui.modalHead}>
          <h3 style={ui.h2}>{title}</h3>
          <button type="button" style={ui.iconBtn} onClick={onClose} aria-label="닫기"><Icon name="close" size={16} /></button>
        </div>
        {desc && <p style={ui.sub}>{desc}</p>}
        {children}
      </div>
    </div>
  );
}

// 잠깐 떴다 사라지는 안내. 쓰는 법: const [toast, say] = useToast();  say("저장했어요")  /  say("오류", false)
export function useToast() {
  const [toast, setToast] = useState(null);
  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);
  const say = (text, good = true) => setToast({ text, good, at: Date.now() });
  const node = toast ? <div role="status" style={{ ...ui.toast, background: toast.good ? "#111827" : "#b91c1c" }}>{toast.text}</div> : null;
  return [node, say];
}

// 함수 결과({ ok, error })를 받아서 안내를 띄워요. 성공하면 true
export function report(res, say, okText) {
  if (res.ok) {
    if (okText) say(okText);
    return true;
  }
  say(res.error, false);
  return false;
}

export const ui = {
  page: { flex: 1, minHeight: 0, overflowY: "auto", boxSizing: "border-box", padding: "22px 26px 30px", display: "flex", flexDirection: "column", gap: 16 },
  h1: { margin: 0, fontSize: 22, fontWeight: 800, letterSpacing: -0.3 },
  h2: { margin: 0, fontSize: 17, fontWeight: 800 },
  sub: { margin: 0, fontSize: 13, lineHeight: 1.5, color: "var(--sub)" },
  row: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" },
  grid2: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))", gap: 14, alignItems: "start" },

  badge: { flex: "none", display: "inline-flex", alignItems: "center", padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700, whiteSpace: "nowrap" },

  stats: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(96px, 1fr))", gap: 8 },
  stat: { display: "flex", flexDirection: "column", alignItems: "center", gap: 2, padding: "12px 8px", borderRadius: 16, background: "var(--side)", border: "1px solid var(--line)" },
  statNum: { fontSize: 24, fontWeight: 800, fontVariantNumeric: "tabular-nums" },
  statLabel: { fontSize: 12, fontWeight: 600, color: "var(--sub)" },

  card: { boxSizing: "border-box", padding: 18, borderRadius: 18, background: "var(--side)", border: "1px solid var(--line)" },
  cardTitle: { margin: 0, display: "flex", alignItems: "center", gap: 8, fontSize: 16, fontWeight: 800 },
  cardIcon: { color: "var(--accent)", display: "flex" },
  cardDesc: { margin: "4px 0 0", fontSize: 13, lineHeight: 1.5, color: "var(--sub)" },

  field: { display: "flex", flexDirection: "column", gap: 5, minWidth: 0 },
  label: { fontSize: 12, fontWeight: 700, color: "var(--sub)" },
  input: { boxSizing: "border-box", width: "100%", height: 40, padding: "0 12px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--input)", color: "var(--text)", fontSize: 14, outline: "none" },

  primary: { height: 42, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "0 18px", border: "none", borderRadius: 12, background: "var(--accent-btn)", color: "#fff", fontSize: 14, fontWeight: 700 },
  ghost: { height: 38, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "0 14px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--input)", color: "var(--text)", fontSize: 13, fontWeight: 600 },
  iconBtn: { width: 34, height: 34, flex: "none", display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid var(--line)", borderRadius: 10, background: "var(--input)", color: "var(--sub)" },
  danger: { color: "var(--danger)" },

  toggle: { position: "relative", flex: "none", width: 46, height: 26, padding: 0, border: "1px solid var(--line)", borderRadius: 999, transition: "background .15s" },
  knob: { position: "absolute", top: 2, width: 20, height: 20, borderRadius: "50%", background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,0.3)", transition: "left .15s" },

  empty: { padding: "36px 20px", borderRadius: 18, border: "1px dashed var(--line)", textAlign: "center", color: "var(--sub)", fontSize: 14, lineHeight: 1.6 },
  emptyTitle: { display: "block", marginBottom: 4, fontSize: 16, fontWeight: 800, color: "var(--text)" },

  note: { display: "flex", alignItems: "center", gap: 10, padding: "12px 14px", borderRadius: 14, background: "var(--hover)", fontSize: 13, lineHeight: 1.5 },
  err: { margin: 0, fontSize: 13, fontWeight: 600, color: "var(--danger)" },

  modalBg: { position: "absolute", inset: 0, zIndex: 20, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(10,12,30,0.38)", backdropFilter: "blur(3px)" },
  modal: { maxHeight: "92%", overflowY: "auto", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 12, padding: 22, borderRadius: 20, background: "var(--win)", border: "1px solid var(--line)", boxShadow: "0 24px 60px rgba(0,0,0,0.3)" },
  modalHead: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 },
  modalBtns: { display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 },

  toast: { position: "absolute", left: "50%", bottom: 18, transform: "translateX(-50%)", zIndex: 30, padding: "10px 16px", borderRadius: 12, color: "#fff", fontSize: 13, fontWeight: 600, boxShadow: "0 8px 24px rgba(0,0,0,0.25)", maxWidth: "80%" },
};
