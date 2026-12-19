import Icon from "../../../shared/Icon.jsx";
import { ui as base } from "../ui.jsx";

// 🧩 쉬운 모드 화면들이 쓰는 부품
// 오르트 화면의 부품(../ui.jsx)을 그대로 쓰고, 쉬운 모드에만 필요한 것(설명이 붙은 카드, 큰 숫자 칸)을 더했어요.
// 색·글씨·둥글기는 Oort 테마를 그대로 따라요.

export * from "../ui.jsx";
export const BLUE = "var(--accent)";

// 숫자 한 칸
export function Stat({ label, value, color = "var(--text)" }) {
  return (
    <div style={ui.stat}>
      <b style={{ ...ui.statNum, color }}>{value}</b>
      <span style={ui.statLabel}>{label}</span>
    </div>
  );
}

// 아이콘 + 제목 + 설명이 붙은 카드
export function Card({ icon, title, desc, children, style }) {
  return (
    <section style={{ ...ui.card, ...style }}>
      <h3 style={ui.cardTitle}>
        {icon && <span style={ui.cardIcon}><Icon name={icon} size={19} /></span>}
        {title}
      </h3>
      {desc && <p style={ui.cardDesc}>{desc}</p>}
      <div style={{ marginTop: 14 }}>{children}</div>
    </section>
  );
}

export const ui = {
  ...base,
  page: { ...base.page, gap: 18 },
  grid2: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 14, alignItems: "start" },
  badge: { flex: "none", display: "inline-flex", alignItems: "center", padding: "3px 10px", borderRadius: 999, fontSize: 12.5, fontWeight: 650, whiteSpace: "nowrap" },

  stats: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(96px, 1fr))", gap: 8 },
  stat: { display: "flex", flexDirection: "column", alignItems: "center", gap: 2, padding: "14px 8px", borderRadius: 16, background: "var(--side)" },
  statNum: { fontSize: 26, fontWeight: 700, fontVariantNumeric: "tabular-nums" },
  statLabel: { fontSize: 13, fontWeight: 550, color: "var(--sub)" },

  card: { boxSizing: "border-box", minWidth: 0, padding: 20, borderRadius: 18, background: "var(--win)", boxShadow: "inset 0 0 0 1px var(--line)" },
  cardTitle: { margin: 0, display: "flex", alignItems: "center", gap: 8, fontSize: 17, fontWeight: 700 },
  cardIcon: { color: "var(--accent)", display: "flex" },
  cardDesc: { margin: "5px 0 0", fontSize: 13.5, lineHeight: 1.55, color: "var(--sub)" },

  ghost: { height: 42, display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "0 16px", border: "none", borderRadius: 11, background: "var(--hover)", color: "var(--text)", fontSize: 14, fontWeight: 600 },
  iconBtn: { width: 42, height: 42, flex: "none", display: "flex", alignItems: "center", justifyContent: "center", border: "none", borderRadius: 11, background: "var(--hover)", color: "var(--text)" },
  primary: { ...base.primary, height: 44, fontSize: 15 },
  note: { ...base.note, fontSize: 14 },
};
