import { useState } from "react";
import Icon from "../../shared/Icon.jsx";
import { getZoom, setZoom } from "../../shell/zoom.js";
import { useTheme, setTheme, useStyle, setStyle } from "../../shared/theme.js";
import { WALLPAPERS, useWallpaper, setWallpaper } from "../../shell/wallpapers.jsx";
import { PaperThumb } from "../../shell/MenuBar.jsx";
import { usePhase } from "../../shell/HomeBackground.jsx";
import { getShowIntro, setShowIntro } from "../../shell/Intro.jsx";
import { useFullScreen, setFullScreen } from "../../shell/fullscreen.js";

// ⚙️ 설정 앱
// 이 폴더(src/apps/settings) 안만 고치면 설정 앱만 바뀌어요.

const MODES = [
  { key: "light", label: "라이트" },
  { key: "dark", label: "다크" },
];

// 화면 모드 고르는 작은 미리보기 그림
function ModePreview({ mode }) {
  const dark = mode === "dark";
  return (
    <svg viewBox="0 0 120 78" width="120" height="78" aria-hidden="true" style={{ display: "block", borderRadius: 8 }}>
      <rect width="120" height="78" fill={dark ? "#0c0c10" : "#e7ebf3"} />
      <circle cx="20" cy="10" r="34" fill={dark ? "#1d2c52" : "#c3d3f5"} opacity="0.9" />
      <circle cx="104" cy="70" r="30" fill={dark ? "#3a1d3c" : "#f3d3e1"} opacity="0.9" />
      <rect x="14" y="12" width="92" height="50" rx="5" fill={dark ? "#1e1e20" : "#ffffff"} />
      <rect x="14" y="12" width="30" height="50" rx="5" fill={dark ? "#19191b" : "#f5f5f7"} />
      <circle cx="20" cy="18" r="1.6" fill="#ff5f57" /><circle cx="25" cy="18" r="1.6" fill="#febc2e" /><circle cx="30" cy="18" r="1.6" fill="#28c840" />
      <rect x="18" y="26" width="22" height="5" rx="2" fill="#0a84ff" opacity="0.35" />
      <rect x="18" y="35" width="18" height="3" rx="1.5" fill={dark ? "#3a3a3e" : "#d8d8dd"} />
      <rect x="18" y="42" width="20" height="3" rx="1.5" fill={dark ? "#3a3a3e" : "#d8d8dd"} />
      <rect x="52" y="24" width="40" height="5" rx="2" fill={dark ? "#f5f5f7" : "#1d1d1f"} opacity="0.85" />
      <rect x="52" y="34" width="46" height="3" rx="1.5" fill={dark ? "#4a4a4e" : "#d1d1d6"} />
      <rect x="52" y="41" width="38" height="3" rx="1.5" fill={dark ? "#4a4a4e" : "#d1d1d6"} />
      <rect x="40" y="66" width="40" height="8" rx="3" fill={dark ? "#ffffff" : "#ffffff"} opacity={dark ? 0.12 : 0.6} />
    </svg>
  );
}

function Row({ icon, title, children, last }) {
  return (
    <div style={{ ...s.row, ...(last ? null : s.rowLine) }}>
      {icon && <span style={{ ...s.rowIcon, background: icon[1] }}><Icon name={icon[0]} size={15} stroke={2} /></span>}
      <span style={s.rowTitle}>{title}</span>
      <div style={s.rowRight}>{children}</div>
    </div>
  );
}

