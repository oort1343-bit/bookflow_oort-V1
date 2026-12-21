import { useEffect, useRef, useState } from "react";
import Icon from "../shared/Icon.jsx";
import { useTheme, setTheme } from "../shared/theme.js";
import { getZoom, setZoom } from "./zoom.js";
import { WALLPAPERS, useWallpaper, setWallpaper, useMinute } from "./wallpapers.jsx";
import { usePhase } from "./HomeBackground.jsx";
import { useHomeWeather } from "./homeData.js";
import Glyph from "../apps/weather/Glyph.jsx";

// ▔ 화면 맨 위 메뉴 막대 (macOS 메뉴 막대처럼)
//   왼쪽: Oort. + 지금 연 앱 이름
//   오른쪽: 날씨, 제어 센터, 날짜와 시각, Oort 창 버튼
// 줄 전체를 잡고 끌면 Oort 창이 움직여요 (버튼은 빼고).

function fmtDate(d) {
  return d.toLocaleDateString("ko-KR", { month: "long", day: "numeric", weekday: "short" });
}
function fmtTime(d) {
  return d.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });
}

export default function MenuBar({ appName, onIntro, onOpenApp }) {
  const now = useMinute();
  const weather = useHomeWeather();
  const [cc, setCc] = useState(false); // 제어 센터 열림
  const win = (action) => window.electronAPI?.winControl?.(action);

  if (onIntro) {
    return (
      <div className="menubar menubar-intro">
        <div className="menubar-right">
          <WinButtons win={win} />
        </div>
      </div>
    );
  }

  return (
    <div className="menubar">
      <span className="oort-word menubar-word">Oort.</span>
      {appName && <span className="menubar-app">{appName}</span>}
      <div className="menubar-right">
        {weather && (
          <button className="menubar-item" onClick={() => onOpenApp("weather")} title={`${weather.city} · ${weather.label}`}>
            <Glyph code={weather.code} day={weather.isDay} size={16} />
            <span>{Math.round(weather.temp)}°</span>
          </button>
        )}
        <button className={`menubar-item${cc ? " on" : ""}`} onClick={() => setCc(!cc)} aria-label="제어 센터" aria-expanded={cc} title="제어 센터">
          <Icon name="sliders" size={15} />
        </button>
        <span className="menubar-clock" title={now.toLocaleString("ko-KR")}>
          {fmtDate(now)}&nbsp;&nbsp;{fmtTime(now)}
        </span>
        <span className="menubar-sep" />
        <WinButtons win={win} />
      </div>
      {cc && <ControlCenter onClose={() => setCc(false)} />}
    </div>
  );
}

function WinButtons({ win }) {
  return (
    <>
      <button className="top-btn" onClick={() => win("minimize")} aria-label="Oort 최소화" title="최소화">
        <Icon name="minus" size={15} />
      </button>
      <button className="top-btn" onClick={() => win("maximize")} aria-label="Oort 최대화" title="최대화">
        <Icon name="square" size={13} />
      </button>
      <button className="top-btn close" onClick={() => win("close")} aria-label="Oort 닫기" title="닫기">
        <Icon name="close" size={15} />
      </button>
    </>
  );
}

// 🎛 제어 센터: 다크 모드, 화면 크기, 배경화면
function ControlCenter({ onClose }) {
  const theme = useTheme();
  const wp = useWallpaper();
  const phase = usePhase();
  const [zoom, setZoomState] = useState(getZoom);
  const ref = useRef(null);

  // 바깥을 누르거나 Esc 를 누르면 닫기
  useEffect(() => {
    const onDown = (e) => {
      if (ref.current && !ref.current.contains(e.target) && !e.target.closest?.('[aria-label="제어 센터"]')) onClose();
    };
    const onKey = (e) => {
      if (e.key !== "Escape") return;
      e.preventDefault(); // 메뉴만 닫고, 뒤의 앱 창은 그대로 (src/App.jsx 키보드)
      onClose();
    };
    window.addEventListener("pointerdown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  return (
    <div ref={ref} className="cc" role="dialog" aria-label="제어 센터">
      <div className="cc-row2">
        <button className={`cc-tile${theme === "dark" ? " on" : ""}`} onClick={() => setTheme(theme === "dark" ? "light" : "dark")} aria-pressed={theme === "dark"}>
          <span className="cc-dot"><Icon name="moon" size={15} stroke={2} /></span>
          <span><b>다크 모드</b><small>{theme === "dark" ? "켬" : "끔"}</small></span>
        </button>
        <button className={`cc-tile${wp.time === "clock" ? " on" : ""}`} onClick={() => setWallpaper({ time: wp.time === "clock" ? "theme" : "clock" })} aria-pressed={wp.time === "clock"}>
          <span className="cc-dot"><Icon name="clock" size={15} stroke={2} /></span>
          <span><b>시간 따라 배경</b><small>{wp.time === "clock" ? "켬" : "끔"}</small></span>
        </button>
      </div>

      <div className="cc-block">
        <b>화면 크기</b>
        <div className="cc-slider">
          <Icon name="zoomOut" size={14} />
          <input
            type="range"
            min="50"
            max="200"
            step="5"
            value={Math.round(zoom * 100)}
            onChange={(e) => {
              setZoom(Number(e.target.value) / 100, { quiet: true });
              setZoomState(getZoom());
            }}
            aria-label="화면 크기"
          />
          <Icon name="zoomIn" size={14} />
          <span className="cc-val">{Math.round(zoom * 100)}%</span>
        </div>
      </div>

      <div className="cc-block">
        <b>배경화면</b>
        <div className="cc-papers">
          {WALLPAPERS.map((w) => (
            <button key={w.id} className={`cc-paper${wp.id === w.id ? " on" : ""}`} onClick={() => setWallpaper({ id: w.id })} aria-pressed={wp.id === w.id} title={w.name}>
              <PaperThumb paper={w} phase={phase} />
              <span>{w.name}</span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

// 배경화면 작은 미리보기 (설정 앱에서도 써요)
export function PaperThumb({ paper, phase }) {
  if (paper.blobs) {
    return (
      <span className="paper-thumb paper-thumb-blobs">
        <i style={{ background: "var(--blob1)" }} />
        <i style={{ background: "var(--blob2)" }} />
        <i style={{ background: "var(--blob3)" }} />
      </span>
    );
  }
  return (
    <svg className="paper-thumb" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {paper.draw(phase, `th-${paper.id}-`)}
    </svg>
  );
}
