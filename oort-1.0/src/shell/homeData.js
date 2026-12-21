import { useEffect, useState } from "react";
import { getCities } from "../apps/weather/storage.js";
import { getWeather } from "../apps/weather/api.js";
import { describe } from "../apps/weather/sky.js";

// 🏠 바탕화면(메뉴 막대, 위젯, 스택)이 앱들의 데이터를 읽어 오는 곳
// 앱 내부는 바꾸지 않고, 각 앱이 이미 내보내는 함수만 불러서 써요.

// ⛅ 날씨 앱에서 지금 고른 도시의 날씨 (30분마다 새로)
let cache = null;
const subs = new Set();
async function refresh() {
  const { cities, selected } = getCities();
  const city = cities.find((c) => c.id === selected) || cities[0];
  if (!city) return;
  try {
    const data = await getWeather(city);
    const daily = data.daily || {};
    cache = {
      city: city.name,
      temp: data.current?.temperature_2m,
      code: data.current?.weather_code,
      isDay: data.current?.is_day !== 0,
      hi: daily.temperature_2m_max?.[0],
      lo: daily.temperature_2m_min?.[0],
      label: describe(data.current?.weather_code).label,
      sample: !!data.sample,
    };
    subs.forEach((fn) => fn(cache));
  } catch {
    /* 날씨를 못 받으면 위젯만 비워 둬요 */
  }
}
let timer = 0;
export function useHomeWeather() {
  const [w, setW] = useState(cache);
  useEffect(() => {
    subs.add(setW);
    if (!timer) {
      refresh();
      timer = setInterval(refresh, 30 * 60 * 1000);
    }
    return () => subs.delete(setW);
  }, []);
  return w;
}

// 💭 아카이브의 "다시 꺼내 볼 생각"과 같은 규칙으로 오늘의 생각 고르기
// (src/apps/archive/Archive.jsx 의 Resurface 와 같은 규칙: 사흘 넘게 지난 것 중 하루 동안 같은 3개)
// 아카이브가 이 규칙을 따로 내보내게 되면 그 함수를 불러 쓰도록 바꾸면 돼요.
export function pickResurface(items, count = 3) {
  const old = items.filter((m) => m.addedAt < Date.now() - 3 * 86400000);
  if (old.length === 0) return [];
  const day = Math.floor(Date.now() / 86400000);
  return [...old]
    .map((m) => {
      let h = day;
      for (const ch of String(m.id)) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0;
      return { m, h };
    })
    .sort((a, b) => a.h - b.h)
    .slice(0, count)
    .map((x) => x.m);
}