function SettingsApp({ goIntro }) {
  const theme = useTheme();
  const style = useStyle();
  const wp = useWallpaper();
  const phase = usePhase();
  const [zoom, setZoomState] = useState(getZoom);
  const [showIntro, setShowIntroState] = useState(getShowIntro);
  const fullscreen = useFullScreen();
  const toggleIntro = () => {
    setShowIntro(!showIntro);
    setShowIntroState(!showIntro);
  };
  const changeZoom = (z) => {
    setZoom(z);
    setZoomState(getZoom());
  };

  return (
    <div style={s.page}>
      <div style={s.inner}>
        <h1 style={s.h1}>설정</h1>

        <h2 style={s.h2}>모양</h2>
        <section style={s.card}>
          <div style={s.modes}>
            {MODES.map((m) => (
              <button key={m.key} onClick={() => setTheme(m.key)} aria-pressed={theme === m.key} style={s.mode}>
                <span style={{ ...s.modePic, ...(theme === m.key ? s.modePicOn : null) }}>
                  <ModePreview mode={m.key} />
                </span>
                <span style={{ ...s.modeLabel, ...(theme === m.key ? { color: "var(--text)", fontWeight: 600 } : null) }}>{m.label}</span>
              </button>
            ))}
          </div>
          {/* 🌌 미래 모드 (실험): 디자인만 바뀌고 기능은 그대로. 파일은 src/themes/future/ */}
          <div style={{ borderTop: "0.5px solid var(--line)" }}>
            <Row icon={["sparkle", "#7c5cff"]} title="미래 모드 (실험)" last>
              <span style={s.rowSub}>{style === "future" ? "밤하늘 유리 · 켜 둔 동안 다크" : "끄면 기본 오리진"}</span>
              <button
                role="switch"
                aria-checked={style === "future"}
                aria-label="미래 모드"
                onClick={() => setStyle(style === "future" ? "origin" : "future")}
                style={{ ...s.switch, ...(style === "future" ? s.switchOn : null) }}
              >
                <span style={{ ...s.knob, ...(style === "future" ? s.knobOn : null) }} />
              </button>
            </Row>
          </div>
        </section>

        <h2 style={s.h2}>배경화면</h2>
        <section style={s.card}>
          <div style={s.papers}>
            {WALLPAPERS.map((w) => (
              <button key={w.id} onClick={() => setWallpaper({ id: w.id })} aria-pressed={wp.id === w.id} style={s.mode}>
                <span style={{ ...s.paperPic, ...(wp.id === w.id ? s.modePicOn : null) }}>
                  <PaperThumb paper={w} phase={phase} />
                </span>
                <span style={{ ...s.modeLabel, ...(wp.id === w.id ? { color: "var(--text)", fontWeight: 600 } : null) }}>{w.name}</span>
              </button>
            ))}
          </div>
          <Row icon={["clock", "#ff9f0a"]} title="시간 따라 바뀌기" last>
            <span style={s.rowSub}>{wp.time === "clock" ? "새벽 · 낮 · 해질녘 · 밤" : "라이트는 낮, 다크는 밤"}</span>
            <button
              role="switch"
              aria-checked={wp.time === "clock"}
              aria-label="시간 따라 바뀌기"
              onClick={() => setWallpaper({ time: wp.time === "clock" ? "theme" : "clock" })}
              style={{ ...s.switch, ...(wp.time === "clock" ? s.switchOn : null) }}
            >
              <span style={{ ...s.knob, ...(wp.time === "clock" ? s.knobOn : null) }} />
            </button>
          </Row>
        </section>

        <h2 style={s.h2}>화면</h2>
        <section style={s.card}>
          <Row icon={["zoomIn", "#0a84ff"]} title="화면 크기">
            <button className="ui-icon-btn" onClick={() => changeZoom(zoom - 0.1)} aria-label="작게"><Icon name="minus" size={15} /></button>
            <span style={s.zoomVal}>{Math.round(zoom * 100)}%</span>
            <button className="ui-icon-btn" onClick={() => changeZoom(zoom + 0.1)} aria-label="크게"><Icon name="plus" size={15} /></button>
            <button className="ui-btn" onClick={() => changeZoom(1)} disabled={Math.abs(zoom - 1) < 0.005}>원래대로</button>
          </Row>
          <Row icon={["square", "#1d1d1f"]} title="전체 화면으로 쓰기">
            <span style={s.rowSub}>작업 표시줄까지 가려요 · F11</span>
            <button
              role="switch"
              aria-checked={fullscreen}
              aria-label="전체 화면으로 쓰기"
              onClick={() => setFullScreen(!fullscreen)}
              style={{ ...s.switch, ...(fullscreen ? s.switchOn : null) }}
            >
              <span style={{ ...s.knob, ...(fullscreen ? s.knobOn : null) }} />
            </button>
          </Row>
          <Row icon={["sparkle", "#af52de"]} title="켤 때 Oort. 시작 화면 보여 주기">
            <button
              role="switch"
              aria-checked={showIntro}
              aria-label="켤 때 시작 화면 보여 주기"
              onClick={toggleIntro}
              style={{ ...s.switch, ...(showIntro ? s.switchOn : null) }}
            >
              <span style={{ ...s.knob, ...(showIntro ? s.knobOn : null) }} />
            </button>
          </Row>
          <Row icon={["clockBack", "#5e5ce6"]} title="시작 화면 다시 보기" last>
            <button className="ui-btn" onClick={goIntro}>시작 화면으로</button>
          </Row>
        </section>

        <h2 style={s.h2}>단축키</h2>
        <section style={s.card}>
          <Row icon={["camera", "#30b158"]} title="화면 캡쳐"><kbd style={s.kbd}>Ctrl</kbd><kbd style={s.kbd}>Shift</kbd><kbd style={s.kbd}>Q</kbd></Row>
          <Row icon={["search", "#ff9f0a"]} title="확대 / 축소"><kbd style={s.kbd}>Ctrl</kbd><span style={s.plus}>+</span><span style={s.kbdText}>마우스 휠</span></Row>
          <Row icon={["back", "#8e8e93"]} title="원래 크기"><kbd style={s.kbd}>Ctrl</kbd><kbd style={s.kbd}>0</kbd></Row>
          <Row icon={["close", "#ff453a"]} title="앱 창 닫기"><kbd style={s.kbd}>Esc</kbd><span style={s.plus}>또는</span><kbd style={s.kbd}>Ctrl</kbd><kbd style={s.kbd}>W</kbd></Row>
          <Row icon={["square", "#30b158"]} title="앱 창 크게 / 원래대로"><kbd style={s.kbd}>Ctrl</kbd><kbd style={s.kbd}>Shift</kbd><kbd style={s.kbd}>F</kbd></Row>
          <Row icon={["square", "#1d1d1f"]} title="전체 화면 / 원래대로" last><kbd style={s.kbd}>F11</kbd></Row>
        </section>
        <p style={s.hint}>캡쳐 단축키는 electron/main.cjs 맨 위의 CAPTURE_KEY 에서 바꿀 수 있어요.</p>
      </div>
    </div>
  );
}

