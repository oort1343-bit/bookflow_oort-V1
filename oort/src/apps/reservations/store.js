import { useSyncExternalStore } from "react";

// 📦 예약 관리 데이터 (화면 쪽)
// 실제 Google Drive 읽기/쓰기는 electron/bookflow.cjs (메인 프로세스)가 하고,
// 여기서는 그 결과를 기억해서 여러 화면(예약 관리, 설정)이 같이 쓰게 해요.

export const POLL_MS = 15000; // 15초마다 자동 동기화

const api = () => window.electronAPI?.bookflow;

let state = {
  config: null,      // { storeCode, folderId, clientEmail, hasKey, configured }
  snapshot: null,    // { store, lock, reservations, syncedAt }
  syncing: false,
  error: null,       // 마지막 동기화 오류 문구
  lastSyncAt: null,  // 마지막으로 성공한 시각 (ms)
};
const listeners = new Set();

function set(patch) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useBookflow() {
  return useSyncExternalStore(subscribe, () => state);
}

export const hasBridge = () => !!api();

export async function loadConfig() {
  if (!api()) return null;
  const config = await api().getConfig();
  set({ config });
  return config;
}

function applyResult(res) {
  if (res.ok) {
    set({
      snapshot: { store: res.store, lock: res.lock, reservations: res.reservations, syncedAt: res.syncedAt },
      error: null,
      lastSyncAt: res.syncedAt,
    });
  } else {
    set({ error: res.error });
  }
  return res;
}

// 지금 동기화 (드라이브에서 최신 파일 읽기)
let pending = null;
export function sync() {
  if (!api() || !state.config?.configured) return Promise.resolve(null);
  if (pending) return pending; // 이미 동기화 중이면 그걸 같이 기다리기
  set({ syncing: true });
  pending = api()
    .pull()
    .then(applyResult)
    .catch((err) => applyResult({ ok: false, error: String(err?.message || err) }))
    .finally(() => {
      pending = null;
      set({ syncing: false });
    });
  return pending;
}

// 상태 바꾸기: 클릭 즉시 화면에 먼저 보여주고(낙관적 반영), 드라이브에 올린 결과로 다시 맞추기
export async function setStatus(id, status) {
  const snap = state.snapshot;
  if (snap) {
    const now = new Date().toISOString();
    set({
      snapshot: {
        ...snap,
        reservations: snap.reservations.map((r) => (String(r.id) === String(id) ? { ...r, status, updated_at: now } : r)),
      },
    });
  }
  set({ syncing: true });
  try {
    const res = await api().setStatus(id, status);
    if (!res.ok) await sync(); // 실패하면 드라이브 내용으로 되돌리기
    return applyResult(res);
  } finally {
    set({ syncing: false });
  }
}

export async function addReservation(input) {
  set({ syncing: true });
  try {
    const res = await api().addReservation(input);
    if (res.ok) applyResult(res);
    return res; // 중복 등 오류는 입력 창에서 보여줘요
  } finally {
    set({ syncing: false });
  }
}

export async function saveConfig(input) {
  const res = await api().saveConfig(input);
  if (res.ok) {
    set({ config: res.config, snapshot: null, error: null, lastSyncAt: null });
    sync();
  }
  return res;
}

export const importKeyFile = () => api().importKeyFile();
export const openRenewal = (url) => api()?.openRenewal(url);

// ───────────── 예약 하나를 화면용으로 정리 ─────────────
// 웹사이트 JSON 필드 이름이 조금 달라도 읽을 수 있게 너그럽게 읽어요.
export function normalize(r) {
  const dt = r.start_at || r.datetime || r.reserved_at || r.reservation_at || "";
  return {
    raw: r,
    id: r.id,
    date: r.date || r.reservation_date || (dt ? String(dt).slice(0, 10) : ""),
    time: String(r.time || r.start_time || r.reservation_time || (dt ? String(dt).slice(11, 16) : "")).slice(0, 5),
    duration: Number(r.duration_min || r.duration_minutes || r.duration) || 30,
    name: r.customer_name || r.name || r.customerName || r.guest_name || "이름 없음",
    phone: r.phone || r.customer_phone || r.tel || "",
    service: r.service || r.service_name || r.menu || r.treatment || "",
    memo: r.memo || r.note || r.request || "",
    status: String(r.status || "PENDING").toUpperCase(),
    source: r.source || "",
    updatedAt: r.updated_at || r.updatedAt || "",
  };
}

// 상태 → 화면 표시
export function statusInfo(status) {
  if (status === "CONFIRMED") return { label: "예약확정", color: "#2563eb", soft: "rgba(37,99,235,0.12)" };
  if (status === "COMPLETED") return { label: "시술완료", color: "#16a34a", soft: "rgba(22,163,74,0.13)" };
  if (["CANCELLED", "CANCELED", "NO_SHOW", "NOSHOW"].includes(status)) {
    return { label: status.startsWith("NO") ? "노쇼" : "취소", color: "#6b7280", soft: "rgba(107,114,128,0.14)" };
  }
  return { label: "대기", color: "#d97706", soft: "rgba(217,119,6,0.13)" };
}

// ───────────── 날짜 도우미 (항상 이 컴퓨터의 현지 시간 기준) ─────────────
const pad = (n) => String(n).padStart(2, "0");
export const toDateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = () => toDateStr(new Date());
export function shiftDate(dateStr, days) {
  const [y, m, d] = dateStr.split("-").map(Number);
  return toDateStr(new Date(y, m - 1, d + days));
}
export function prettyDate(dateStr) {
  const [y, m, d] = dateStr.split("-").map(Number);
  const w = "일월화수목금토"[new Date(y, m - 1, d).getDay()];
  return `${y}년 ${m}월 ${d}일 (${w})`;
}
export const clock = (ms) => {
  const d = new Date(ms);
  return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
};
