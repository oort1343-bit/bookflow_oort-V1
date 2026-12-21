import { useState, useEffect, useCallback, useRef } from "react";
import apps from "./apps/index.js";
import Icon from "./shared/Icon.jsx";
import AppIcon from "./shared/AppIcon.jsx";
import { toggleFullScreen, onFullScreenChange } from "./shell/fullscreen.js";
import Intro, { getShowIntro } from "./shell/Intro.jsx";
import HomeBackground from "./shell/HomeBackground.jsx";
import Greeting from "./shell/Greeting.jsx";
import MenuBar from "./shell/MenuBar.jsx";
import Widgets from "./shell/Widgets.jsx";
import Stacks from "./shell/Stacks.jsx";
import { registerCommand } from "./shared/commands.js";
import { useDock, toggleDock, isInDock, moveInDock } from "./shared/dock.js";
import "./shell/shell.css";

// 🖥 Oort 바깥 틀
//   1) 인트로 화면 (src/shell/Intro.jsx) → "시작하기"
//   2) 홈 화면: 천천히 움직이는 그라데이션 + 아래 툴바
//   3) 툴바에서 앱을 누르면 홈 위에 둥근 앱 창이 열려요
// 앱 하나하나의 내용은 src/apps/앱이름 폴더에 있어요. 여기는 틀만 담당해요.

const screens = apps.filter((a) => a.Component); // 화면이 있는 앱들
// 길게 누르기: 누른 채로 HOLD_MS 가 지나면 onHold 를 불러요. 그 뒤의 클릭은 무시해요.
// 오른쪽 클릭으로도 똑같이 불러요 (마우스로 빨리 하고 싶을 때)
const HOLD_MS = 550;
function useLongPress(onHold) {
  const timer = useRef(0);
  const held = useRef(false);
  const [pressing, setPressing] = useState(null);
  const cancel = () => {
    clearTimeout(timer.current);
    setPressing(null);
  };
  return {
    pressing,
    bind: (id) => ({
      onPointerDown: (e) => {
        if (e.button !== 0) return;
        held.current = false;
        setPressing(id);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => {
          held.current = true;
          setPressing(null);
          onHold(id);
        }, HOLD_MS);
      },
      onPointerUp: cancel,
      onPointerLeave: cancel,
      onPointerCancel: cancel,
      onContextMenu: (e) => {
        e.preventDefault();
        cancel();
        onHold(id);
      },
      onClickCapture: (e) => {
        if (held.current) {
          held.current = false;
          e.preventDefault();
          e.stopPropagation();
        }
      },
    }),
  };
}

const LAUNCHER = { id: "launcher", name: "앱스", icon: "grid" }; // 독 끝의 "앱스" 버튼 아이콘 (그림은 src/shared/appArt.jsx)

