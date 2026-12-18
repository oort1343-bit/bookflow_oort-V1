import { useState } from "react";
import Icon from "../../shared/Icon.jsx";
import { login } from "./data/db.js";
import { DEMO_EMAIL, DEMO_PASSWORD } from "./data/seed.js";
import { ui } from "./ui.jsx";

// 🔑 원장님 로그인
export default function Login() {
  const [id, setId] = useState("");
  const [pw, setPw] = useState("");
  const [error, setError] = useState(null);

  function submit(e) {
    e.preventDefault();
    const res = login(id, pw);
    if (!res.ok) setError(res.error);
  }

  // 테스트 계정으로 바로 들어가기
  function useDemo() {
    setId(DEMO_EMAIL);
    setPw(DEMO_PASSWORD);
    login(DEMO_EMAIL, DEMO_PASSWORD);
  }

  return (
    <div style={s.page}>
      <form style={s.card} onSubmit={submit}>
        <span style={s.logo}><Icon name="calendar" size={30} /></span>
        <h1 style={ui.h1}>예약 관리</h1>
        <p style={{ ...ui.sub, textAlign: "center" }}>원장님 계정으로 로그인해 주세요.</p>

        <label style={{ ...ui.field, width: "100%" }}>
          <span style={ui.label}>아이디 (이메일)</span>
          <input style={ui.input} value={id} onChange={(e) => setId(e.target.value)} placeholder="owner@bookflow.test" autoComplete="username" autoFocus />
        </label>
        <label style={{ ...ui.field, width: "100%" }}>
          <span style={ui.label}>비밀번호</span>
          <input style={ui.input} type="password" value={pw} onChange={(e) => setPw(e.target.value)} placeholder="비밀번호" autoComplete="current-password" />
        </label>

        {error && <p role="alert" style={ui.err}>{error}</p>}
        <button type="submit" style={{ ...ui.primary, width: "100%", height: 46 }}>로그인</button>

        <div style={s.demo}>
          <p style={s.demoText}>
            <b>지금은 임시데이터 모드예요.</b><br />
            테스트 계정 {DEMO_EMAIL} / {DEMO_PASSWORD}
          </p>
          <button type="button" style={ui.ghost} onClick={useDemo}>테스트 계정으로 바로 시작</button>
        </div>
      </form>
    </div>
  );
}

const s = {
  page: { flex: 1, minHeight: 0, overflowY: "auto", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, boxSizing: "border-box" },
  card: { width: "100%", maxWidth: 380, display: "flex", flexDirection: "column", alignItems: "center", gap: 12, padding: 28, borderRadius: 22, background: "var(--side)", border: "1px solid var(--line)" },
  logo: { width: 60, height: 60, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 18, background: "linear-gradient(145deg, #2563eb, #4f46e5)", color: "#fff", boxShadow: "0 8px 20px rgba(37,99,235,0.35)" },
  demo: { width: "100%", boxSizing: "border-box", marginTop: 6, display: "flex", flexDirection: "column", gap: 10, padding: 14, borderRadius: 14, background: "var(--accent-soft)" },
  demoText: { margin: 0, fontSize: 12.5, lineHeight: 1.6, color: "var(--text)" },
};
