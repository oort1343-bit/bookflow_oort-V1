import { useEffect, useState } from "react";
import QRCode from "qrcode";
import Icon from "../../shared/Icon.jsx";
import { useBookflow, selectStore, logout, bookingUrl, reservationsOn, paymentsOf, cardOf, runNotifications, runBilling, saveSettings } from "./data/db.js";
import { resolveAccess, expiryStage } from "./data/rules.js";
import { formatDay, localDate } from "./data/time.js";
import { Modal, Segmented, StatusBadge, ddayText, useToast, ui, AMBER } from "./ui.jsx";
import Today from "./Today.jsx";
import Leads from "./Leads.jsx";
import StoreSettings from "./StoreSettings.jsx";
import Billing from "./Billing.jsx";
import Lab from "./Lab.jsx";
import EasyToday from "./easy/Today.jsx";
import EasyLeads from "./easy/Leads.jsx";
import EasyStoreSettings from "./easy/StoreSettings.jsx";
import EasyBilling from "./easy/Billing.jsx";

// 🧭 예약 관리 본 화면 틀: 왼쪽 메뉴 + 오른쪽 내용
// 화면 모양은 두 가지예요. 왼쪽 메뉴 아래 스위치로 언제든 바꿔요.
//   오르트    : 깔끔한 기본 화면 (Today.jsx 등)
//   쉬운 모드 : 설명이 많고 버튼이 큰 화면 (easy/ 폴더). 기능과 데이터는 똑같아요.
// 구독이 잠기면(유예·만료) 내용 위에 연장 안내 카드가 떠요. [구독·결제]와 개발자용 메뉴는 항상 열려 있어요.

const TABS = [
  { key: "today", label: "예약", icon: "calendar", Screen: Today, Easy: EasyToday },
  { key: "leads", label: "AI 상담", icon: "chat", Screen: Leads, Easy: EasyLeads },
  { key: "settings", label: "매장 설정", icon: "sliders", Screen: StoreSettings, Easy: EasyStoreSettings },
  { key: "billing", label: "구독·결제", icon: "card", Screen: Billing, Easy: EasyBilling },
];
// 개발자용 메뉴. 시판용에서 빼려면 이 목록을 비우면 돼요:  const DEV_TABS = [];
const DEV_TABS = [{ key: "lab", label: "챗봇 실험", icon: "code", Screen: Lab }];
const ALWAYS_OPEN = ["billing", "lab"];

export default function Shell({ store }) {
  const { db, settings } = useBookflow();
  const [tab, setTab] = useState("today");
  const [showLink, setShowLink] = useState(false);
  const [toast, say] = useToast();
  const access = resolveAccess(store);

  // 앱이 켜져 있는 동안 1분마다: 보낼 알림톡이 있는지, 자동결제할 매장이 있는지 확인
  useEffect(() => {
    const tick = () => {
      runBilling();
      runNotifications();
    };
    tick();
    const t = setInterval(tick, 60000);
    return () => clearInterval(t);
  }, []);

  const counts = {
    today: reservationsOn(db, store.id, localDate()).filter((r) => r.status === "CONFIRMED").length,
    leads: db.leads.filter((l) => l.store_id === store.id && l.status === "NEEDS_OWNER").length,
  };
  const pendingBank = paymentsOf(db, store.id).some((p) => p.status === "PENDING");
  const autoPay = store.billing_method === "TOSS_BILLING" && !!cardOf(db, store.id);

  const locked = !access.admin && !ALWAYS_OPEN.includes(tab);
  const easy = settings.mode === "easy";
  const current = [...TABS, ...DEV_TABS].find((t) => t.key === tab);
  const Screen = (easy && current.Easy) || current.Screen;
  const setMode = (mode) => {
    saveSettings({ mode });
    say(mode === "easy" ? "쉬운 모드로 바꿨어요." : "오르트 모드로 바꿨어요.");
  };
  const url = bookingUrl(store, settings.site);

  const navBtn = (t) => {
    const on = t.key === tab;
    const n = counts[t.key];
    return (
      <button key={t.key} style={{ ...s.navBtn, ...(easy ? s.navBig : {}), ...(on ? s.navOn : {}) }} onClick={() => setTab(t.key)} aria-current={on ? "page" : undefined}>
        <Icon name={t.icon} size={18} stroke={on ? 2 : 1.7} />
        <span style={{ flex: 1 }}>{t.label}</span>
        {n > 0 && <span style={{ ...s.count, ...(t.key === "leads" ? { background: AMBER, color: "#fff" } : {}) }}>{n}</span>}
      </button>
    );
  };

  return (
    <div className="bf" style={s.wrap}>
      <aside style={s.side}>
        <div style={s.storeBox}>
          <b style={s.storeName} title={store.name}>{store.name}</b>
          <StatusBadge access={access} />
        </div>

        <nav style={s.nav} aria-label="예약 관리 메뉴">{TABS.map(navBtn)}</nav>

        {DEV_TABS.length > 0 && (
          <nav style={s.nav} aria-label="개발자용 메뉴">
            <span style={s.navTitle}>개발자용</span>
            {DEV_TABS.map(navBtn)}
          </nav>
        )}

        <div style={s.sideBottom}>
          <div style={s.mode}>
            <span style={s.navTitle}>화면 모드</span>
            <Segmented label="화면 모드" value={easy ? "easy" : "oort"} onChange={setMode} options={[{ key: "oort", label: "오르트" }, { key: "easy", label: "쉬운 모드" }]} />
          </div>
          <button style={s.small} onClick={() => setShowLink(true)}><Icon name="link" size={15} /> 예약 링크 · QR</button>
          <button style={s.small} onClick={() => selectStore(null)}><Icon name="swap" size={15} /> 매장 바꾸기</button>
          <button style={s.small} onClick={logout}><Icon name="logout" size={15} /> 로그아웃</button>
        </div>
      </aside>

      <main style={s.main}>
        {tab !== "billing" && <ExpiryBanner access={access} pendingBank={pendingBank} autoPay={autoPay} onRenew={() => setTab("billing")} />}
        <div style={s.body}>
          <div key={`${tab}-${easy}`} className="bf-rise" style={s.screen} inert={locked}>
            <Screen store={store} access={access} say={say} goTab={setTab} onLink={() => setShowLink(true)} />
          </div>
          {locked && <LockCard access={access} onRenew={() => setTab("billing")} />}
        </div>
        {showLink && <LinkModal store={store} url={url} say={say} onClose={() => setShowLink(false)} />}
        {toast}
      </main>
    </div>
  );
}

