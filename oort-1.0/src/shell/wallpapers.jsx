import { useEffect, useState, useSyncExternalStore } from "react";

// 🏞 배경화면
// 고른 배경화면은 localStorage "wallpaper" 에 기억돼요. { id: "peaks", time: "theme" | "clock" }
//   time "theme" : 라이트 모드면 낮, 다크 모드면 밤
//   time "clock" : 지금 시각에 따라 새벽 → 낮 → 해질녘 → 밤 (macOS 다이내믹 배경처럼)
// 새 배경화면을 넣고 싶으면 아래 WALLPAPERS 에 하나 추가하면 돼요. draw(phase) 가 SVG 도형을 돌려줘요.

const KEY = "wallpaper";
const listeners = new Set();
let state = (() => {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    if (v && v.id) return { time: "theme", ...v };
  } catch {
    /* 처음이면 기본값 */
  }
  return { id: "peaks", time: "theme" };
})();

export function setWallpaper(next) {
  state = { ...state, ...next };
  localStorage.setItem(KEY, JSON.stringify(state));
  listeners.forEach((fn) => fn());
}
export function useWallpaper() {
  return useSyncExternalStore(
    (fn) => (listeners.add(fn), () => listeners.delete(fn)),
    () => state
  );
}

// 지금 시각 → 하루 중 때
export function phaseOfHour(h) {
  if (h >= 5 && h < 8) return "dawn";
  if (h >= 8 && h < 17) return "day";
  if (h >= 17 && h < 20) return "dusk";
  return "night";
}

// 1분마다 다시 그리게
export function useMinute() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 30000);
    return () => clearInterval(t);
  }, []);
  return now;
}

// 같은 seed 면 늘 같은 모양이 나오는 울퉁불퉁한 선 (산등성이, 모래 언덕)
function ridge(seed, baseY, amp, steps, smooth = false, W = 1600, H = 1000) {
  let h = seed * 9301 + 49297;
  const rnd = () => ((h = (h * 9301 + 49297) % 233280) / 233280);
  const pts = [];
  let y = baseY;
  for (let i = 0; i <= steps; i++) {
    const x = (i / steps) * W;
    y = smooth
      ? baseY + Math.sin(i * 0.9 + seed) * amp * 0.6 + Math.sin(i * 0.37 + seed * 2) * amp * 0.4
      : Math.max(baseY - amp, Math.min(baseY + amp * 0.4, y + (rnd() - 0.55) * amp * 0.7));
    pts.push([x, y]);
  }
  let d = `M0 ${H} L0 ${pts[0][1].toFixed(1)}`;
  if (smooth) {
    for (let i = 1; i < pts.length; i++) {
      const [x0, y0] = pts[i - 1];
      const [x1, y1] = pts[i];
      const cx = (x0 + x1) / 2;
      d += ` C${cx.toFixed(1)} ${y0.toFixed(1)} ${cx.toFixed(1)} ${y1.toFixed(1)} ${x1.toFixed(1)} ${y1.toFixed(1)}`;
    }
  } else {
    pts.forEach(([x, yy]) => (d += ` L${x.toFixed(1)} ${yy.toFixed(1)}`));
  }
  return `${d} L${W} ${H} Z`;
}

// 별 (밤에만)
const STARS = Array.from({ length: 70 }, (_, i) => {
  const r = (n) => ((Math.sin(i * 127.1 + n * 311.7) * 43758.5453) % 1 + 1) % 1;
  return [r(1) * 1600, r(2) * 520, 0.6 + r(3) * 1.3, 0.35 + r(4) * 0.6, r(5) < 0.25];
});
function Stars({ opacity = 1 }) {
  return (
    <g opacity={opacity}>
      {STARS.map(([x, y, rr, o, tw], i) => (
        <circle key={i} cx={x} cy={y} r={rr} fill="#fff" opacity={o} className={tw ? "tw" : undefined} style={tw ? { animationDelay: `${(i % 7) * 0.5}s` } : undefined} />
      ))}
    </g>
  );
}

function Sky({ id, top, mid, bottom }) {
  return (
    <>
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={top} />
          <stop offset="0.55" stopColor={mid} />
          <stop offset="1" stopColor={bottom} />
        </linearGradient>
      </defs>
      <rect width="1600" height="1000" fill={`url(#${id})`} />
    </>
  );
}

function Sun({ x, y, r, color, glow, px }) {
  return (
    <>
      <defs>
        <radialGradient id={`${px}sun`}>
          <stop offset="0" stopColor={glow} stopOpacity="0.55" />
          <stop offset="1" stopColor={glow} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={x} cy={y} r={r * 6} fill={`url(#${px}sun)`} />
      <circle cx={x} cy={y} r={r} fill={color} />
    </>
  );
}

// ⛰ 산맥
const PEAKS = {
  dawn: { sky: ["#6f6aa8", "#e9a7a0", "#fbd8b8"], sun: [1120, 560, 34, "#fff1d6", "#ffc48a"], ridges: ["#c9a6b9", "#a98aa7", "#866e94", "#61537a", "#3f3860"] },
  day: { sky: ["#5d9ee0", "#a9cdee", "#e3eef7"], sun: [1180, 200, 30, "#fffdf2", "#ffffff"], ridges: ["#b6cadd", "#93adc8", "#7192b2", "#53769a", "#3a5a7c"] },
  dusk: { sky: ["#27315f", "#9a5b7a", "#f2995f"], sun: [600, 600, 40, "#ffd9a3", "#ff9a5a"], ridges: ["#8a5f86", "#6c4d78", "#523d68", "#3a2d55", "#241c3b"] },
  night: { sky: ["#04060d", "#0c1328", "#1a2546"], moon: [1210, 190], ridges: ["#1e2943", "#182238", "#121a2d", "#0d1322", "#070b15"] },
};
const PEAK_PATHS = [ridge(3, 560, 170, 34), ridge(7, 630, 150, 30), ridge(11, 700, 130, 26), ridge(19, 780, 110, 22), ridge(23, 870, 90, 18)];

