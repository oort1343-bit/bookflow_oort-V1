import Icon from "../../shared/Icon.jsx";
import { useBookflow, selectStore, logout } from "./data/db.js";
import { INDUSTRY_LABEL } from "./data/presets.js";
import { resolveAccess } from "./data/rules.js";
import { StatusBadge, ui } from "./ui.jsx";

// 🏥 들어갈 매장 고르기
export default function StorePicker() {
  const { db } = useBookflow();
  const stores = db.stores.filter((s) => !s.withdrawn_at); // 탈퇴한 매장은 목록에서 빠져요
  return (
    <div className="bf" style={s.page}>
      <div className="bf-rise" style={s.box}>
        <h1 style={ui.h1}>어느 매장으로 들어갈까요?</h1>
        <p style={ui.sub}>임시데이터 매장 {stores.length}곳이에요. 구독 상태가 서로 달라요.{stores.length < db.stores.length ? " (탈퇴한 매장은 Oort 설정 앱 → 예약 관리 → 임시데이터 처음으로 를 누르면 돌아와요.)" : ""}</p>
        <ul className="bf-stagger" style={s.list}>
          {stores.map((store, i) => (
            <li key={store.id}>
              <button className="bf-row" style={{ ...s.item, ...(i ? ui.rowLine : {}) }} onClick={() => selectStore(store.id)}>
                <span style={s.text}>
                  <b style={s.name}>{store.name}</b>
                  <span style={s.meta}>{INDUSTRY_LABEL[store.industry]} · {store.store_code}</span>
                </span>
                <StatusBadge access={resolveAccess(store)} />
                <span style={{ color: "var(--sub)", opacity: 0.6, display: "flex" }}><Icon name="next" size={15} stroke={2.2} /></span>
              </button>
            </li>
          ))}
        </ul>
        <button style={{ ...ui.textBtn, alignSelf: "flex-start", marginLeft: 14 }} onClick={logout}>
          로그아웃
        </button>
      </div>
    </div>
  );
}

const s = {
  page: { flex: 1, minHeight: 0, overflowY: "auto", display: "flex", justifyContent: "center", padding: "32px 24px", boxSizing: "border-box" },
  box: { width: "100%", maxWidth: 560, height: "fit-content", display: "flex", flexDirection: "column", gap: 12 },
  list: { margin: "8px 0", padding: 0, listStyle: "none", borderRadius: 14, background: "var(--side)", overflow: "hidden" },
  item: { width: "100%", display: "flex", alignItems: "center", gap: 12, padding: "13px 14px 13px 16px", border: "none", background: "transparent", color: "var(--text)", textAlign: "left" },
  icon: { width: 42, height: 42, flex: "none", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 12, background: "var(--accent-soft)", color: "var(--accent)" },
  text: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 2 },
  name: { fontSize: 15, fontWeight: 600, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  meta: { fontSize: 12.5, color: "var(--sub)" },
};
