// 🧪 예시 날씨
// 인터넷이 없을 때도 앱 모양을 볼 수 있게, 도시마다 그럴듯한 날씨를 만들어요.
// 계절(지금 달), 위도, 도시 이름으로 정해져서 같은 도시는 늘 비슷하게 나와요.

const pad = (n) => String(n).padStart(2, "0");

function seeded(str) {
  let h = 2166136261;
  for (const ch of str) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

// 하루 낮 길이와 해 뜨는 시각 (시간 단위, 그 도시 시각)
function sunTimes(lat, lon, tz, doy) {
  const decl = (-23.44 * Math.cos(((2 * Math.PI) / 365) * (doy + 10)) * Math.PI) / 180;
  const x = -Math.tan((lat * Math.PI) / 180) * Math.tan(decl);
  const w = Math.acos(Math.max(-1, Math.min(1, x)));
  const len = (2 * w * 180) / Math.PI / 15;
  const noon = 12 + (tz * 15 - lon) / 15;
  return [noon - len / 2, noon + len / 2];
}

const iso = (d, h) => {
  const hh = Math.floor(h);
  const mm = Math.round((h - hh) * 60);
  return `${d}T${pad(hh + Math.floor(mm / 60))}:${pad(mm % 60)}`;
};

export function sampleWeather(city) {
  const tz = city.tz ?? Math.round(city.lon / 15);
  const rnd = seeded(city.name + city.id);
  const now = new Date(Date.now() + tz * 3600 * 1000);
  const month = now.getUTCMonth();
  const south = city.lat < 0;
  // 계절 평균 기온: 위도가 높을수록 춥고, 7월(남반구는 1월)에 가장 더워요
  const season = Math.cos(((month - (south ? 0.5 : 6.5)) / 12) * 2 * Math.PI);
  const lat = Math.abs(city.lat);
  const base = 27 - Math.max(0, lat - 15) * 0.42 + season * Math.min(18, lat * 0.43);

  const days = [], hi = [], lo = [], codes = [], rise = [], set = [], uvMax = [], psum = [], pmax = [];
  const start = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const cold = base < 3;
  const pool = cold ? [0, 1, 2, 3, 3, 71, 73, 2, 1, 0] : [0, 1, 1, 2, 2, 3, 61, 63, 80, 2, 0, 95];
  for (let i = 0; i < 10; i++) {
    const d = new Date(start + i * 86400000);
    const ds = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
    const doy = Math.floor((d - Date.UTC(d.getUTCFullYear(), 0, 0)) / 86400000);
    const mid = base + (rnd() - 0.5) * 7;
    const range = 5 + rnd() * 6;
    const code = pool[Math.floor(rnd() * pool.length)];
    const [r, s] = sunTimes(city.lat, city.lon, tz, doy);
    days.push(ds);
    hi.push(mid + range / 2);
    lo.push(mid - range / 2);
    codes.push(code);
    rise.push(iso(ds, r));
    set.push(iso(ds, s));
    uvMax.push(Math.max(0, Math.round((season * (south ? -1 : 1) + 1.2) * 3.2 * (1 - lat / 90) * (code > 2 ? 0.5 : 1) * 10) / 10));
    const wet = code >= 51;
    psum.push(wet ? Math.round(rnd() * 120) / 10 : 0);
    pmax.push(wet ? 50 + Math.round(rnd() * 40) : Math.round(rnd() * 15));
  }

  const H = { time: [], temperature_2m: [], weather_code: [], precipitation_probability: [], precipitation: [], is_day: [], uv_index: [] };
  for (let i = 0; i < 240; i++) {
    const di = Math.floor(i / 24);
    const h = i % 24;
    const r = +rise[di].slice(11, 13) + +rise[di].slice(14) / 60;
    const s = +set[di].slice(11, 13) + +set[di].slice(14) / 60;
    const day = h + 0.5 >= r && h + 0.5 < s;
    const k = 0.5 + 0.5 * Math.cos(((h - 15) / 24) * 2 * Math.PI);
    const wet = codes[di] >= 51;
    // 비 오는 날은 오후에만 오게
    const code = wet ? (h >= 13 && h <= 21 ? codes[di] : 3) : codes[di] === 2 && (h < 8 || h > 20) ? 1 : codes[di];
    H.time.push(`${days[di]}T${pad(h)}:00`);
    H.temperature_2m.push(Math.round((lo[di] + (hi[di] - lo[di]) * k) * 10) / 10);
    H.weather_code.push(code);
    H.precipitation_probability.push(wet ? (h >= 12 && h <= 22 ? pmax[di] - Math.abs(17 - h) * 4 : 10) : Math.round(rnd() * 8));
    H.precipitation.push(wet && h >= 13 && h <= 21 ? Math.round((psum[di] / 9) * 10) / 10 : 0);
    H.is_day.push(day ? 1 : 0);
    H.uv_index.push(day ? Math.round(uvMax[di] * Math.max(0, Math.sin(((h + 0.5 - r) / (s - r)) * Math.PI)) * 10) / 10 : 0);
  }

  const ci = now.getUTCHours();
  const t = H.temperature_2m[ci];
  const wind = 1.5 + rnd() * 5;
  const humidity = Math.round(45 + rnd() * 40);
  const pm25 = Math.round(6 + rnd() * 38);
  return {
    current: {
      time: H.time[ci],
      temperature_2m: t,
      apparent_temperature: Math.round((t - wind * 0.7 + (t > 25 ? humidity / 30 : 0)) * 10) / 10,
      relative_humidity_2m: humidity,
      dew_point_2m: Math.round((t - (100 - humidity) / 5) * 10) / 10,
      is_day: H.is_day[ci],
      weather_code: H.weather_code[ci],
      wind_speed_10m: Math.round(wind * 10) / 10,
      wind_direction_10m: Math.round(rnd() * 360),
      wind_gusts_10m: Math.round(wind * (1.6 + rnd()) * 10) / 10,
      pressure_msl: Math.round(1004 + rnd() * 22),
      visibility: Math.round(8000 + rnd() * 30000),
      uv_index: H.uv_index[ci],
      precipitation: H.precipitation[ci],
    },
    hourly: H,
    daily: {
      time: days,
      weather_code: codes,
      temperature_2m_max: hi.map((v) => Math.round(v * 10) / 10),
      temperature_2m_min: lo.map((v) => Math.round(v * 10) / 10),
      sunrise: rise,
      sunset: set,
      uv_index_max: uvMax,
      precipitation_sum: psum,
      precipitation_probability_max: pmax,
    },
    offset: tz * 3600,
    air: { pm25, pm10: Math.round(pm25 * (1.5 + rnd())) },
    fetchedAt: Date.now(),
    sample: true,
  };
}
