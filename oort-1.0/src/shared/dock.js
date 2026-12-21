import { useSyncExternalStore } from "react";
import apps from "../apps/index.js";

// ⚓ 아래 빠른 툴바(독)에 어떤 앱을 둘지
// 앱스 화면에서 앱을 길게 누르면 툴바에 넣거나 빼요. 고른 목록은 localStorage "dock" 에 기억돼요.
// 처음에는 앱 정보에 dock: true 라고 적힌 앱들이 들어가요.
// 나중에 새로 추가된 앱도 dock: true 면 한 번 자동으로 들어가요 (뺐던 앱은 다시 안 들어가요).

const KEY = "dock";
const listeners = new Set();

function load() {
  let saved = null;
  try {
    saved = JSON.parse(localStorage.getItem(KEY));
  } catch {
    saved = null;
  }
  const exists = (id) => apps.some((a) => a.id === id);
  if (!saved || !Array.isArray(saved.ids)) {
    return { ids: apps.filter((a) => a.dock).map((a) => a.id), known: apps.map((a) => a.id) };
  }
  const known = new Set(saved.known || []);
  const ids = saved.ids.filter(exists);
  apps.forEach((a) => {
    if (!known.has(a.id) && a.dock) ids.push(a.id);
  });
  return { ids, known: apps.map((a) => a.id) };
}

let state = load();
save();

function save() {
  localStorage.setItem(KEY, JSON.stringify(state));
}

function set(ids) {
  state = { ...state, ids };
  save();
  listeners.forEach((fn) => fn());
}

export function isInDock(id) {
  return state.ids.includes(id);
}

export function addToDock(id) {
  if (!isInDock(id)) set([...state.ids, id]);
}

export function removeFromDock(id) {
  set(state.ids.filter((x) => x !== id));
}

// 순서 바꾸기 / 원하는 자리에 넣기: id 를 index 자리로 (없던 앱이면 새로 넣어요)
export function moveInDock(id, index) {
  const rest = state.ids.filter((x) => x !== id);
  const at = Math.max(0, Math.min(index, rest.length));
  set([...rest.slice(0, at), id, ...rest.slice(at)]);
}

// 넣었으면 true, 뺐으면 false 를 돌려줘요
export function toggleDock(id) {
  if (isInDock(id)) {
    removeFromDock(id);
    return false;
  }
  addToDock(id);
  return true;
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// 화면에서 쓰기: const dockIds = useDock();  →  ["checklist", "code", ...]
export function useDock() {
  return useSyncExternalStore(subscribe, () => state.ids);
}
