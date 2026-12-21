import { registerCommand, runCommand } from "../../shared/commands.js";
import { getArchive, searchItems, updateItem, addTag, removeTag, addFolder, deleteItem, toggleStar, relatedItems, addNote } from "./store.js";

// 🧭 아카이브 명령 목록
// 버튼으로 하는 일을 AI(음성 비서, ChatGPT, Claude 등)도 똑같이 할 수 있게 이름을 붙여 둬요.
// 명령이 돌려주는 값은 AI가 읽기 좋게 짧게 정리한 정보예요.

const brief = (m) => ({ id: m.id, name: m.name, kind: m.kind, starred: !!m.starred, body: m.body || undefined, folder: m.folder, tags: m.tags, note: m.note, pages: m.pages, addedAt: new Date(m.addedAt).toISOString() });
const find = (id) => {
  const m = getArchive().items.find((x) => x.id === id);
  if (!m) throw new Error(`없는 항목이에요: ${id}`);
  return m;
};

registerCommand({
  id: "archive.list",
  title: "아카이브 목록 보기",
  description: "보관된 자료 목록을 최신 순으로 돌려줘요. folder 나 tag 로 좁힐 수 있어요.",
  params: { folder: "폴더 이름 (선택)", tag: "태그 (선택)", limit: "최대 개수 (선택, 기본 50)" },
  run: ({ folder, tag, limit = 50 } = {}) =>
    getArchive().items
      .filter((m) => (folder ? m.folder === folder : true) && (tag ? m.tags.includes(tag) : true))
      .slice(0, limit)
      .map(brief),
});

registerCommand({
  id: "archive.search",
  title: "아카이브에서 찾기",
  description: "이름, 생각 메모, 태그, 폴더에서 글자를 찾아요. 태그는 #태그 로 찾을 수 있어요. show 가 true 면 화면에도 보여줘요.",
  params: { query: "찾을 글자", show: "화면에도 보여줄지 (선택)" },
  run: ({ query = "", show = false }) => {
    const found = searchItems(getArchive().items, query).map(brief);
    if (show) runCommand("app.open", { app: "archive", payload: { query } });
    return found;
  },
});

registerCommand({
  id: "archive.open",
  title: "아카이브 항목 열기",
  description: "항목 하나를 크게 보여줘요.",
  params: { id: "항목 id" },
  run: ({ id }) => {
    find(id);
    return runCommand("app.open", { app: "archive", payload: { openId: id } });
  },
});

registerCommand({
  id: "archive.tag",
  title: "태그 달기 / 빼기",
  description: "항목에 태그를 달거나(add) 빼요(remove).",
  params: { id: "항목 id", add: "달 태그 목록 (선택)", remove: "뺄 태그 목록 (선택)" },
  run: ({ id, add = [], remove = [] }) => {
    find(id);
    add.forEach((t) => addTag(id, t));
    remove.forEach((t) => removeTag(id, t));
    return brief(find(id));
  },
});

registerCommand({
  id: "archive.move",
  title: "폴더로 옮기기",
  description: "항목을 폴더로 옮겨요. 없는 폴더면 새로 만들어요. folder 가 비어 있으면 폴더에서 빼요.",
  params: { id: "항목 id", folder: "폴더 이름" },
  run: ({ id, folder }) => {
    find(id);
    if (folder) addFolder(folder);
    updateItem(id, { folder: folder?.trim() || null });
    return brief(find(id));
  },
});

registerCommand({
  id: "archive.note",
  title: "생각 메모 쓰기",
  description: "항목의 생각 메모를 바꾸거나(text) 뒤에 덧붙여요(append).",
  params: { id: "항목 id", text: "새 메모 (선택)", append: "덧붙일 글 (선택)" },
  run: ({ id, text, append }) => {
    const m = find(id);
    const note = text !== undefined ? text : [m.note, append].filter(Boolean).join("\n");
    updateItem(id, { note });
    return brief(find(id));
  },
});

registerCommand({
  id: "archive.folders",
  title: "폴더와 태그 목록",
  description: "지금 있는 폴더와 태그 목록을 돌려줘요.",
  run: () => {
    const { items, folders } = getArchive();
    return { folders, tags: [...new Set(items.flatMap((m) => m.tags))] };
  },
});

registerCommand({
  id: "archive.star",
  title: "즐겨찾기",
  description: "항목을 즐겨찾기에 넣거나(on: true) 빼요(on: false).",
  params: { id: "항목 id", on: "true 또는 false" },
  run: ({ id, on = true }) => {
    find(id);
    toggleStar(id, !!on);
    return brief(find(id));
  },
});

registerCommand({
  id: "archive.related",
  title: "연결된 생각 찾기",
  description: "같은 태그나 폴더로 이어진 항목을 가까운 순으로 돌려줘요.",
  params: { id: "항목 id" },
  run: ({ id }) => relatedItems(find(id), 10).map(({ m, shared }) => ({ ...brief(m), sharedTags: shared })),
});

registerCommand({
  id: "archive.write",
  title: "새 생각 쓰기",
  description: "글로 된 생각을 새로 만들어요. 음성으로 말한 내용을 받아 적을 때 써요.",
  params: { title: "제목 (선택)", body: "내용", folder: "폴더 (선택)", tags: "태그 목록 (선택)" },
  run: ({ title = "", body = "", folder = null, tags = [] }) => {
    if (folder) addFolder(folder);
    return brief(addNote({ name: title, body, folder: folder?.trim() || null, tags }));
  },
});

registerCommand({
  id: "archive.delete",
  title: "아카이브에서 지우기",
  description: "항목과 저장된 파일을 지워요. 되돌릴 수 없으니 사용자에게 먼저 물어보세요.",
  params: { id: "항목 id" },
  run: async ({ id }) => {
    find(id);
    await deleteItem(id);
    return { deleted: id };
  },
});
