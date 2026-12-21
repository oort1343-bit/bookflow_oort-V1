import Icon from "../../shared/Icon.jsx";
import { ART } from "../../shared/appArt.jsx";

// 🌌 미래 모드 앱 아이콘 (data-style="future" 일 때만 쓰여요)
// 모든 아이콘이 같은 틀을 써요: 남색 유리판 + 물건 아래 그 앱 색의 빛 + 위쪽 청록 테두리.
// 앱마다 다른 건 가운데 물건과 빛 색뿐이에요.
// 새 아이콘을 그리려면 아래 FUTURE_ART 에 앱 id 이름으로 { glow: "빛 색", draw: (u) => <>…</> } 를 추가해요.
// 여기에 없는 앱은 기본 그림을 작게 줄여서 같은 판 위에 올려요 (인스타, 유튜브 뮤직 로고는 바꾸지 않아요).
// 기본(Origin) 아이콘은 src/shared/appArt.jsx 에 있고, 이 파일은 그 파일을 읽기만 해요.

const lin = (id, stops, x2 = 0, y2 = 1) => (
  <linearGradient id={id} x1="0" y1="0" x2={x2} y2={y2}>
    {stops.map(([o, c, op = 1], i) => <stop key={i} offset={o} stopColor={c} stopOpacity={op} />)}
  </linearGradient>
);
const rad = (id, stops, cx = 0.5, cy = 0.5, r = 0.5) => (
  <radialGradient id={id} cx={cx} cy={cy} r={r}>
    {stops.map(([o, c, op = 1], i) => <stop key={i} offset={o} stopColor={c} stopOpacity={op} />)}
  </radialGradient>
);
const url = (id) => `url(#${id})`;

const CYAN = "#8fe3ff";
const VIOLET = "#7c5cff";

