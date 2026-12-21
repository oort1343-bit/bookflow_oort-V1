import { useState, useEffect, useCallback } from "react";
import apps from "./apps/index.js";
import Icon from "./shared/Icon.jsx";
import AppIcon from "./shared/AppIcon.jsx";
import { useTheme, setTheme } from "./shared/theme.js";
import Intro from "./shell/Intro.jsx";
import HomeBackground from "./shell/HomeBackground.jsx";
import Greeting from "./shell/Greeting.jsx";
import { registerCommand } from "./shared/commands.js";
import "./shell/shell.css";

// 🖥 Oort 바깥 틀
//   1) 인트로 화면 (src/shell/Intro.jsx) → "시작하기"
//   2) 홈 화면: 천천히 움직이는 그라데이션 + 아래 툴바
//   3) 툴바에서 앱을 누르면 홈 위에 둥근 앱 창이 열려요
// 앱 하나하나의 내용은 src/apps/앱이름 폴더에 있어요. 여기는 틀만 담당해요.

const screens = apps.filter((a) => a.Component); // 화면이 있는 앱들

export default function App() {
  const theme = useTheme();
  const [stage, setStage] = useState("intro"); // "intro" 또는 "home"
  const [appId, setAppId] = useState(null); // 지금 열린 앱 (없으면 홈 화면만)
  const [payload, setPayload] = useState(null); // 앱을 열면서 같이 넘겨주는 정보
  const [launcher, setLauncher] = useState(false); // 앱스 화면이 열려 있는지
  const [query, setQuery] = useState("");
  const [full, setFull] = useState(false); // 앱 창을 크게 펼쳤는지
  const [maxed, setMaxed] = useState(false); // Oort 창이 최대화됐는지

  const current = screens.find((a) => a.id === appId) || null;

  // 앱 열기 (다른 앱에서도 부를 수 있어요. 예: openApp("gallery", { openId: 123 }))
  const openApp = useCallback((id, data) => {
    const target = apps.find((a) => a.id === id);
    if (!target) return;
    setLauncher(false);
    setQuery("");
    if (target.run) return target.run(); // 화면 없이 바로 실행되는 앱 (캡쳐)
    setStage("home");
    setAppId(id);
    setPayload(data ? { ...data } : null);
  }, []);

  // AI·음성도 앱을 열 수 있게 공통 명령으로 등록 (src/shared/commands.js)
  useEffect(
    () =>
      registerCommand({
        id: "app.open",
        title: "앱 열기",
        description: `앱을 열어요. 앱 이름: ${apps.map((a) => `${a.id}(${a.name})`).join(", ")}`,
        params: { app: "앱 id", payload: "앱에 넘길 정보 (선택)" },
        run: ({ app, payload }) => {
          openApp(app, payload);
          return { opened: app };
        },
      }),
    [openApp]
  );

  const closeApp = () => {
    setAppId(null);
    setFull(false);
  };

  // 시작 화면(인트로)으로 돌아가기 (설정 앱에서 불러요)
  const goIntro = useCallback(() => {
    setAppId(null);
    setFull(false);
    setLauncher(false);
    setStage("intro");
  }, []);

  // 툴바 아이콘을 눌렀을 때: 지금 열려 있는 앱을 또 누르면 홈 화면으로, 아니면 그 앱 열기
  const onDockClick = (id) => {
    if (id === appId && !launcher) closeApp();
    else openApp(id);
  };

  // Oort 창이 최대화되면 모서리를 각지게
  useEffect(() => window.electronAPI?.onMaximized?.(setMaxed), []);

  // 앱스 화면에서 Esc 누르면 닫기
  useEffect(() => {
    if (!launcher) return;
    const onKey = (e) => e.key === "Escape" && setLauncher(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [launcher]);

  const win = (action) => window.electronAPI?.winControl?.(action);
  const q = query.trim().toLowerCase();
  const found = apps.filter((a) => a.name.toLowerCase().includes(q));
  const onIntro = stage === "intro";

  return (
    <div style={{ ...s.root, borderRadius: maxed ? 0 : 18 }}>
      {onIntro ? (
        <Intro onStart={() => setStage("home")} />
      ) : (
        <>
          {/* 홈 화면 배경 (src/shell/HomeBackground.jsx) */}
          <HomeBackground />

          {/* 앱이 안 열려 있을 때: 가운데 인사말 + 아래 안내 */}
          {!current && !launcher && (
            <>
              <Greeting />
              <p style={s.hint}>아래 툴바에서 앱을 골라 보세요</p>
            </>
          )}

          {/* 앱 창 */}
          {current && (
            <div key={current.id} className="pop" style={{ ...s.appWin, ...(full ? s.appWinFull : {}) }}>
              <div style={s.appBar}>
                <div style={s.lights}>
                  <button style={{ ...s.light, background: "#ff5f57" }} onClick={closeApp} aria-label="앱 닫기" title="닫기" />
                  <button style={{ ...s.light, background: "#febc2e" }} onClick={closeApp} aria-label="홈으로" title="홈으로" />
                  <button style={{ ...s.light, background: "#28c840" }} onClick={() => setFull(!full)} aria-label="창 크게 보기" title={full ? "원래 크기로" : "크게 보기"} />
                </div>
                <span style={s.appTitle}>{current.name}</span>
              </div>
              <div style={s.appBody}>
                <current.Component key={current.id} openApp={openApp} goIntro={goIntro} payload={payload} />
              </div>
            </div>
          )}

          {/* 앱스 화면 */}
          {launcher && (
            <div style={s.launcher}>
              <button style={s.launcherClose} onClick={() => setLauncher(false)} aria-label="앱 목록 닫기" />
              <div style={s.launcherInner}>
                <label style={s.launcherSearch}>
                  <Icon name="search" size={16} />
                  <input
                    className="launcher-input"
                    style={s.launcherInput}
                    placeholder="앱 검색"
                    aria-label="앱 검색"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && !e.nativeEvent.isComposing && found[0]) openApp(found[0].id);
                    }}
                    autoFocus
                  />
                </label>
                <div style={s.launcherGrid}>
                  {found.map((a) => (
                    <button key={a.id} className="launcher-app" style={s.launcherApp} onClick={() => openApp(a.id)}>
                      <AppIcon app={a} size={88} />
                      {a.name}
                    </button>
                  ))}
                  {found.length === 0 && <p style={s.noApp}>찾는 앱이 없어요</p>}
                </div>
              </div>
            </div>
          )}

          {/* 아래 빠른 툴바 */}
          <div style={s.dockRow}>
            <nav style={s.dock} aria-label="빠른 도구 모음">
              {apps.filter((a) => a.dock).map((a) => (
                <div key={a.id} style={s.dockItem}>
                  <button className="dock-btn" data-label={a.name} onClick={() => onDockClick(a.id)} aria-label={a.name}>
                    <AppIcon app={a} size={52} />
                  </button>
                  <span style={{ ...s.dot, background: a.id === appId ? "var(--text)" : "transparent" }} />
                </div>
              ))}
              <div style={s.dockLine} />
              <div style={s.dockItem}>
                <button
                  className="dock-btn"
                  data-label="앱스"
                  style={{ ...s.dockBtn, ...(launcher ? s.appsOn : s.appsOff) }}
                  onClick={() => setLauncher(!launcher)}
                  aria-label="앱스"
                  aria-pressed={launcher}
                >
                  <Icon name="grid" size={26} />
                </button>
                <span style={s.dot} />
              </div>
            </nav>
          </div>
        </>
      )}

      {/* 맨 위 줄: 잡고 끌면 Oort 창이 움직여요. 오른쪽은 Oort 창 버튼 */}
      <div style={{ ...s.topBar, color: onIntro ? "rgba(255,255,255,0.75)" : "var(--text)" }}>
        {!onIntro && <span className="oort-word" style={s.topWord}>Oort.</span>}
        <div style={s.topBtns}>
          {!onIntro && (
            <button
              style={s.topBtn}
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              aria-label={theme === "dark" ? "라이트 모드로 바꾸기" : "다크 모드로 바꾸기"}
              title={theme === "dark" ? "라이트 모드로" : "다크 모드로"}
            >
              <Icon name={theme === "dark" ? "sun" : "moon"} size={16} />
            </button>
          )}
          <button style={s.topBtn} onClick={() => win("minimize")} aria-label="Oort 최소화" title="최소화">
            <Icon name="minus" size={16} />
          </button>
          <button style={s.topBtn} onClick={() => win("maximize")} aria-label="Oort 최대화" title="최대화">
            <Icon name="square" size={14} />
          </button>
          <button style={s.topBtn} onClick={() => win("close")} aria-label="Oort 닫기" title="닫기">
            <Icon name="close" size={16} />
          </button>
        </div>
      </div>

      {/* 화면이 안 보여도 항상 켜져 있어야 하는 부분 (예: 갤러리의 캡쳐 받기) */}
      {apps.filter((a) => a.Background).map((a) => (
        <a.Background key={a.id} openApp={openApp} />
      ))}
    </div>
  );
}

