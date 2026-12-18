import { useState } from "react";
import Icon from "../../shared/Icon.jsx";
import { useBookflow, selectStore, logout, bookingUrl, reservationsOn, paymentsOf } from "./data/db.js";
import { resolveAccess, expiryStage } from "./data/rules.js";
import { formatDay, localDate } from "./data/time.js";
import { StatusBadge, ddayText, useToast, ui, AMBER } from "./ui.jsx";
import Today from "./Today.jsx";
import Leads from "./Leads.jsx";
import StoreSettings from "./StoreSettings.jsx";
import Billing from "./Billing.jsx";

// 🧭 예약 관리 본 화면 틀: 왼쪽 메뉴 + 오른쪽 내용
// 구독이 잠기면(유예·만료) 내용 위에 연장 안내 카드가 떠요. [구독·결제]만은 항상 열려 있어요.

const TABS = [
  { key: "today", label: "예약", icon: "calendar", Screen: Today },
  { key: "leads", label: "AI 상담", icon: "chat", Screen: Leads },
  { key: "settings", label: "매장 설정", icon: "sliders", Screen: StoreSettings },
  { key: "billing", label: "구독·결제", icon: "card", Screen: Billing },
];

export default function Shell({ store }) {
  const { db, site } = useBookflow();
  const [tab, setTab] = useState("today");
  const [toast, say] = useToast();
  const access = resolveAccess(store);

  const confirmedToday = reservationsOn(db, store.id, localDate()).filter((r) => r.status === "CONFIRMED").length;
  const urgent = db.leads.filter((l) => l.store_id === store.id && l.status === "NEEDS_OWNER").length;
  const counts = { today: confirmedToday, leads: urgent };
  const pendingBank = paymentsOf(db, store.id).some((p) => p.status === "PENDING");

  const locked = !access.admin && tab !== "billing";
  const Screen = TABS.find((t) => t.key === tab).Screen;
  const url = bookingUrl(store, site);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(url);
      say("손님 예약 링크를 복사했어요.");
    } catch {
      say(`복사하지 못했어요. 주소: ${url}`, false);
    }
  }

  return (
    <div style={s.wrap}>
      <aside style={s.side}>
        <div style={s.storeBox}>
          <b style={s.storeName} title={store.name}>{store.name}</b>
          <StatusBadge access={access} />
          <span style={{ ...s.credit, color: store.alimtalk_credits < 100 ? AMBER : "var(--sub)" }}>
            <Icon name="bell" size={14} /> 알림톡 {store.alimtalk_credits.toLocaleString("ko-KR")}건 남음
          </span>
        </div>

        <nav style={s.nav} aria-label="예약 관리 메뉴">
          {TABS.map((t) => {
            const on = t.key === tab;
            const n = counts[t.key];
            return (
              <button key={t.key} style={{ ...s.navBtn, ...(on ? s.navOn : {}) }} onClick={() => setTab(t.key)} aria-current={on ? "page" : undefined}>
                <Icon name={t.icon} size={19} />
                <span style={{ flex: 1 }}>{t.label}</span>
                {n > 0 && <span style={{ ...s.count, ...(t.key === "leads" ? s.countUrgent : {}) }}>{n}</span>}
              </button>
            );
          })}
        </nav>

        <div style={s.sideBottom}>
          <button style={s.linkBtn} onClick={copyLink} title={url}>
            <Icon name="link" size={16} /> 예약 링크 복사
          </button>
          <button style={s.small} onClick={() => selectStore(null)}>
            <Icon name="swap" size={15} /> 매장 바꾸기
          </button>
          <button style={s.small} onClick={logout}>
            <Icon name="logout" size={15} /> 로그아웃
          </button>
        </div>
      </aside>

      <main style={s.main}>
        <ExpiryBanner access={access} pendingBank={pendingBank} onRenew={() => setTab("billing")} hidden={tab === "billing"} />
        <div style={s.body}>
          <div style={s.screen} inert={locked}>
            <Screen store={store} access={access} say={say} goTab={setTab} />
          </div>
          {locked && <LockCard access={access} onRenew={() => setTab("billing")} />}
        </div>
        {toast}
      </main>
    </div>
  );
}

// 만료 7일·3일·1일 전 안내 줄
function ExpiryBanner({ access, pendingBank, onRenew, hidden }) {
  const stage = expiryStage(access.days_left);
  if (hidden || !stage || !access.admin) return null;
  const strong = stage === 1;
  return (
    <div role="status" style={{ ...s.banner, ...(strong ? s.bannerStrong : {}) }}>
      <Icon name="clock" size={18} />
      <span style={{ flex: 1 }}>
        <b>구독 만료 {ddayText(access)}</b>
        {" · "}
        {pendingBank ? "연장 입금 확인을 기다리고 있어요." : `${formatDay(access.expires_at)}에 이용 기간이 끝나요.`}
      </span>
      {!pendingBank && (
        <button style={{ ...s.bannerBtn, ...(strong ? s.bannerBtnStrong : {}) }} onClick={onRenew}>30일 연장하기</button>
      )}
    </div>
  );
}

