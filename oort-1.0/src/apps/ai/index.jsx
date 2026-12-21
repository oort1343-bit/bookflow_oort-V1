import AIApp from "./AI.jsx";
import "./commands.js";

// 🧠 AI 앱
// AI 요금제 비교, API 가격, 활용법, 바뀐 것들을 한 곳에서 봐요.
// 이 폴더(src/apps/ai) 안만 고치면 AI 앱만 바뀌어요.
//   data.js     : 화면에 보이는 모든 값 (요금제, 가격, 활용법, 소식). 값이 바뀌면 여기만 고치기
//   AI.jsx      : 화면
//   ai.css      : 디자인
//   commands.js : AI·음성이 부를 수 있는 명령 (ai.plans, ai.api, ai.show)

export default {
  id: "ai",
  name: "AI",
  icon: "sparkle",
  color: ["#3a3a40", "#141416"],
  dock: true,
  Component: AIApp,
};
