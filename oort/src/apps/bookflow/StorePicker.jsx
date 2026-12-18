import Icon from "../../shared/Icon.jsx";
import { useBookflow, selectStore, logout } from "./data/db.js";
import { INDUSTRY_LABEL } from "./data/presets.js";
import { resolveAccess } from "./data/rules.js";
import { StatusBadge, ui } from "./ui.jsx";

// 🏥 들어갈 매장 고르기
export default function StorePicker() {
  const { db } = useBookflow();
  return (
    <div style={s.page}>
      <div style={s.box}>
        <h1 style={ui.h1}>어느 매장으로 들어갈까요?</h1>
        <p style={ui.sub}>임시데이터 매장 5곳이에요. 구독 상태가 서로 달라서 잠금 화면까지 모두 볼 수 있어요.</p>
        <ul style={s.list}>
          {db.stores.map((store) => (
            <li key={store.id}>
              <button style={s.item} onClick={() => selectStore(store.id)}>
                <span style={s.icon}><Icon name="store" size={22} /></span>
                <span style={s.text}>
                  <b style={s.name}>{store.name}</b>
                  <span style={s.meta}>{INDUSTRY_LABEL[store.industry]} · {store.store_code}</span>
                </span>
                <StatusBadge access={resolveAccess(store)} />
                <Icon name="next" size={18} />
              </button>
            </li>
          ))}
        </ul>
        <button style={{ ...ui.ghost, alignSelf: "flex-start" }} onClick={logout}>
          <Icon name="logout" size={16} /> 로그아웃
        </button>
      </div>
    </div>
  );
}

const s = {
  page: { flex: 1, minHeight: 0, overflowY: "auto", display: "flex", justifyContent: "center", padding: "32px 24px", boxSizing: "border-box" },
  box: { width: "100%", maxWidth: 560, height: "fit-content", display: "flex", flexDirection: "column", gap: 12 },
  list: { margin: "6px 0", padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 8 },
  item: { width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "14px 16px", border: "1px solid var(--line)", borderRadius: 16, background: "var(--side)", color: "var(--text)", textAlign: "left" },
  icon: { width: 42, height: 42, flex: "none", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 12, background: "var(--accent-soft)", color: "var(--accent)" },
  text: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 },
  name: { fontSize: 15.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  meta: { fontSize: 12.5, color: "var(--sub)" },
};