// 🏜 모래 언덕
const DUNES = {
  dawn: { sky: ["#7c79b4", "#f0b3a3", "#fde2c4"], sun: [800, 600, 40, "#fff1d6", "#ffc48a"], ridges: ["#e8b9a0", "#dc9f86", "#c9846d", "#ad6955"] },
  day: { sky: ["#4f95dc", "#9cc9ef", "#f2e6d4"], sun: [1240, 190, 30, "#fffdf2", "#ffffff"], ridges: ["#f0d4a8", "#e6c08d", "#d6a774", "#c18d5c"] },
  dusk: { sky: ["#2a2a5e", "#b05f6e", "#f6a35d"], sun: [660, 610, 44, "#ffd9a3", "#ff9a5a"], ridges: ["#c27a6a", "#a8605a", "#8a4a4d", "#6a3741"] },
  night: { sky: ["#05060d", "#101530", "#2a2448"], moon: [1020, 170], ridges: ["#2a2540", "#221e36", "#1a172b", "#121020"] },
};
const DUNE_PATHS = [ridge(2, 640, 70, 6, true), ridge(5, 720, 80, 5, true), ridge(9, 810, 70, 5, true), ridge(13, 900, 60, 4, true)];

// 🌊 바다
const SEA = {
  dawn: { sky: ["#5f6aa6", "#e8a5a6", "#fcd9bb"], sun: [800, 610, 40, "#fff1d6", "#ffc48a"], water: ["#c69aa8", "#6e6a98"] },
  day: { sky: ["#3f8bd8", "#8fc2ee", "#dcecf8"], sun: [1150, 220, 30, "#fffdf2", "#ffffff"], water: ["#7fb4dd", "#24609b"] },
  dusk: { sky: ["#1f2554", "#9c5476", "#f59a5c"], sun: [800, 620, 46, "#ffd9a3", "#ff9a5a"], water: ["#b0606a", "#2b2650"] },
  night: { sky: ["#03050c", "#0a1026", "#18234a"], moon: [1100, 200], water: ["#1a2546", "#050913"] },
};

function Moon({ x, y, px }) {
  return (
    <>
      <defs>
        <mask id={`${px}moon`}>
          <rect width="1600" height="1000" fill="#fff" />
          <circle cx={x + 11} cy={y - 7} r="23" fill="#000" />
        </mask>
        <radialGradient id={`${px}moonGlow`}>
          <stop offset="0" stopColor="#cfd9ff" stopOpacity="0.16" />
          <stop offset="1" stopColor="#cfd9ff" stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx={x} cy={y} r="120" fill={`url(#${px}moonGlow)`} />
      <circle cx={x} cy={y} r="26" fill="#eef2ff" mask={`url(#${px}moon)`} />
    </>
  );
}

function Layered({ pal, paths, px }) {
  return (
    <>
      <Sky id={`${px}sky`} top={pal.sky[0]} mid={pal.sky[1]} bottom={pal.sky[2]} />
      {pal.moon ? <><Stars /><Moon x={pal.moon[0]} y={pal.moon[1]} px={px} /></> : <Sun x={pal.sun[0]} y={pal.sun[1]} r={pal.sun[2]} color={pal.sun[3]} glow={pal.sun[4]} px={px} />}
      {paths.map((d, i) => <path key={i} d={d} fill={pal.ridges[i]} />)}
    </>
  );
}

export const WALLPAPERS = [
  { id: "peaks", name: "산맥", draw: (p, px = "wp") => <Layered pal={PEAKS[p]} paths={PEAK_PATHS} px={px} /> },
  { id: "dunes", name: "모래 언덕", draw: (p, px = "wp") => <Layered pal={DUNES[p]} paths={DUNE_PATHS} px={px} /> },
  {
    id: "sea",
    name: "바다",
    draw: (p, px = "wp") => {
      const pal = SEA[p];
      const sx = pal.sun ? pal.sun[0] : pal.moon[0];
      return (
        <>
          <Sky id={`${px}sky`} top={pal.sky[0]} mid={pal.sky[1]} bottom={pal.sky[2]} />
          {pal.moon ? <><Stars /><Moon x={pal.moon[0]} y={pal.moon[1]} px={px} /></> : <Sun x={pal.sun[0]} y={pal.sun[1]} r={pal.sun[2]} color={pal.sun[3]} glow={pal.sun[4]} px={px} />}
          <defs>
            <linearGradient id={`${px}water`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor={pal.water[0]} />
              <stop offset="1" stopColor={pal.water[1]} />
            </linearGradient>
            <linearGradient id={`${px}glint`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0" stopColor="#fff" stopOpacity={pal.moon ? 0.35 : 0.6} />
              <stop offset="1" stopColor="#fff" stopOpacity="0" />
            </linearGradient>
          </defs>
          <rect y="640" width="1600" height="360" fill={`url(#${px}water)`} />
          <path d={`M${sx - 50} 640 L${sx + 50} 640 L${sx + 160} 1000 L${sx - 160} 1000 Z`} fill={`url(#${px}glint)`} opacity="0.5" />
          {Array.from({ length: 14 }, (_, i) => (
            <path key={i} d={`M${(i * 137) % 1500} ${660 + i * 24} h${60 + (i % 4) * 30}`} stroke="#fff" strokeOpacity={0.12 + (i % 3) * 0.04} strokeWidth="2" strokeLinecap="round" />
          ))}
        </>
      );
    },
  },
  { id: "aurora", name: "색 번짐", blobs: true },
];
