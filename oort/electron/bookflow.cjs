// 📅 BookFlow 예약 관리 ↔ Google Drive 연동 (Electron 메인 프로세스 전용)
//
// - 설정(매장 코드, 폴더 ID, 서비스 계정)은 앱 전용 폴더(userData)의 bookflow-config.json 한 곳에만 저장해요.
//   (C:\Users\내이름\AppData\Roaming\<앱이름>\ — 바탕화면 같은 다른 곳에는 파일을 만들지 않아요)
//   개인 키는 가능하면 Windows 자격 증명 보호(DPAPI, safeStorage)로 암호화해서 저장해요.
// - 드라이브 폴더 안의 bookflow_store_[매장코드].json 파일을 직접 읽고(Pull) 고쳐서 올려요(Push).
// - 상태 변경/새 예약은 "최신 파일 다시 읽기 → 변경 적용 → 바로 올리기" 순서로 처리해서
//   웹사이트(/admin)에서 동시에 바뀐 내용을 덮어쓰지 않게 해요.

const { app, ipcMain, dialog, shell, safeStorage, BrowserWindow } = require("electron");
const path = require("path");
const fs = require("fs");
const { drive: makeDrive, auth } = require("@googleapis/drive");

const DEFAULT_STORE_CODE = "SAMPLE001"; // 기본 테스트용 샘플 매장 코드
const LOCKED_STATUSES = ["EXPIRED", "GRACE_PERIOD"];

const configPath = () => path.join(app.getPath("userData"), "bookflow-config.json");

// ───────────── 설정 읽기/쓰기 ─────────────

function readConfig() {
  try {
    const raw = JSON.parse(fs.readFileSync(configPath(), "utf8"));
    let privateKey = "";
    if (raw.privateKeyEnc && safeStorage.isEncryptionAvailable()) {
      privateKey = safeStorage.decryptString(Buffer.from(raw.privateKeyEnc, "base64"));
    } else if (raw.privateKey) {
      privateKey = raw.privateKey;
    }
    return {
      storeCode: raw.storeCode || DEFAULT_STORE_CODE,
      folderId: raw.folderId || "",
      clientEmail: raw.clientEmail || "",
      privateKey,
    };
  } catch {
    return { storeCode: DEFAULT_STORE_CODE, folderId: "", clientEmail: "", privateKey: "" };
  }
}

function writeConfig(cfg) {
  const out = { storeCode: cfg.storeCode, folderId: cfg.folderId, clientEmail: cfg.clientEmail };
  if (cfg.privateKey) {
    if (safeStorage.isEncryptionAvailable()) {
      out.privateKeyEnc = safeStorage.encryptString(cfg.privateKey).toString("base64");
    } else {
      out.privateKey = cfg.privateKey;
    }
  }
  fs.mkdirSync(path.dirname(configPath()), { recursive: true });
  fs.writeFileSync(configPath(), JSON.stringify(out, null, 2), "utf8");
}

// 화면에는 개인 키 자체는 절대 돌려주지 않아요
function publicConfig(cfg = readConfig()) {
  return {
    storeCode: cfg.storeCode,
    folderId: cfg.folderId,
    clientEmail: cfg.clientEmail,
    hasKey: !!cfg.privateKey,
    configured: !!(cfg.storeCode && cfg.folderId && cfg.clientEmail && cfg.privateKey),
  };
}

// ───────────── Google Drive ─────────────

let client = null; // { key, drive }
let fileCache = {}; // "폴더ID/파일이름" → 드라이브 파일 ID

function getDrive(cfg) {
  const key = `${cfg.clientEmail}|${cfg.privateKey.length}|${cfg.privateKey.slice(-24)}`;
  if (client && client.key === key) return client.drive;
  const jwt = new auth.JWT({
    email: cfg.clientEmail,
    key: cfg.privateKey,
    scopes: ["https://www.googleapis.com/auth/drive"],
  });
  client = { key, drive: makeDrive({ version: "v3", auth: jwt }) };
  return client.drive;
}

const fileName = (storeCode) => `bookflow_store_${storeCode}.json`;

function requireConfig() {
  const cfg = readConfig();
  if (!publicConfig(cfg).configured) {
    const e = new Error("예약 관리 초기 설정(매장 코드, 폴더 ID, 서비스 계정)을 먼저 등록해 주세요.");
    e.code = "NOT_CONFIGURED";
    throw e;
  }
  return cfg;
}

