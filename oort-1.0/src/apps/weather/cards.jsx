import { useRef } from "react";
import Glyph from "./Glyph.jsx";
import { describe, tempColor } from "./sky.js";
import { hourLabel, timeLabel, dayLabel, deg, round1, windName } from "./format.js";

// 🧩 날씨 카드들: 시간별, 10일, 그리고 작은 정보 타일 (미세먼지, 자외선, 해, 바람 ...)

const ICONS = {
  clock: "M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18z M12 7v5l3 2",
  calendar: "M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4",
  air: "M3 8h11a3 3 0 1 0-3-3 M3 12h16a3 3 0 1 1-3 3 M3 16h7",
  uv: "M12 16a4 4 0 1 0 0-8a4 4 0 0 0 0 8z M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.5 1.5 M17.5 17.5L19 19 M5 19l1.5-1.5 M17.5 6.5L19 5",
  sun: "M4 18h16 M7 18a5 5 0 0 1 10 0 M12 4v4 M9.5 6.5L12 4l2.5 2.5 M4 13l1.5.5 M20 13l-1.5.5",
  wind: "M3 8h11a3 3 0 1 0-3-3 M3 12h16a3 3 0 1 1-3 3",
  drop: "M12 3c3.5 4.5 6 7.8 6 11a6 6 0 0 1-12 0c0-3.2 2.5-6.5 6-11z",
  thermo: "M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0z M12 9v8",
  humid: "M12 3c3.5 4.5 6 7.8 6 11a6 6 0 0 1-12 0c0-3.2 2.5-6.5 6-11z M9 15a3 3 0 0 0 3 3",
  eye: "M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z M12 15a3 3 0 1 0 0-6a3 3 0 0 0 0 6z",
  gauge: "M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18z M12 12l4-4 M7 16h10",
};

function Card({ icon, title, className = "", children }) {
  return (
    <section className={`wx-card ${className}`}>
      <h3 className="wx-card-h">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d={ICONS[icon]} />
        </svg>
        {title}
      </h3>
      {children}
    </section>
  );
}

// 지금 시각에 해당하는 시간별 칸 번호
export function hourIndex(w, now) {
  const i = w.hourly.time.findIndex((t) => t.slice(0, 13) === now.slice(0, 13));
  return i < 0 ? 0 : i;
}

// 시간별 카드 위 한 줄 설명
function summary(w, now) {
  const start = hourIndex(w, now);
  const H = w.hourly;
  const curKind = describe(w.current.weather_code).kind;
  const wetNow = ["drizzle", "rain", "heavy", "storm", "snow"].includes(curKind);
  for (let i = start + 1; i < Math.min(start + 13, H.time.length); i++) {
    const k = describe(H.weather_code[i]).kind;
    const wet = ["drizzle", "rain", "heavy", "storm", "snow"].includes(k);
    if (!wetNow && wet && H.precipitation_probability[i] >= 40) return `${hourLabel(H.time[i])}쯤 ${k === "snow" ? "눈" : "비"}이 올 것 같아요. 확률 ${H.precipitation_probability[i]}%예요.`;
    if (wetNow && !wet) return `${hourLabel(H.time[i])}쯤 ${curKind === "snow" ? "눈" : "비"}이 그칠 것 같아요.`;
  }
  const gust = w.current.wind_gusts_10m;
  const label = describe(w.daily.weather_code[0]).label;
  return `오늘은 ${label} 날씨가 이어져요.${gust >= 8 ? ` 돌풍이 최대 ${Math.round(gust)}m/s까지 불어요.` : ""}`;
}

