// 💾 아카이브 파일 보관소
// 원본 파일과 썸네일 그림을 어디에 둘지 정하는 곳이에요. 나머지 코드는 여기 함수만 써요.
//   Oort 데스크톱 앱(Electron) : 컴퓨터 폴더 (AppData\Roaming\oort-os\archive)
//   브라우저로만 볼 때        : 브라우저 안 저장소(IndexedDB)
// 나중에 갤럭시 앱으로 만들 때는 여기에 휴대폰 저장소용 방법 하나만 더 넣으면 돼요.

const api = () => window.electronAPI?.archiveSave ? window.electronAPI : null;

// ── 브라우저용 (IndexedDB) ──
let dbPromise = null;
function db() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open("oort-archive", 1);
      req.onupgradeneeded = () => req.result.createObjectStore("files");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}
async function idb(mode, fn) {
  const d = await db();
  return new Promise((resolve, reject) => {
    const tx = d.transaction("files", mode);
    const req = fn(tx.objectStore("files"));
    tx.oncomplete = () => resolve(req.result);
    tx.onerror = () => reject(tx.error);
  });
}

const safeName = (name) => name.replace(/[\\/:*?"<>|]/g, "_").slice(-80);

// 파일 저장하기 → 나중에 찾을 때 쓸 이름(key)을 돌려줘요
export async function saveFile(name, blob) {
  const key = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}-${safeName(name)}`;
  if (api()) await api().archiveSave(key, await blob.arrayBuffer());
  else await idb("readwrite", (st) => st.put(blob, key));
  return key;
}

// 파일 읽기 (Blob)
export async function readFile(key) {
  if (api()) return await (await fetch(fileUrl(key))).blob();
  return await idb("readonly", (st) => st.get(key));
}

// 화면에 보여줄 주소. 데스크톱에서는 바로 주소가 나오고, 브라우저에서는 만들어서 기억해 둬요.
const urlCache = new Map();
export function fileUrl(key) {
  if (!key) return null;
  if (api()) return `archive://f/${encodeURIComponent(key)}`;
  return urlCache.get(key) || null;
}
export async function loadUrl(key) {
  if (!key) return null;
  if (api() || urlCache.has(key)) return fileUrl(key);
  const blob = await idb("readonly", (st) => st.get(key));
  if (!blob) return null;
  const url = URL.createObjectURL(blob);
  urlCache.set(key, url);
  return url;
}

export async function removeFile(key) {
  if (!key) return;
  if (api()) return api().archiveDelete(key);
  const url = urlCache.get(key);
  if (url) URL.revokeObjectURL(url);
  urlCache.delete(key);
  await idb("readwrite", (st) => st.delete(key));
}

// 원래 프로그램(삼성노트 등)으로 열기. 데스크톱에서만 돼요.
export const canOpenOutside = () => !!api();
export function openOutside(key) {
  api()?.archiveOpenExternal(key);
}