const s = {
  page: { flex: 1, minHeight: 0, overflowY: "auto", background: "var(--group)" },
  inner: { maxWidth: 560, margin: "0 auto", padding: "26px 28px 40px", boxSizing: "border-box" },
  h1: { margin: "0 0 18px", fontSize: 26, fontWeight: 700, letterSpacing: "-0.02em" },
  h2: { margin: "22px 0 7px 14px", fontSize: 12, fontWeight: 600, color: "var(--sub)", letterSpacing: 0.1 },
  card: { borderRadius: 12, background: "var(--card)", boxShadow: "0 0 0 0.5px var(--line), 0 1px 2px rgba(0,0,0,0.04)", overflow: "hidden" },
  modes: { display: "flex", gap: 18, padding: "16px 18px 12px" },
  mode: { display: "flex", flexDirection: "column", alignItems: "center", gap: 8, padding: 0, border: "none", background: "transparent", color: "var(--sub)" },
  modePic: { padding: 2, borderRadius: 11, boxShadow: "0 0 0 0.5px var(--line-strong)" },
  modePicOn: { boxShadow: "0 0 0 2.5px var(--accent-btn)" },
  modeLabel: { fontSize: 12.5 },
  papers: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 14, padding: "16px 18px 12px", borderBottom: "0.5px solid var(--line)" },
  paperPic: { width: "100%", padding: 2, borderRadius: 10, boxShadow: "0 0 0 0.5px var(--line-strong)", boxSizing: "border-box" },
  rowSub: { fontSize: 12, color: "var(--faint)", marginRight: 6 },
  switch: { position: "relative", width: 38, height: 22, flex: "none", padding: 0, border: "none", borderRadius: 11, background: "var(--line-strong)", transition: "background .2s" },
  switchOn: { background: "#30b158" },
  knob: { position: "absolute", top: 2, left: 2, width: 18, height: 18, borderRadius: "50%", background: "#fff", boxShadow: "0 1px 3px rgba(0,0,0,0.25)", transition: "transform .2s" },
  knobOn: { transform: "translateX(16px)" },
  row: { display: "flex", alignItems: "center", gap: 11, minHeight: 46, padding: "6px 14px" },
  rowLine: { borderBottom: "0.5px solid var(--line)" },
  rowIcon: { width: 24, height: 24, flex: "none", borderRadius: 6, display: "flex", alignItems: "center", justifyContent: "center", color: "#fff" },
  rowTitle: { flex: 1, fontSize: 13.5 },
  rowRight: { display: "flex", alignItems: "center", gap: 5, color: "var(--sub)", fontSize: 13 },
  zoomVal: { minWidth: 44, textAlign: "center", fontSize: 13, fontWeight: 600, color: "var(--text)", fontVariantNumeric: "tabular-nums" },
  kbd: { minWidth: 14, padding: "3px 7px", borderRadius: 6, background: "var(--hover)", boxShadow: "inset 0 -1px 0 var(--line-strong)", fontFamily: "var(--font)", fontSize: 12, fontWeight: 500, color: "var(--text)", textAlign: "center" },
  kbdText: { fontSize: 12.5 },
  plus: { fontSize: 12, color: "var(--faint)" },
  hint: { margin: "10px 14px 0", fontSize: 11.5, color: "var(--faint)" },
};

export default {
  id: "settings",
  name: "설정",
  icon: "sliders",
  color: ["#b4b4ba", "#6e6e74"],
  dock: false,
  Component: SettingsApp,
};