export function HourlyCard({ w, now }) {
  const ref = useRef(null);
  const drag = useRef(null);
  const start = hourIndex(w, now);
  const H = w.hourly;
  const end = Math.min(start + 25, H.time.length);
  const items = [];
  for (let i = start; i < end; i++) {
    items.push({ t: H.time[i], key: H.time[i], label: i === start ? "지금" : hourLabel(H.time[i]), code: H.weather_code[i], day: !!H.is_day[i], pop: H.precipitation_probability[i], temp: i === start ? w.current.temperature_2m : H.temperature_2m[i] });
  }
  const first = H.time[start];
  const last = H.time[end - 1];
  w.daily.time.slice(0, 3).forEach((_, d) => {
    [["sunrise", "일출"], ["sunset", "일몰"]].forEach(([k, text]) => {
      const t = w.daily[k][d];
      if (t && t > first && t < last) items.push({ t, key: k + d, label: timeLabel(t), sun: k, text });
    });
  });
  items.sort((a, b) => (a.t < b.t ? -1 : a.t > b.t ? 1 : 0));

  // 마우스로 잡아끌어 옆으로 넘기기
  const down = (e) => {
    if (e.pointerType !== "mouse") return;
    drag.current = { x: e.clientX, left: ref.current.scrollLeft, moved: false };
  };
  const move = (e) => {
    if (!drag.current) return;
    const dx = e.clientX - drag.current.x;
    if (Math.abs(dx) > 3) drag.current.moved = true;
    ref.current.scrollLeft = drag.current.left - dx;
  };
  const up = () => (drag.current = null);

  return (
    <Card icon="clock" title="시간별 예보" className="wx-hourly">
      <p className="wx-summary">{summary(w, now)}</p>
      <div className="wx-hours" ref={ref} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up}>
        {items.map((it) => (
          <div key={it.key} className={`wx-hour${it.sun ? " sun" : ""}`}>
            <span className="wx-hour-t">{it.label}</span>
            <span className="wx-hour-g">
              <Glyph name={it.sun} code={it.code} day={it.day} size={28} />
              {!it.sun && it.pop >= 30 && <em>{Math.round(it.pop / 10) * 10}%</em>}
            </span>
            <span className="wx-hour-v">{it.sun ? it.text : deg(it.temp)}</span>
          </div>
        ))}
      </div>
    </Card>
  );
}

export function DailyCard({ w }) {
  const D = w.daily;
  const lo = Math.min(...D.temperature_2m_min);
  const hi = Math.max(...D.temperature_2m_max);
  const span = Math.max(1, hi - lo);
  const cur = w.current.temperature_2m;
  return (
    <Card icon="calendar" title="10일간의 일기예보" className="wx-daily">
      <ul className="wx-days">
        {D.time.map((t, i) => {
          const a = D.temperature_2m_min[i];
          const b = D.temperature_2m_max[i];
          const pop = D.precipitation_probability_max?.[i] ?? 0;
          return (
            <li key={t} className="wx-day">
              <span className="wx-day-n">{dayLabel(t, i)}</span>
              <span className="wx-day-g">
                <Glyph code={D.weather_code[i]} day size={26} />
                {pop >= 30 && ["drizzle", "rain", "heavy", "storm", "snow"].includes(describe(D.weather_code[i]).kind) && <em>{Math.round(pop / 10) * 10}%</em>}
              </span>
              <span className="wx-day-lo">{deg(a)}</span>
              <span className="wx-range">
                <i
                  style={{
                    left: `${((a - lo) / span) * 100}%`,
                    width: `${Math.max(4, ((b - a) / span) * 100)}%`,
                    background: `linear-gradient(90deg, ${tempColor(a)}, ${tempColor((a + b) / 2)}, ${tempColor(b)})`,
                  }}
                />
                {i === 0 && <b style={{ left: `${((Math.min(b, Math.max(a, cur)) - lo) / span) * 100}%` }} />}
              </span>
              <span className="wx-day-hi">{deg(b)}</span>
            </li>
          );
        })}
      </ul>
    </Card>
  );
}