const s = {
  root: { position: "fixed", inset: 0, overflow: "hidden", boxSizing: "border-box", border: "1px solid var(--line)", background: "#0b0b0c", color: "var(--text)", fontFamily: "'Pretendard', 'Malgun Gothic', sans-serif", textAlign: "left" },

  topBar: { position: "absolute", top: 0, left: 0, right: 0, zIndex: 40, height: 40, display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 8px 0 22px", WebkitAppRegion: "drag", userSelect: "none" },
  topWord: { fontSize: 22, letterSpacing: -1, opacity: 0.8 },
  topBtns: { marginLeft: "auto", display: "flex", gap: 2, WebkitAppRegion: "no-drag" },
  topBtn: { width: 34, height: 28, display: "flex", alignItems: "center", justifyContent: "center", border: "none", borderRadius: 8, background: "transparent", color: "inherit", opacity: 0.75 },

  hint: { position: "absolute", left: 0, right: 0, bottom: 112, margin: 0, textAlign: "center", fontSize: 14, color: "var(--text)", opacity: 0.75 },

  appWin: { position: "absolute", top: 48, left: 48, right: 48, bottom: 108, zIndex: 10, display: "flex", flexDirection: "column", overflow: "hidden", borderRadius: 18, background: "var(--win)", border: "1px solid var(--line)", boxShadow: "0 30px 80px rgba(20,20,60,0.3)", transition: "top .2s, left .2s, right .2s, bottom .2s" },
  appWinFull: { top: 40, left: 10, right: 10, bottom: 100 },
  appBar: { position: "relative", flex: "none", height: 40, display: "flex", alignItems: "center", padding: "0 16px", borderBottom: "1px solid var(--line)" },
  lights: { position: "relative", zIndex: 1, display: "flex", gap: 8 },
  light: { width: 14, height: 14, padding: 0, border: "1px solid rgba(0,0,0,0.12)", borderRadius: "50%" },
  appTitle: { position: "absolute", left: 0, right: 0, textAlign: "center", fontSize: 13, fontWeight: 600, color: "var(--sub)", pointerEvents: "none" },
  appBody: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" },

  dockRow: { position: "absolute", left: 0, right: 0, bottom: 14, zIndex: 30, display: "flex", justifyContent: "center", pointerEvents: "none" },
  dock: { display: "flex", alignItems: "flex-start", gap: 10, padding: "8px 10px 5px", borderRadius: 24, background: "var(--glass)", backdropFilter: "saturate(180%) blur(30px)", border: "0.5px solid var(--glass-line)", boxShadow: "inset 0 1px 0 rgba(255,255,255,0.35), 0 0 0 0.5px rgba(0,0,0,0.08), 0 14px 40px rgba(20,20,60,0.25)", pointerEvents: "auto" },
  dockItem: { display: "flex", flexDirection: "column", alignItems: "center", gap: 4 },
  dockBtn: { width: 52, height: 52, padding: 0, display: "flex", alignItems: "center", justifyContent: "center", border: "none", borderRadius: "23%", color: "#fff", boxShadow: "inset 0 0 0 0.5px rgba(0,0,0,0.08), 0 1px 1.5px rgba(0,0,0,0.12), 0 6px 14px -5px rgba(0,0,0,0.35)" },
  dot: { width: 4, height: 4, borderRadius: "50%", background: "transparent", opacity: 0.75 },
  dockLine: { width: 1, height: 44, marginTop: 4, background: "var(--dock-line)" },
  appsOff: { background: "var(--input)", color: "var(--accent)" },
  appsOn: { background: "var(--accent-btn)", color: "#fff" },

  launcher: { position: "absolute", inset: 0, zIndex: 20, background: "rgba(28,30,64,0.55)", backdropFilter: "blur(28px)" },
  launcherClose: { position: "absolute", inset: 0, width: "100%", height: "100%", padding: 0, border: "none", background: "transparent", cursor: "default" },
  launcherInner: { position: "absolute", inset: "40px 0 96px 0", overflowY: "auto", display: "flex", flexDirection: "column", alignItems: "center", pointerEvents: "none" },
  launcherSearch: { flex: "none", marginTop: 16, width: 280, maxWidth: "80%", height: 40, boxSizing: "border-box", padding: "0 14px", display: "flex", alignItems: "center", gap: 8, borderRadius: 12, background: "rgba(255,255,255,0.22)", color: "#fff", pointerEvents: "auto" },
  launcherInput: { flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", fontSize: 14, color: "#fff" },
  launcherGrid: { margin: "auto 0", padding: "28px 24px", display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "32px 40px", maxWidth: 640 },
  launcherApp: { width: 110, padding: 0, display: "flex", flexDirection: "column", alignItems: "center", gap: 10, border: "none", background: "transparent", color: "#fff", fontSize: 14, fontWeight: 500, pointerEvents: "auto" },
  bigIcon: { width: 88, height: 88, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 24, boxShadow: "0 8px 20px rgba(0,0,0,0.28)" },
  noApp: { color: "rgba(255,255,255,0.85)", fontSize: 14 },
};
