import { useSyncExternalStore } from "react";
import { buildSeed, DEMO_EMAIL, DEMO_PASSWORD } from "./seed.js";
import { deskSlots, graceUntil, resolveAccess, MONTHLY_FEE, MONTHLY_CREDITS, PERIOD_DAYS } from "./rules.js";
import { addDays, localDate, zonedToUtc } from "./time.js";

// 📦 BookFlow 데이터 창고 (임시데이터 모드)
//
// 지금은 "임시데이터"예요: 예약·시술·결제 내용이 이 컴퓨터(localStorage)에만 저장돼요.
// 화면(jsx)은 전부 이 파일의 함수만 불러서 읽고 써요.
// → 나중에 진짜 BookFlow 서버에 연결할 때는 이 파일 안쪽만 바꾸면 화면은 그대로 쓸 수 있어요.
//
// 읽기:  const { db, session } = useBookflow();
// 쓰기:  아래 export 함수들. 모두 { ok: true, ... } 또는 { ok: false, error: "안내 문구" } 를 돌려줘요.

const DB_KEY = "bookflow.v4.db";
const SESSION_KEY = "bookflow.v4.session";
const SITE_KEY = "bookflow.v4.site";
export const DEFAULT_SITE = "http://localhost:3000";

function readJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function loadDb() {
  const saved = readJson(DB_KEY);
  if (saved?.version === 1 && Array.isArray(saved.stores)) return saved;
  const fresh = buildSeed();
  localStorage.setItem(DB_KEY, JSON.stringify(fresh));
  return fresh;
}

let state = {
  db: loadDb(),
  session: readJson(SESSION_KEY) || { loggedIn: false, storeId: null },
  site: localStorage.getItem(SITE_KEY) || DEFAULT_SITE,
};
const listeners = new Set();

function emit(patch) {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
}
function saveDb(db) {
  localStorage.setItem(DB_KEY, JSON.stringify(db));
  emit({ db });
}
function saveSession(session) {
  localStorage.setItem(SESSION_KEY, JSON.stringify(session));
  emit({ session });
}
function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useBookflow() {
  return useSyncExternalStore(subscribe, () => state);
}

const ok = (extra) => ({ ok: true, ...extra });
const fail = (error) => ({ ok: false, error });
const nowIso = () => new Date().toISOString();
const newId = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
const digits = (v) => String(v || "").replace(/\D/g, "");
const text = (v, max) => String(v ?? "").trim().slice(0, max);

// 지금 들어가 있는 매장
export function currentStore(s = state) {
  return s.db.stores.find((x) => x.id === s.session.storeId) || null;
}

// 매장 하나를 고쳐서 저장 (fn 이 고친 매장을 돌려줘요)
function patchStore(storeId, fn) {
  const db = state.db;
  saveDb({ ...db, stores: db.stores.map((s) => (s.id === storeId ? fn(s) : s)) });
}

// 구독이 잠겨 있으면(유예·만료) 결제 말고는 고칠 수 없어요
function openStore() {
  const store = currentStore();
  if (!store) return { error: "매장을 먼저 골라 주세요." };
  if (!resolveAccess(store).admin) return { error: "이용 기간이 끝나 잠겨 있어요. 구독·결제에서 연장해 주세요." };
  return { store };
}

// ───────────── 로그인 ─────────────

export function login(id, password) {
  const email = String(id || "").trim().toLowerCase();
  if (email !== DEMO_EMAIL || String(password || "") !== DEMO_PASSWORD) {
    return fail("아이디 또는 비밀번호가 맞지 않아요.");
  }
  saveSession({ loggedIn: true, storeId: null });
  return ok();
}

export function logout() {
  saveSession({ loggedIn: false, storeId: null });
}

export function selectStore(storeId) {
  saveSession({ ...state.session, storeId });
}

// 임시데이터를 처음 샘플 상태로 되돌리기
export function resetDemo() {
  saveDb(buildSeed());
  saveSession({ ...state.session, storeId: null });
}

