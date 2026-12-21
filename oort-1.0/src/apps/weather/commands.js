import { registerCommand, runCommand } from "../../shared/commands.js";
import { getCities, addCity, selectCity } from "./storage.js";
import { getWeather, searchPlaces } from "./api.js";
import { describe } from "./sky.js";

// 🧭 날씨 명령 목록 (AI·음성도 버튼과 똑같이 쓸 수 있게)

async function findCity(name) {
  const { cities, selected } = getCities();
  if (!name) return cities.find((c) => c.id === selected) || cities[0];
  const saved = cities.find((c) => c.name === name || c.name.includes(name));
  if (saved) return saved;
  const [first] = await searchPlaces(name);
  if (!first) throw new Error(`"${name}" 이라는 곳을 찾지 못했어요`);
  return first;
}

const brief = (city, w) => ({
  city: city.name,
  temp: Math.round(w.current.temperature_2m),
  feels: Math.round(w.current.apparent_temperature),
  condition: describe(w.current.weather_code).label,
  high: Math.round(w.daily.temperature_2m_max[0]),
  low: Math.round(w.daily.temperature_2m_min[0]),
  humidity: w.current.relative_humidity_2m,
  windMs: w.current.wind_speed_10m,
  pm25: w.air?.pm25,
  sample: !!w.sample,
});

registerCommand({
  id: "weather.now",
  title: "지금 날씨 알려주기",
  description: "도시의 지금 기온, 날씨, 최고·최저 기온, 습도, 바람, 미세먼지를 돌려줘요. city 를 안 주면 날씨 앱에서 보고 있는 도시예요.",
  params: { city: "도시 이름 (선택, 예: 부산)" },
  run: async ({ city } = {}) => {
    const c = await findCity(city);
    return brief(c, await getWeather(c));
  },
});

registerCommand({
  id: "weather.forecast",
  title: "며칠 날씨 예보",
  description: "도시의 날짜별 예보(최고·최저 기온, 날씨, 비 올 확률)를 최대 10일까지 돌려줘요.",
  params: { city: "도시 이름 (선택)", days: "며칠 (선택, 기본 7)" },
  run: async ({ city, days = 7 } = {}) => {
    const c = await findCity(city);
    const w = await getWeather(c);
    return w.daily.time.slice(0, days).map((date, i) => ({
      date,
      condition: describe(w.daily.weather_code[i]).label,
      high: Math.round(w.daily.temperature_2m_max[i]),
      low: Math.round(w.daily.temperature_2m_min[i]),
      rainChance: w.daily.precipitation_probability_max?.[i],
    }));
  },
});

registerCommand({
  id: "weather.show",
  title: "날씨 앱에서 도시 보여주기",
  description: "날씨 앱을 열고 그 도시를 보여줘요. 목록에 없는 도시면 찾아서 추가해요.",
  params: { city: "도시 이름" },
  run: async ({ city }) => {
    const c = addCity(await findCity(city));
    selectCity(c.id);
    await runCommand("app.open", { app: "weather", payload: { city: c.id } });
    return { shown: c.name };
  },
});