export default function App() {
  const [stage, setStage] = useState(() => (getShowIntro() ? "intro" : "home")); // "intro" 또는 "home" (설정에서 인트로를 끄면 바로 홈)
  const [appId, setAppId] = useState(null); // 지금 열린 앱 (없으면 홈 화면만)
  const [alive, setAlive] = useState([]); // keepAlive 앱 중 켜 둔 것들 (창을 숨겨도 뒤에서 계속 돌아가요)
  const [payload, setPayload] = useState(null); // 앱을 열면서 같이 넘겨주는 정보
  const [launcher, setLauncher] = useState(false); // 앱스 화면이 열려 있는지
  const [query, setQuery] = useState("");
  const [full, setFull] = useState(false); // 앱 창을 크게 펼쳤는지
  const [maxed, setMaxed] = useState(false); // Oort 창이 최대화됐는지

  const current = screens.find((a) => a.id === appId) || null;
  const dockIds = useDock();
  // 끌어서 순서 바꾸기: drag = { id, index } (끄는 동안 미리 보여줄 자리)
  const [drag, setDrag] = useState(null);
  const shownIds = (() => {
    if (!drag) return dockIds;
    const rest = dockIds.filter((x) => x !== drag.id);
    const at = Math.max(0, Math.min(drag.index, rest.length));
    return [...rest.slice(0, at), drag.id, ...rest.slice(at)];
  })();
  const dockApps = shownIds.map((id) => apps.find((a) => a.id === id)).filter(Boolean);
  const startDrag = (e, id) => {
    e.dataTransfer.setData("text/oort-app", id);
    e.dataTransfer.effectAllowed = "move";
    setTimeout(() => setDrag({ id, index: dockIds.includes(id) ? dockIds.indexOf(id) : dockIds.length }), 0);
  };
  // 독 위에서 마우스 위치로 들어갈 자리 계산
  const onDockDragOver = (e) => {
    if (!drag) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    const items = [...e.currentTarget.querySelectorAll("[data-dock-id]")].filter((el) => el.dataset.dockId !== drag.id);
    let index = items.length;
    for (let i = 0; i < items.length; i++) {
      const r = items[i].getBoundingClientRect();
      if (e.clientX < r.left + r.width / 2) {
        index = i;
        break;
      }
    }
    if (index !== drag.index) setDrag({ ...drag, index });
  };
  // 툴바 아이콘을 툴바 밖(위쪽)으로 끌어내 놓으면 툴바에서 빼요 (macOS 독처럼)
  const navRef = useRef(null);
  const onDockDragEnd = (e, id) => {
    setDrag(null);
    if (e.dataTransfer.dropEffect !== "none" || !navRef.current) return;
    const r = navRef.current.getBoundingClientRect();
    if (e.clientY > 0 && e.clientY < r.top - 40) onHoldApp(id);
  };
  const onDockDrop = (e) => {
    e.preventDefault();
    if (!drag) return;
    const isNew = !dockIds.includes(drag.id);
    moveInDock(drag.id, drag.index);
    if (isNew) setJustAdded(drag.id);
    setDrag(null);
  };
  const [toast, setToast] = useState(null); // { text, key }
  const [justAdded, setJustAdded] = useState(null);
  const toastTimer = useRef(0);

  // 앱을 툴바에 넣거나 빼기 (앱스 화면에서 길게 누르기, 툴바에서 길게 누르기)
  const onHoldApp = useCallback((id) => {
    const app = apps.find((a) => a.id === id);
    if (!app) return;
    const added = toggleDock(id);
    setJustAdded(added ? id : null);
    const code = app.name.charCodeAt(app.name.length - 1) - 0xac00;
    const josa = code >= 0 && code <= 11171 && code % 28 !== 0 ? "을" : "를"; // 받침이 있으면 "을"
    setToast({ text: added ? `${app.name}${josa} 아래 툴바에 넣었어요` : `${app.name}${josa} 툴바에서 뺐어요`, key: Date.now() });
    clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 2200);
  }, []);
  const hold = useLongPress(onHoldApp);

  // 전체 화면이 되면 빠져나오는 법을 잠깐 알려 주기
  useEffect(
    () =>
      onFullScreenChange((on) => {
        if (!on) return;
        setToast({ text: "전체 화면이에요 · F11 을 누르면 원래대로 돌아와요", key: Date.now() });
        clearTimeout(toastTimer.current);
        toastTimer.current = setTimeout(() => setToast(null), 3500);
      }),
    []
  );

  // 앱 열기 (다른 앱에서도 부를 수 있어요. 예: openApp("gallery", { openId: 123 }))
  const openApp = useCallback((id, data) => {
    const target = apps.find((a) => a.id === id);
    if (!target) return;
    setLauncher(false);
    setQuery("");
    if (target.run) return target.run(); // 화면 없이 바로 실행되는 앱 (캡쳐)
    setStage("home");
    setAppId(id);
    if (target.keepAlive) setAlive((list) => (list.includes(id) ? list : [...list, id]));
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

  // 노란 버튼: 홈으로 (켜 둔 앱은 뒤에서 계속)
  const closeApp = () => {
    setAppId(null);
    setFull(false);
  };
  // 빨간 버튼: 완전히 닫기 (음악도 멈춰요)
  const quitApp = () => {
    setAlive((list) => list.filter((x) => x !== appId));
    closeApp();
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

  // ⌨️ 키보드
  //   Esc    : 앱스 화면 닫기 → 없으면 지금 앱 창 닫기(홈으로). 글자를 쓰는 중이거나 메뉴 등이 먼저 Esc 를 썼으면 안 닫아요.
  //   Ctrl+W : 지금 앱 창 닫기(홈으로). 오르트 전체는 안 꺼져요 (electron/main.cjs 에서 기본 메뉴 단축키를 막아 둠)
  //   Ctrl+Shift+F : 지금 앱 창 크게 / 원래대로 (초록 버튼과 같아요)
  //   F11          : 오르트 전체 화면 (작업 표시줄까지 가리기) / 원래대로 (src/shell/fullscreen.js)
  const closeRef = useRef(null);
  const fullRef = useRef(null);
  useEffect(() => {
    closeRef.current = () => {
      if (launcher) setLauncher(false);
      else if (appId) closeApp();
    };
    fullRef.current = () => {
      if (appId && !launcher) setFull((f) => !f);
    };
  });
  useEffect(() => {
    if (stage !== "home") return;
    const onKey = (e) => {
      if (e.defaultPrevented || e.isComposing) return;
      if (e.key === "Escape") {
        const t = e.target;
        const typing = t?.closest?.("input, textarea, select, [contenteditable=''], [contenteditable='true']");
        if (typing && !t.classList?.contains("launcher-input")) return; // 쓰던 칸에서 Esc 는 그 칸의 몫
        closeRef.current();
      } else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === "w") {
        e.preventDefault();
        closeRef.current();
      } else if (e.key === "F11") {
        e.preventDefault();
        toggleFullScreen();
      } else if ((e.ctrlKey || e.metaKey) && e.shiftKey && !e.altKey && e.key.toLowerCase() === "f") {
        e.preventDefault();
        fullRef.current();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [stage]);


  // 앱 창 하나 그리기 (visible 이 false 면 숨겨 두기만 해요)
  const renderWin = (a, visible) => (
    <div
      key={a.id}
      className={`app-win${visible ? " pop" : ""}`}
      aria-hidden={!visible}
      style={{ ...s.appWin, ...(full ? s.appWinFull : {}), ...(visible ? null : s.appWinHidden) }}
    >
      <div style={s.appBar}>
        <div className="traffic-group" style={s.lights}>
          <button className="traffic" style={{ background: "#ff5f57" }} onClick={quitApp} aria-label="앱 닫기" title={a.keepAlive ? "완전히 닫기" : "닫기"}>
            <svg width="6" height="6" viewBox="0 0 6 6" aria-hidden="true"><path d="M1 1l4 4M5 1L1 5" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" /></svg>
          </button>
          <button className="traffic" style={{ background: "#febc2e" }} onClick={closeApp} aria-label="홈으로" title={a.keepAlive ? "홈으로 (뒤에서 계속)" : "홈으로"}>
            <svg width="6" height="6" viewBox="0 0 6 6" aria-hidden="true"><path d="M0.8 3h4.4" stroke="currentColor" strokeWidth="1.1" strokeLinecap="round" /></svg>
          </button>
          <button className="traffic" style={{ background: "#28c840" }} onClick={() => setFull(!full)} aria-label="창 크게 보기" title={full ? "원래 크기로" : "크게 보기"}>
            <svg width="6" height="6" viewBox="0 0 6 6" aria-hidden="true"><path d="M1 3.6V1h2.6zM5 2.4V5H2.4z" fill="currentColor" /></svg>
          </button>
        </div>
        <span style={s.appTitle}>{a.name}</span>
      </div>
      <div style={s.appBody}>
        <a.Component openApp={openApp} goIntro={goIntro} payload={visible ? payload : null} />
      </div>
    </div>
  );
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
          {/* 바탕화면: 왼쪽 위젯, 오른쪽 스택. 앱 창이 열리면 흐려져요 */}
          <Widgets dim={!!current || launcher} openApp={openApp} />
          <Stacks dim={!!current || launcher} openApp={openApp} />

          {!current && !launcher && (
            <div className="home-center">
              <Greeting />
              <p style={s.hint}>아래 툴바에서 앱을 골라 보세요</p>
            </div>
          )}

          {/* 앱 창: 지금 연 앱 하나 + 뒤에서 켜 둔 앱들(keepAlive, 숨겨 둠) */}
          {current && !current.keepAlive && renderWin(current, true)}
          {alive.map((id) => {
            const a = screens.find((x) => x.id === id);
            return a ? renderWin(a, a.id === appId) : null;
          })}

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
                    <button
                      key={a.id}
                      className={`launcher-app${hold.pressing === a.id ? " pressing" : ""}`}
                      style={s.launcherApp}
                      onClick={() => openApp(a.id)}
                      title="길게 누르면 아래 툴바에 넣거나 빼요. 아래 툴바로 끌어다 놓아도 돼요"
                      draggable
                      onDragStart={(e) => startDrag(e, a.id)}
                      onDragEnd={() => setDrag(null)}
                      {...hold.bind(a.id)}
                    >
                      <span style={{ position: "relative" }}>
                        <AppIcon app={a} size={88} />
                        {isInDock(a.id) && <span style={s.inDock} title="툴바에 있어요" />}
                      </span>
                      {a.name}
                    </button>
                  ))}
                  {found.length === 0 && <p style={s.noApp}>찾는 앱이 없어요</p>}
                </div>
                <p style={{ ...s.launcherTip, opacity: toast ? 0 : 1 }}>앱을 길게 누르면 툴바에 넣거나 빼요 · 툴바로 끌어다 놓아도 돼요</p>
              </div>
            </div>
          )}

          {/* 아래 빠른 툴바 */}
          <div style={s.dockRow}>
            <nav ref={navRef} style={{ ...s.dock, ...(drag ? s.dockDragging : null) }} aria-label="빠른 도구 모음" onDragOver={onDockDragOver} onDrop={onDockDrop}>
              {dockApps.map((a) => (
                <div
                  key={a.id}
                  data-dock-id={a.id}
                  style={{ ...s.dockItem, ...(drag?.id === a.id ? s.dockGhost : null) }}
                  className={`dock-slot${a.id === justAdded ? " dock-new" : ""}`}
                >
                  <button
                    className="dock-btn"
                    data-label={a.name}
                    onClick={() => onDockClick(a.id)}
                    aria-label={a.name}
                    draggable
                    onDragStart={(e) => startDrag(e, a.id)}
                    onDragEnd={(e) => onDockDragEnd(e, a.id)}
                    onContextMenu={(e) => {
                      e.preventDefault();
                      onHoldApp(a.id);
                    }}
                  >
                    <AppIcon app={a} size={52} />
                  </button>
                  <span style={{ ...s.dot, background: a.id === appId || alive.includes(a.id) ? "var(--text)" : "transparent" }} />
                </div>
              ))}
              {dockApps.length > 0 && <div style={s.dockLine} />}
              <div style={s.dockItem}>
                <button
                  className="dock-btn"
                  data-label="앱스"
                  onClick={() => setLauncher(!launcher)}
                  aria-label="앱스"
                  aria-pressed={launcher}
                >
                  <AppIcon app={LAUNCHER} size={52} />
                </button>
                <span style={{ ...s.dot, background: launcher ? "var(--text)" : "transparent" }} />
              </div>
            </nav>
          </div>
        </>
      )}

      {/* 툴바에 넣고 뺄 때 잠깐 뜨는 알림 */}
      {toast && (
        <div key={toast.key} className="dock-toast" role="status">
          {toast.text}
        </div>
      )}

      {/* 맨 위 메뉴 막대: 잡고 끌면 Oort 창이 움직여요 (src/shell/MenuBar.jsx) */}
      <MenuBar appName={current?.name} onIntro={onIntro} onOpenApp={openApp} />

      {/* 화면이 안 보여도 항상 켜져 있어야 하는 부분 (예: 갤러리의 캡쳐 받기) */}
      {apps.filter((a) => a.Background).map((a) => (
        <a.Background key={a.id} openApp={openApp} />
      ))}
    </div>
  );
}

