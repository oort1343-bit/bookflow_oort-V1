// 🧠 AI 앱에 보이는 모든 정보가 이 파일 하나에 있어요.
// 값이 바뀌면 여기만 고치면 돼요. 화면 코드는 건드릴 필요 없어요.
//
// 고치는 순서
//   1) 공식 페이지(source)를 열어 값을 확인하고
//   2) 아래 값을 고친 뒤
//   3) 그 항목의 checked 날짜를 오늘로 바꿔요 ("YYYY-MM-DD")
//   4) 크게 바뀐 거면 맨 아래 NEWS 에 한 줄 추가
//
// 가격은 미국 공식 페이지의 달러(USD, 세금 별도) 기준이에요. 한국 결제는 원화·부가세 때문에 다를 수 있어요.
// 공식 페이지에서 직접 못 본 값은 note 에 출처를 적고 verified: false 로 둬요. 화면에 "확인 필요" 로 보여요.

export const UPDATED = "2026-12-21"; // 앱 전체 마지막 확인일

// ── 요금제 ─────────────────────────────────────
// tier: 같은 줄끼리 비교돼요. free(무료) · lite(가벼운 유료) · std(표준) · max(많이 쓰는 사람)
export const TIERS = [
  { id: "free", name: "무료", desc: "가입만 하면 써요" },
  { id: "lite", name: "가벼운 유료", desc: "$5~10 · 무료보다 조금 더" },
  { id: "std", name: "표준", desc: "$20 안팎 · 대부분 여기면 충분" },
  { id: "max", name: "많이 쓰는 사람", desc: "$100~ · 하루 종일 쓰는 경우" },
];

export const PROVIDERS = [
  {
    id: "chatgpt",
    name: "ChatGPT",
    maker: "OpenAI",
    mark: "O",
    checked: "2026-12-21",
    source: "https://chatgpt.com/pricing",
    plans: [
      { tier: "free", name: "Free", price: 0, line: "GPT-6 글 채팅 무제한", points: ["파일 올리기·그림·음성·딥 리서치는 조금씩", "기억(메모리)도 짧게"] },
      { tier: "lite", name: "Go", price: 8, line: "무료보다 넉넉하게", points: ["도구·파일·그림·음성 더 많이", "기억이 더 길어요", "광고가 붙을 수 있어요"] },
      { tier: "std", name: "Plus", price: 20, line: "GPT-6.3 추론 모델", points: ["알아서 챙겨주는 비서 Dots", "딥 리서치·기억 확장", "Codex(코딩) 데스크톱·웹·모바일", "영상 보며 음성 대화"] },
      { tier: "max", name: "Pro", price: 100, from: true, line: "가장 강한 Pro 모델", points: ["$100 / $200 / $500 세 단계", "단계만큼 API 크레딧 매달 포함", "딥 리서치·기억 최대", "새 기능 먼저"] },
    ],
  },
  {
    id: "claude",
    name: "Claude",
    maker: "Anthropic",
    mark: "A",
    checked: "2026-12-21",
    source: "https://claude.com/pricing",
    plans: [
      { tier: "free", name: "Free", price: 0, line: "Sonnet · Haiku", points: ["5시간·주 단위 사용량 제한", "웹 검색, 파일 만들기, 코드 실행, 메모리, Artifacts"] },
      { tier: "std", name: "Pro", price: 20, yearly: 17, line: "Opus · Sonnet · Haiku", points: ["Claude Code, 프로젝트, 리서치", "Chrome 확장, Microsoft 365 연결", "Fable 은 사용 크레딧으로"] },
      { tier: "max", name: "Max", price: 100, line: "Pro 의 5배 사용량", points: ["Fable 주간 한도의 절반까지", "API 크레딧 $100 / 월", "붐빌 때 우선 사용"] },
      { tier: "max", name: "Ultra", price: 200, line: "Pro 의 10배 사용량", points: ["인증 계정은 5시간 제한 없음", "Fable 주간 한도의 절반까지", "API 크레딧 $200 / 월"] },
    ],
  },
  {
    id: "gemini",
    name: "Gemini",
    maker: "Google",
    mark: "G",
    checked: "2026-12-21",
    source: "https://one.google.com/about/google-ai-plans/",
    plans: [
      { tier: "free", name: "무료", price: 0, line: "Gemini 앱 기본", points: ["구글 계정만 있으면 돼요"], verified: false, note: "무료 혜택 세부는 공식 페이지에서 확인 필요" },
      { tier: "lite", name: "AI Plus", price: 4.99, line: "저장공간 400GB", points: ["Gemini 더 많이, Gmail 안의 Gemini", "Omni Flash 영상 조금"], verified: false, note: "금액은 공식 페이지에 안 보여서 2026-06-08 가격 인하 기사(9to5Google) 기준" },
      { tier: "std", name: "AI Pro", price: 19.99, yearly: 16.67, line: "저장공간 5TB", points: ["Gemini Neon, 100만 토큰 문맥", "Lyria 3.5 음악, Omni Flash 영상", "YouTube Premium Lite (일부 나라)"] },
      { tier: "max", name: "AI Ultra", price: 99.99, from: true, line: "저장공간 20TB~30TB", points: ["Pro 의 5배 / 20배($200) 두 단계", "Gemini Carbon, Lyria 4, Project Genie", "YouTube Premium 포함", "월 결제만 돼요"] },
    ],
  },
];

