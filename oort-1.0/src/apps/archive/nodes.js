import { useSyncExternalStore } from "react";

// 🌳 지식 트리 저장소
// "페이지" 하나가 지식 하나예요. 페이지는 다른 페이지 밑에 들어갈 수 있고(트리),
// "먼저 필요한 것"(선행)으로 서로 이어질 수 있어요(연결 지도).
// localStorage "archiveNodes" 에 저장돼요.
//
// 페이지 하나의 모양:
//   { id, title, emoji, parent: 부모 id 또는 null, order: 형제 사이 순서,
//     blocks: [{ id, type: "text"|"h1"|"h2"|"bullet"|"todo"|"quote", text, checked }],
//     needs: [먼저 필요한 페이지 id...], pos: { x, y } (지도에서 옮긴 자리, 없으면 자동),
//     createdAt, updatedAt }

const KEY = "archiveNodes";

function load() {
  try {
    return JSON.parse(localStorage.getItem(KEY)) || [];
  } catch {
    return [];
  }
}

let nodes = load();
const listeners = new Set();

function save(next) {
  nodes = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((fn) => fn());
}

window.addEventListener("storage", (e) => {
  if (e.key !== KEY) return;
  nodes = load();
  listeners.forEach((fn) => fn());
});

export function useNodes() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => nodes
  );
}
export const getNodes = () => nodes;
export const getNode = (id) => nodes.find((n) => n.id === id);

const newId = (p = "n") => `${p}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
export const newBlock = (type = "text", text = "") => ({ id: newId("b"), type, text, checked: false });

export function addNode({ title = "", parent = null, emoji = "", blocks, needs = [], ...extra } = {}) {
  const siblings = nodes.filter((n) => n.parent === parent);
  const now = Date.now();
  const node = {
    id: newId(),
    title,
    emoji,
    parent,
    order: siblings.length ? Math.max(...siblings.map((n) => n.order)) + 1 : 0,
    blocks: blocks || [newBlock()],
    needs,
    pos: null,
    createdAt: now,
    updatedAt: now,
    ...extra,
  };
  save([...nodes, node]);
  return node;
}

export function updateNode(id, changes) {
  save(nodes.map((n) => (n.id === id ? { ...n, ...changes, updatedAt: Date.now() } : n)));
}
// 여러 페이지를 한 번에 (지도 "줄 정리하기"처럼) — changes = { id: { ...바꿀 것 } }
export function updateNodes(changes) {
  save(nodes.map((n) => (changes[n.id] ? { ...n, ...changes[n.id] } : n)));
}

// 지우면 하위 페이지는 한 칸 위(지운 페이지의 부모)로 올라가요. 선행 연결도 정리해요.
export function deleteNode(id) {
  const target = getNode(id);
  if (!target) return;
  save(
    nodes
      .filter((n) => n.id !== id)
      .map((n) => ({
        ...n,
        parent: n.parent === id ? target.parent : n.parent,
        needs: n.needs.filter((x) => x !== id),
      }))
  );
}

// 부모 바꾸기 (자기 자손 밑으로는 못 들어가게)
export function moveNode(id, parent) {
  if (id === parent) return false;
  if (parent && ancestors(parent).some((a) => a.id === id)) return false;
  const siblings = nodes.filter((n) => n.parent === parent && n.id !== id);
  updateNode(id, { parent, order: siblings.length ? Math.max(...siblings.map((n) => n.order)) + 1 : 0 });
  return true;
}

export const childrenOf = (id, list = nodes) => list.filter((n) => n.parent === id).sort((a, b) => a.order - b.order);

// 위로 거슬러 올라간 조상들 (가까운 것부터)
export function ancestors(id, list = nodes) {
  const out = [];
  let cur = list.find((n) => n.id === id);
  const seen = new Set();
  while (cur?.parent && !seen.has(cur.parent)) {
    seen.add(cur.parent);
    cur = list.find((n) => n.id === cur.parent);
    if (cur) out.push(cur);
  }
  return out;
}

export function descendants(id, list = nodes) {
  const out = [];
  const walk = (pid) => childrenOf(pid, list).forEach((c) => {
    out.push(c);
    walk(c.id);
  });
  walk(id);
  return out;
}

// 선행 연결: a 를 하려면 b 가 먼저 필요해요 (순환이 생기면 안 넣어요)
export function addNeed(id, needId) {
  const n = getNode(id);
  if (!n || id === needId || n.needs.includes(needId)) return false;
  if (allNeeds(needId).has(id)) return false; // 순환 방지
  updateNode(id, { needs: [...n.needs, needId] });
  return true;
}
export function removeNeed(id, needId) {
  const n = getNode(id);
  if (n) updateNode(id, { needs: n.needs.filter((x) => x !== needId) });
}

// 이걸 하려면 거쳐야 하는 모든 것 (선행의 선행까지)
export function allNeeds(id, list = nodes) {
  const out = new Set();
  const stack = [id];
  while (stack.length) {
    const cur = stack.pop();
    const n = list.find((x) => x.id === cur);
    for (const k of n?.needs || []) {
      if (!out.has(k)) {
        out.add(k);
        stack.push(k);
      }
    }
  }
  return out;
}
// 이게 열어 주는 것 (바로 다음 단계)
export const unlocks = (id, list = nodes) => list.filter((n) => n.needs.includes(id));

// 페이지 글 전체 (찾기용)
export const nodeText = (n) => [n.title, ...n.blocks.map((b) => b.text)].join(" ");

export function searchNodes(query, list = nodes) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return list.filter((n) => {
    const hay = nodeText(n).toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

// 예시를 한 번에 넣을 때 쓰는 도구: { title, emoji, children: [...], needs: ["제목"...], body: ["# 제목", "- 목록", "[] 할 일", "글"] }
export function importOutline(outline, parent = null) {
  const created = [];
  const byTitle = new Map();
  const toBlocks = (lines = []) =>
    lines.length
      ? lines.map((l) => {
          if (l.startsWith("## ")) return newBlock("h2", l.slice(3));
          if (l.startsWith("# ")) return newBlock("h1", l.slice(2));
          if (l.startsWith("- ")) return newBlock("bullet", l.slice(2));
          if (l.startsWith("[x] ")) return { ...newBlock("todo", l.slice(4)), checked: true };
          if (l.startsWith("[] ")) return newBlock("todo", l.slice(3));
          if (l.startsWith("> ")) return newBlock("quote", l.slice(2));
          return newBlock("text", l);
        })
      : [newBlock()];
  let list = [...nodes];
  const walk = (items, pid) =>
    items.forEach((it, i) => {
      const now = Date.now();
      const node = { id: newId(), title: it.title, emoji: it.emoji || "", parent: pid, order: i, blocks: toBlocks(it.body), needs: [], pos: null, createdAt: now, updatedAt: now };
      list.push(node);
      created.push([node, it]);
      byTitle.set(it.title, node.id);
      walk(it.children || [], node.id);
    });
  walk(Array.isArray(outline) ? outline : [outline], parent);
  for (const [node, it] of created) node.needs = (it.needs || []).map((t) => byTitle.get(t)).filter(Boolean);
  save(list);
  return created.map(([n]) => n);
}