const s = {
  root: { position: "fixed", inset: 0, overflow: "hidden", boxSizing: "border-box", border: "0.5px solid var(--win-line)", background: "#0b0b0c", color: "var(--text)", fontFamily: "var(--font)", textAlign: "left", letterSpacing: "-0.01em" },


  hint: { position: "absolute", left: 0, right: 0, bottom: 108, margin: 0, textAlign: "center", fontSize: 13, fontWeight: 500, color: "var(--home-text)", opacity: 0.55, letterSpacing: -0.1 },

  appWin: { position: "absolute", top: 46, left: 44, right: 44, bottom: 104, zIndex: 10, display: "flex", flexDirection: "column", overflow: "hidden", borderRadius: 12, background: "var(--win)", boxShadow: "var(--win-shadow)", transition: "top .28s cubic-bezier(.2,.8,.2,1), left .28s cubic-bezier(.2,.8,.2,1), right .28s cubic-bezier(.2,.8,.2,1), bottom .28s cubic-bezier(.2,.8,.2,1)" },
  appWinFull: { top: 40, left: 8, right: 8, bottom: 96 },
  appWinHidden: { visibility: "hidden", pointerEvents: "none", zIndex: 5 },
  appBar: { position: "relative", flex: "none", height: 38, display: "flex", alignItems: "center", padding: "0 14px", borderBottom: "0.5px solid var(--line)", background: "var(--bar)" },
  lights: { position: "relative", zIndex: 1, display: "flex", gap: 8 },
  appTitle: { position: "absolute", left: 0, right: 0, textAlign: "center", fontSize: 13, fontWeight: 600, color: "var(--text)", opacity: 0.85, letterSpacing: -0.1, pointerEvents: "none" },
  appBody: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" },

  dockRow: { position: "absolute", left: 0, right: 0, bottom: 12, zIndex: 30, display: "flex", justifyContent: "center", pointerEvents: "none" },
  dock: { display: "flex", alignItems: "flex-start", gap: 8, padding: "7px 8px 4px", borderRadius: 22, background: "var(--glass)", backdropFilter: "saturate(180%) blur(36px)", WebkitBackdropFilter: "saturate(180%) blur(36px)", border: "0.5px solid var(--glass-line)", boxShadow: "var(--glass-shadow)", pointerEvents: "auto" },
  dockDragging: { boxShadow: "var(--glass-shadow), 0 0 0 2px color-mix(in srgb, var(--accent-btn) 45%, transparent)" },
  dockGhost: { opacity: 0.35 },
  dockItem: { display: "flex", flexDirection: "column", alignItems: "center", gap: 3 },
  dot: { width: 4, height: 4, borderRadius: "50%", background: "transparent", opacity: 0.7 },
  dockLine: { width: 0.5, alignSelf: "stretch", margin: "4px 3px 10px", background: "var(--dock-line)" },

  launcher: { position: "absolute", inset: 0, zIndex: 20, background: "var(--launcher-dim)", backdropFilter: "saturate(180%) blur(40px)", WebkitBackdropFilter: "saturate(180%) blur(40px)", animation: "launcherIn .22s ease-out both" },
  launcherClose: { position: "absolute", inset: 0, width: "100%", height: "100%", padding: 0, border: "none", background: "transparent", cursor: "default" },
  launcherInner: { position: "absolute", inset: "40px 0 96px 0", overflowY: "auto", display: "flex", flexDirection: "column", alignItems: "center", pointerEvents: "none" },
  launcherSearch: { flex: "none", marginTop: 18, width: 260, maxWidth: "80%", height: 34, boxSizing: "border-box", padding: "0 12px", display: "flex", alignItems: "center", gap: 7, borderRadius: 10, background: "rgba(255,255,255,0.14)", boxShadow: "inset 0 0 0 0.5px rgba(255,255,255,0.22)", color: "rgba(255,255,255,0.8)", pointerEvents: "auto" },
  launcherInput: { flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", fontSize: 13.5, color: "#fff" },
  launcherGrid: { margin: "auto 0", padding: "28px 24px", display: "flex", flexWrap: "wrap", justifyContent: "center", gap: "30px 36px", maxWidth: 660 },
  launcherApp: { width: 108, padding: "6px 0", display: "flex", flexDirection: "column", alignItems: "center", gap: 10, border: "none", background: "transparent", color: "rgba(255,255,255,0.95)", fontSize: 13, fontWeight: 500, letterSpacing: -0.1, textShadow: "0 1px 3px rgba(0,0,0,0.35)", pointerEvents: "auto" },
  inDock: { position: "absolute", left: "50%", bottom: -9, width: 5, height: 5, marginLeft: -2.5, borderRadius: "50%", background: "rgba(255,255,255,0.85)" },
  launcherTip: { flex: "none", margin: "0 0 4px", fontSize: 12, color: "rgba(255,255,255,0.6)", pointerEvents: "none" },
  noApp: { color: "rgba(255,255,255,0.8)", fontSize: 14 },
};
