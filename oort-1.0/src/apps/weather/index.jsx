import WeatherApp from "./Weather.jsx";
import "./commands.js";

// ☀️ 날씨 앱
// 애플 날씨처럼 하늘이 화면 전체에 깔리고, 지금 날씨에 맞춰 햇살·별·구름·비·눈이 움직여요.
// 이 폴더(src/apps/weather) 안만 고치면 날씨 앱만 바뀌어요.
//   Weather.jsx : 화면 (왼쪽 도시 목록 + 오른쪽 날씨)
//   cards.jsx   : 시간별, 10일 예보, 미세먼지·자외선·해·바람 같은 타일
//   Glyph.jsx   : 컬러 날씨 그림
//   Sky.jsx     : 움직이는 하늘 배경
//   sky.js      : 날씨 코드 → 이름, 하늘 색
//   api.js      : 날씨 받기 (Open-Meteo, API 키 필요 없음) + 15분 저장
//   sample.js   : 인터넷이 없을 때 보여줄 예시 날씨
//   places.js   : 미리 넣어 둔 도시들
//   storage.js  : 저장한 도시 목록
//   commands.js : AI·음성이 부를 수 있는 명령 (weather.now, weather.forecast, weather.show)
//   weather.css : 디자인

export default {
  id: "weather",
  name: "날씨",
  icon: "sun",
  color: ["#4facfe", "#1e6fd9"],
  dock: true,
  Component: WeatherApp,
};