function Meter({ value, gradient }) {
  return (
    <span className="wx-meter" style={{ background: gradient }}>
      <b style={{ left: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
    </span>
  );
}

const pmGrade = (v) => (v <= 15 ? "좋음" : v <= 35 ? "보통" : v <= 75 ? "나쁨" : "매우 나쁨");
const pm10Grade = (v) => (v <= 30 ? "좋음" : v <= 80 ? "보통" : v <= 150 ? "나쁨" : "매우 나쁨");

function AirTile({ w }) {
  const a = w.air;
  return (
    <Card icon="air" title="대기질" className="wx-tile">
      {a?.pm25 != null ? (
        <>
          <div className="wx-big">{Math.round(a.pm25)}</div>
          <div className="wx-big-sub">초미세먼지 {pmGrade(a.pm25)}</div>
          <Meter value={a.pm25 / 90} gradient="linear-gradient(90deg,#30d158,#ffd60a 35%,#ff9f0a 60%,#ff453a 80%,#bf5af2)" />
          <p className="wx-foot">초미세먼지 {Math.round(a.pm25)} · 미세먼지 {Math.round(a.pm10)}㎍/㎥ ({pm10Grade(a.pm10)})</p>
        </>
      ) : (
        <p className="wx-foot">이 지역의 미세먼지 정보를 받지 못했어요.</p>
      )}
    </Card>
  );
}

const uvGrade = (u) => (u < 3 ? "낮음" : u < 6 ? "보통" : u < 8 ? "높음" : u < 11 ? "매우 높음" : "위험");

function UvTile({ w, now }) {
  const uv = w.current.uv_index ?? 0;
  const H = w.hourly;
  const today = now.slice(0, 10);
  const high = H.time.map((t, i) => [t, H.uv_index?.[i] ?? 0]).filter(([t, u]) => t.startsWith(today) && u >= 3);
  const text = high.length ? `${hourLabel(high[0][0])}부터 ${hourLabel(high[high.length - 1][0])}까지 자외선 차단제를 바르는 게 좋아요.` : "오늘은 하루 종일 낮은 수준이에요.";
  return (
    <Card icon="uv" title="자외선 지수" className="wx-tile">
      <div className="wx-big">{Math.round(uv)}</div>
      <div className="wx-big-sub">{uvGrade(uv)}</div>
      <Meter value={uv / 11} gradient="linear-gradient(90deg,#30d158,#ffd60a 30%,#ff9f0a 55%,#ff453a 75%,#bf5af2)" />
      <p className="wx-foot">{text}</p>
    </Card>
  );
}

const toH = (iso) => +iso.slice(11, 13) + +iso.slice(14, 16) / 60;

function SunTile({ w, now }) {
  const D = w.daily;
  const rise = D.sunrise[0];
  const set = D.sunset[0];
  let next, other;
  if (now < rise) [next, other] = [["일출", rise], ["일몰", set]];
  else if (now < set) [next, other] = [["일몰", set], ["일출", D.sunrise[1] || rise]];
  else [next, other] = [["일출", D.sunrise[1] || rise], ["일몰", D.sunset[1] || set]];

  // 하루를 가로 120 으로 놓고, 해가 지평선 위에 있는 시간은 위로 볼록한 곡선
  const r = toH(rise) / 24;
  const s = toH(set) / 24;
  const noon = (r + s) / 2;
  const half = (s - r) / 2;
  const c0 = Math.cos(Math.PI * 2 * half);
  const y = (f) => {
    const v = Math.cos(2 * Math.PI * (f - noon)) - c0;
    return 30 - (v >= 0 ? (v / (1 - c0)) * 22 : (v / (1 + c0)) * 12);
  };
  const pts = Array.from({ length: 61 }, (_, i) => `${i * 2},${y(i / 60).toFixed(2)}`).join(" ");
  const f = toH(now) / 24;
  return (
    <Card icon="sun" title={next[0]} className="wx-tile">
      <div className="wx-big wx-big-time">{timeLabel(next[1])}</div>
      <div className="wx-sunwrap">
      <svg className="wx-sunarc" viewBox="0 -2 120 46" preserveAspectRatio="none" aria-hidden="true">
        <defs>
          <clipPath id="wx-above">
            <rect x="0" y="-2" width="120" height="32" />
          </clipPath>
        </defs>
        <polyline points={pts} fill="none" stroke="rgba(255,255,255,0.28)" strokeWidth="1.6" vectorEffect="non-scaling-stroke" />
        <polyline points={pts} fill="none" stroke="rgba(255,255,255,0.9)" strokeWidth="1.8" clipPath="url(#wx-above)" vectorEffect="non-scaling-stroke" />
        <line x1="0" y1="30" x2="120" y2="30" stroke="rgba(255,255,255,0.35)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
      </svg>
      <span className="wx-sundot" style={{ left: `${f * 100}%`, top: `${((y(f) + 2) / 46) * 100}%` }} />
      </div>
      <p className="wx-foot">
        {other[0]}: {timeLabel(other[1])}
      </p>
    </Card>
  );
}

function WindTile({ w }) {
  const c = w.current;
  const dir = c.wind_direction_10m ?? 0;
  return (
    <Card icon="wind" title="바람" className="wx-tile">
      <div className="wx-compass">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          {Array.from({ length: 60 }, (_, i) => {
            const a = (i * 6 * Math.PI) / 180;
            const major = i % 15 === 0;
            const r1 = major ? 37 : 40;
            return <line key={i} x1={50 + Math.sin(a) * r1} y1={50 - Math.cos(a) * r1} x2={50 + Math.sin(a) * 44} y2={50 - Math.cos(a) * 44} stroke={`rgba(255,255,255,${major ? 0.85 : 0.3})`} strokeWidth={major ? 1.6 : 1} />;
          })}
          {[["북", 0], ["동", 90], ["남", 180], ["서", 270]].map(([t, a]) => {
            const rad = (a * Math.PI) / 180;
            return (
              <text key={t} x={50 + Math.sin(rad) * 29} y={50 - Math.cos(rad) * 29 + 3.6} textAnchor="middle" fontSize="9.5" fontWeight="600" fill="rgba(255,255,255,0.75)">
                {t}
              </text>
            );
          })}
          {/* 화살표: 바람이 불어 가는 쪽을 가리켜요 */}
          <g transform={`rotate(${dir + 180} 50 50)`}>
            <line x1="50" y1="85" x2="50" y2="68" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="50" y1="32" x2="50" y2="16" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" />
            <path d="M50 9l-5 9h10z" fill="#fff" />
            <circle cx="50" cy="88" r="3" fill="none" stroke="#fff" strokeWidth="1.8" />
          </g>
                    <text x="50" y="51.5" textAnchor="middle" fontSize="13" fontWeight="600" fill="#fff">
            {Math.round(c.wind_speed_10m)}
          </text>
          <text x="50" y="60" textAnchor="middle" fontSize="6.5" fontWeight="600" fill="rgba(255,255,255,0.75)">
            m/s
          </text>
        </svg>
      </div>
      <p className="wx-foot">
        {windName(dir)} · 돌풍 {Math.round(c.wind_gusts_10m ?? c.wind_speed_10m)}m/s
      </p>
    </Card>
  );
}

function RainTile({ w, now }) {
  const start = hourIndex(w, now);
  const next = w.hourly.precipitation.slice(start, start + 24).reduce((a, b) => a + (b || 0), 0);
  const today = w.daily.precipitation_sum[0] ?? 0;
  const snowy = describe(w.daily.weather_code[0]).kind === "snow";
  return (
    <Card icon="drop" title="강수량" className="wx-tile">
      <div className="wx-big">{round1(today)}mm</div>
      <div className="wx-big-sub">오늘</div>
      <p className="wx-foot">{next < 0.1 ? "앞으로 24시간 동안 비 소식이 없어요." : `앞으로 24시간 동안 ${round1(next)}mm의 ${snowy ? "눈" : "비"}가 예상돼요.`}</p>
    </Card>
  );
}

function FeelsTile({ w }) {
  const c = w.current;
  const diff = c.apparent_temperature - c.temperature_2m;
  const text = Math.abs(diff) < 1.5 ? "실제 온도와 비슷하게 느껴져요." : diff < 0 ? "바람 때문에 실제보다 더 춥게 느껴져요." : "습도 때문에 실제보다 더 덥게 느껴져요.";
  return (
    <Card icon="thermo" title="체감 온도" className="wx-tile">
      <div className="wx-big">{deg(c.apparent_temperature)}</div>
      <div className="wx-big-sub">실제 {deg(c.temperature_2m)}</div>
      <p className="wx-foot">{text}</p>
    </Card>
  );
}

function HumidTile({ w }) {
  const c = w.current;
  return (
    <Card icon="humid" title="습도" className="wx-tile">
      <div className="wx-big">{Math.round(c.relative_humidity_2m)}%</div>
      <p className="wx-foot">지금 이슬점은 {deg(c.dew_point_2m)}예요.</p>
    </Card>
  );
}

function SightTile({ w }) {
  const km = (w.current.visibility ?? 0) / 1000;
  const text = km >= 10 ? "지금은 시야가 아주 맑아요." : km >= 5 ? "시야가 좋은 편이에요." : km >= 1 ? "옅은 안개나 먼지로 조금 흐려요." : "안개로 앞이 잘 안 보여요.";
  return (
    <Card icon="eye" title="가시거리" className="wx-tile">
      <div className="wx-big">{km >= 10 ? Math.round(km) : round1(km)}km</div>
      <p className="wx-foot">{text}</p>
    </Card>
  );
}

function PressureTile({ w }) {
  const p = w.current.pressure_msl ?? 1013;
  const k = Math.max(0, Math.min(1, (p - 970) / 80));
  const a0 = -135;
  const ang = a0 + k * 270;
  const pt = (deg, r) => [50 + Math.sin((deg * Math.PI) / 180) * r, 50 - Math.cos((deg * Math.PI) / 180) * r];
  return (
    <Card icon="gauge" title="기압" className="wx-tile">
      <div className="wx-compass">
        <svg viewBox="0 0 100 100" aria-hidden="true">
          {Array.from({ length: 46 }, (_, i) => {
            const d = a0 + i * 6;
            const [x1, y1] = pt(d, 37);
            const [x2, y2] = pt(d, 44);
            return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke={`rgba(255,255,255,${d <= ang ? 0.85 : 0.25})`} strokeWidth="1.3" />;
          })}
          {(() => {
            const [x1, y1] = pt(ang, 33);
            const [x2, y2] = pt(ang, 47);
            return <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="#fff" strokeWidth="3" strokeLinecap="round" />;
          })()}
          <text x="50" y="53" textAnchor="middle" fontSize="15" fontWeight="600" fill="#fff">
            {Math.round(p)}
          </text>
          <text x="50" y="63" textAnchor="middle" fontSize="7" fontWeight="600" fill="rgba(255,255,255,0.75)">
            hPa
          </text>
          <text x="27" y="86" textAnchor="middle" fontSize="7" fill="rgba(255,255,255,0.6)">
            낮음
          </text>
          <text x="73" y="86" textAnchor="middle" fontSize="7" fill="rgba(255,255,255,0.6)">
            높음
          </text>
        </svg>
      </div>
    </Card>
  );
}

export function Tiles({ w, now }) {
  return (
    <>
      <AirTile w={w} />
      <UvTile w={w} now={now} />
      <SunTile w={w} now={now} />
      <WindTile w={w} />
      <RainTile w={w} now={now} />
      <FeelsTile w={w} />
      <HumidTile w={w} />
      <SightTile w={w} />
      <PressureTile w={w} />
    </>
  );
}
