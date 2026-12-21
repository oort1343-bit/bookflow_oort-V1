import { useSyncExternalStore } from "react";
import { saveFile, removeFile } from "./storage.js";
import { makeThumbnail } from "./thumbs.js";

// 🗂 아카이브 목록 저장소
// 항목 정보(이름, 폴더, 태그, 메모)는 localStorage "archive" 에,
// 원본 파일과 썸네일은 storage.js 가 정한 곳에 저장돼요.
//
// 항목 하나의 모양:
//   { id, kind: "note" | "pdf" | "image" | "sdocx" | "file", name, file, thumb, pages,
//     body: "글 생각의 내용", text: "PDF 에서 꺼낸 글자 (찾기용)",
//     folder: "폴더 이름" 또는 null, tags: ["우주", ...], note: "메모", addedAt, updatedAt }

const KEY = "archive";
const FOLDERS = "archiveFolders";

function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

let state = { items: load(KEY, []), folders: load(FOLDERS, []) };
const listeners = new Set();

function set(next) {
  state = { ...state, ...next };
  if (next.items) localStorage.setItem(KEY, JSON.stringify(state.items));
  if (next.folders) localStorage.setItem(FOLDERS, JSON.stringify(state.folders));
  listeners.forEach((fn) => fn());
}

window.addEventListener("storage", (e) => {
  if (e.key !== KEY && e.key !== FOLDERS) return;
  // 다른 창에서 바뀐 걸 다시 읽기
  state = { items: load(KEY, []), folders: load(FOLDERS, []) };
  listeners.forEach((fn) => fn());
});

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useArchive() {
  return useSyncExternalStore(subscribe, () => state);
}
export const getArchive = () => state;

// 파일 종류 알아내기
export function kindOf(name, type = "") {
  const ext = name.split(".").pop().toLowerCase();
  if (ext === "pdf" || type === "application/pdf") return "pdf";
  if (["png", "jpg", "jpeg", "gif", "webp", "bmp", "avif"].includes(ext) || type.startsWith("image/")) return "image";
  if (ext === "sdocx" || ext === "sdoc") return "sdocx";
  return "file";
}

// 파일 여러 개 넣기 (끌어다 놓기, 가져오기 버튼에서 불러요)
export async function addFiles(files, { folder = null, tags = [] } = {}) {
  const added = [];
  for (const f of files) {
    const kind = kindOf(f.name, f.type);
    const file = await saveFile(f.name, f);
    let thumb = null;
    let pages = null;
    let text = "";
    try {
      const t = await makeThumbnail(f, kind);
      if (t) {
        thumb = await saveFile(`thumb-${f.name}.jpg`, t.blob);
        pages = t.pages ?? null;
        text = t.text || "";
      }
    } catch (err) {
      console.log("썸네일을 만들지 못했어요:", f.name, err);
    }
    const now = Date.now();
    const item = {
      id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
      kind,
      name: f.name.replace(/\.[^.]+$/, ""),
      ext: f.name.includes(".") ? f.name.split(".").pop().toLowerCase() : "",
      file,
      thumb,
      pages,
      text,
      body: "",
      folder,
      tags: [...tags],
      note: "",
      addedAt: now,
      updatedAt: now,
    };
    added.push(item);
    set({ items: [item, ...state.items] });
  }
  return added;
}

// 글로 바로 쓰는 생각 하나 만들기
export function addNote({ name = "", body = "", folder = null, tags = [] } = {}) {
  const now = Date.now();
  const item = {
    id: `${now}-${Math.random().toString(36).slice(2, 7)}`,
    kind: "note", name, ext: "", file: null, thumb: null, pages: null, text: "", body,
    folder, tags: [...tags], note: "", addedAt: now, updatedAt: now,
  };
  set({ items: [item, ...state.items] });
  return item;
}

export function updateItem(id, changes) {
  set({ items: state.items.map((m) => (m.id === id ? { ...m, ...changes, updatedAt: Date.now() } : m)) });
}

