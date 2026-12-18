// 🌌 인트로 뒤에 깔리는 우주 그림 (궤도, 은하, 별, 별똥별)
// 움직임은 shell.css 에 있어요. 별을 더 넣고 싶으면 아래 목록에 한 줄씩 추가하면 돼요.

// 별: [가로 위치, 세로 위치, 크기, 색, 진하기, 반짝임 시작 시간(초) 또는 null]
const STARS = [
  [120, 90, 1.8, "#ffffff", 0.85, null],
  [260, 180, 1.4, "#bfdbfe", 0.8, null],
  [410, 70, 2.4, "#fde68a", 1, 0],
  [540, 150, 1.4, "#ffffff", 0.7, null],
  [760, 60, 2, "#fbcfe8", 1, 1.2],
  [880, 210, 1.4, "#c4b5fd", 0.85, null],
  [1180, 80, 2.2, "#ffffff", 1, 0.6],
  [1220, 300, 1.5, "#bfdbfe", 0.8, null],
  [1110, 420, 1.8, "#fde68a", 0.85, null],
  [1190, 560, 2.4, "#ffffff", 1, 2],
  [980, 660, 1.5, "#fbcfe8", 0.8, null],
  [860, 740, 1.8, "#ffffff", 0.75, null],
  [700, 690, 2, "#bfdbfe", 1, 1.6],
  [520, 760, 1.8, "#c4b5fd", 0.8, null],
  [380, 690, 1.4, "#ffffff", 0.7, null],
  [90, 520, 2.2, "#fde68a", 1, 0.9],
  [60, 300, 1.5, "#ffffff", 0.75, null],
  [180, 380, 1.8, "#fbcfe8", 0.8, null],
  [330, 540, 1.4, "#bfdbfe", 0.7, null],
  [1000, 300, 1.4, "#ffffff", 0.7, null],
  [300, 300, 1.2, "#c4b5fd", 0.7, null],
  [950, 520, 1.2, "#ffffff", 0.65, null],
  [600, 600, 1.6, "#ffffff", 1, 2.4],
  [470, 250, 1.2, "#fde68a", 0.7, null],
  [1260, 190, 1.3, "#ffffff", 0.7, null],
  [30, 700, 1.4, "#bfdbfe", 0.75, null],
  [760, 250, 1.1, "#ffffff", 0.6, null],
  [430, 610, 1.2, "#fbcfe8", 0.7, null],
];

// 십자 반짝이 별: [가로, 세로, 팔 길이, 색, 반짝임 시작 시간(초)]
const SPARKLES = [
  [330, 140, 10, "#fde68a", 0.4],
  [1150, 690, 12, "#bfdbfe", 1.8],
  [150, 700, 8, "#fbcfe8", 2.8],
  [900, 120, 8, "#c4b5fd", 1],
];

// 별똥별: [시작 가로, 시작 세로, 몇 초마다, 처음 나올 때까지(초), 굵기]
const METEORS = [
  [980, 90, 9, 1.5, 2.4],
  [720, 40, 13, 5, 2],
  [1260, 330, 11, 8, 1.8],
];

const ARM = "M0 0 C 18 -22, 52 -18, 62 8 C 72 36, 50 66, 14 72";
const OUTER_ARM = "M0 0 C 30 -40, 90 -30, 100 20";

