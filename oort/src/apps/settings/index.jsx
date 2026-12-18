import Icon from "../../shared/Icon.jsx";
import { useTheme, setTheme } from "../../shared/theme.js";
import BookflowSettings from "../bookflow/SettingsSection.jsx";

// ⚙️ 설정 앱
// 이 폴더(src/apps/settings) 안만 고치면 설정 앱만 바뀌어요.

const MODES = [
  { key: "light", label: "라이트", icon: "sun" },
  { key: "dark", label: "다크", icon: "moon" },
];

function SettingsApp({ goIntro }) {
  const theme = useTheme();

  return (
    <div style={s.page}>
      <h1 style={s.h1}>설정</h1>

      <section style={s.card}>
        <h2 style={s.h2}>📅 예약 관리 (BookFlow)</h2>
        <BookflowSettings />
      </section>

      <section style={s.card}>
        <h2 style={s.h2}>화면 모드</h2>
        <div style={s.row}>
          {MODES.map((m) => (
            <button
              key={m.key}
              onClick={() => setTheme(m.key)}
              aria-pressed={theme === m.key}
              style={{ ...s.mode, ...(theme === m.key ? s.modeOn : {}) }}
            >
              <Icon name={m.icon} size={22} />
              {m.label}
            </button>
          ))}
        </div>
      </section>

      <section style={s.card}>
        <h2 style={s.h2}>시작 화면</h2>
        <div style={s.line}>
          <span>Oort. 시작 화면을 다시 볼 수 있어요</span>
          <button style={s.btn} onClick={goIntro}>
            <Icon name="sparkle" size={17} /> 시작 화면으로
          </button>
        </div>
      </section>

      <section style={s.card}>
        <h2 style={s.h2}>단축키</h2>
        <div style={s.line}>
          <span>화면 캡쳐</span>
          <kbd style={s.kbd}>Ctrl + Shift + Q</kbd>
        </div>
        <p style={s.hint}>단축키를 바꾸려면 electron/main.cjs 맨 위의 CAPTURE_KEY 를 고치면 돼요.</p>
      </section>
    </div>
  );
}

const s = {
  page: { flex: 1, minHeight: 0, overflowY: "auto", boxSizing: "border-box", padding: "28px 36px", display: "flex", flexDirection: "column", gap: 16, alignItems: "flex-start" },
  h1: { margin: 0, fontSize: 24, fontWeight: 700 },
  card: { width: "100%", maxWidth: 520, boxSizing: "border-box", padding: 20, borderRadius: 18, background: "var(--side)", border: "1px solid var(--line)" },
  h2: { margin: "0 0 14px", fontSize: 15, fontWeight: 700 },
  row: { display: "flex", gap: 10 },
  mode: { flex: 1, height: 84, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 8, border: "2px solid var(--line)", borderRadius: 14, background: "var(--input)", color: "var(--text)", fontSize: 14 },
  modeOn: { borderColor: "var(--accent)", color: "var(--accent)", fontWeight: 700 },
  line: { display: "flex", justifyContent: "space-between", alignItems: "center", gap: 12, fontSize: 14 },
  btn: { flex: "none", display: "flex", alignItems: "center", gap: 6, padding: "8px 14px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--input)", color: "var(--accent)", fontSize: 13, fontWeight: 600 },
  kbd: { padding: "4px 10px", borderRadius: 8, background: "var(--input)", border: "1px solid var(--line)", fontFamily: "Consolas, monospace", fontSize: 13 },
  hint: { margin: "12px 0 0", fontSize: 12.5, color: "var(--sub)" },
};

export default {
  id: "settings",
  name: "설정",
  icon: "sliders",
  color: ["#64748b", "#475569"],
  dock: false,
  Component: SettingsApp,
};
