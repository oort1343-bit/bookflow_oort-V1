import { useState } from "react";
import { useBookflow, currentStore, logout, resetDemo, setSite, DEFAULT_SITE } from "./data/db.js";
import { DEMO_EMAIL } from "./data/seed.js";

// ⚙️ 설정 앱 안에 들어가는 "예약 관리" 칸
// 로그인 상태 / 손님 예약 링크에 쓰는 웹사이트 주소 / 임시데이터 초기화

export default function SettingsSection() {
  const state = useBookflow();
  const store = currentStore(state);
  const [site, setSiteText] = useState(state.site);
  const [msg, setMsg] = useState(null);
  const [askReset, setAskReset] = useState(false);

  function saveSite(e) {
    e.preventDefault();
    const res = setSite(site);
    setMsg(res.ok ? { ok: true, text: "저장했어요." } : { ok: false, text: res.error });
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

      <form style={s.field} onSubmit={saveSite}>
        <label style={s.label} htmlFor="bookflow-site">손님 예약 링크에 쓰는 웹사이트 주소</label>
        <div style={{ display: "flex", gap: 8 }}>
          <input id="bookflow-site" style={s.input} value={site} onChange={(e) => setSiteText(e.target.value)} placeholder={DEFAULT_SITE} />
          <button type="submit" style={s.btn}>저장</button>
        </div>
        <span style={s.sub}>[예약 링크 복사]를 누르면 이 주소 뒤에 /book/매장코드 가 붙어요.</span>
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
