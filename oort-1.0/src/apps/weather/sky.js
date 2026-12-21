// 🌤 날씨 코드 → 이름, 그림, 하늘 색
// Open-Meteo 가 주는 WMO 날씨 코드를 우리말 이름과 화면 분위기로 바꿔요.

const CODES = {
  0: ["맑음", "clear"],
  1: ["대체로 맑음", "clear"],
  2: ["구름 조금", "partly"],
  3: ["흐림", "cloudy"],
  45: ["안개", "fog"],
  48: ["짙은 안개", "fog"],
  51: ["약한 이슬비", "drizzle"],
  53: ["이슬비", "drizzle"],
  55: ["강한 이슬비", "drizzle"],
  56: ["어는 이슬비", "drizzle"],
  57: ["어는 이슬비", "drizzle"],
  61: ["약한 비", "rain"],
  63: ["비", "rain"],
  65: ["강한 비", "heavy"],
  66: ["어는 비", "rain"],
  67: ["어는 비", "heavy"],
  71: ["약한 눈", "snow"],
  73: ["눈", "snow"],
  75: ["많은 눈", "snow"],
  77: ["싸락눈", "snow"],
  80: ["소나기", "rain"],
  81: ["소나기", "rain"],
  82: ["강한 소나기", "heavy"],
  85: ["눈 소나기", "snow"],
  86: ["강한 눈 소나기", "snow"],
  95: ["뇌우", "storm"],
  96: ["우박 동반 뇌우", "storm"],
  99: ["우박 동반 뇌우", "storm"],
};

// kind: clear, partly, cloudy, fog, drizzle, rain, heavy, snow, storm
export function describe(code) {
  const c = CODES[code] || ["흐림", "cloudy"];
  return { label: c[0], kind: c[1] };
}

export const isWet = (kind) => kind === "drizzle" || kind === "rain" || kind === "heavy" || kind === "storm";

// 하늘 배경. bg: 위에서 아래로 그라데이션, tint: 카드 유리 색
const SCENES = {
  "clear-day": { bg: ["#1f6fd1", "#4b9ae8", "#86c1f2"], tint: "rgba(18, 74, 150, 0.32)" },
  "clear-night": { bg: ["#060b1d", "#111c3a", "#243457"], tint: "rgba(10, 16, 38, 0.42)" },
  "partly-day": { bg: ["#3772bb", "#6096cf", "#97bce2"], tint: "rgba(28, 70, 128, 0.3)" },
  "partly-night": { bg: ["#0c1325", "#1a2540", "#2e3b58"], tint: "rgba(12, 18, 36, 0.42)" },
  "cloudy-day": { bg: ["#5a6f84", "#7f93a6", "#a5b4c2"], tint: "rgba(46, 60, 76, 0.32)" },
  "cloudy-night": { bg: ["#161b23", "#262e39", "#3a4350"], tint: "rgba(14, 18, 24, 0.42)" },
  "fog-day": { bg: ["#7d8994", "#9ea8b0", "#c0c6cb"], tint: "rgba(60, 68, 78, 0.3)" },
  "fog-night": { bg: ["#1d2127", "#2d3239", "#454b53"], tint: "rgba(18, 20, 24, 0.42)" },
  "rain-day": { bg: ["#34475b", "#526679", "#74879a"], tint: "rgba(26, 38, 52, 0.36)" },
  "rain-night": { bg: ["#0d131b", "#1b2430", "#2c3744"], tint: "rgba(8, 12, 18, 0.46)" },
  "snow-day": { bg: ["#6f86a0", "#9bb0c5", "#c9d6e3"], tint: "rgba(52, 70, 92, 0.3)" },
  "snow-night": { bg: ["#1d2535", "#323d52", "#4c586d"], tint: "rgba(16, 22, 34, 0.42)" },
  "storm-day": { bg: ["#22273a", "#363c52", "#535a70"], tint: "rgba(14, 16, 26, 0.42)" },
  "storm-night": { bg: ["#07080e", "#151826", "#262a3a"], tint: "rgba(6, 6, 12, 0.5)" },
};

const SCENE_OF = { clear: "clear", partly: "partly", cloudy: "cloudy", fog: "fog", drizzle: "rain", rain: "rain", heavy: "rain", snow: "snow", storm: "storm" };

export function sceneOf(code, isDay) {
  const { kind } = describe(code);
  const key = `${SCENE_OF[kind]}-${isDay ? "day" : "night"}`;
  return { key, kind, ...SCENES[key] };
}

export const skyGradient = (scene) => `linear-gradient(180deg, ${scene.bg[0]} 0%, ${scene.bg[1]} 55%, ${scene.bg[2]} 100%)`;

// 기온 → 색 (10일 예보 막대). 추우면 파랑, 더우면 빨강
const STOPS = [
  [-15, [125, 122, 255]],
  [-5, [90, 200, 250]],
  [5, [99, 230, 190]],
  [15, [255, 214, 10]],
  [25, [255, 159, 10]],
  [35, [255, 69, 58]],
];
export function tempColor(t) {
  if (t <= STOPS[0][0]) return `rgb(${STOPS[0][1]})`;
  for (let i = 1; i < STOPS.length; i++) {
    const [t1, c1] = STOPS[i];
    if (t <= t1) {
      const [t0, c0] = STOPS[i - 1];
      const k = (t - t0) / (t1 - t0);
      return `rgb(${c0.map((v, j) => Math.round(v + (c1[j] - v) * k)).join(",")})`;
    }
  }
  return `rgb(${STOPS[STOPS.length - 1][1]})`;
}
