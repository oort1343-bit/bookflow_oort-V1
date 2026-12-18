import { useEffect, useState } from "react";
import Icon from "../../shared/Icon.jsx";
import { STATUS_LABEL } from "./data/rules.js";
import "./bookflow.css";

// 🧩 예약 관리 앱 화면들이 같이 쓰는 부품과 모양(스타일)
// 색은 Oort 테마(src/theme.css)의 변수를 그대로 써요. 여기서는 상태를 알려주는 색 세 가지만 따로 둬요.

export const GREEN = "#1f9d55"; // 완료·정상
export const AMBER = "#c2710c"; // 주의·긴급
export const GRAY = "#8b8f99"; // 끝난 것·꺼진 것

// 구독 상태 배지 색
const STATUS_COLOR = { ACTIVE: GREEN, TRIAL: "var(--accent)", PENDING_PAYMENT: AMBER, GRACE_PERIOD: AMBER, EXPIRED: GRAY };

export function ddayText(access) {
  if (access.days_left > 0) return `D-${access.days_left}`;
  if (access.days_left === 0) return "D-DAY";
  return `만료 ${-access.days_left}일 지남`;
}

// 작은 점 + 글자 (상태 표시)
export function StatusBadge({ access, withDday = true }) {
  const showDday = withDday && access.status !== "GRACE_PERIOD" && access.status !== "EXPIRED";
  return (
    <span style={ui.status}>
      <span style={{ ...ui.statusDot, background: STATUS_COLOR[access.status] }} />
      {STATUS_LABEL[access.status]}
      {showDday && <span style={{ color: "var(--sub)" }}>{ddayText(access)}</span>}
    </span>
  );
}

// 화면 맨 위 큰 제목 줄. right = 오른쪽 버튼들, onBack = 뒤로 가기가 있으면
export function Header({ title, sub, right, onBack, backLabel }) {
  return (
    <header style={ui.header}>
      <div style={{ minWidth: 0, marginRight: "auto" }}>
        {onBack && (
          <button style={ui.back} onClick={onBack}>
            <Icon name="back" size={16} stroke={2.2} /> {backLabel}
          </button>
        )}
        <h1 style={ui.h1}>{title}</h1>
        {sub && <p style={{ ...ui.sub, marginTop: 4 }}>{sub}</p>}
      </div>
      {right}
    </header>
  );
}

// 묶음: 회색 작은 제목 + 둥근 상자 + 아래 설명 (아이폰 설정 방식)
export function Group({ title, footer, children, style }) {
  return (
    <section style={{ ...ui.group, ...style }}>
      {title && <h2 style={ui.groupTitle}>{title}</h2>}
      <div style={ui.groupBox}>{children}</div>
      {footer && <p style={ui.groupFooter}>{footer}</p>}
    </section>
  );
}

// 묶음 안의 한 줄. onClick 이 있으면 누를 수 있는 줄(오른쪽에 > 표시)
export function Row({ label, sub, value, right, onClick, first, danger }) {
  const inner = (
    <>
      <span style={{ flex: 1, minWidth: 0 }}>
        <span style={{ ...ui.rowLabel, color: danger ? "var(--danger)" : "var(--text)" }}>{label}</span>
        {sub && <span style={ui.rowSub}>{sub}</span>}
      </span>
      {value != null && <span style={ui.rowValue}>{value}</span>}
      {right}
      {onClick && <span style={{ color: "var(--sub)", opacity: 0.6, display: "flex" }}><Icon name="next" size={15} stroke={2.2} /></span>}
    </>
  );
  const style = { ...ui.row, ...(first ? {} : ui.rowLine) };
  return onClick ? (
    <button className="bf-row" style={{ ...style, ...ui.rowBtn }} onClick={onClick}>{inner}</button>
  ) : (
    <div style={style}>{inner}</div>
  );
}

// 숫자 요약 한 줄: [{ label, value, color }]
export function Summary({ items }) {
  return (
    <div style={ui.summary}>
      {items.map((it, i) => (
        <div key={it.label} style={{ ...ui.summaryItem, ...(i ? ui.summaryLine : {}) }}>
          <b style={{ ...ui.summaryNum, color: it.color || "var(--text)" }}>{it.value}</b>
          <span style={ui.summaryLabel}>{it.label}</span>
        </div>
      ))}
    </div>
  );
}

