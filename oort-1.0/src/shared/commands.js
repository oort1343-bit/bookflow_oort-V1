// 🧭 공통 명령
// 앱이 할 수 있는 일을 이름 붙은 "명령"으로 등록해 두는 곳이에요.
// 버튼, 단축키, 음성, AI(ChatGPT, Claude 등)가 모두 같은 명령을 불러요.
// 그래서 AI 연결이 없어도 앱은 그대로 다 돌아가고, 나중에 연결만 하나 붙이면 돼요.
//
// 등록하기:
//   registerCommand({
//     id: "archive.search",              // "앱.동작" 형식의 영어 이름
//     title: "아카이브에서 찾기",          // 사람이 읽는 이름
//     description: "제목, 메모, 태그에서 글자를 찾아요",  // AI가 보고 언제 쓸지 고르는 설명
//     params: { query: "찾을 글자" },     // 받는 값과 설명
//     run: ({ query }) => ...,           // 실제로 하는 일 (값을 돌려주면 부른 쪽이 받아요)
//   });
// 부르기:
//   await runCommand("archive.search", { query: "우주" });

const commands = new Map();

export function registerCommand(cmd) {
  commands.set(cmd.id, cmd);
  return () => commands.delete(cmd.id);
}

export async function runCommand(id, args = {}) {
  const cmd = commands.get(id);
  if (!cmd) throw new Error(`없는 명령이에요: ${id}`);
  return await cmd.run(args);
}

// 등록된 명령 목록 (실행 함수는 빼고). AI에게 "이런 걸 할 수 있어" 하고 넘겨줄 때 써요.
export function listCommands() {
  return [...commands.values()].map(({ id, title, description, params }) => ({ id, title, description, params: params || {} }));
}

// 개발자 도구나 나중에 붙일 AI 연결에서 쓸 수 있게 열어 둬요.
// 예: 개발자 도구 콘솔에서 await oort.run("archive.list")
window.oort = { list: listCommands, run: runCommand };
