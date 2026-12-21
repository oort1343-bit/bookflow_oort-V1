// 🗄️ 금고 저장
// 이 PC 의 오르트 저장칸(localStorage "oort-vault")에만 저장해요. 깃헙·프로젝트 폴더·인터넷으로는 안 가요.
// 저장되는 모양 (전부 암호화된 상태):
//   { v: 1, pw: 마스터 비밀번호로 포장한 열쇠, rc: 복구 코드로 포장한 열쇠, data: 잠근 목록, hint: 힌트(선택, 안 잠김) }

import { newDataKey, wrapDataKey, unwrapDataKey, sealJSON, openJSON } from "./crypto.js";

const KEY = "oort-vault";
const TRIES_KEY = "oort-vault-tries";

export function readVault() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY));
    return v && v.v === 1 && v.pw && v.data ? v : null;
  } catch {
    return null;
  }
}

function writeVault(v) {
  localStorage.setItem(KEY, JSON.stringify(v));
}

// 처음 만들기 → { dataKey }
export async function createVault(master, recoveryCode, hint) {
  const dataKey = await newDataKey();
  const v = {
    v: 1,
    pw: await wrapDataKey(dataKey, master),
    rc: await wrapDataKey(dataKey, recoveryCode),
    data: await sealJSON(dataKey, []),
    hint: hint || "",
    createdAt: Date.now(),
  };
  writeVault(v);
  return { dataKey };
}

// 마스터 비밀번호로 열기 → { dataKey, items } 또는 null
export async function unlockWithPassword(master) {
  const v = readVault();
  if (!v) return null;
  const dataKey = await unwrapDataKey(v.pw, master);
  if (!dataKey) return null;
  return { dataKey, items: await openJSON(dataKey, v.data) };
}

// 복구 코드로 열기 → { dataKey, items } 또는 null
export async function unlockWithCode(code) {
  const v = readVault();
  if (!v?.rc) return null;
  const dataKey = await unwrapDataKey(v.rc, code);
  if (!dataKey) return null;
  return { dataKey, items: await openJSON(dataKey, v.data) };
}

// 마스터 비밀번호 바꾸기 (열려 있을 때만)
export async function changeMaster(dataKey, newMaster, hint) {
  const v = readVault();
  v.pw = await wrapDataKey(dataKey, newMaster);
  if (hint !== undefined) v.hint = hint;
  writeVault(v);
}

// 새 복구 코드로 바꾸기 (예전 코드는 못 쓰게 돼요)
export async function changeRecoveryCode(dataKey, code) {
  const v = readVault();
  v.rc = await wrapDataKey(dataKey, code);
  writeVault(v);
}

// 목록 저장 (순서대로 하나씩, 늦게 끝난 저장이 새 내용을 덮지 않게)
let chain = Promise.resolve();
export function saveItems(dataKey, items) {
  chain = chain.then(async () => {
    const v = readVault();
    if (!v) return;
    v.data = await sealJSON(dataKey, items);
    writeVault(v);
  });
  return chain;
}

// 백업 파일 (암호화된 그대로 내보내기 / 들여오기)
export function exportBackup() {
  const v = readVault();
  return v ? JSON.stringify({ ...v, exportedAt: Date.now(), app: "oort-vault" }, null, 1) : null;
}
export function importBackup(text) {
  const v = JSON.parse(text);
  if (!v || v.v !== 1 || !v.pw || !v.data) throw new Error("오르트 금고 백업 파일이 아니에요");
  delete v.exportedAt;
  delete v.app;
  writeVault(v);
  localStorage.removeItem(TRIES_KEY);
}

export function deleteVault() {
  localStorage.removeItem(KEY);
  localStorage.removeItem(TRIES_KEY);
}

// 틀린 횟수 기록 (5번 틀리면 30초, 그 뒤로 두 배씩 기다리기)
export function getTries() {
  try {
    return JSON.parse(localStorage.getItem(TRIES_KEY)) || { count: 0, until: 0 };
  } catch {
    return { count: 0, until: 0 };
  }
}
export function failTry() {
  const t = getTries();
  t.count += 1;
  if (t.count >= 5) t.until = Date.now() + 30000 * 2 ** Math.min(t.count - 5, 6);
  localStorage.setItem(TRIES_KEY, JSON.stringify(t));
  return t;
}
export function resetTries() {
  localStorage.removeItem(TRIES_KEY);
}