// 손님 예약 링크에 쓰는 웹사이트 주소
export function setSite(url) {
  const v = String(url || "").trim().replace(/\/+$/, "");
  if (!/^https?:\/\/[^\s/]+/.test(v)) return fail("http:// 또는 https:// 로 시작하는 주소를 넣어 주세요.");
  localStorage.setItem(SITE_KEY, v);
  emit({ site: v });
  return ok();
}
export const bookingUrl = (store, site = state.site) => `${site}/book/${encodeURIComponent(store.store_code)}`;

// ───────────── 예약 ─────────────

// 그 날(매장 날짜)의 예약, 시간순
export function reservationsOn(db, storeId, date) {
  const from = zonedToUtc(date, "00:00").getTime();
  const to = zonedToUtc(addDays(date, 1), "00:00").getTime();
  return db.reservations
    .filter((r) => r.store_id === storeId && new Date(r.starts_at).getTime() >= from && new Date(r.starts_at).getTime() < to)
    .sort((a, b) => a.starts_at.localeCompare(b.starts_at));
}

// 예약 상태 바꾸기: CONFIRMED(예약확정) / COMPLETED(시술완료) / NO_SHOW(노쇼·취소)
export function setReservationStatus(id, status) {
  if (!["CONFIRMED", "COMPLETED", "NO_SHOW"].includes(status)) return fail("알 수 없는 상태예요.");
  const { store, error } = openStore();
  if (error) return fail(error);
  const db = state.db;
  const target = db.reservations.find((r) => r.id === id && r.store_id === store.id);
  if (!target) return fail("예약을 찾지 못했어요.");
  const now = nowIso();
  const next = { ...target, status, updated_at: now, completed_at: status === "COMPLETED" ? target.completed_at || now : null };
  saveDb({ ...db, reservations: db.reservations.map((r) => (r.id === id ? next : r)) });
  return ok({ reservation: next });
}

// 데스크 예약용: 그 날 고를 수 있는 시간 칸
export function slotsFor(db, store, treatment, date) {
  const busy = reservationsOn(db, store.id, date).filter((r) => r.status === "CONFIRMED");
  return deskSlots(store, treatment.duration_min, date, busy);
}

// 전화·방문 손님 예약 직접 등록
export function addDeskReservation(input) {
  const { store, error } = openStore();
  if (error) return fail(error);
  const db = state.db;
  const treatment = db.treatments.find((t) => t.id === input.treatment_id && t.store_id === store.id && t.is_active);
  if (!treatment) return fail("시술을 골라 주세요.");
  const name = text(input.customer_name, 30);
  if (!name) return fail("손님 이름을 입력해 주세요.");
  const phone = digits(input.customer_phone);
  if (phone && !/^0\d{8,10}$/.test(phone)) return fail("전화번호를 다시 확인해 주세요.");
  const slot = slotsFor(db, store, treatment, input.date).find((s) => s.time === input.time);
  if (!slot) return fail("그 시간에는 예약을 받을 수 없어요. (영업시간·휴무일 확인)");
  if (!slot.available) return fail(slot.reason === "LUNCH" ? "점심시간과 겹쳐요." : "그 시간은 이미 꽉 찼어요.");
  const now = nowIso();
  const reservation = {
    id: newId("resv"),
    store_id: store.id,
    treatment_id: treatment.id,
    customer_name: name,
    customer_phone: phone,
    starts_at: slot.starts_at,
    ends_at: new Date(new Date(slot.starts_at).getTime() + treatment.duration_min * 60000).toISOString(),
    status: "CONFIRMED",
    source: "DESK",
    alimtalk_agreed_at: null, // 데스크 등록은 알림톡 동의 기록이 없어서 알림톡을 보내지 않아요
    completed_at: null,
    created_at: now,
    updated_at: now,
  };
  saveDb({ ...db, reservations: [...db.reservations, reservation] });
  return ok({ reservation });
}

// ───────────── AI 상담 ─────────────