// ── 개발자 API 가격 (100만 토큰당 USD) ─────────────
// 토큰 ≈ 글자 조각. 한국어 100만 토큰은 대략 책 몇 권 분량이에요.
export const API = [
  {
    provider: "OpenAI",
    checked: "2026-12-21",
    source: "https://developers.openai.com/api/docs/pricing",
    note: "입력 27.2만 토큰까지 기준. 넘으면 비싼 요금",
    models: [
      { name: "gpt-6.3-astra", role: "최고 성능", input: 8, output: 40 },
      { name: "gpt-6.2-sol", role: "균형", input: 2, output: 10 },
      { name: "gpt-6.1-terra", role: "가성비", input: 1, output: 5 },
      { name: "gpt-6-luna", role: "가장 저렴", input: 0.1, output: 0.5 },
    ],
  },
  {
    provider: "Anthropic",
    checked: "2026-12-21",
    source: "https://claude.com/pricing",
    note: "배치 처리 50% 할인",
    models: [
      { name: "Fable 5.2", role: "최고 성능", input: 8, output: 40 },
      { name: "Opus 5.5", role: "균형", input: 4, output: 20 },
      { name: "Sonnet 5.5", role: "가성비", input: 2, output: 10 },
      { name: "Haiku 5.5", role: "가장 저렴", input: 0.1, output: 0.5, extra: "10만 토큰까지" },
    ],
  },
  {
    provider: "Google",
    checked: "2026-12-21",
    source: "https://ai.google.dev/gemini-api/docs/pricing",
    note: "대부분 무료 사용량이 있어요 (3.1 Pro 는 없음)",
    models: [
      { name: "Gemini 3.1 Pro Preview", role: "최고 성능", input: 2, output: 12, extra: "20만 토큰까지" },
      { name: "Gemini 3.5 Flash", role: "균형", input: 1.5, output: 9 },
      { name: "Gemini 3 Flash Preview", role: "가성비", input: 0.5, output: 3 },
      { name: "Gemini 3.1 Flash-Lite", role: "가장 저렴", input: 0.25, output: 1.5 },
    ],
  },
];

