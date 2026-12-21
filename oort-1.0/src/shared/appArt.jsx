// 🎨 앱 아이콘 그림 (독, 앱스 화면에 나오는 큰 아이콘)
// 앱 id 하나에 그림 하나예요. 100×100 칸에 그리고, 둥근 모서리와 공통 빛·그림자는 AppIcon 이 입혀 줘요.
// 새 앱의 아이콘을 그리고 싶으면 아래 ART 에 앱 id 이름으로 함수를 하나 추가하면 돼요.
//   (u, dark) => <> ...SVG 도형... </>
//   u("이름") : 그라데이션 같은 정의의 겹치지 않는 id 를 만들어 줘요
//   dark      : 다크 모드면 true (어두운 바탕용 색을 따로 쓸 수 있어요)
// 여기에 그림이 없는 앱은 앱 정보의 color 두 색 + icon 선 그림으로 자동으로 만들어져요.

// 자주 쓰는 조각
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
const shadow = (id, dy, blur, color, op) => (
  <filter id={id} x="-30%" y="-30%" width="160%" height="170%">
    <feDropShadow dx="0" dy={dy} stdDeviation={blur} floodColor={color} floodOpacity={op} />
  </filter>
);
const url = (id) => `url(#${id})`;

// 톱니바퀴 모양 만들기 (설정 아이콘)
function gearPath(cx, cy, rOut, rIn, teeth) {
  const pts = [];
  const step = (Math.PI * 2) / teeth;
  const at = (ang, r) => `${(cx + Math.cos(ang) * r).toFixed(2)} ${(cy + Math.sin(ang) * r).toFixed(2)}`;
  for (let i = 0; i < teeth; i++) {
    const a = i * step - Math.PI / 2;
    pts.push(at(a - step * 0.3, rIn), at(a - step * 0.17, rOut), at(a + step * 0.17, rOut), at(a + step * 0.3, rIn));
  }
  return `M${pts.join(" L")} Z`;
}
const GEAR = gearPath(50, 50, 35, 28, 12);

