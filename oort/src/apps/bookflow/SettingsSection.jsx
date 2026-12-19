import { useState } from "react";
import { useBookflow, currentStore, logout, resetDemo, saveSettings, DEFAULT_SITE } from "./data/db.js";
import { DEMO_EMAIL } from "./data/seed.js";

// ⚙️ 설정 앱 안에 들어가는 "예약 관리" 칸
// 로그인 상태 / 손님 예약 링크에 쓰는 웹사이트 주소 / 구독료 입금 계좌 / 임시데이터 초기화

export default function SettingsSection() {
  const state = useBookflow();
  const store = currentStore(state);
  const [site, setSiteText] = useState(state.settings.site);
  const [bank, setBank] = useState({ bank_name: state.settings.bank_name, bank_account: state.settings.bank_account, bank_holder: state.settings.bank_holder });
  const [msg, setMsg] = useState(null);
  const [askReset, setAskReset] = useState(false);

  function saveSite(e) {
    e.preventDefault();
    const res = saveSettings({ site });
    setMsg(res.ok ? { ok: true, text: "저장했어요." } : { ok: false, text: res.error });
  }

  function saveBank(e) {
    e.preventDefault();
    const res = saveSettings(bank);
    setMsg(res.ok ? { ok: true, text: "입금 계좌를 저장했어요." } : { ok: false, text: res.error });
  }

  function reset() {
    resetDemo();
    setAskReset(false);
    setMsg({ ok: true, text: "임시데이터를 처음 샘플 상태로 되돌렸어요." });
  }

  return (
    <div style={s.col}>
      <div style={s.line}>
        <span>
          {state.session.loggedIn ? (
            <>
              <b>{DEMO_EMAIL}</b> 로 로그인 중
              <span style={s.sub}>{store ? `지금 매장: ${store.name}` : "매장을 아직 고르지 않았어요"}</span>
            </>
          ) : (
            <>로그인하지 않았어요<span style={s.sub}>예약 관리 앱을 열면 로그인할 수 있어요</span></>
          )}
        </span>
        {state.session.loggedIn && <button style={s.btn} onClick={logout}>로그아웃</button>}
      </div>

      <div style={s.line}>
        <span>
          화면 모드
          <span style={s.sub}>오르트 = 깔끔한 기본 화면 · 쉬운 모드 = 설명이 많고 버튼이 큰 화면</span>
        </span>
        <span style={{ display: "flex", gap: 6 }}>
          {[["oort", "오르트"], ["easy", "쉬운 모드"]].map(([key, label]) => (
            <button key={key} aria-pressed={state.settings.mode === key} style={{ ...s.btn, ...(state.settings.mode === key ? { background: "var(--accent-btn)", borderColor: "var(--accent-btn)", color: "#fff" } : {}) }} onClick={() => saveSettings({ mode: key })}>{label}</button>
          ))}
        </span>
      </div>

      <form style={s.field} onSubmit={saveSite}>
        <label style={s.label} htmlFor="bookflow-site">손님 예약 링크에 쓰는 웹사이트 주소</label>
        <div style={{ display: "flex", gap: 8 }}>
          <input id="bookflow-site" style={s.input} value={site} onChange={(e) => setSiteText(e.target.value)} placeholder={DEFAULT_SITE} />
          <button type="submit" style={s.btn}>저장</button>
        </div>
        <span style={s.sub}>예약 링크와 QR 코드에 이 주소 뒤로 /book/매장코드 가 붙어요.</span>
      </form>

      <form style={s.field} onSubmit={saveBank}>
        <span style={s.label}>구독료 입금 계좌</span>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <input aria-label="은행" style={{ ...s.input, flex: "1 1 90px" }} value={bank.bank_name} onChange={(e) => setBank({ ...bank, bank_name: e.target.value })} placeholder="은행" />
          <input aria-label="계좌번호" style={{ ...s.input, flex: "2 1 160px" }} value={bank.bank_account} onChange={(e) => setBank({ ...bank, bank_account: e.target.value })} placeholder="계좌번호" />
          <input aria-label="예금주" style={{ ...s.input, flex: "1 1 90px" }} value={bank.bank_holder} onChange={(e) => setBank({ ...bank, bank_holder: e.target.value })} placeholder="예금주" />
          <button type="submit" style={s.btn}>저장</button>
        </div>
        <span style={s.sub}>원장님이 [구독·결제]에서 계좌이체로 연장할 때 이 계좌가 안내돼요.</span>
      </form>

      <div style={s.line}>
        <span>
          임시데이터 초기화
          <span style={s.sub}>예약·시술·결제 내용을 처음 샘플 상태로 되돌려요</span>
        </span>
        {askReset ? (
          <span style={{ display: "flex", gap: 6 }}>
            <button style={{ ...s.btn, color: "var(--danger)" }} onClick={reset}>정말 초기화</button>
            <button style={s.btn} onClick={() => setAskReset(false)}>아니요</button>
          </span>
        ) : (
          <button style={s.btn} onClick={() => setAskReset(true)}>초기화</button>
        )}
      </div>

      {msg && <p role="status" style={{ margin: 0, fontSize: 13, fontWeight: 600, color: msg.ok ? "var(--accent)" : "var(--danger)" }}>{msg.text}</p>}
    </div>
  );
}

const s = {
  col: { display: "flex", flexDirection: "column", gap: 14 },
  line: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, fontSize: 14 },
  sub: { display: "block", marginTop: 2, fontSize: 12.5, color: "var(--sub)" },
  field: { display: "flex", flexDirection: "column", gap: 6 },
  label: { fontSize: 14 },
  input: { flex: 1, minWidth: 0, boxSizing: "border-box", height: 36, padding: "0 10px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--input)", color: "var(--text)", fontSize: 13.5, outline: "none" },
  btn: { flex: "none", height: 36, padding: "0 14px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--input)", color: "var(--accent)", fontSize: 13, fontWeight: 600 },
};