async function findFileId(drive, cfg) {
  const name = fileName(cfg.storeCode);
  const cacheKey = `${cfg.folderId}/${name}`;
  if (fileCache[cacheKey]) return fileCache[cacheKey];
  const safeName = name.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  const safeFolder = cfg.folderId.replace(/\\/g, "\\\\").replace(/'/g, "\\'");
  const res = await drive.files.list({
    q: `name = '${safeName}' and '${safeFolder}' in parents and trashed = false`,
    fields: "files(id, name, modifiedTime)",
    orderBy: "modifiedTime desc",
    pageSize: 5,
    supportsAllDrives: true,
    includeItemsFromAllDrives: true,
  });
  const f = res.data.files && res.data.files[0];
  if (!f) {
    const e = new Error(`드라이브 폴더에서 ${name} 파일을 찾지 못했어요. 폴더 ID와 서비스 계정 공유 권한을 확인해 주세요.`);
    e.code = "FILE_NOT_FOUND";
    throw e;
  }
  fileCache[cacheKey] = f.id;
  return f.id;
}

async function pullStore() {
  const cfg = requireConfig();
  const drive = getDrive(cfg);
  const fileId = await findFileId(drive, cfg);
  let res;
  try {
    res = await drive.files.get(
      { fileId, alt: "media", supportsAllDrives: true },
      { responseType: "text" }
    );
  } catch (err) {
    if (err && err.code === 404) fileCache = {}; // 파일이 바뀌었으면 다음에 다시 찾기
    throw err;
  }
  const text = typeof res.data === "string" ? res.data : JSON.stringify(res.data);
  let data;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error(`${fileName(cfg.storeCode)} 파일 내용이 올바른 JSON이 아니에요.`);
  }
  if (!Array.isArray(data.reservations)) data.reservations = [];
  return { cfg, drive, fileId, data };
}

async function pushStore(drive, fileId, data) {
  await drive.files.update({
    fileId,
    supportsAllDrives: true,
    media: { mimeType: "application/json", body: JSON.stringify(data, null, 2) },
  });
}

// ───────────── 구독 잠금 ─────────────

function expiryOf(data) {
  const v = data.subscription_expires_at || data.subscription_end_date || data.subscription_end ||
    data.expires_at || data.expire_at || data.expiry_date || data.end_date;
  if (!v) return null;
  const t = new Date(String(v).length === 10 ? `${v}T23:59:59` : v).getTime();
  return Number.isNaN(t) ? null : t;
}

function lockInfo(data) {
  const status = String(data.subscription_status || "").toUpperCase();
  const expiresAt = expiryOf(data);
  const expired = expiresAt !== null && expiresAt < Date.now();
  return {
    locked: LOCKED_STATUSES.includes(status) || expired,
    status: status || null,
    expiresAt,
    renewalUrl: typeof data.renewal_url === "string" ? data.renewal_url : "",
  };
}

// ───────────── 예약 다루기 ─────────────

const CANCELLED = ["CANCELLED", "CANCELED", "NO_SHOW", "NOSHOW"];
const isInactive = (r) => CANCELLED.includes(String(r.status || "").toUpperCase());

// 예약 하나의 날짜/시간 (여러 이름의 필드를 너그럽게 읽기)
function slotOf(r) {
  const dt = r.start_at || r.datetime || r.reserved_at || r.reservation_at || "";
  const date = r.date || r.reservation_date || (dt ? String(dt).slice(0, 10) : "");
  const time = (r.time || r.start_time || r.reservation_time || (dt ? String(dt).slice(11, 16) : "") || "").slice(0, 5);
  const dur = Number(r.duration_min || r.duration_minutes || r.duration) || 30;
  return { date, time, dur };
}

const toMin = (hhmm) => {
  const [h, m] = String(hhmm).split(":").map(Number);
  return h * 60 + (m || 0);
};

function findConflict(list, date, time, dur, ignoreId) {
  const start = toMin(time);
  const end = start + dur;
  return list.find((r) => {
    if (isInactive(r) || (ignoreId && String(r.id) === String(ignoreId))) return false;
    const s = slotOf(r);
    if (s.date !== date || !s.time) return false;
    const rs = toMin(s.time);
    return rs < end && start < rs + s.dur;
  });
}

function snapshot(data) {
  return {
    store: {
      store_code: data.store_code || null,
      store_name: data.store_name || data.name || null,
      subscription_status: data.subscription_status || null,
    },
    lock: lockInfo(data),
    reservations: data.reservations,
    syncedAt: Date.now(),
  };
}

function wrap(fn) {
  return async (...args) => {
    try {
      return { ok: true, ...(await fn(...args)) };
    } catch (err) {
      const status = err && (err.code || (err.response && err.response.status));
      let message = (err && err.message) || String(err);
      if (status === 403 || status === 401) message = `드라이브 접근 권한이 없어요 (${status}). 서비스 계정 이메일을 드라이브 폴더에 '편집자'로 공유했는지 확인해 주세요.`;
      if (/invalid_grant|PEM|DECODER|private key/i.test(message)) message = "서비스 계정 키가 올바르지 않아요. JSON 키 파일을 다시 불러와 주세요.";
      if (/ENOTFOUND|ECONNRESET|ETIMEDOUT|EAI_AGAIN|network/i.test(message)) message = "인터넷 연결을 확인해 주세요. (Google Drive에 연결하지 못했어요)";
      return { ok: false, code: typeof status === "string" ? status : String(status || "ERROR"), error: message };
    }
  };
}

// ───────────── IPC 등록 ─────────────