export const ART = {
  // 📝 메모: 노란 띠가 있는 종이 + 연필
  memo: (u, dark) => (
    <>
      <defs>
        {lin(u("bg"), dark ? [[0, "#3a3a3d"], [1, "#1f1f22"]] : [[0, "#fffdf7"], [1, "#efe9dc"]])}
        {lin(u("band"), [[0, "#ffe27a"], [0.55, "#ffc93c"], [1, "#f5ab1b"]])}
        {lin(u("body"), [[0, "#ffd34d"], [0.5, "#ffbf1f"], [1, "#e89a0c"]], 0, 1)}
        {lin(u("wood"), [[0, "#f6d7a8"], [1, "#d9a86a"]])}
        {lin(u("eraser"), [[0, "#ff9db4"], [1, "#e86a8a"]])}
        {lin(u("ferrule"), [[0, "#e9e9ee"], [0.5, "#b8b8c0"], [1, "#8d8d96"]])}
        {shadow(u("sh"), 2, 2, "#5a3c00", 0.35)}
        {shadow(u("bs"), 1.2, 1, "#000", 0.18)}
      </defs>
      <rect width="100" height="100" fill={url(u("bg"))} />
      <g filter={url(u("bs"))}>
        <rect width="100" height="28" fill={url(u("band"))} />
      </g>
      <rect y="0" width="100" height="10" fill="#fff" opacity="0.25" />
      <g fill={dark ? "#1f1f22" : "#efe9dc"} opacity="0.9">
        {Array.from({ length: 9 }, (_, i) => <circle key={i} cx={10 + i * 10} cy="28" r="1.3" />)}
      </g>
      <g strokeLinecap="round" strokeWidth="2.4" stroke={dark ? "#5a5a60" : "#d6cfbf"}>
        <path d="M16 46H84 M16 59H84 M16 72H58" />
      </g>
      <path d="M16 46H50" stroke={dark ? "#8a8a92" : "#a89f8c"} strokeWidth="2.4" strokeLinecap="round" />
      {/* 연필 */}
      <g transform="rotate(-38 68 70)" filter={url(u("sh"))}>
        <path d="M46 66 L40 70 L46 74 Z" fill={url(u("wood"))} />
        <path d="M40 70 L42.4 68.4 L42.4 71.6 Z" fill="#3a3a3a" />
        <rect x="46" y="66" width="34" height="8" fill={url(u("body"))} />
        <rect x="46" y="66" width="34" height="2.2" fill="#fff" opacity="0.35" />
        <rect x="80" y="66" width="5" height="8" fill={url(u("ferrule"))} />
        <rect x="85" y="66" width="6" height="8" rx="2" fill={url(u("eraser"))} />
      </g>
    </>
  ),

  // ✅ 체크리스트: 입체 동그라미 세 줄
  checklist: (u, dark) => (
    <>
      <defs>
        {lin(u("bg"), dark ? [[0, "#3a3a3d"], [1, "#1f1f22"]] : [[0, "#ffffff"], [1, "#eceef3"]])}
        {lin(u("b"), [[0, "#5cb2ff"], [1, "#0a6cf0"]])}
        {lin(u("o"), [[0, "#ffc14d"], [1, "#ff8a00"]])}
        {lin(u("p"), [[0, "#ff7a99"], [1, "#ff2d55"]])}
        {shadow(u("sh"), 1.6, 1.4, "#0a3a80", 0.35)}
        {shadow(u("ls"), 0.8, 0.6, "#000", dark ? 0.4 : 0.08)}
      </defs>
      <rect width="100" height="100" fill={url(u("bg"))} />
      {[
        [29, "b", true],
        [51, "o", false],
        [73, "p", false],
      ].map(([y, c, on]) => (
        <g key={y}>
          {on ? (
            <g filter={url(u("sh"))}>
              <circle cx="26" cy={y} r="9" fill={url(u(c))} />
              <ellipse cx="26" cy={y - 4.5} rx="6" ry="3.2" fill="#fff" opacity="0.3" />
              <path d={`M21.8 ${y + 0.3}l3 3 5.4-6`} fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
            </g>
          ) : (
            <g filter={url(u("ls"))}>
              <circle cx="26" cy={y} r="7.8" fill={dark ? "#2a2a2d" : "#fff"} stroke={url(u(c))} strokeWidth="2.8" />
            </g>
          )}
        </g>
      ))}
      <g strokeLinecap="round" strokeWidth="5.5" stroke={dark ? "#62626a" : "#c3c8d2"} filter={url(u("ls"))}>
        <path d="M44 29H70" opacity="0.6" />
        <path d="M44 51H80" />
        <path d="M44 73H66" />
      </g>
    </>
  ),

  // ⌨️ 코드: 어두운 유리 창에 빛나는 </>
  code: (u, dark) => (
    <>
      <defs>
        {lin(u("bg"), dark ? [[0, "#2a2c33"], [1, "#0c0d10"]] : [[0, "#3a3d46"], [1, "#15161a"]])}
        {lin(u("g"), [[0, "#8ff5e5"], [0.5, "#6cc8ff"], [1, "#9a8cff"]], 1, 1)}
        {rad(u("glow"), [[0, "#5ad8ff", 0.35], [1, "#5ad8ff", 0]], 0.5, 0.62, 0.5)}
        <filter id={u("bl")} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="3.2" /></filter>
        <pattern id={u("grid")} width="8" height="8" patternUnits="userSpaceOnUse"><path d="M8 0H0V8" fill="none" stroke="#fff" strokeOpacity="0.045" strokeWidth="0.6" /></pattern>
      </defs>
      <rect width="100" height="100" fill={url(u("bg"))} />
      <rect width="100" height="100" fill={url(u("grid"))} />
      <rect width="100" height="100" fill={url(u("glow"))} />
      <rect width="100" height="21" fill="#fff" opacity="0.06" />
      <rect y="21" width="100" height="0.8" fill="#000" opacity="0.4" />
      <circle cx="15" cy="10.5" r="3.3" fill="#ff5f57" />
      <circle cx="25" cy="10.5" r="3.3" fill="#febc2e" />
      <circle cx="35" cy="10.5" r="3.3" fill="#28c840" />
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">
        <path d="M36 45L22 59l14 14 M64 45l14 14-14 14 M55 39L45 79" stroke={url(u("g"))} strokeWidth="7" opacity="0.7" filter={url(u("bl"))} />
        <path d="M36 45L22 59l14 14 M64 45l14 14-14 14 M55 39L45 79" stroke={url(u("g"))} strokeWidth="6.5" />
        <path d="M36 45L22 59 M64 45l14 14 M55 39L52 51" stroke="#fff" strokeWidth="2" opacity="0.35" />
      </g>
    </>
  ),

  // 🖼 갤러리: 겹친 사진 두 장
  gallery: (u, dark) => (
    <>
      <defs>
        {rad(u("bg"), dark ? [[0, "#e2507a"], [1, "#8f1f42"]] : [[0, "#ff9fb8"], [1, "#f0446d"]], 0.3, 0.2, 1)}
        {lin(u("sky"), [[0, "#5fb4ff"], [1, "#cfeaff"]])}
        {rad(u("sun"), [[0, "#fff6c4"], [0.4, "#ffd23f"], [1, "#ffb300"]])}
        {lin(u("m1"), [[0, "#46c77c"], [1, "#1f8f57"]])}
        {lin(u("m2"), [[0, "#2aa36a"], [1, "#136b42"]])}
        {lin(u("back"), [[0, "#ffe1ea"], [1, "#ffc2d2"]])}
        {shadow(u("sh"), 2.5, 2.6, "#6a0623", 0.4)}
      </defs>
      <rect width="100" height="100" fill={url(u("bg"))} />
      <g transform="rotate(11 54 44)" filter={url(u("sh"))}>
        <rect x="30" y="18" width="50" height="50" rx="5" fill={url(u("back"))} />
      </g>
      <g transform="rotate(-4 48 55)" filter={url(u("sh"))}>
        <rect x="19" y="27" width="58" height="55" rx="5" fill="#fff" />
        <clipPath id={u("c")}><rect x="24" y="32" width="48" height="39" rx="2.5" /></clipPath>
        <g clipPath={url(u("c"))}>
          <rect x="24" y="32" width="48" height="39" fill={url(u("sky"))} />
          <circle cx="60" cy="43" r="9" fill="#fff3b0" opacity="0.45" />
          <circle cx="60" cy="43" r="5.5" fill={url(u("sun"))} />
          <path d="M24 71L39 51l9 10 6-6 18 16z" fill={url(u("m1"))} />
          <path d="M42 71l13-15 17 15z" fill={url(u("m2"))} />
          <path d="M39 51l-3.5 4.6 3.5-1.6 3 1.8z" fill="#fff" opacity="0.8" />
        </g>
        <rect x="24" y="32" width="48" height="39" rx="2.5" fill="none" stroke="#000" strokeOpacity="0.06" />
      </g>
    </>
  ),

  // 🗂 아카이브: 종이가 담긴 보라색 폴더 (애플 파일 앱 느낌)
  archive: (u, dark) => (
    <>
      <defs>
        {lin(u("bg"), dark ? [[0, "#3a3a3f"], [1, "#1c1c20"]] : [[0, "#ffffff"], [1, "#edeef4"]])}
        {lin(u("back"), [[0, "#7d66ff"], [1, "#5233e6"]])}
        {lin(u("front"), [[0, "#b3a6ff"], [0.12, "#9a88ff"], [1, "#6c4cf7"]])}
        {lin(u("paper"), [[0, "#ffffff"], [1, "#eef0f6"]])}
        {shadow(u("sh"), 2, 2.4, "#2b1690", 0.35)}
        {shadow(u("ps"), 0.8, 1, "#000", 0.18)}
      </defs>
      <rect width="100" height="100" fill={url(u("bg"))} />
      <g filter={url(u("sh"))}>
        {/* 뒤쪽 폴더 (탭 포함) */}
        <path d="M17 31a5 5 0 0 1 5-5h17.5a5 5 0 0 1 3.9 1.9l3 3.6h31.6a5 5 0 0 1 5 5V74a5 5 0 0 1-5 5H22a5 5 0 0 1-5-5z" fill={url(u("back"))} />
      </g>
      {/* 꽂힌 종이 두 장 */}
      <g filter={url(u("ps"))}>
        <g transform="rotate(-5 42 46)">
          <rect x="25" y="34" width="38" height="30" rx="2.5" fill={url(u("paper"))} />
          <path d="M30 41h20 M30 46h26 M30 51h17" stroke="#c9cbd6" strokeWidth="1.8" strokeLinecap="round" />
        </g>
        <g transform="rotate(4 60 46)">
          <rect x="41" y="36" width="38" height="30" rx="2.5" fill={url(u("paper"))} />
          <path d="M46 43h22 M46 48h26 M46 53h14" stroke="#c9cbd6" strokeWidth="1.8" strokeLinecap="round" />
        </g>
      </g>
      {/* 앞쪽 폴더 */}
      <g filter={url(u("sh"))}>
        <path d="M15.5 50.5a4.5 4.5 0 0 1 4.5-4.5h60a4.5 4.5 0 0 1 4.5 4.5L82.6 75a5 5 0 0 1-5 4.6H22.4a5 5 0 0 1-5-4.6z" fill={url(u("front"))} />
      </g>
      <path d="M20 46.8h60" stroke="#fff" strokeOpacity="0.55" strokeWidth="1.2" strokeLinecap="round" />
    </>
  ),

  // 📷 캡쳐: 뷰파인더 모서리 + 입체 셔터
  capture: (u, dark) => (
    <>
      <defs>
        {rad(u("bg"), dark ? [[0, "#3fcf7c"], [1, "#0f6b37"]] : [[0, "#6ff0a3"], [1, "#16a050"]], 0.3, 0.15, 1)}
        {lin(u("br"), [[0, "#ffffff"], [1, "#e4fff0"]])}
        {rad(u("btn"), [[0, "#ffffff"], [0.7, "#f1f1f4"], [1, "#d6d6dc"]], 0.45, 0.35, 0.6)}
        {shadow(u("sh"), 1.8, 1.6, "#04421d", 0.45)}
      </defs>
      <rect width="100" height="100" fill={url(u("bg"))} />
      <g fill="none" stroke={url(u("br"))} strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" filter={url(u("sh"))}>
        <path d="M21 38V28a7 7 0 0 1 7-7h10 M62 21h10a7 7 0 0 1 7 7v10 M79 62v10a7 7 0 0 1-7 7H62 M38 79H28a7 7 0 0 1-7-7V62" />
      </g>
      <g filter={url(u("sh"))}>
        <circle cx="50" cy="50" r="13" fill={url(u("btn"))} />
      </g>
      <circle cx="50" cy="50" r="9" fill="none" stroke="#000" strokeOpacity="0.08" strokeWidth="1.2" />
    </>
  ),

  // ⚙️ 설정: 금속 톱니바퀴
  settings: (u, dark) => (
    <>
      <defs>
        {lin(u("bg"), dark ? [[0, "#4a4a50"], [1, "#1e1e22"]] : [[0, "#f2f2f5"], [1, "#a8a8b2"]])}
        {lin(u("g"), dark ? [[0, "#c9c9d1"], [0.5, "#8c8c95"], [1, "#5b5b63"]] : [[0, "#7a7a83"], [0.5, "#4e4e56"], [1, "#2e2e33"]])}
        {lin(u("ring"), dark ? [[0, "#2e2e33"], [1, "#55555c"]] : [[0, "#b9b9c2"], [1, "#f6f6f9"]])}
        {lin(u("hub"), dark ? [[0, "#dcdce2"], [1, "#8e8e97"]] : [[0, "#5c5c64"], [1, "#2a2a2f"]])}
        {lin(u("edge"), [[0, "#fff", 0.55], [0.5, "#fff", 0], [1, "#000", 0.2]])}
        {shadow(u("sh"), 2, 2, "#000", dark ? 0.5 : 0.3)}
      </defs>
      <rect width="100" height="100" fill={url(u("bg"))} />
      <g filter={url(u("sh"))}>
        <path d={GEAR} fill={url(u("g"))} />
      </g>
      <path d={GEAR} fill="none" stroke={url(u("edge"))} strokeWidth="1.2" />
      <circle cx="50" cy="50" r="20" fill={url(u("ring"))} />
      <circle cx="50" cy="50" r="20" fill="none" stroke="#000" strokeOpacity="0.15" strokeWidth="1" />
      <circle cx="50" cy="50" r="8.5" fill={url(u("hub"))} />
      <circle cx="50" cy="50" r="3.2" fill={dark ? "#2a2a2f" : "#cfcfd6"} />
      <circle cx="50" cy="50" r="14" fill="none" stroke={url(u("g"))} strokeOpacity="0.35" strokeWidth="1.4" />
    </>
  ),

  // ⛅ 날씨: 파란 하늘, 해, 구름
  weather: (u, dark) => (
    <>
      <defs>
        {lin(u("bg"), dark ? [[0, "#1f4f99"], [1, "#0b1f4a"]] : [[0, "#52aaff"], [1, "#1a5fd6"]])}
        {rad(u("sun"), [[0, "#fff7c9"], [0.45, "#ffd84d"], [1, "#ffae00"]], 0.42, 0.38, 0.6)}
        {rad(u("halo"), [[0, "#ffd84d", 0.5], [1, "#ffd84d", 0]])}
        {lin(u("cl"), [[0, "#ffffff"], [0.6, "#f1f6ff"], [1, "#c9dbf6"]])}
        {shadow(u("sh"), 2.5, 2.4, "#06275e", 0.45)}
      </defs>
      <rect width="100" height="100" fill={url(u("bg"))} />
      <circle cx="62" cy="36" r="28" fill={url(u("halo"))} />
      <circle cx="62" cy="36" r="15" fill={url(u("sun"))} />
      <g filter={url(u("sh"))}>
        <path d="M28 76a12.5 12.5 0 0 1-1.6-24.9A17 17 0 0 1 59.5 52.5 11.5 11.5 0 0 1 61 75.6Z" fill={url(u("cl"))} />
      </g>
      <path d="M30 57a14 14 0 0 1 22-8" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" opacity="0.9" />
    </>
  ),

  // 🔐 비밀번호 (vault): 짙은 판 위에 은색 고리, 파란 자물쇠
  vault: (u, dark) => (
    <>
      <defs>
        {lin(u("bg"), dark ? [[0, "#3a3a40"], [1, "#141417"]] : [[0, "#4a4a52"], [1, "#1f1f24"]])}
        {lin(u("ring"), [[0, "#f4f4f7"], [0.5, "#b9bac2"], [1, "#7d7e88"]])}
        {lin(u("body"), [[0, "#5fb0ff"], [0.5, "#1f7cf2"], [1, "#0b55c9"]])}
        {lin(u("hole"), [[0, "#06306f"], [1, "#0b3f8f"]])}
        {rad(u("glow"), [[0, "#3d8bff", 0.35], [1, "#3d8bff", 0]], 0.5, 0.65, 0.5)}
        {shadow(u("sh"), 2.4, 2.4, "#000", 0.5)}
      </defs>
      <rect width="100" height="100" fill={url(u("bg"))} />
      <rect width="100" height="100" fill={url(u("glow"))} />
      <g filter={url(u("sh"))}>
        <path d="M35 47V37a15 15 0 0 1 30 0v10" fill="none" stroke={url(u("ring"))} strokeWidth="7" strokeLinecap="round" />
        <rect x="26" y="45" width="48" height="36" rx="9" fill={url(u("body"))} />
      </g>
      <rect x="26" y="45" width="48" height="12" rx="9" fill="#fff" opacity="0.18" />
      <circle cx="50" cy="60" r="5" fill={url(u("hole"))} />
      <path d="M47.6 62.5h4.8l-1 8.5h-2.8z" fill={url(u("hole"))} />
    </>
  ),

  // ✨ AI: 빛이 번지는 판 위에 흰 반짝이 두 개
  ai: (u, dark) => (
    <>
      <defs>
        {lin(u("bg"), dark ? [[0, "#2a2350"], [1, "#0e0c1f"]] : [[0, "#3b3486"], [1, "#16133a"]])}
        {rad(u("a"), [[0, "#7c5cff", 0.9], [1, "#7c5cff", 0]], 0.25, 0.25, 0.6)}
        {rad(u("b"), [[0, "#20c5d8", 0.75], [1, "#20c5d8", 0]], 0.85, 0.85, 0.6)}
        {rad(u("c"), [[0, "#ff6fb5", 0.55], [1, "#ff6fb5", 0]], 0.9, 0.15, 0.45)}
        {lin(u("star"), [[0, "#ffffff"], [1, "#e4dcff"]])}
        {shadow(u("sh"), 0, 3, "#b9a6ff", 0.8)}
      </defs>
      <rect width="100" height="100" fill={url(u("bg"))} />
      <rect width="100" height="100" fill={url(u("a"))} />
      <rect width="100" height="100" fill={url(u("b"))} />
      <rect width="100" height="100" fill={url(u("c"))} />
      <g filter={url(u("sh"))} fill={url(u("star"))}>
        <path d="M44 22c2 13.5 8.5 20 22 22-13.5 2-20 8.5-22 22-2-13.5-8.5-20-22-22 13.5-2 20-8.5 22-22z" />
        <path d="M70 58c1 6.5 4 9.5 10.5 10.5C74 69.5 71 72.5 70 79c-1-6.5-4-9.5-10.5-10.5C66 67.5 69 64.5 70 58z" />
      </g>
    </>
  ),

  // ▦ 앱스 (독 오른쪽 끝 버튼)
  launcher: (u, dark) => (
    <>
      <defs>
        {lin(u("bg"), dark ? [[0, "#4a4a52"], [1, "#1c1c20"]] : [[0, "#64646d"], [1, "#2c2c31"]])}
        {lin(u("hl"), [[0, "#fff", 0.45], [0.5, "#fff", 0]])}
        {shadow(u("sh"), 1, 0.9, "#000", 0.45)}
      </defs>
      <rect width="100" height="100" fill={url(u("bg"))} />
      <g filter={url(u("sh"))}>
        {[
          ["#ff6b6b", "#ffb84d", "#ffe066"],
          ["#5fdd8b", "#4cc9f0", "#4d8bff"],
          ["#9d7bff", "#ff7ac6", "#d9d9de"],
        ].map((row, r) =>
          row.map((c, i) => <rect key={`${r}${i}`} x={22.5 + i * 20} y={22.5 + r * 20} width="15" height="15" rx="4.5" fill={c} />)
        )}
      </g>
      {[0, 1, 2].map((r) =>
        [0, 1, 2].map((i) => <rect key={`h${r}${i}`} x={22.5 + i * 20} y={22.5 + r * 20} width="15" height="15" rx="4.5" fill={url(u("hl"))} />)
      )}
    </>
  ),

  // 📸 인스타그램 (자리만): 노랑→주황→분홍→보라 그라데이션 + 흰 카메라 선
  instagram: (u) => (
    <>
      <defs>
        {rad(u("bg"), [[0, "#fdd36b"], [0.1, "#fdd36b"], [0.5, "#fd5949"], [0.7, "#d6249f"], [1, "#285aeb"]], 0.3, 1.07, 1.4)}
        {shadow(u("sh"), 1.2, 1.2, "#5a0030", 0.3)}
      </defs>
      <rect width="100" height="100" fill={url(u("bg"))} />
      <g fill="none" stroke="#fff" strokeWidth="6.5" filter={url(u("sh"))}>
        <rect x="22" y="22" width="56" height="56" rx="16" />
        <circle cx="50" cy="50" r="13" />
      </g>
      <circle cx="66.5" cy="33.5" r="4" fill="#fff" />
    </>
  ),

  // 🎵 유튜브 뮤직 (자리만): 빨간 바탕에 흰 고리와 흰 재생 삼각형 (실제 앱 아이콘 모양)
  ytmusic: (u) => (
    <>
      <defs>
        {rad(u("bg"), [[0, "#ff2a2a"], [1, "#e00000"]], 0.5, 0.35, 0.8)}
        {shadow(u("sh"), 0.8, 0.8, "#600000", 0.25)}
      </defs>
      <rect width="100" height="100" fill={url(u("bg"))} />
      <g filter={url(u("sh"))}>
        <circle cx="50" cy="50" r="23.5" fill="none" stroke="#fff" strokeWidth="3.4" />
        <path d="M43.2 38.6c0-1.3 1.4-2.1 2.5-1.4l17.2 11.4c1 .7 1 2.1 0 2.8L45.7 62.8c-1.1.7-2.5-.1-2.5-1.4z" fill="#fff" />
      </g>
    </>
  ),
};