// 만료 7일·3일·1일 전 안내 줄
function ExpiryBanner({ access, pendingBank, autoPay, onRenew }) {
  const stage = expiryStage(access.days_left);
  if (!stage || !access.admin) return null;
  const strong = stage === 1;
  const message = autoPay
    ? `${formatDay(access.expires_at)}에 등록된 카드로 자동결제돼요.`
    : pendingBank
      ? "연장 입금 확인을 기다리고 있어요."
      : `${formatDay(access.expires_at)}에 이용 기간이 끝나요.`;
  return (
    <div className="bf-rise" role="status" style={{ ...s.banner, ...(strong ? s.bannerStrong : {}) }}>
      <span style={{ flex: 1 }}><b style={{ fontWeight: 650 }}>구독 만료 {ddayText(access)}</b>　{message}</span>
      {!pendingBank && (
        <button style={{ ...s.bannerBtn, ...(strong ? { background: "#fff", color: "#4f46e5" } : {}) }} onClick={onRenew}>{autoPay ? "카드 확인" : "연장하기"}</button>
      )}
    </div>
  );
}

// 잠금 화면: 흐린 배경 위에 연장 안내 카드
function LockCard({ access, onRenew }) {
  const grace = access.status === "GRACE_PERIOD";
  return (
    <div className="bf-fade" style={s.lock}>
      <div className="bf-pop" style={s.lockCard}>
        <span style={s.lockIcon}><Icon name="lock" size={24} /></span>
        <h2 style={s.lockTitle}>이용 기간이 끝났어요</h2>
        <p style={s.lockText}>
          {grace ? `손님 예약창은 ${formatDay(access.grace_until)}까지 열려 있어요.` : "지금은 손님 예약창도 닫혀 있어요."}
          <br />연장하면 바로 이어서 쓸 수 있어요.
        </p>
        <button style={{ ...ui.primary, width: "100%", height: 44, marginTop: 10 }} onClick={onRenew}>구독 연장하기</button>
        <p style={s.lockMeta}>만료일 {formatDay(access.expires_at)}</p>
      </div>
    </div>
  );
}

// 손님 예약 링크 + QR 코드
function LinkModal({ store, url, say, onClose }) {
  const [qr, setQr] = useState(null);

  useEffect(() => {
    let alive = true;
    QRCode.toDataURL(url, { width: 440, margin: 1, errorCorrectionLevel: "M", color: { dark: "#111827", light: "#ffffff" } }).then((d) => alive && setQr(d));
    return () => { alive = false; };
  }, [url]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      say("예약 링크를 복사했어요.");
    } catch {
      say("복사하지 못했어요. 주소를 직접 선택해 복사해 주세요.", false);
    }
  }

  // 매장 이름이 들어간 인쇄용 QR 그림을 만들어 PNG 로 저장
  async function download() {
    const W = 900, H = 1200;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, W, H);
    ctx.textAlign = "center";
    ctx.fillStyle = "#4f46e5";
    ctx.font = "600 38px Pretendard, 'Malgun Gothic', sans-serif";
    ctx.fillText("카메라로 찍고 1초 예약", W / 2, 130);
    ctx.fillStyle = "#111827";
    ctx.font = "700 64px Pretendard, 'Malgun Gothic', sans-serif";
    ctx.fillText(store.name, W / 2, 230, W - 120);
    const qrCanvas = document.createElement("canvas");
    await QRCode.toCanvas(qrCanvas, url, { width: 680, margin: 0, errorCorrectionLevel: "M", color: { dark: "#111827", light: "#ffffff" } });
    ctx.drawImage(qrCanvas, (W - 680) / 2, 320, 680, 680);
    ctx.fillStyle = "#6b7280";
    ctx.font = "400 28px Pretendard, 'Malgun Gothic', sans-serif";
    ctx.fillText(url.replace(/^https?:\/\//, ""), W / 2, 1090, W - 120);
    canvas.toBlob((blob) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `${store.name}_예약QR.png`;
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
      say("QR 그림을 저장했어요.");
    }, "image/png");
  }

  return (
    <Modal title="예약 링크 · QR" desc="카카오톡·인스타그램 프로필에 링크를 붙이거나, QR을 인쇄해 매장에 두세요." onClose={onClose} width={380}>
      <div style={s.qrBox}>{qr ? <img className="bf-fade" src={qr} alt="예약 QR 코드" style={s.qr} /> : <span style={ui.sub}>QR 만드는 중…</span>}</div>
      <p style={s.url}>{url}</p>
      <div style={{ display: "flex", gap: 8 }}>
        <button style={{ ...ui.tinted, flex: 1, height: 40 }} onClick={copy}><Icon name="copy" size={16} /> 링크 복사</button>
        <button style={{ ...ui.primary, flex: 1 }} onClick={download} disabled={!qr}>QR 저장</button>
      </div>
    </Modal>
  );
}