// 긴급 상담 [확인 완료]
export function resolveLead(leadId) {
  const { store, error } = openStore();
  if (error) return fail(error);
  const db = state.db;
  const lead = db.leads.find((l) => l.id === leadId && l.store_id === store.id);
  if (!lead) return fail("상담을 찾지 못했어요.");
  const now = nowIso();
  saveDb({
    ...db,
    leads: db.leads.map((l) => (l.id === leadId ? { ...l, status: "RESOLVED" } : l)),
    alerts: db.alerts.map((a) => (a.store_id === store.id && a.session_id === lead.session_id ? { ...a, acknowledged_at: a.acknowledged_at || now } : a)),
  });
  return ok();
}

// ───────────── 시술·가격 ─────────────

export const activeTreatments = (db, storeId) =>
  db.treatments.filter((t) => t.store_id === storeId && t.is_active).sort((a, b) => a.sort_order - b.sort_order);

// 시술 추가(id 없음) 또는 수정
export function saveTreatment(input) {
  const { store, error } = openStore();
  if (error) return fail(error);
  const name = text(input.name, 40);
  const duration = Math.round(Number(input.duration_min));
  const price = Math.round(Number(input.price));
  if (!name) return fail("시술 이름을 입력해 주세요.");
  if (!(duration >= 5 && duration <= 600)) return fail("소요시간은 5분~600분 사이로 입력해 주세요.");
  if (!(price >= 0 && price <= 100000000)) return fail("가격을 다시 확인해 주세요.");
  const fields = { name, duration_min: duration, price, description: text(input.description, 80) || null, caution: text(input.caution, 120) || null };
  const db = state.db;
  if (input.id) {
    if (!db.treatments.some((t) => t.id === input.id && t.store_id === store.id)) return fail("시술을 찾지 못했어요.");
    saveDb({ ...db, treatments: db.treatments.map((t) => (t.id === input.id ? { ...t, ...fields } : t)) });
  } else {
    const order = Math.max(-1, ...db.treatments.filter((t) => t.store_id === store.id).map((t) => t.sort_order)) + 1;
    saveDb({ ...db, treatments: [...db.treatments, { id: newId("treat"), store_id: store.id, ...fields, is_active: true, sort_order: order }] });
  }
  return ok();
}

// 시술 삭제 = 숨기기 (지난 예약 기록에는 이름이 남아요)
export function removeTreatment(id) {
  const { store, error } = openStore();
  if (error) return fail(error);
  const db = state.db;
  saveDb({ ...db, treatments: db.treatments.map((t) => (t.id === id && t.store_id === store.id ? { ...t, is_active: false } : t)) });
  return ok();
}

// ───────────── 영업시간·휴무 ─────────────

// 임시 휴무 켜기/끄기 (이미 잡힌 예약은 그대로 둬요)
export function setDayClosed(date, closed) {
  const { store, error } = openStore();
  if (error) return fail(error);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return fail("날짜를 골라 주세요.");
  if (closed && date < localDate()) return fail("지난 날짜는 휴무로 지정할 수 없어요.");
  const set = new Set(store.closed_dates);
  if (closed) set.add(date);
  else set.delete(date);
  patchStore(store.id, (s) => ({ ...s, closed_dates: [...set].sort() }));
  return ok();
}

export function setOpenOnHolidays(open) {
  const { store, error } = openStore();
  if (error) return fail(error);
  patchStore(store.id, (s) => ({ ...s, open_on_holidays: !!open }));
  return ok();
}

// 영업시간·점심시간·베드 수 저장
//   hours: { mon: { open, close } | null, ... }   lunch: { start, end } | null
export function saveHours({ hours, lunch, capacity }) {
  const { store, error } = openStore();
  if (error) return fail(error);
  const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/;
  for (const day of Object.values(hours)) {
    if (!day) continue;
    if (!hhmm.test(day.open) || !hhmm.test(day.close)) return fail("영업시간을 다시 확인해 주세요.");
    if (day.open >= day.close) return fail("마감 시간은 여는 시간보다 늦어야 해요.");
  }
  if (!Object.values(hours).some(Boolean)) return fail("영업하는 요일이 하루는 있어야 해요.");
  if (lunch) {
    if (!hhmm.test(lunch.start) || !hhmm.test(lunch.end) || lunch.start >= lunch.end) return fail("점심시간을 다시 확인해 주세요.");
  }
  const cap = Math.round(Number(capacity));
  if (!(cap >= 1 && cap <= 50)) return fail("베드 수는 1~50 사이로 입력해 주세요.");
  patchStore(store.id, (s) => ({ ...s, business_hours: hours, lunch_start: lunch?.start || null, lunch_end: lunch?.end || null, capacity: cap }));
  return ok();
}

