import { useMemo } from "react";
import { skyGradient } from "./sky.js";

// 🌌 움직이는 하늘 배경
// 맑은 낮엔 햇살, 밤엔 별, 흐리면 구름이 흐르고, 비·눈이 오면 빗방울·눈송이가 떨어져요.
// 움직임 줄이기 설정을 켜면 멈춰 있어요 (weather.css).

function rand(seed) {
  let s = seed;
  return () => ((s = (s * 16807) % 2147483647) - 1) / 2147483646;
}

export default function Sky({ scene }) {
  const { kind, key } = scene;
  const night = key.endsWith("night");
  const wet = kind === "drizzle" || kind === "rain" || kind === "heavy" || kind === "storm";
  const clouds = kind !== "clear";
  const dense = kind === "cloudy" || kind === "fog" || wet || kind === "snow";

  const parts = useMemo(() => {
    const r = rand(7);
    return {
      stars: Array.from({ length: 70 }, () => ({ x: r() * 100, y: r() * 62, s: 0.6 + r() * 1.4, d: r() * 6 })),
      drops: Array.from({ length: 90 }, () => ({ x: r() * 104 - 2, d: r() * 1.4, t: 0.55 + r() * 0.5, o: 0.25 + r() * 0.45 })),
      flakes: Array.from({ length: 70 }, () => ({ x: r() * 100, d: r() * 12, t: 8 + r() * 10, s: 2 + r() * 4, o: 0.5 + r() * 0.5 })),
    };
  }, []);

  const dropCount = kind === "drizzle" ? 35 : kind === "heavy" || kind === "storm" ? 90 : 60;

  return (
    <div className="wx-sky" style={{ background: skyGradient(scene) }} aria-hidden="true">
      {kind === "clear" && !night && <div className="wx-sun-glow" />}
      {night && (kind === "clear" || kind === "partly") && (
        <div className="wx-stars">
          {parts.stars.map((s, i) => (
            <i key={i} style={{ left: `${s.x}%`, top: `${s.y}%`, width: s.s, height: s.s, animationDelay: `-${s.d}s` }} />
          ))}
        </div>
      )}
      {clouds && (
        <div className={`wx-clouds${dense ? " dense" : ""}${night ? " night" : ""}`}>
          <i className="c1" />
          <i className="c2" />
          <i className="c3" />
          {dense && <i className="c4" />}
        </div>
      )}
      {kind === "fog" && <div className="wx-fog" />}
      {wet && (
        <div className="wx-rain">
          {parts.drops.slice(0, dropCount).map((d, i) => (
            <i key={i} style={{ left: `${d.x}%`, animationDelay: `-${d.d}s`, animationDuration: `${d.t}s`, opacity: d.o }} />
          ))}
        </div>
      )}
      {kind === "snow" && (
        <div className="wx-snow">
          {parts.flakes.map((f, i) => (
            <i key={i} style={{ left: `${f.x}%`, width: f.s, height: f.s, animationDelay: `-${f.d}s`, animationDuration: `${f.t}s`, opacity: f.o }} />
          ))}
        </div>
      )}
      {kind === "storm" && <div className="wx-flash" />}
    </div>
  );
}