const s = {
  wrap: { flex: 1, minHeight: 0, display: "flex" },
  side: { width: 208, flex: "none", display: "flex", flexDirection: "column", gap: 18, padding: "18px 10px 12px", boxSizing: "border-box", background: "var(--side)", borderRight: "1px solid var(--line)", overflowY: "auto" },
  storeBox: { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 6, padding: "0 10px" },
  storeName: { maxWidth: "100%", fontSize: 16, fontWeight: 650, letterSpacing: "-0.02em", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },

  nav: { display: "flex", flexDirection: "column", gap: 2 },
  navTitle: { padding: "0 10px 4px", fontSize: 11.5, fontWeight: 600, color: "var(--sub)" },
  navBtn: { height: 38, display: "flex", alignItems: "center", gap: 10, padding: "0 10px", border: "none", borderRadius: 9, background: "transparent", color: "var(--text)", fontSize: 14, fontWeight: 500, textAlign: "left" },
  navBig: { height: 46, fontSize: 15.5 },
  navOn: { background: "var(--accent-soft)", color: "var(--accent)", fontWeight: 650 },
  count: { minWidth: 20, height: 20, boxSizing: "border-box", padding: "0 6px", display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 999, background: "var(--hover)", color: "var(--sub)", fontSize: 11.5, fontWeight: 650, fontVariantNumeric: "tabular-nums" },

  sideBottom: { marginTop: "auto", display: "flex", flexDirection: "column", gap: 1 },
  mode: { display: "flex", flexDirection: "column", alignItems: "stretch", gap: 2, marginBottom: 10 },
  small: { height: 32, display: "flex", alignItems: "center", gap: 9, padding: "0 10px", border: "none", borderRadius: 8, background: "transparent", color: "var(--sub)", fontSize: 13, fontWeight: 500, textAlign: "left" },

  main: { position: "relative", flex: 1, minWidth: 0, minHeight: 0, display: "flex", flexDirection: "column" },
  body: { position: "relative", flex: 1, minHeight: 0, display: "flex", flexDirection: "column" },
  screen: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" },

  banner: { flex: "none", display: "flex", alignItems: "center", gap: 10, margin: "14px 32px 0", padding: "9px 10px 9px 16px", borderRadius: 12, background: "var(--accent-soft)", color: "var(--text)", fontSize: 13.5 },
  bannerStrong: { background: "var(--accent-btn)", color: "#fff" },
  bannerBtn: { flex: "none", height: 30, padding: "0 13px", border: "none", borderRadius: 8, background: "var(--accent-btn)", color: "#fff", fontSize: 13, fontWeight: 600 },

  lock: { position: "absolute", inset: 0, zIndex: 10, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(15,17,35,0.18)", backdropFilter: "blur(14px) saturate(0.9)" },
  lockCard: { width: "min(340px, 86%)", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "30px 26px 20px", borderRadius: 22, background: "var(--win)", boxShadow: "0 0 0 1px var(--line), 0 30px 80px rgba(0,0,0,0.25)", textAlign: "center" },
  lockIcon: { width: 52, height: 52, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: "50%", background: "var(--hover)", color: "var(--text)", marginBottom: 6 },
  lockTitle: { margin: 0, fontSize: 19, fontWeight: 700, letterSpacing: "-0.02em" },
  lockText: { margin: 0, fontSize: 13.5, lineHeight: 1.6, color: "var(--sub)" },
  lockMeta: { margin: "8px 0 0", fontSize: 12, color: "var(--sub)" },

  qrBox: { alignSelf: "center", width: 220, height: 220, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 16, background: "#fff", boxShadow: "0 0 0 1px var(--line)" },
  qr: { width: 196, height: 196, display: "block" },
  url: { margin: 0, padding: "9px 12px", borderRadius: 10, background: "var(--side)", fontSize: 13, textAlign: "center", wordBreak: "break-all", userSelect: "text" },
};
