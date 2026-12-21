import { registerCommand, runCommand } from "../../shared/commands.js";
import { UPDATED, TIERS, PROVIDERS, API, GUIDES } from "./data.js";

// 🧭 AI 앱 명령 (AI·음성도 버튼과 똑같이 쓸 수 있게)

registerCommand({
  id: "ai.plans",
  title: "AI 요금제 목록",
  description: "ChatGPT, Claude, Gemini 요금제를 값대별로 돌려줘요 (USD/월, 확인한 날짜와 출처 포함). provider 로 한 회사만 고를 수 있어요.",
  params: { provider: "chatgpt | claude | gemini (선택)" },
  run: ({ provider } = {}) => ({
    updated: UPDATED,
    tiers: TIERS.map(({ id, name }) => ({ id, name })),
    providers: PROVIDERS.filter((p) => !provider || p.id === provider).map((p) => ({
      id: p.id, name: p.name, checked: p.checked, source: p.source,
      plans: p.plans.map(({ tier, name, price, yearly, line, verified }) => ({ tier, name, price, yearly, line, verified: verified !== false })),
    })),
  }),
});

registerCommand({
  id: "ai.api",
  title: "AI API 가격",
  description: "회사별 API 모델 가격(100만 토큰당 USD 입력/출력)을 돌려줘요.",
  run: () => API.map((g) => ({ provider: g.provider, checked: g.checked, source: g.source, models: g.models })),
});

registerCommand({
  id: "ai.show",
  title: "AI 앱 열기",
  description: "AI 앱을 열고 원하는 화면을 보여줘요. view: plans(요금제) · api · guide(활용법) · news(바뀐 것들). guide 를 주면 그 활용법 주제를 열어요.",
  params: { view: "plans | api | guide | news (선택)", guide: GUIDES.map((g) => g.id).join(" | ") + " (선택)" },
  run: async ({ view = "plans", guide } = {}) => {
    await runCommand("app.open", { app: "ai", payload: { view, guide, t: Date.now() } });
    return { shown: guide ? `guide/${guide}` : view };
  },
});