function registerBookflowIpc() {
  ipcMain.handle("bookflow:get-config", () => publicConfig());

  ipcMain.handle("bookflow:save-config", wrap(async (_e, input = {}) => {
    const cur = readConfig();
    const next = {
      storeCode: String(input.storeCode ?? cur.storeCode).trim() || DEFAULT_STORE_CODE,
      folderId: String(input.folderId ?? cur.folderId).trim(),
      clientEmail: String(input.clientEmail ?? cur.clientEmail).trim(),
      // 개인 키 칸을 비워두면 예전에 저장한 키를 그대로 써요
      privateKey: input.privateKey ? String(input.privateKey).replace(/\\n/g, "\n").trim() + "\n" : cur.privateKey,
    };
    if (!/^[A-Za-z0-9_-]+$/.test(next.storeCode)) throw new Error("매장 코드는 영문, 숫자, -, _ 만 쓸 수 있어요.");
    writeConfig(next);
    client = null;
    fileCache = {};
    return { config: publicConfig(next) };
  }));

  // 서비스 계정 JSON 키 파일 불러오기 (파일은 복사하지 않고 이메일/키만 읽어요)
  ipcMain.handle("bookflow:import-key-file", wrap(async (e) => {
    const win = BrowserWindow.fromWebContents(e.sender);
    const r = await dialog.showOpenDialog(win, {
      title: "서비스 계정 JSON 키 파일 선택",
      filters: [{ name: "서비스 계정 키 (JSON)", extensions: ["json"] }],
      properties: ["openFile"],
    });
    if (r.canceled || !r.filePaths[0]) return { canceled: true };
    const json = JSON.parse(fs.readFileSync(r.filePaths[0], "utf8").replace(/^\uFEFF/, ""));
    if (!json.client_email || !json.private_key) throw new Error("서비스 계정 키 파일이 아니에요. (client_email / private_key 가 없어요)");
    return { clientEmail: json.client_email, privateKey: json.private_key };
  }));

  ipcMain.handle("bookflow:pull", wrap(async () => snapshot((await pullStore()).data)));

  // 예약 상태 바꾸기 (확정/완료/노쇼·취소)
  ipcMain.handle("bookflow:set-status", wrap(async (_e, id, status) => {
    const allowed = ["CONFIRMED", "COMPLETED", "CANCELLED", "NO_SHOW"];
    if (!allowed.includes(status)) throw new Error("알 수 없는 상태예요.");
    const { drive, fileId, data } = await pullStore();
    if (lockInfo(data).locked) throw Object.assign(new Error("이용 기간이 만료되어 변경할 수 없어요."), { code: "LOCKED" });
    const r = data.reservations.find((x) => String(x.id) === String(id));
    if (!r) throw new Error("해당 예약을 찾지 못했어요. (웹사이트에서 삭제되었을 수 있어요)");
    const now = new Date().toISOString();
    r.status = status;
    r.updated_at = now;
    data.updated_at = now;
    await pushStore(drive, fileId, data);
    return snapshot(data);
  }));

  // 데스크 전화/방문 손님 새 예약
  ipcMain.handle("bookflow:add-reservation", wrap(async (_e, input = {}) => {
    const date = String(input.date || "");
    const time = String(input.time || "").slice(0, 5);
    const name = String(input.customer_name || "").trim();
    const dur = Math.max(5, Math.min(600, Number(input.duration_min) || 30));
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}$/.test(time)) throw new Error("날짜와 시간을 정확히 입력해 주세요.");
    if (!name) throw new Error("고객 이름을 입력해 주세요.");

    const { drive, fileId, data } = await pullStore();
    if (lockInfo(data).locked) throw Object.assign(new Error("이용 기간이 만료되어 등록할 수 없어요."), { code: "LOCKED" });
    const clash = findConflict(data.reservations, date, time, dur);
    if (clash) {
      const s = slotOf(clash);
      const who = clash.customer_name || clash.name || clash.customerName || "다른 손님";
      throw Object.assign(new Error(`같은 시간대에 이미 예약이 있어요: ${s.time} ${who}`), { code: "CONFLICT" });
    }
    const now = new Date().toISOString();
    const r = {
      id: `desk_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      store_code: data.store_code || readConfig().storeCode,
      date,
      time,
      duration_min: dur,
      customer_name: name,
      phone: String(input.phone || "").trim(),
      service: String(input.service || "").trim(),
      memo: String(input.memo || "").trim(),
      status: "CONFIRMED",
      source: "DESK",
      created_at: now,
      updated_at: now,
    };
    data.reservations.push(r);
    data.updated_at = now;
    await pushStore(drive, fileId, data);
    return snapshot(data);
  }));

  // 구독 연장 페이지를 기본 브라우저로 열기 (http/https 주소만)
  ipcMain.handle("bookflow:open-renewal", (_e, url) => {
    try {
      const u = new URL(String(url));
      if (u.protocol !== "https:" && u.protocol !== "http:") return false;
      shell.openExternal(u.toString());
      return true;
    } catch {
      return false;
    }
  });
}

module.exports = { registerBookflowIpc };