export default function SpaceArt() {
  return (
    <svg
      className="oort-in"
      viewBox="0 0 1280 800"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      style={{ position: "absolute", inset: 0, width: "100%", height: "100%", pointerEvents: "none" }}
    >
      <defs>
        <radialGradient id="nebA"><stop offset="0" stopColor="#7c3aed" stopOpacity=".45" /><stop offset="1" stopColor="#7c3aed" stopOpacity="0" /></radialGradient>
        <radialGradient id="nebB"><stop offset="0" stopColor="#0ea5e9" stopOpacity=".32" /><stop offset="1" stopColor="#0ea5e9" stopOpacity="0" /></radialGradient>
        <radialGradient id="nebC"><stop offset="0" stopColor="#ec4899" stopOpacity=".32" /><stop offset="1" stopColor="#ec4899" stopOpacity="0" /></radialGradient>
        <radialGradient id="glow"><stop offset="0" stopColor="#fef3c7" stopOpacity=".9" /><stop offset=".35" stopColor="#fbcfe8" stopOpacity=".35" /><stop offset="1" stopColor="#a78bfa" stopOpacity="0" /></radialGradient>
        <linearGradient id="tail" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="120" y2="-70">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset=".25" stopColor="#c7d2fe" stopOpacity=".8" />
          <stop offset="1" stopColor="#818cf8" stopOpacity="0" />
        </linearGradient>
      </defs>

      {/* 성운 빛 */}
      <ellipse cx="300" cy="240" rx="460" ry="300" fill="url(#nebA)" />
      <ellipse cx="1040" cy="580" rx="420" ry="280" fill="url(#nebB)" />
      <ellipse cx="1050" cy="170" rx="260" ry="180" fill="url(#nebC)" />

      {/* 궤도 3개와 행성 (±7도로 천천히 흔들려요) */}
      <g className="orbits" fill="none">
        <ellipse cx="640" cy="400" rx="330" ry="120" stroke="#a5b4fc" strokeOpacity=".45" strokeWidth="1.6" />
        <ellipse cx="640" cy="400" rx="480" ry="180" stroke="#67e8f9" strokeOpacity=".35" strokeWidth="1.6" strokeDasharray="3 9" />
        <ellipse cx="640" cy="400" rx="640" ry="245" stroke="#f9a8d4" strokeOpacity=".25" strokeWidth="1.4" />
        <circle cx="970" cy="400" r="13" fill="#fcd34d" fillOpacity=".18" />
        <circle cx="970" cy="400" r="5" fill="#fcd34d" />
        <circle cx="160" cy="400" r="10" fill="#93c5fd" fillOpacity=".18" />
        <circle cx="160" cy="400" r="3.5" fill="#93c5fd" />
        <circle cx="640" cy="155" r="3" fill="#f9a8d4" />
        <circle cx="640" cy="645" r="6" fill="#c4b5fd" />
        <ellipse cx="640" cy="645" rx="13" ry="3.5" stroke="#e9d5ff" strokeWidth="1.4" transform="rotate(-18 640 645)" />
      </g>

      {/* 오른쪽 위 나선 은하 */}
      <g transform="translate(1040 160) rotate(-25) scale(1 .55)">
        <g className="gal" fill="none" strokeLinecap="round">
          <circle r="46" fill="url(#glow)" />
          <path d={ARM} stroke="#c4b5fd" strokeOpacity=".85" strokeWidth="2.4" />
          <path d={ARM} transform="rotate(180)" stroke="#c4b5fd" strokeOpacity=".85" strokeWidth="2.4" />
          <path d={OUTER_ARM} transform="rotate(90)" stroke="#f9a8d4" strokeOpacity=".5" strokeWidth="1.6" />
          <path d={OUTER_ARM} transform="rotate(270)" stroke="#f9a8d4" strokeOpacity=".5" strokeWidth="1.6" />
          <circle cx="62" cy="8" r="1.8" fill="#ffffff" />
          <circle cx="14" cy="72" r="1.6" fill="#fde68a" />
          <circle cx="-62" cy="-8" r="1.8" fill="#ffffff" />
          <circle cx="-14" cy="-72" r="1.6" fill="#fde68a" />
          <circle r="5" fill="#fff7d6" />
        </g>
      </g>

      {/* 왼쪽 아래 작은 은하 */}
      <g transform="translate(210 640) rotate(20)" fill="none">
        <circle r="20" fill="url(#glow)" />
        <ellipse rx="52" ry="14" stroke="#93c5fd" strokeOpacity=".55" strokeWidth="1.6" />
        <ellipse rx="30" ry="7" stroke="#c7d2fe" strokeOpacity=".7" strokeWidth="1.4" />
        <circle r="3" fill="#ffffff" />
      </g>

      {/* 별 */}
      {STARS.map(([x, y, r, color, op, delay], i) => (
        <circle
          key={i}
          cx={x}
          cy={y}
          r={r}
          fill={color}
          fillOpacity={op}
          className={delay === null ? undefined : "tw"}
          style={delay === null ? undefined : { animationDelay: `${delay}s` }}
        />
      ))}

      {/* 십자 반짝이 별 */}
      {SPARKLES.map(([x, y, a, color, delay], i) => (
        <g key={i} className="tw" style={{ animationDelay: `${delay}s` }} strokeLinecap="round" strokeWidth="1.8">
          <path d={`M${x} ${y - a}v${a * 2} M${x - a} ${y}h${a * 2}`} stroke={color} />
          <circle cx={x} cy={y} r="2" fill="#ffffff" />
        </g>
      ))}

      {/* 별똥별 */}
      {METEORS.map(([x, y, every, delay, w], i) => (
        <g key={i} transform={`translate(${x} ${y})`}>
          <g className="shoot" style={{ animationDuration: `${every}s`, animationDelay: `${delay}s` }}>
            <path d="M0 0 L120 -70" stroke="url(#tail)" strokeWidth={w} strokeLinecap="round" />
            <circle r={w} fill="#ffffff" />
          </g>
        </g>
      ))}
    </svg>
  );
}