// ── 활용법 ─────────────────────────────────────
// 그대로 복사해 쓸 수 있는 문장은 prompt 에 넣어요. 화면에 "복사" 버튼이 생겨요.
export const GUIDES = [
  {
    id: "pick",
    title: "어떤 걸 골라야 할까",
    lead: "처음엔 무료 세 개를 같이 써 보고, 손이 가장 많이 가는 하나만 $20 짜리로 올리는 게 제일 싸요.",
    items: [
      { h: "일단 무료로 셋 다", p: "같은 질문을 세 군데 넣어 보면 나랑 맞는 답 스타일이 금방 보여요." },
      { h: "돈은 하나에만", p: "$20 짜리 두 개보다 하나를 깊게 쓰는 게 대부분 더 나아요. 나머지는 무료로 두기." },
      { h: "$100 이상은 한도에 자주 걸릴 때만", p: "하루에도 여러 번 '사용량 초과'를 보는 게 아니면 표준이면 충분해요." },
      { h: "구글 저장공간이 필요하면 Gemini", p: "AI Pro 는 5TB 저장공간이 같이 와서, 원래 구글 드라이브를 사던 사람에겐 사실상 덤이에요." },
    ],
  },
  {
    id: "ask",
    title: "잘 물어보는 법",
    lead: "AI 는 내 상황을 몰라요. 짧게라도 '누가, 왜, 어떤 모양으로'를 붙이면 답이 확 달라져요.",
    items: [
      { h: "역할과 목적을 먼저", p: "무엇을 위해 쓰는지 한 줄 붙이기.", prompt: "나는 ___ 하는 사람이고, ___ 하려고 해. 이 목적에 맞게 답해 줘." },
      { h: "원하는 모양을 정하기", p: "표, 3줄 요약, 단계별 목록처럼 결과 모양을 말하면 다시 시킬 일이 줄어요.", prompt: "결론 한 줄 → 이유 3개 → 바로 할 일 순서로, 표 없이 짧게 써 줘." },
      { h: "되묻게 하기", p: "애매한 부탁일수록 AI 가 먼저 질문하게 하면 정확해져요.", prompt: "답하기 전에 꼭 필요한 질문을 3개까지 먼저 물어봐 줘." },
      { h: "예시를 하나 보여주기", p: "말로 설명하기 어려운 말투나 형식은 예시 하나가 제일 빨라요." },
    ],
  },
  {
    id: "check",
    title: "틀린 답 걸러내기",
    lead: "AI 는 모르는 것도 그럴듯하게 말해요. 돈·건강·법·날짜가 걸린 건 꼭 한 번 더 확인해요.",
    items: [
      { h: "출처를 달라고 하기", p: "웹 검색이 되는 모드에서 링크를 같이 달라고 하고, 링크를 직접 열어 봐요.", prompt: "확인한 출처 링크를 같이 적고, 확실하지 않은 부분은 따로 표시해 줘." },
      { h: "최신 정보는 검색 켜고", p: "요금제, 모델 이름, 뉴스처럼 자주 바뀌는 건 검색 없이 물으면 옛날 값이 나와요." },
      { h: "다른 AI 에게 검토시키기", p: "한 AI 의 답을 다른 AI 에 붙여 넣고 틀린 곳을 찾게 하면 꽤 잘 걸러져요.", prompt: "아래 글에서 사실과 다르거나 근거가 약한 부분을 찾아 줘." },
    ],
  },
  {
    id: "daily",
    title: "매일 쓰기 좋은 곳",
    lead: "거창한 일보다 매일 하는 귀찮은 일에 붙이면 효과가 커요.",
    items: [
      { h: "긴 글 요약", p: "PDF, 기사, 회의록을 넣고 '나한테 필요한 것만' 뽑아 달라고 하기.", prompt: "이 문서에서 내가 해야 할 일과 마감만 뽑아 줘." },
      { h: "글 다듬기", p: "초안을 막 써 놓고 말투만 맞춰 달라고 하면 빨라요.", prompt: "뜻은 바꾸지 말고, 더 짧고 자연스럽게 다듬어 줘." },
      { h: "사진으로 묻기", p: "고장 난 물건, 영양성분표, 영수증을 찍어서 물어보기." },
      { h: "코딩", p: "Codex, Claude Code, Antigravity 처럼 코드를 직접 고쳐 주는 도구가 각 회사 유료 플랜에 들어 있어요." },
    ],
  },
  {
    id: "safe",
    title: "조심할 것",
    lead: "편한 만큼 넣으면 안 되는 것도 있어요.",
    items: [
      { h: "비밀번호·주민번호는 넣지 않기", p: "대화 내용은 서비스 개선에 쓰일 수 있어요. 설정에서 학습 사용을 끌 수 있는지 확인해요." },
      { h: "회사 자료는 회사 규칙대로", p: "업무 자료는 회사가 허락한 플랜(Business·Team·Enterprise)에서만." },
      { h: "자동 결제 확인", p: "체험판은 끝나면 자동으로 결제돼요. 달력에 해지 날짜를 적어 두기." },
    ],
  },
];

// ── 바뀐 것들 (최신이 위) ───────────────────────
export const NEWS = [
  { date: "2026-12-21", text: "이 앱을 만들면서 세 회사 요금제와 API 가격을 공식 페이지에서 다시 확인했어요." },
  { date: "2026-06-08", text: "Google AI Plus 가 $7.99 → $4.99 로 내리고, 저장공간은 200GB → 400GB 로 늘었어요.", source: "https://9to5google.com/2026/06/08/google-ai-plus-price-drop/" },
  { date: "2026-05-19", text: "Google AI Ultra 에 $100 단계가 새로 생기고, 가장 높은 단계는 $250 → $200 으로 내려갔어요.", source: "https://blog.google/products-and-platforms/products/google-one/google-ai-subscriptions/" },
];