// 잠금 화면: 흐린 배경 위에 연장 안내 카드
function LockCard({ access, onRenew }) {
  const grace = access.status === "GRACE_PERIOD";
  return (
    <div style={s.lock}>
      <div style={s.lockCard}>
        <span style={s.lockIcon}><Icon name="lock" size={26} /></span>
        <h2 style={s.lockTitle}>이용 기간이 끝났어요</h2>
        <p style={s.lockText}>
          {grace
            ? `손님 예약창은 ${formatDay(access.grace_until)}까지 열려 있어요. 그 전에 연장하면 끊김 없이 이어져요.`
            : "지금은 손님 예약창도 닫혀 있어요. 연장하면 바로 다시 열려요."}
        </p>
        <p style={s.lockMeta}>만료일 {formatDay(access.expires_at)}</p>
        <button style={{ ...ui.primary, width: "100%", height: 46, marginTop: 8 }} onClick={onRenew}>
          <Icon name="card" size={17} /> 구독 연장하러 가기
        </button>
      </div>
    </div>
  );
}

const s = {
  wrap: { flex: 1, minHeight: 0, display: "flex" },
  side: { width: 206, flex: "none", display: "flex", flexDirection: "column", gap: 14, padding: "16px 12px 14px", boxSizing: "border-box", background: "var(--side)", borderRight: "1px solid var(--line)", overflowY: "auto" },
  storeBox: { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 7, padding: "2px 6px 4px" },
  storeName: { maxWidth: "100%", fontSize: 16, fontWeight: 800, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  credit: { display: "flex", alignItems: "center", gap: 5, fontSize: 12, fontWeight: 600 },

  nav: { display: "flex", flexDirection: "column", gap: 4 },
  navBtn: { height: 44, display: "flex", alignItems: "center", gap: 10, padding: "0 12px", border: "none", borderRadius: 12, background: "transparent", color: "var(--text)", fontSize: 14.5, fontWeight: 600, textAlign: "left" },
  navOn: { background: "var(--accent-soft)", color: "var(--accent)", fontWeight: 800 },
  count: { minWidth: 22, height: 22, boxSizing: "border-box", padding: "0 6px", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 999, background: "var(--accent-btn)", color: "#fff", fontSize: 12, fontWeight: 800 },
  countUrgent: { background: AMBER },

  sideBottom: { marginTop: "auto", display: "flex", flexDirection: "column", gap: 4 },
  linkBtn: { height: 38, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, marginBottom: 4, border: "1px solid var(--line)", borderRadius: 10, background: "var(--input)", color: "var(--accent)", fontSize: 13, fontWeight: 700 },
  small: { height: 32, display: "flex", alignItems: "center", gap: 8, padding: "0 10px", border: "none", borderRadius: 8, background: "transparent", color: "var(--sub)", fontSize: 12.5, fontWeight: 600, textAlign: "left" },

  main: { position: "relative", flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" },
  body: { position: "relative", flex: 1, minHeight: 0, display: "flex", flexDirection: "column" },
  screen: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" },

  banner: { flex: "none", display: "flex", alignItems: "center", gap: 10, margin: "14px 26px 0", padding: "10px 14px", borderRadius: 14, background: "var(--accent-soft)", color: "var(--text)", fontSize: 13.5 },
  bannerStrong: { background: "var(--accent-btn)", color: "#fff" },
  bannerBtn: { flex: "none", height: 34, padding: "0 14px", border: "none", borderRadius: 10, background: "var(--accent-btn)", color: "#fff", fontSize: 13, fontWeight: 700 },
  bannerBtnStrong: { background: "#fff", color: "#4f46e5" },

  lock: { position: "absolute", inset: 0, zIndex: 10, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(15,17,35,0.28)", backdropFilter: "blur(12px) saturate(0.85)" },
  lockCard: { width: "min(400px, 88%)", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "28px 26px 22px", borderRadius: 22, background: "var(--win)", border: "1px solid var(--line)", boxShadow: "0 30px 80px rgba(0,0,0,0.3)", textAlign: "center" },
  lockIcon: { width: 54, height: 54, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 16, background: "var(--accent-soft)", color: "var(--accent)", marginBottom: 4 },
  lockTitle: { margin: 0, fontSize: 19, fontWeight: 800 },
  lockText: { margin: 0, fontSize: 13.5, lineHeight: 1.6, color: "var(--sub)" },
  lockMeta: { margin: "2px 0 0", fontSize: 12, color: "var(--sub)" },
};
