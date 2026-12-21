import { getNodes, importOutline } from "./nodes.js";
import { addNote, updateItem } from "./store.js";

// 🌱 예시 자료
// 아카이브를 처음 열면 한 번 들어가요. 지식 트리 맨 아래 "예시 다시 넣기"로 또 넣을 수 있어요.
//   needs: 이 페이지를 하려면 먼저 필요한 페이지 제목들 (연결 지도에서 화살표가 돼요)
//   body : 글 줄. "# " 큰 제목, "## " 작은 제목, "- " 목록, "[] " 할 일, "[x] " 한 일, "> " 인용

export const EXAMPLES = [
  {
    title: "수학",
    emoji: "🧮",
    body: ["수학 공부를 개념 나무로 정리해 둔 곳.", "> 아래로 갈수록 더 작은 개념이에요. 연결 지도에서 보면 무엇부터 알아야 하는지 보여요."],
    children: [
      {
        title: "수체계",
        emoji: "🔢",
        body: ["수는 더 넓은 수 안에 쏙 들어가요.", "자연수 ⊂ 정수 ⊂ 유리수 ⊂ 실수 ⊂ 복소수"],
        children: [
          {
            title: "복소수",
            emoji: "🌀",
            needs: ["실수", "허수"],
            body: ["a + bi 꼴의 수 (a, b 는 실수)", "- 실수부 a, 허수부 b", "- 켤레복소수: a − bi"],
            children: [
              {
                title: "실수",
                emoji: "📏",
                needs: ["유리수", "무리수"],
                body: ["수직선 위의 모든 수", "- 유리수와 무리수를 합친 것"],
                children: [
                  {
                    title: "유리수",
                    emoji: "➗",
                    needs: ["정수"],
                    body: ["분수 p/q 로 나타낼 수 있는 수 (q ≠ 0)", "- 유한소수, 순환소수"],
                    children: [
                      {
                        title: "정수",
                        emoji: "➖",
                        needs: ["자연수"],
                        body: ["…, −2, −1, 0, 1, 2, …", "- 자연수 + 0 + 음의 정수"],
                        children: [
                          {
                            title: "자연수",
                            emoji: "1️⃣",
                            body: ["1, 2, 3, … 세는 수"],
                            children: [
                              { title: "소수", emoji: "💎", needs: ["자연수"], body: ["1과 자기 자신으로만 나누어떨어지는 수 (2, 3, 5, 7, 11 …)", "[] 에라토스테네스의 체 정리하기", "[x] 소수가 무한히 많은 이유 (유클리드)"] },
                              { title: "합성수", emoji: "🧱", needs: ["소수"], body: ["소수 여러 개의 곱으로 나타낼 수 있는 수", "- 소인수분해는 딱 한 가지 (산술의 기본정리)"] },
                            ],
                          },
                        ],
                      },
                    ],
                  },
                  { title: "무리수", emoji: "♾️", needs: ["유리수"], body: ["분수로 못 나타내는 수", "- √2, π, e", "> √2 가 무리수인 증명: 귀류법"] },
                ],
              },
              { title: "허수", emoji: "👻", body: ["i² = −1 인 i 를 쓰는 수", "- 제곱해서 음수가 되는 수"] },
            ],
          },
        ],
      },
      {
        title: "해석",
        emoji: "📈",
        body: ["변화와 극한을 다루는 분야"],
        children: [
          { title: "수열", emoji: "🔗", needs: ["실수"], body: ["- 등차수열, 등비수열", "- 수열의 합 Σ"] },
          { title: "극한", emoji: "🎯", needs: ["수열"], body: ["n 이 한없이 커질 때 다가가는 값", "- ε-δ 정의는 나중에"] },
          { title: "미분", emoji: "📐", needs: ["극한"], body: ["순간 변화율", "- f'(x) = lim (f(x+h) − f(x)) / h", "[] 연쇄법칙 정리"] },
          { title: "적분", emoji: "🧊", needs: ["미분"], body: ["넓이 / 쌓인 양", "- 미적분의 기본정리: 미분과 적분은 서로 거꾸로"] },
        ],
      },
    ],
  },
  {
    title: "마인크래프트: 엔더드래곤 잡기",
    emoji: "🐉",
    body: [
      "엔더드래곤을 잡으려면 결국 나무 캐기부터 해야 해요.",
      "> 연결 지도에서 '엔더드래곤 처치'를 누르면 나무 캐기부터 순서대로 길이 나와요.",
      "[] 침대 폭탄 연습",
      "[] 물 양동이 꼭 챙기기",
    ],
    children: [
      { title: "엔더드래곤 처치", emoji: "🐉", needs: ["엔드 차원문 열기", "활과 화살", "다이아몬드 장비"], body: ["# 최종 목표", "- 엔드 크리스탈부터 활로 부수기", "- 드래곤이 내려앉으면 검으로"] },
      {
        title: "나무 시대",
        emoji: "🌲",
        children: [
          { title: "나무 캐기", emoji: "🪓", body: ["맨손으로 나무를 때려서 원목 얻기", "> 모든 것의 시작"] },
          { title: "나무 판자", emoji: "🟫", needs: ["나무 캐기"] },
          { title: "막대기", emoji: "🥢", needs: ["나무 판자"] },
          { title: "작업대", emoji: "🧰", needs: ["나무 판자"] },
          { title: "나무 곡괭이", emoji: "⛏️", needs: ["작업대", "막대기"] },
        ],
      },
      {
        title: "돌 시대",
        emoji: "🪨",
        children: [
          { title: "조약돌", emoji: "🪨", needs: ["나무 곡괭이"] },
          { title: "돌 곡괭이", emoji: "⛏️", needs: ["조약돌", "막대기"] },
          { title: "화로", emoji: "🔥", needs: ["조약돌"] },
        ],
      },
      {
        title: "철 시대",
        emoji: "⚙️",
        children: [
          { title: "철광석", emoji: "🟤", needs: ["돌 곡괭이"] },
          { title: "철 주괴", emoji: "🔩", needs: ["철광석", "화로"] },
          { title: "철 곡괭이", emoji: "⛏️", needs: ["철 주괴"] },
          { title: "양동이", emoji: "🪣", needs: ["철 주괴"] },
          { title: "철 검", emoji: "🗡️", needs: ["철 주괴"] },
          { title: "다이아몬드", emoji: "💎", needs: ["철 곡괭이"] },
          { title: "다이아몬드 장비", emoji: "🛡️", needs: ["다이아몬드"] },
        ],
      },
      {
        title: "지옥(네더)",
        emoji: "🔥",
        children: [
          { title: "흑요석", emoji: "🟪", needs: ["다이아몬드", "양동이"], body: ["용암에 물을 부어서 만들고 다이아 곡괭이로 캐기"] },
          { title: "네더 차원문", emoji: "🌀", needs: ["흑요석"] },
          { title: "네더 요새 찾기", emoji: "🏰", needs: ["네더 차원문"] },
          { title: "블레이즈 막대", emoji: "🔥", needs: ["네더 요새 찾기", "철 검"] },
          { title: "블레이즈 가루", emoji: "✨", needs: ["블레이즈 막대"] },
        ],
      },
      {
        title: "엔드",
        emoji: "🌌",
        children: [
          { title: "엔더맨 사냥", emoji: "👾", needs: ["철 검"] },
          { title: "엔더 진주", emoji: "🔮", needs: ["엔더맨 사냥"] },
          { title: "엔더의 눈", emoji: "👁️", needs: ["블레이즈 가루", "엔더 진주"], body: ["12개쯤 넉넉히"] },
          { title: "엔드 차원문 열기", emoji: "🌌", needs: ["엔더의 눈"] },
          { title: "거미 사냥", emoji: "🕷️", needs: ["철 검"] },
          { title: "활과 화살", emoji: "🏹", needs: ["거미 사냥", "막대기"] },
        ],
      },
    ],
  },
  {
    title: "오르트 OS 만들기",
    emoji: "🪐",
    body: ["내 OS 프로젝트 정리", "[x] 오르트 본체 분리", "[x] 아카이브 앱 1단계", "[] 갤럭시 앱으로 내기"],
    children: [
      { title: "오르트 OS 1.0", emoji: "🪐", needs: ["아카이브 앱", "날씨 앱", "디자인 다듬기"], body: ["# 1.0 목표", "- 데스크톱에서 매일 쓸 수 있을 만큼"] },
      { title: "아카이브 앱", emoji: "🗂️", needs: ["썸네일", "지식 트리", "연결 지도"] },
      { title: "썸네일", emoji: "🖼️" },
      { title: "지식 트리", emoji: "🌳" },
      { title: "연결 지도", emoji: "🗺️", needs: ["지식 트리"] },
      { title: "날씨 앱", emoji: "🌦️" },
      { title: "디자인 다듬기", emoji: "🎨", needs: ["앱 아이콘 새로 만들기", "다크모드"] },
      { title: "앱 아이콘 새로 만들기", emoji: "✏️" },
      { title: "다크모드", emoji: "🌙" },
      { title: "갤럭시 앱", emoji: "📱", needs: ["오르트 OS 1.0"] },
    ],
  },
];