// 여러 개 중 하나 고르기 (아이폰의 세그먼트 버튼). options: [{ key, label, color? }]
export function Segmented({ options, value, onChange, label, size = "md" }) {
  return (
    <div role="radiogroup" aria-label={label} style={ui.seg}>
      {options.map((o) => {
        const on = o.key === value;
        return (
          <button
            key={o.key}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => onChange(o.key)}
            style={{ ...ui.segBtn, ...(size === "lg" ? ui.segBtnLg : {}), ...(on ? { ...ui.segOn, ...(o.color ? { background: o.color, color: "#fff" } : {}) } : {}) }}
          >
            {o.label}
          </button>
        );
      })}
    </div>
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
    <button type="button" role="switch" aria-checked={on} aria-label={label} disabled={disabled} onClick={() => onChange(!on)} style={{ ...ui.toggle, background: on ? GREEN : "var(--line)" }}>
      <span style={{ ...ui.knob, transform: on ? "translateX(20px)" : "none" }} />
    </button>
  );
}

// 가운데 뜨는 창 (바깥을 누르거나 Esc 로 닫기)
export function Modal({ title, desc, onClose, children, width = 480 }) {
  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);
  return (
    <div className="bf-fade" style={ui.modalBg} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="bf-pop" style={{ ...ui.modal, width: `min(${width}px, 94%)` }} role="dialog" aria-label={title}>
        <div style={ui.modalHead}>
          <h3 style={ui.h2}>{title}</h3>
          <button type="button" style={ui.closeBtn} onClick={onClose} aria-label="닫기"><Icon name="close" size={14} stroke={2.4} /></button>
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
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);
  const say = (text, good = true) => setToast({ text, good, at: Date.now() });
  const node = toast ? (
    <div key={toast.at} className="bf-toast" role="status" style={ui.toast}>
      <span style={{ ...ui.toastDot, background: toast.good ? GREEN : "#e5484d" }} />
      {toast.text}
    </div>
  ) : null;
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
  page: { flex: 1, minHeight: 0, overflowY: "auto", boxSizing: "border-box", padding: "26px 32px 36px", display: "flex", flexDirection: "column", gap: 22 },
  narrow: { width: "100%", maxWidth: 620, margin: "0 auto", display: "flex", flexDirection: "column", gap: 22 },
  header: { display: "flex", alignItems: "flex-end", gap: 10, flexWrap: "wrap" },
  h1: { margin: 0, fontSize: 26, fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1.2 },
  h2: { margin: 0, fontSize: 17, fontWeight: 650, letterSpacing: "-0.02em" },
  sub: { margin: 0, fontSize: 13.5, lineHeight: 1.5, color: "var(--sub)" },
  row2: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" },
  back: { display: "inline-flex", alignItems: "center", gap: 2, margin: "0 0 6px -4px", padding: "2px 6px 2px 0", border: "none", background: "transparent", color: "var(--accent)", fontSize: 14, fontWeight: 500 },

  status: { display: "inline-flex", alignItems: "center", gap: 6, fontSize: 12.5, fontWeight: 600, whiteSpace: "nowrap" },
  statusDot: { width: 7, height: 7, borderRadius: "50%" },
  tag: { flex: "none", display: "inline-flex", alignItems: "center", padding: "2px 8px", borderRadius: 6, background: "var(--hover)", color: "var(--sub)", fontSize: 11.5, fontWeight: 600, whiteSpace: "nowrap" },

  group: { display: "flex", flexDirection: "column" },
  groupTitle: { margin: "0 0 7px 14px", fontSize: 12.5, fontWeight: 600, color: "var(--sub)" },
  groupBox: { borderRadius: 14, background: "var(--side)", overflow: "hidden" },
  groupFooter: { margin: "7px 14px 0", fontSize: 12.5, lineHeight: 1.5, color: "var(--sub)" },
  pad: { padding: 16 },
  row: { boxSizing: "border-box", width: "100%", minHeight: 50, display: "flex", alignItems: "center", gap: 10, padding: "9px 14px 9px 16px", color: "var(--text)", textAlign: "left" },
  rowLine: { boxShadow: "inset 0 1px 0 var(--line)" },
  rowBtn: { border: "none", background: "transparent", fontSize: "inherit" },
  rowLabel: { display: "block", fontSize: 14.5, fontWeight: 500 },
  rowSub: { display: "block", marginTop: 2, fontSize: 12.5, lineHeight: 1.45, color: "var(--sub)" },
  rowValue: { flex: "none", maxWidth: "55%", fontSize: 14, color: "var(--sub)", textAlign: "right", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },

  summary: { display: "flex", borderRadius: 14, background: "var(--side)" },
  summaryItem: { flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 1, padding: "12px 6px" },
  summaryLine: { boxShadow: "inset 1px 0 0 var(--line)" },
  summaryNum: { fontSize: 22, fontWeight: 650, letterSpacing: "-0.02em", fontVariantNumeric: "tabular-nums" },
  summaryLabel: { fontSize: 12, color: "var(--sub)" },

  seg: { display: "inline-flex", padding: 2, borderRadius: 10, background: "var(--hover)" },
  segBtn: { height: 30, padding: "0 12px", border: "none", borderRadius: 8, background: "transparent", color: "var(--sub)", fontSize: 13, fontWeight: 550, whiteSpace: "nowrap" },
  segBtnLg: { height: 36, padding: "0 14px", fontSize: 13.5 },
  segOn: { background: "var(--win)", color: "var(--text)", fontWeight: 650, boxShadow: "0 1px 3px rgba(0,0,0,0.14)" },

  field: { display: "flex", flexDirection: "column", gap: 6, minWidth: 0 },
  label: { fontSize: 12.5, fontWeight: 600, color: "var(--sub)" },
  input: { boxSizing: "border-box", width: "100%", height: 40, padding: "0 12px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--input)", color: "var(--text)", fontSize: 14.5, outline: "none" },

  primary: { height: 40, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "0 18px", border: "none", borderRadius: 11, background: "var(--accent-btn)", color: "#fff", fontSize: 14.5, fontWeight: 600 },
  tinted: { height: 36, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "0 14px", border: "none", borderRadius: 10, background: "var(--accent-soft)", color: "var(--accent)", fontSize: 13.5, fontWeight: 600 },
  plain: { height: 36, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "0 12px", border: "none", borderRadius: 10, background: "var(--hover)", color: "var(--text)", fontSize: 13.5, fontWeight: 550 },
  textBtn: { display: "inline-flex", alignItems: "center", gap: 4, padding: "4px 2px", border: "none", background: "transparent", color: "var(--accent)", fontSize: 14, fontWeight: 500 },
  round: { width: 34, height: 34, flex: "none", display: "flex", alignItems: "center", justifyContent: "center", border: "none", borderRadius: "50%", background: "var(--hover)", color: "var(--text)" },
  closeBtn: { width: 28, height: 28, flex: "none", display: "flex", alignItems: "center", justifyContent: "center", border: "none", borderRadius: "50%", background: "var(--hover)", color: "var(--sub)" },
  danger: { color: "var(--danger)" },

  toggle: { position: "relative", flex: "none", width: 46, height: 26, padding: 0, border: "none", borderRadius: 999 },
  knob: { position: "absolute", top: 2, left: 2, width: 22, height: 22, borderRadius: "50%", background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,0.28)", transition: "transform .28s cubic-bezier(0.34, 1.4, 0.64, 1)" },

  empty: { padding: "56px 20px", textAlign: "center", color: "var(--sub)", fontSize: 14, lineHeight: 1.6 },
  emptyTitle: { display: "block", marginBottom: 4, fontSize: 17, fontWeight: 650, color: "var(--text)" },

  note: { margin: 0, display: "flex", alignItems: "center", gap: 10, padding: "11px 14px", borderRadius: 12, background: "var(--side)", fontSize: 13.5, lineHeight: 1.5 },
  err: { margin: 0, fontSize: 13, fontWeight: 500, color: "var(--danger)" },

  modalBg: { position: "absolute", inset: 0, zIndex: 20, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(10,12,30,0.28)", backdropFilter: "blur(8px)" },
  modal: { maxHeight: "92%", overflowY: "auto", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 14, padding: 22, borderRadius: 20, background: "var(--win)", boxShadow: "0 0 0 1px var(--line), 0 24px 60px rgba(0,0,0,0.28)" },
  modalHead: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 },
  modalBtns: { display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 2 },

  toast: { position: "absolute", left: "50%", bottom: 20, zIndex: 30, display: "flex", alignItems: "center", gap: 8, padding: "10px 16px", borderRadius: 999, background: "rgba(28,29,36,0.92)", backdropFilter: "blur(12px)", color: "#fff", fontSize: 13.5, fontWeight: 500, boxShadow: "0 8px 24px rgba(0,0,0,0.22)", maxWidth: "80%", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  toastDot: { width: 7, height: 7, flex: "none", borderRadius: "50%" },
};