// ───────────── 구독·결제 (잠겨 있어도 쓸 수 있어요) ─────────────

export const paymentsOf = (db, storeId) =>
  db.payments.filter((p) => p.store_id === storeId).sort((a, b) => b.created_at.localeCompare(a.created_at));

// 계좌이체로 30일 연장 신청 → "입금 대기" 1건이 생겨요
export function requestBankRenewal(input) {
  const store = currentStore();
  if (!store) return fail("매장을 먼저 골라 주세요.");
  const depositor = text(input.depositor_name, 30);
  if (!depositor) return fail("입금자명을 입력해 주세요.");
  const reg = digits(input.business_reg_no);
  if (reg && reg.length !== 10) return fail("사업자등록번호는 숫자 10자리예요.");
  const email = text(input.tax_invoice_email, 80);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("이메일 주소를 다시 확인해 주세요.");
  const db = state.db;
  if (db.payments.some((p) => p.store_id === store.id && p.status === "PENDING")) return fail("이미 입금 확인을 기다리는 신청이 있어요.");
  const payment = {
    id: newId("pay"),
    store_id: store.id,
    method: "BANK_TRANSFER",
    status: "PENDING",
    amount: MONTHLY_FEE,
    period_end: null,
    depositor_name: depositor,
    business_reg_no: reg || null,
    tax_invoice_email: email || null,
    paid_at: null,
    created_at: nowIso(),
  };
  saveDb({ ...db, payments: [...db.payments, payment] });
  return ok();
}

// (임시데이터 전용) 운영팀이 입금을 확인한 것처럼 처리 → 30일 연장
// 진짜 서비스에서는 운영팀이 웹사이트 운영자 화면에서 눌러 주는 일이에요.
export function demoConfirmDeposit() {
  const store = currentStore();
  if (!store) return fail("매장을 먼저 골라 주세요.");
  const db = state.db;
  const pending = db.payments.find((p) => p.store_id === store.id && p.status === "PENDING");
  if (!pending) return fail("입금 대기 중인 신청이 없어요.");
  const now = Date.now();
  const base = Math.max(now, new Date(store.expires_at).getTime()); // 남은 기간이 있으면 그 뒤에 이어 붙여요
  const expires_at = new Date(base + PERIOD_DAYS * 24 * 60 * 60 * 1000).toISOString();
  saveDb({
    ...db,
    payments: db.payments.map((p) => (p.id === pending.id ? { ...p, status: "PAID", paid_at: new Date(now).toISOString(), period_end: expires_at } : p)),
    stores: db.stores.map((s) =>
      s.id === store.id
        ? { ...s, subscription_status: "ACTIVE", expires_at, grace_until: graceUntil(expires_at), alimtalk_credits: Math.max(s.alimtalk_credits, MONTHLY_CREDITS) }
        : s
    ),
  });
  return ok();
}

// 세금계산서 정보 저장
export function saveTaxInfo(input) {
  const store = currentStore();
  if (!store) return fail("매장을 먼저 골라 주세요.");
  const reg = digits(input.business_reg_no);
  if (reg && reg.length !== 10) return fail("사업자등록번호는 숫자 10자리예요.");
  const email = text(input.invoice_email, 80);
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return fail("이메일 주소를 다시 확인해 주세요.");
  patchStore(store.id, (s) => ({ ...s, tax_company_name: text(input.company_name, 40) || null, tax_business_reg_no: reg || null, tax_invoice_email: email || null }));
  return ok();
}