export const FUTURE_ART = {
  // 🗄 아카이브: 안이 비쳐 보이는 유리 금고
  archive: {
    glow: VIOLET,
    draw: (u) => (
      <>
        <defs>
          {lin(u("glass"), [[0, "#c9bbff", 0.55], [1, "#4b33b8", 0.35]], 1, 1)}
        </defs>
        <rect x="20" y="33" width="17" height="22" rx="2.5" fill="#ffd166" opacity="0.6" transform="rotate(-8 28 44)" />
        <rect x="35" y="30" width="18" height="23" rx="2.5" fill="#5ef2c2" opacity="0.55" transform="rotate(5 44 41)" />
        <rect x="17" y="25" width="66" height="52" rx="10" fill={url(u("glass"))} stroke="#c9bbff" strokeOpacity="0.75" />
        <rect x="17" y="25" width="66" height="2.6" rx="1.3" fill="#fff" opacity="0.6" />
        <circle cx="64" cy="51" r="11" fill="#0b0f2a" fillOpacity="0.6" stroke={CYAN} strokeWidth="1.8" />
        <circle cx="64" cy="51" r="3.4" fill={CYAN} />
        <path d="M64 40v3.4M64 58.6v3.4M53 51h3.4M70.6 51h3.4" stroke={CYAN} strokeWidth="1.8" strokeLinecap="round" />
      </>
    ),
  },

  // ⚙️ 설정: 금속 다이얼 + 밝기 슬라이더
  settings: {
    glow: CYAN,
    draw: (u) => (
      <>
        <defs>{rad(u("knob"), [[0, "#eef0ff"], [1, "#5a6090"]], 0.4, 0.35, 0.7)}</defs>
        <circle cx="44" cy="43" r="23" fill="none" stroke={CYAN} strokeOpacity="0.22" strokeWidth="4" />
        <path d="M44 20a23 23 0 0 1 21.5 31" fill="none" stroke={CYAN} strokeWidth="4" strokeLinecap="round" />
        <circle cx="44" cy="43" r="15" fill={url(u("knob"))} />
        <path d="M44 43 L54 35" stroke="#121630" strokeWidth="2.6" strokeLinecap="round" />
        <rect x="18" y="77" width="64" height="5" rx="2.5" fill="#fff" opacity="0.14" />
        <rect x="18" y="77" width="40" height="5" rx="2.5" fill="#a78bfa" />
        <circle cx="58" cy="79.5" r="5" fill="#fff" />
      </>
    ),
  },

  // 💻 코드: 뒤에서 청록 빛이 새어 나오는 화면
  code: {
    glow: "#5ef2e2",
    draw: () => (
      <>
        <rect x="16" y="25" width="68" height="50" rx="9" fill="#0a1a26" fillOpacity="0.85" stroke="#5ef2e2" strokeOpacity="0.6" />
        <rect x="16" y="25" width="68" height="2.5" rx="1.25" fill="#fff" opacity="0.4" />
        <path d="M29 43l8.5 7-8.5 7" fill="none" stroke="#5ef2e2" strokeWidth="4.2" strokeLinecap="round" strokeLinejoin="round" />
        <rect x="43" y="53" width="18" height="4.2" rx="2.1" fill="#5ef2e2" />
      </>
    ),
  },

  // ⛅ 날씨: 빛 번지는 해 + 유리 구름
  weather: {
    glow: "#ffd166",
    draw: (u) => (
      <>
        <defs>
          {rad(u("sun"), [[0, "#fff7c9"], [0.5, "#ffd166"], [1, "#ff9f1c"]], 0.45, 0.4, 0.6)}
          {rad(u("halo"), [[0, "#ffd166", 0.55], [1, "#ffd166", 0]])}
        </defs>
        <circle cx="38" cy="37" r="29" fill={url(u("halo"))} />
        <circle cx="38" cy="37" r="14" fill={url(u("sun"))} />
        <path d="M32 74h38a13 13 0 0 0 0-26 18 18 0 0 0-35 5 11 11 0 0 0-3 21z" fill="#e8ecff" fillOpacity="0.28" stroke="#fff" strokeOpacity="0.7" />
        <path d="M42 52a18 18 0 0 1 26-5" fill="none" stroke="#fff" strokeOpacity="0.8" strokeWidth="1.7" strokeLinecap="round" />
      </>
    ),
  },

  // 🖼 갤러리: 공중에 겹쳐 뜬 사진 세 장
  gallery: {
    glow: "#ff8fd0",
    draw: (u) => (
      <>
        <defs>{lin(u("ph"), [[0, "#ff8fd0"], [1, VIOLET]])}</defs>
        <rect x="14" y="32" width="36" height="33" rx="5" fill="#fff" fillOpacity="0.1" stroke="#fff" strokeOpacity="0.3" transform="rotate(-12 32 48)" />
        <rect x="50" y="30" width="36" height="33" rx="5" fill="#fff" fillOpacity="0.1" stroke="#fff" strokeOpacity="0.3" transform="rotate(12 68 46)" />
        <rect x="28" y="28" width="44" height="40" rx="6" fill={url(u("ph"))} stroke="#fff" strokeOpacity="0.6" />
        <path d="M31 63l12-13 8 8 7-6 11 11z" fill="#121630" fillOpacity="0.55" />
        <circle cx="61" cy="38" r="4" fill="#fff7c9" />
      </>
    ),
  },

  // 📝 메모: 유리 종이 + 빛나는 노란 커서
  memo: {
    glow: "#ffd166",
    draw: () => (
      <>
        <rect x="23" y="17" width="54" height="66" rx="8" fill="#fff" fillOpacity="0.1" stroke="#fff" strokeOpacity="0.5" />
        <path d="M31 17h38a8 8 0 0 1 8 8v4H23v-4a8 8 0 0 1 8-8z" fill="#ffd166" fillOpacity="0.85" />
        <path d="M31 42h38M31 52h38M31 62h22" stroke="#e8ecff" strokeOpacity="0.55" strokeWidth="2.6" strokeLinecap="round" />
        <circle cx="57" cy="62" r="7" fill="#ffd166" opacity="0.25" />
        <rect x="55.8" y="57" width="2.6" height="10" rx="1.3" fill="#ffd166" />
      </>
    ),
  },

  // ✅ 체크리스트: 빛나는 체크 원 세 줄
  checklist: {
    glow: "#5ef2c2",
    draw: () => (
      <>
        {[30, 50, 70].map((y, i) => (
          <g key={y}>
            <circle cx="30" cy={y} r="7" fill={i < 2 ? "#5ef2c2" : "none"} fillOpacity={i < 2 ? 0.9 : 0} stroke="#5ef2c2" strokeWidth="1.8" />
            {i < 2 && <path d={`M26.6 ${y}l2.4 2.4 4.6-4.8`} fill="none" stroke="#0a1a26" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />}
            <rect x="43" y={y - 2} width={i === 2 ? 26 : 34} height="4" rx="2" fill="#e8ecff" opacity={i < 2 ? 0.35 : 0.7} />
          </g>
        ))}
      </>
    ),
  },

  // 📷 캡쳐: 스캔 빛줄기가 지나가는 뷰파인더
  capture: {
    glow: "#5ef2c2",
    draw: () => (
      <>
        <path d="M20 36v-8a8 8 0 0 1 8-8h8 M64 20h8a8 8 0 0 1 8 8v8 M80 64v8a8 8 0 0 1-8 8h-8 M36 80h-8a8 8 0 0 1-8-8v-8" fill="none" stroke="#e8ecff" strokeWidth="4.5" strokeLinecap="round" />
        <rect x="24" y="47" width="52" height="3" rx="1.5" fill="#5ef2c2" />
        <rect x="24" y="40" width="52" height="17" fill="#5ef2c2" opacity="0.12" />
        <circle cx="50" cy="48.5" r="3" fill="#fff" />
      </>
    ),
  },

  // 🔐 비밀번호: 유리 방패 + 빛나는 열쇠 구멍
  vault: {
    glow: "#5ef2c2",
    draw: () => (
      <>
        <path d="M50 16l27 10v20c0 18-12 30-27 37-15-7-27-19-27-37V26z" fill="#5ef2c2" fillOpacity="0.16" stroke="#5ef2c2" strokeOpacity="0.8" strokeWidth="1.6" />
        <circle cx="50" cy="45" r="7" fill="#5ef2c2" />
        <path d="M47 50h6l2 14h-10z" fill="#5ef2c2" />
      </>
    ),
  },

  // ✨ AI: 궤도 위의 별 하나
  ai: {
    glow: VIOLET,
    draw: () => (
      <>
        <ellipse cx="50" cy="52" rx="32" ry="13" fill="none" stroke={CYAN} strokeOpacity="0.55" strokeWidth="1.6" transform="rotate(-18 50 52)" />
        <path d="M50 26c2 12 6 16 18 18-12 2-16 6-18 18-2-12-6-16-18-18 12-2 16-6 18-18z" fill="#e8ecff" />
        <circle cx="78" cy="42" r="3.2" fill={CYAN} />
      </>
    ),
  },

  // ▦ 앱스: 유리 점 아홉 개
  launcher: {
    glow: CYAN,
    draw: () => (
      <>
        {[30, 50, 70].map((y) =>
          [30, 50, 70].map((x) => (
            <rect key={`${x}-${y}`} x={x - 7} y={y - 7} width="14" height="14" rx="4.5" fill={x === 50 && y === 50 ? CYAN : "#e8ecff"} fillOpacity={x === 50 && y === 50 ? 0.95 : 0.32} stroke="#fff" strokeOpacity="0.35" />
          ))
        )}
      </>
    ),
  },
};

