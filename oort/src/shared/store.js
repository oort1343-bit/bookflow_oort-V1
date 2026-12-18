import { useSyncExternalStore } from "react";

// 📦 메모 저장소
// 모든 앱(메모, 체크리스트, 코드, 갤러리)이 여기서 메모를 읽고 써요.
// 데이터는 localStorage "memos" 에 저장되고, 포스트잇 창과도 자동으로 맞춰져요.

const KEY = "memos";

function read() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY)) || [];
    // 예전에 만든 메모는 빠진 정보가 있을 수 있어서 기본값을 채워줘요
    return data.map((m) => ({ type: "note", title: "", text: "", items: [], ...m }));
  } catch {
    return [];
  }
}

let memos = read();
const listeners = new Set();

function save(next) {
  memos = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((fn) => fn());
}

// 포스트잇 창에서 고치면 여기도 바로 반영
window.addEventListener("storage", (e) => {
  if (e.key !== KEY) return;
  memos = read();
  listeners.forEach((fn) => fn());
});

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// 화면에서 쓰기: const memos = useMemos();
export function useMemos() {
  return useSyncExternalStore(subscribe, () => memos);
}

// 새 메모 만들기. 예: addMemo({ type: "code" })
export function addMemo(fields) {
  const m = { id: Date.now(), type: "note", title: "", text: "", items: [], updatedAt: Date.now(), ...fields };
  save([m, ...memos]);
  return m;
}

// 메모 고치기. 예: updateMemo(id, { text: "새 내용" })
export function updateMemo(id, changes) {
  save(memos.map((m) => (m.id === id ? { ...m, ...changes, updatedAt: Date.now() } : m)));
}

// 메모 지우기 (캡쳐 메모면 그림 파일도 같이 지워요)
export function deleteMemo(id) {
  const m = memos.find((x) => x.id === id);
  if (m?.file) window.electronAPI?.deleteCapture(m.file);
  save(memos.filter((x) => x.id !== id));
}