export async function deleteItem(id) {
  const m = state.items.find((x) => x.id === id);
  set({ items: state.items.filter((x) => x.id !== id) });
  if (m) {
    await removeFile(m.file);
    await removeFile(m.thumb);
  }
}

// 즐겨찾기 켜기/끄기
export function toggleStar(id, on) {
  const m = state.items.find((x) => x.id === id);
  if (m) updateItem(id, { starred: on ?? !m.starred });
}

// 연결된 생각: 같은 태그가 많이 겹칠수록 위로, 그다음 같은 폴더
export function relatedItems(item, limit = 6) {
  return state.items
    .filter((m) => m.id !== item.id)
    .map((m) => {
      const shared = m.tags.filter((t) => item.tags.includes(t));
      const score = shared.length * 10 + (item.folder && m.folder === item.folder ? 3 : 0);
      return { m, shared, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score || b.m.addedAt - a.m.addedAt)
    .slice(0, limit);
}

// 태그는 "#" 없이, 앞뒤 공백 없이, 같은 태그는 한 번만
const cleanTag = (t) => t.trim().replace(/^#/, "");
export function addTag(id, tag) {
  const t = cleanTag(tag);
  const m = state.items.find((x) => x.id === id);
  if (!t || !m || m.tags.includes(t)) return;
  updateItem(id, { tags: [...m.tags, t] });
}
export function removeTag(id, tag) {
  const m = state.items.find((x) => x.id === id);
  if (m) updateItem(id, { tags: m.tags.filter((x) => x !== tag) });
}

// 태그 이름 바꾸기 (모든 항목에서) / 태그 지우기 (항목은 그대로, 태그만 빠져요)
export function renameTag(from, to) {
  const t = cleanTag(to);
  if (!t || t === from) return false;
  set({ items: state.items.map((m) => (m.tags.includes(from) ? { ...m, tags: [...new Set(m.tags.map((x) => (x === from ? t : x)))] } : m)) });
  return true;
}
export function deleteTag(tag) {
  set({ items: state.items.map((m) => (m.tags.includes(tag) ? { ...m, tags: m.tags.filter((x) => x !== tag) } : m)) });
}

// 폴더
export function addFolder(name) {
  const n = name.trim();
  if (!n || state.folders.includes(n)) return false;
  set({ folders: [...state.folders, n] });
  return true;
}
export function renameFolder(from, to) {
  const n = to.trim();
  if (!n || n === from || state.folders.includes(n)) return false;
  set({
    folders: state.folders.map((f) => (f === from ? n : f)),
    items: state.items.map((m) => (m.folder === from ? { ...m, folder: n } : m)),
  });
  return true;
}
export function deleteFolder(name) {
  // 폴더만 지우고 안의 항목은 "폴더 없음"으로 남겨요
  set({
    folders: state.folders.filter((f) => f !== name),
    items: state.items.map((m) => (m.folder === name ? { ...m, folder: null } : m)),
  });
}

// 모든 태그와 개수 (많이 쓴 순)
export function allTags(items) {
  const count = new Map();
  for (const m of items) for (const t of m.tags) count.set(t, (count.get(t) || 0) + 1);
  return [...count.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "ko"));
}

// 찾기: 이름, 메모, 태그, 폴더에서. 띄어쓰기로 나눈 단어가 모두 들어 있어야 해요
export function searchItems(items, query) {
  const words = query.trim().toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return items;
  return items.filter((m) => {
    const hay = [m.name, m.note, m.body || "", m.text || "", m.folder || "", ...m.tags.map((t) => "#" + t)].join(" ").toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

// 찾은 단어가 이름·메모가 아니라 PDF 속 글자에서만 나왔을 때, 그 부분을 짧게 보여주기
export function matchSnippet(m, query) {
  const w = query.trim().toLowerCase().split(/\s+/).filter(Boolean)[0];
  if (!w) return "";
  for (const src of [m.body, m.text]) {
    const i = (src || "").toLowerCase().indexOf(w);
    if (i !== -1) return (i > 18 ? "…" : "") + src.slice(Math.max(0, i - 18), i + w.length + 30).replace(/\s+/g, " ") + "…";
  }
  return "";
}