// 처음 한 번만 넣기
export function seedOnce() {
  if (localStorage.getItem("archiveSeeded")) return false;
  localStorage.setItem("archiveSeeded", "1");
  if (getNodes().length) return false;
  const made = importOutline(EXAMPLES);
  // 페이지에 붙은 예시 메모도 몇 개 (모든 생각 화면이 비어 보이지 않게)
  const page = (t) => made.find((n) => n.title === t)?.id;
  const notes = [
    { name: "소수는 왜 끝이 없을까", body: "소수가 유한하다고 가정하고 전부 곱한 뒤 1을 더하면\n어느 소수로도 나누어떨어지지 않는다 → 모순!\n유클리드의 증명이 너무 깔끔하다.", tags: ["수학", "증명"], node: page("소수") },
    { name: "엔드 가기 전 챙길 것", body: "- 다이아 갑옷 풀세트\n- 활 + 화살 64개\n- 물 양동이\n- 침대 5개 (폭탄용)\n- 엔더의 눈 12개", tags: ["마인크래프트"], node: page("엔더드래곤 처치") },
    { name: "아카이브 앱 아이디어", body: "지식 트리를 지도로 보면서 공부 순서를 정하기.\n매일 아침 '다시 꺼내 볼 생각'으로 복습.", tags: ["오르트", "아이디어"], node: page("아카이브 앱") },
  ];
  notes.forEach(({ node, ...n }) => {
    const m = addNote(n);
    if (node) updateItem(m.id, { node });
  });
  return true;
}

// 예시 다시 넣기 (이미 같은 제목의 맨 위 페이지가 있으면 그건 건너뛰어요)
export function addExamples() {
  const have = new Set(getNodes().filter((n) => !n.parent).map((n) => n.title));
  const missing = EXAMPLES.filter((e) => !have.has(e.title));
  if (missing.length) importOutline(missing);
  return missing.length;
}
