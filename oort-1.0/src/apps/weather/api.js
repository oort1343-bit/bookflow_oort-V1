import { findLocal } from "./places.js";
import { sampleWeather } from "./sample.js";

// 🌐 날씨 가져오기 (Open-Meteo, 무료, 열쇠(API 키) 필요 없음)
// 한 번 받은 날씨는 15분 동안 다시 받지 않고 저장해 둔 걸 써요.
// 인터넷이 안 되면: 저장해 둔 날씨 → 그것도 없으면 예시 날씨(sample.js)를 보여줘요.

const FORECAST = "https://api.open-meteo.com/v1/forecast";
const AIR = "https://air-quality-api.open-meteo.com/v1/air-quality";
const GEO = "https://geocoding-api.open-meteo.com/v1/search";
const FRESH = 15 * 60 * 1000;
const CACHE = "oort.weather.cache.";

const CURRENT = "temperature_2m,apparent_temperature,relative_humidity_2m,dew_point_2m,is_day,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,pressure_msl,visibility,uv_index,precipitation";
const HOURLY = "temperature_2m,weather_code,precipitation_probability,precipitation,is_day,uv_index";
const DAILY = "weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_sum,precipitation_probability_max";

async function getJSON(url, params) {
  const res = await fetch(`${url}?${new URLSearchParams(params)}`, { signal: AbortSignal.timeout(9000) });
  if (!res.ok) throw new Error(`날씨 서버 응답 ${res.status}`);
  return res.json();
}

async function fetchWeather(city) {
  const where = { latitude: city.lat, longitude: city.lon, timezone: "auto" };
  const [f, a] = await Promise.all([
    getJSON(FORECAST, { ...where, current: CURRENT, hourly: HOURLY, daily: DAILY, forecast_days: 10, wind_speed_unit: "ms" }),
    getJSON(AIR, { ...where, current: "pm10,pm2_5" }).catch(() => null), // 미세먼지는 없어도 괜찮아요
  ]);
  return {
    current: f.current,
    hourly: f.hourly,
    daily: f.daily,
    offset: f.utc_offset_seconds,
    air: a?.current ? { pm10: a.current.pm10, pm25: a.current.pm2_5 } : null,
    fetchedAt: Date.now(),
  };
}

function readCache(id) {
  try {
    return JSON.parse(localStorage.getItem(CACHE + id));
  } catch {
    return null;
  }
}

// 날씨 하나 받기. 결과의 sample: true 면 예시, stale: true 면 오래된 저장본이에요.
export async function getWeather(city, { force = false } = {}) {
  const cached = readCache(city.id);
  if (!force && cached && Date.now() - cached.fetchedAt < FRESH) return cached;
  try {
    const data = await fetchWeather(city);
    try {
      localStorage.setItem(CACHE + city.id, JSON.stringify(data));
    } catch {
      // 저장 공간이 꽉 찼으면 저장만 건너뛰어요
    }
    return data;
  } catch (err) {
    if (cached) return { ...cached, stale: true };
    console.warn("[날씨] 인터넷에서 받지 못해 예시 날씨를 보여줘요:", err.message);
    return sampleWeather(city);
  }
}

export function forgetWeather(id) {
  localStorage.removeItem(CACHE + id);
}

// 도시 찾기. 미리 넣어 둔 도시를 먼저, 그다음 인터넷 검색 결과를 보여줘요.
export async function searchPlaces(q) {
  const local = findLocal(q);
  let remote = [];
  try {
    const r = await getJSON(GEO, { name: q.trim(), count: 10, language: "ko", format: "json" });
    remote = (r.results || []).map((p) => ({
      id: `geo-${p.id}`,
      name: p.name,
      sub: [p.admin1, p.country].filter((x) => x && x !== p.name).join(", "),
      lat: p.latitude,
      lon: p.longitude,
    }));
  } catch {
    if (!local.length) throw new Error("offline");
  }
  // 미리 넣어 둔 도시와 거의 같은 곳은 한 번만
  const near = (a, b) => Math.abs(a.lat - b.lat) < 0.25 && Math.abs(a.lon - b.lon) < 0.25;
  return [...local, ...remote.filter((r) => !local.some((l) => near(l, r)))].slice(0, 10);
}