// 미래 모드 아이콘 한 개 그리기 (AppIcon 이 미래 모드일 때 이걸 불러요)
export function FutureIcon({ app, size, u }) {
  const own = FUTURE_ART[app.art || app.id];
  const base = ART[app.art || app.id];
  const glow = own?.glow || (app.color ? app.color[0] : CYAN);
  return (
    <span className="app-icon fx-icon" style={{ width: size, height: size }}>
      <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" style={{ display: "block" }}>
        <defs>
          {lin(u("fxplate"), [[0, "#1c2150"], [1, "#070a1c"]])}
          {rad(u("fxglow"), [[0, glow, 0.75], [1, glow, 0]], 0.5, 0.5, 0.5)}
          {lin(u("fxrim"), [[0, CYAN, 0.85], [0.32, CYAN, 0]])}
          <clipPath id={u("fxclip")}><rect width="100" height="100" rx="22" /></clipPath>
        </defs>
        <rect width="100" height="100" fill={url(u("fxplate"))} />
        <ellipse cx="50" cy="90" rx="42" ry="20" fill={url(u("fxglow"))} />
        {own ? (
          own.draw(u)
        ) : base ? (
          <g transform="translate(17 17) scale(0.66)" clipPath={url(u("fxclip"))}>{base(u, true)}</g>
        ) : null}
        <rect x="0.7" y="0.7" width="98.6" height="98.6" rx="22" fill="none" stroke={url(u("fxrim"))} strokeWidth="1.4" />
      </svg>
      {!own && !base && (
        <span className="app-icon-plain fx-plain">
          <Icon name={app.icon} size={Math.round(size * 0.5)} stroke={1.9} />
        </span>
      )}
    </span>
  );
}
