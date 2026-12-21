import { useId } from "react";
import { describe } from "./sky.js";

// 🎨 날씨 그림 (애플 날씨의 컬러 아이콘처럼: 노란 해, 하얀 구름, 하늘색 빗방울)
// 쓰는 법: <Glyph code={날씨코드} day={true} size={28} />  또는 <Glyph name="sunrise" />

const CLOUD = "M9.5 25h14a5.5 5.5 0 0 0 .6-10.97A7.5 7.5 0 0 0 9.8 15.2a5 5 0 0 0-.3 9.8z";

function nameOf(code, day) {
  const { kind } = describe(code);
  if (kind === "clear") return day ? "sun" : "moon";
  if (kind === "partly") return day ? "sunCloud" : "moonCloud";
  return kind; // cloudy, fog, drizzle, rain, heavy, snow, storm
}

export default function Glyph({ code, day = true, name, size = 28, className }) {
  const uid = useId().replace(/:/g, "");
  const n = name || nameOf(code, day);
  const g = (k) => `${k}-${uid}`;

  const sun = (cx, cy, r, rays = true) => (
    <g>
      {rays &&
        [0, 45, 90, 135, 180, 225, 270, 315].map((a) => {
          const rad = (a * Math.PI) / 180;
          return (
            <line key={a} x1={cx + Math.cos(rad) * (r + 2.6)} y1={cy + Math.sin(rad) * (r + 2.6)} x2={cx + Math.cos(rad) * (r + 4.8)} y2={cy + Math.sin(rad) * (r + 4.8)} stroke={`url(#${g("sun")})`} strokeWidth="2" strokeLinecap="round" />
          );
        })}
      <circle cx={cx} cy={cy} r={r} fill={`url(#${g("sun")})`} />
    </g>
  );
  const moon = (cx, cy, r) => (
    <g>
      <mask id={g("m")}>
        <rect width="32" height="32" fill="#fff" />
        <circle cx={cx + r * 0.55} cy={cy - r * 0.45} r={r * 0.85} fill="#000" />
      </mask>
      <circle cx={cx} cy={cy} r={r} fill={`url(#${g("moon")})`} mask={`url(#${g("m")})`} />
    </g>
  );
  const cloud = (t = "", dark = false) => <path d={CLOUD} transform={t} fill={`url(#${g(dark ? "dcloud" : "cloud")})`} />;
  const drops = (n, color = "#5ac8fa") =>
    [10.5, 15.5, 20.5].slice(0, n).map((x, i) => <line key={x} x1={x + 1} y1={24 + (i % 2) * 1.2} x2={x - 0.6} y2={28.4 + (i % 2) * 1.2} stroke={color} strokeWidth="2" strokeLinecap="round" />);

  let body;
  switch (n) {
    case "sun":
      body = sun(16, 16, 6.2);
      break;
    case "moon":
      body = moon(15, 17, 9);
      break;
    case "sunCloud":
      body = (
        <>
          {sun(12, 11, 4.6)}
          {cloud("translate(4 2.5) scale(0.86)")}
        </>
      );
      break;
    case "moonCloud":
      body = (
        <>
          {moon(12, 11, 6.4)}
          {cloud("translate(4 2.5) scale(0.86)")}
        </>
      );
      break;
    case "cloudy":
      body = (
        <>
          {cloud("translate(-3.5 -5) scale(0.7)", true)}
          {cloud("translate(1 1) scale(0.94)")}
        </>
      );
      break;
    case "fog":
      body = (
        <>
          {cloud("translate(1 -4) scale(0.94)")}
          {[24.5, 28].map((y, i) => (
            <line key={y} x1={7 + i * 2} y1={y} x2={25 - i * 2} y2={y} stroke="#c7d0d9" strokeWidth="2" strokeLinecap="round" />
          ))}
        </>
      );
      break;
    case "drizzle":
      body = (
        <>
          {cloud("translate(1 -6) scale(0.94)")}
          {[11, 16.5, 22].map((x) => (
            <circle key={x} cx={x} cy={26.5} r="1.3" fill="#5ac8fa" />
          ))}
        </>
      );
      break;
    case "rain":
    case "heavy":
      body = (
        <>
          {cloud("translate(1 -6) scale(0.94)", n === "heavy")}
          {drops(3)}
        </>
      );
      break;
    case "snow":
      body = (
        <>
          {cloud("translate(1 -6) scale(0.94)")}
          {[10.5, 16, 21.5].map((x, i) => (
            <g key={x} stroke="#e8f4ff" strokeWidth="1.4" strokeLinecap="round" transform={`translate(${x} ${26 + (i % 2) * 1.6})`}>
              <line x1="-1.8" y1="0" x2="1.8" y2="0" />
              <line x1="-0.9" y1="-1.6" x2="0.9" y2="1.6" />
              <line x1="0.9" y1="-1.6" x2="-0.9" y2="1.6" />
            </g>
          ))}
        </>
      );
      break;
    case "storm":
      body = (
        <>
          {cloud("translate(1 -6) scale(0.94)", true)}
          <path d="M16.6 20.5l-4.2 6h3.6l-1.6 5 5.4-7h-3.7l1.9-4z" fill="#ffd60a" />
        </>
      );
      break;
    case "sunrise":
    case "sunset":
      body = (
        <>
          <clipPath id={g("h")}>
            <rect width="32" height="21" />
          </clipPath>
          <g clipPath={`url(#${g("h")})`}>{sun(16, 21, 6)}</g>
          <line x1="4" y1="24.5" x2="28" y2="24.5" stroke="#fff" strokeOpacity="0.9" strokeWidth="2" strokeLinecap="round" />
          <path d={n === "sunrise" ? "M13 29l3-2.6 3 2.6" : "M13 26.6l3 2.6 3-2.6"} fill="none" stroke="#fff" strokeOpacity="0.9" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </>
      );
      break;
    default:
      body = cloud();
  }

  return (
    <svg className={className} width={size} height={size} viewBox="0 0 32 32" aria-hidden="true" style={{ flex: "none", overflow: "visible" }}>
      <defs>
        <linearGradient id={g("sun")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe27a" />
          <stop offset="1" stopColor="#ffb800" />
        </linearGradient>
        <linearGradient id={g("moon")} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d9def0" />
        </linearGradient>
        <linearGradient id={g("cloud")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="1" stopColor="#d5e0eb" />
        </linearGradient>
        <linearGradient id={g("dcloud")} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#d4dbe3" />
          <stop offset="1" stopColor="#8f9cab" />
        </linearGradient>
      </defs>
      {body}
    </svg>
  );
}
