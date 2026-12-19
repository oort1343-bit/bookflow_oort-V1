import { useSyncExternalStore } from "react";
import { buildSeed, DEMO_EMAIL, DEMO_PASSWORD } from "./seed.js";
import { capacityOn, deskSlots, graceUntil, resolveAccess, GRACE_HOURS, MONTHLY_FEE, MONTHLY_CREDITS, PERIOD_DAYS } from "./rules.js";
import { addDays, formatDateTime, localDate, localTime, toMinutes, zonedToUtc } from "./time.js";
import { TREATMENT_PRESETS } from "./presets.js";
import { priceError } from "./price.js";
import { renderTemplate } from "../bot/templates.js";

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
const SETTINGS_KEY = "bookflow.v4.settings";
export const DEFAULT_SITE = "http://localhost:3000";
// 앱 설정: 손님 예약 링크에 쓰는 웹사이트 주소 + 무통장 입금 안내 계좌
// mode: 화면 모양. "oort" = 오르트(깔끔한 기본 화면), "easy" = 쉬운 모드(설명이 많고 버튼이 큰 화면)
const DEFAULT_SETTINGS = { site: DEFAULT_SITE, bank_name: "", bank_account: "", bank_holder: "", mode: "oort" };

function readJson(key) {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
}

function loadDb() {
  const saved = readJson(DB_KEY);
  if (saved?.version === 2 && Array.isArray(saved.stores)) return saved;
  if (saved?.version === 1 && Array.isArray(saved.stores)) {
    // 예전 버전으로 저장된 임시데이터에 새 칸만 덧붙여요 (쓰던 내용은 그대로)
    const upgraded = {
      ...saved,
      version: 2,
      stores: saved.stores.map((s) => ({ address: null, parking_info: null, timezone: "Asia/Seoul", ...s })),
      chat_logs: [],
      notifications: [],
      cards: [],
    };
    localStorage.setItem(DB_KEY, JSON.stringify(upgraded));
    return upgraded;
  }
  const fresh = buildSeed();
  localStorage.setItem(DB_KEY, JSON.stringify(fresh));
  return fresh;
}

let state = {
  db: loadDb(),
  session: readJson(SESSION_KEY) || { loggedIn: false, storeId: null },
  settings: { ...DEFAULT_SETTINGS, ...(readJson(SETTINGS_KEY) || {}) },
  operatorCalls: [], // (개발자용) 운영자 웹훅이 불렸을 기록. 저장하지 않아요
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

// 앱 설정 저장 (웹사이트 주소, 입금 계좌)
export function saveSettings(input) {
  const site = String(input.site ?? state.settings.site).trim().replace(/\/+$/, "");
  if (!/^https?:\/\/[^\s/]+/.test(site)) return fail("웹사이트 주소는 http:// 또는 https:// 로 시작해야 해요.");
  const settings = {
    site,
    bank_name: text(input.bank_name ?? state.settings.bank_name, 20),
    bank_account: text(input.bank_account ?? state.settings.bank_account, 30),
    bank_holder: text(input.bank_holder ?? state.settings.bank_holder, 30),
    mode: (input.mode ?? state.settings.mode) === "easy" ? "easy" : "oort",
  };
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  emit({ settings });
  return ok();
}
export const bookingUrl = (store, site = state.settings.site) => `${site}/book/${encodeURIComponent(store.store_code)}`;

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

// 원장님이 대화창에서 직접 답장 보내기
// (임시데이터 전용) 실제 손님에게는 전달되지 않고, 이 대화 기록에만 남아요.
export function sendOwnerReply(leadId, message) {
  const { store, error } = openStore();
  if (error) return fail(error);
  const content = text(message, 500);
  if (!content) return fail("보낼 내용을 입력해 주세요.");
  const db = state.db;
  const lead = db.leads.find((l) => l.id === leadId && l.store_id === store.id);
  if (!lead) return fail("상담을 찾지 못했어요.");
  const now = nowIso();
  const log = { id: newId("chat"), store_id: store.id, session_id: lead.session_id, role: "owner", content, is_complaint: false, created_at: now };
  saveDb({
    ...db,
    chat_logs: [...db.chat_logs, log],
    leads: db.leads.map((l) => (l.id === leadId ? { ...l, message_count: l.message_count + 1, last_message_at: now } : l)),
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
  // 가격: 고정(price 만) / 범위(price ~ price_max) / 한계 없음(price_open: "○○원부터")
  const price = Math.round(Number(input.price));
  const price_open = !!input.price_open;
  const maxRaw = input.price_max === "" || input.price_max == null ? null : Math.round(Number(input.price_max));
  const price_max = price_open ? null : maxRaw;
  if (!name) return fail("시술 이름을 입력해 주세요.");
  if (!(duration >= 5 && duration <= 600)) return fail("소요시간은 5분~600분 사이로 입력해 주세요.");
  const priceProblem = priceError({ price, price_max, price_open });
  if (priceProblem) return fail(priceProblem);
  const fields = { name, duration_min: duration, price, price_max, price_open, description: text(input.description, 80) || null, caution: text(input.caution, 120) || null };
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

// 영업시간·점심시간·동시 수용 인원 저장
//   hours: { mon: { open, close, capacity? } | null, ... }   lunch: { start, end } | null
//   capacity = 매장 기본 인원. 요일에 capacity 가 있으면 그 요일만 그 값을 써요.
export function saveHours({ hours, lunch, capacity }) {
  const { store, error } = openStore();
  if (error) return fail(error);
  const hhmm = /^([01]\d|2[0-3]):[0-5]\d$/;
  for (const day of Object.values(hours)) {
    if (!day) continue;
    if (!hhmm.test(day.open) || !hhmm.test(day.close)) return fail("영업시간을 다시 확인해 주세요.");
    if (day.open >= day.close) return fail("마감 시간은 여는 시간보다 늦어야 해요.");
    if (day.capacity != null && !(Number.isInteger(day.capacity) && day.capacity >= 1 && day.capacity <= 50)) return fail("동시 수용 인원은 1~50 사이로 입력해 주세요.");
  }
  if (!Object.values(hours).some(Boolean)) return fail("영업하는 요일이 하루는 있어야 해요.");
  if (lunch) {
    if (!hhmm.test(lunch.start) || !hhmm.test(lunch.end) || lunch.start >= lunch.end) return fail("점심시간을 다시 확인해 주세요.");
  }
  const cap = Math.round(Number(capacity));
  if (!(cap >= 1 && cap <= 50)) return fail("동시 수용 인원은 1~50 사이로 입력해 주세요.");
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
    period_start: null,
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

// 결제 1건을 "완료"로 만들고 구독을 30일 늘려요 (v4 와 같은 규칙)
//   - 남은 기간이 있거나 유예 중이면 만료일 뒤에 이어 붙이고, 유예까지 끝났으면 지금부터 30일
function settle(db, store, payment) {
  const now = Date.now();
  const expires = new Date(store.expires_at).getTime();
  const hasPaid = db.payments.some((p) => p.store_id === store.id && p.status === "PAID");
  let start;
  if (!hasPaid) start = store.subscription_status === "TRIAL" && expires > now ? expires : now;
  else start = expires > now - GRACE_HOURS * 60 * 60 * 1000 ? expires : now;
  const expires_at = new Date(start + PERIOD_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const paid = { ...payment, status: "PAID", paid_at: new Date(now).toISOString(), period_start: new Date(start).toISOString(), period_end: expires_at };
  return {
    ...db,
    payments: db.payments.some((p) => p.id === paid.id) ? db.payments.map((p) => (p.id === paid.id ? paid : p)) : [...db.payments, paid],
    stores: db.stores.map((s) =>
      s.id === store.id
        ? { ...s, subscription_status: "ACTIVE", expires_at, grace_until: graceUntil(expires_at), alimtalk_credits: Math.max(s.alimtalk_credits, MONTHLY_CREDITS) }
        : s
    ),
  };
}

// (임시데이터 전용) 운영팀이 입금을 확인한 것처럼 처리 → 30일 연장
// 진짜 서비스에서는 운영팀이 웹사이트 운영자 화면에서 눌러 주는 일이에요.
export function demoConfirmDeposit() {
  const store = currentStore();
  if (!store) return fail("매장을 먼저 골라 주세요.");
  const db = state.db;
  const pending = db.payments.find((p) => p.store_id === store.id && p.status === "PENDING");
  if (!pending) return fail("입금 대기 중인 신청이 없어요.");
  saveDb(settle(db, store, pending));
  return ok();
}

// ───────────── 결제 취소 · 환불 요청 · 탈퇴 (잠겨 있어도 쓸 수 있어요) ─────────────

// 환불 기준 (v5 와 같은 값): 결제일로부터 10일 이내면 수수료 10% 를 빼고 환불
export const REFUND_WINDOW_DAYS = 10;
export const REFUND_FEE_RATE = 0.1;
export function refundQuote(p, now = Date.now()) {
  const deadline = new Date(p.paid_at ?? p.created_at).getTime() + REFUND_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  const fee = Math.round(p.amount * REFUND_FEE_RATE);
  return { eligible: now <= deadline, deadline: new Date(deadline).toISOString(), fee, refund: p.amount - fee };
}

// 입금 확인 전인 계좌이체 신청 취소
export function cancelPendingPayment(paymentId) {
  const store = currentStore();
  if (!store) return fail("매장을 먼저 골라 주세요.");
  const db = state.db;
  const p = db.payments.find((x) => x.id === paymentId && x.store_id === store.id);
  if (!p || p.status !== "PENDING" || p.method !== "BANK_TRANSFER") return fail("취소할 수 있는 신청이 아니에요.");
  saveDb({ ...db, payments: db.payments.map((x) => (x.id === paymentId ? { ...x, status: "CANCELED" } : x)) });
  return ok();
}

// 결제 완료 건 환불 요청 (자동 환불은 없어요. 운영팀이 확인하고 처리하는 일이에요)
export function requestRefund(paymentId, reason) {
  const store = currentStore();
  if (!store) return fail("매장을 먼저 골라 주세요.");
  const db = state.db;
  const p = db.payments.find((x) => x.id === paymentId && x.store_id === store.id);
  if (!p || p.status !== "PAID") return fail("환불을 요청할 수 있는 결제가 아니에요.");
  if (p.refund_requested_at) return fail("이미 환불을 요청했어요.");
  if (!refundQuote(p).eligible) return fail(`결제일로부터 ${REFUND_WINDOW_DAYS}일이 지나 환불을 요청할 수 없어요.`);
  saveDb({ ...db, payments: db.payments.map((x) => (x.id === paymentId ? { ...x, refund_requested_at: nowIso(), refund_reason: text(reason, 300) || null } : x)) });
  return ok();
}

// 서비스 탈퇴: 매장 즉시 종료 + 자동결제 해지(카드 삭제) + 매장 목록에서 사라져요
// (임시데이터라 설정 앱의 [임시데이터 처음으로] 를 누르면 되돌아와요)
export function withdrawStore({ confirmName, reason }) {
  const store = currentStore();
  if (!store) return fail("매장을 먼저 골라 주세요.");
  if (text(confirmName, 100) !== store.name.trim()) return fail("매장 이름이 맞지 않아요. 똑같이 입력해 주세요.");
  const db = state.db;
  const now = nowIso();
  saveDb({
    ...db,
    cards: db.cards.filter((c) => c.store_id !== store.id),
    stores: db.stores.map((s) =>
      s.id === store.id
        ? { ...s, subscription_status: "EXPIRED", expires_at: now, grace_until: now, billing_method: "BANK_TRANSFER", withdrawn_at: now, withdraw_reason: text(reason, 300) || null }
        : s
    ),
  });
  saveSession({ ...state.session, storeId: null });
  return ok();
}

// ───────────── 카드 자동결제 (모의 결제) ─────────────
// 실제 카드사·토스와 연결하지 않아요. v4 테스트 모드처럼 "결제된 것으로" 처리만 해요.

export const cardOf = (db, storeId) => db.cards.find((c) => c.store_id === storeId) || null;

const cardPayment = (store) => ({
  id: newId("pay"), store_id: store.id, method: "TOSS_BILLING", status: "PENDING", amount: MONTHLY_FEE,
  period_start: null, period_end: null, depositor_name: null, business_reg_no: null, tax_invoice_email: null, paid_at: null, created_at: nowIso(),
});

// 카드 등록(처음이면 바로 첫 결제 + 30일 연장) 또는 카드 변경
export function registerCard(input) {
  const store = currentStore();
  if (!store) return fail("매장을 먼저 골라 주세요.");
  const number = digits(input.number);
  if (number.length < 14 || number.length > 16) return fail("카드번호 14~16자리를 입력해 주세요.");
  const company = text(input.company, 12) || "카드";
  const card = { store_id: store.id, card_company: company, card_number_masked: `${number.slice(0, 4)}-****-****-${number.slice(-4)}`, created_at: nowIso() };
  const db = state.db;
  const had = cardOf(db, store.id);
  let next = { ...db, cards: [...db.cards.filter((c) => c.store_id !== store.id), card] };
  next = { ...next, stores: next.stores.map((s) => (s.id === store.id ? { ...s, billing_method: "TOSS_BILLING" } : s)) };
  if (!had) next = settle(next, next.stores.find((s) => s.id === store.id), cardPayment(store));
  saveDb(next);
  return ok({ charged: !had });
}

// 자동결제 켜기/끄기 (끄면 계좌이체로 연장)
export function setAutoPay(on) {
  const store = currentStore();
  if (!store) return fail("매장을 먼저 골라 주세요.");
  if (on && !cardOf(state.db, store.id)) return fail("카드를 먼저 등록해 주세요.");
  patchStore(store.id, (s) => ({ ...s, billing_method: on ? "TOSS_BILLING" : "BANK_TRANSFER" }));
  return ok();
}

// 만료일이 된 자동결제 매장을 결제해요 (v4 의 정기결제 배치와 같은 일). 앱이 켜져 있을 때 1분마다 확인해요.
export function runBilling() {
  let db = state.db;
  let changed = false;
  for (const store of db.stores) {
    if (store.withdrawn_at || store.billing_method !== "TOSS_BILLING" || !cardOf(db, store.id)) continue;
    if (Date.now() < new Date(store.expires_at).getTime()) continue;
    db = settle(db, store, cardPayment(store));
    changed = true;
  }
  if (changed) saveDb(db);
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

// ───────────── 매장 정보 · 1분 자동 세팅 ─────────────

// 전화번호·오시는 길·주차 안내 (상담 봇이 이 내용으로 안내해요)
export function saveStoreInfo(input) {
  const { store, error } = openStore();
  if (error) return fail(error);
  patchStore(store.id, (s) => ({ ...s, phone: text(input.phone, 20) || null, address: text(input.address, 100) || null, parking_info: text(input.parking_info, 100) || null }));
  return ok();
}

// 업종을 고르면 대표 시술 10종을 자동으로 채워요. replace=true 면 지금 시술표를 새 것으로 바꿔요(지난 예약 기록은 남아요).
export function applyPreset({ industry, replace, capacity }) {
  const { store, error } = openStore();
  if (error) return fail(error);
  const preset = TREATMENT_PRESETS[industry];
  if (!preset) return fail("업종을 골라 주세요.");
  const cap = Math.round(Number(capacity));
  if (!(cap >= 1 && cap <= 50)) return fail("동시 수용 인원은 1~50 사이로 입력해 주세요.");
  const db = state.db;
  let treatments = db.treatments;
  if (replace) {
    const stamp = Date.now().toString(36);
    treatments = [
      ...treatments.map((t) => (t.store_id === store.id ? { ...t, is_active: false } : t)),
      ...preset.map((t, i) => ({ id: `${store.id}-${stamp}-${i + 1}`, store_id: store.id, ...t, is_active: true, sort_order: i })),
    ];
  }
  saveDb({ ...db, treatments, stores: db.stores.map((s) => (s.id === store.id ? { ...s, industry, capacity: cap } : s)) });
  return ok();
}

// ───────────── 달력용: 날짜별 예약 수 ─────────────

// { "2026-12-19": 5, ... } (확정 + 완료만 세요)
export function countsByDate(db, storeId) {
  const counts = {};
  for (const r of db.reservations) {
    if (r.store_id !== storeId || (r.status !== "CONFIRMED" && r.status !== "COMPLETED")) continue;
    const d = localDate(r.starts_at);
    counts[d] = (counts[d] || 0) + 1;
  }
  return counts;
}

// ───────────── 알림톡 (시뮬레이션 발송) ─────────────
// 실제로는 보내지 않고 "보낸 것으로" 기록만 남겨요. 규칙은 v4 와 같아요.
//   · 예약 확정 안내: 손님이 예약한 직후
//   · 방문 D-1 / 2시간 전 리마인드: 예약확정 상태이고 아직 방문 전일 때만
//   · 사후관리 D+1·D+3·D+7: 원장님이 [시술완료]로 바꾼 손님만 (노쇼·취소는 절대 안 보내요)
//   · 알림톡 수신 동의가 없는 예약(데스크 등록)은 보내지 않아요

const AFTERCARE = [["AFTERCARE_D1", 1], ["AFTERCARE_D3", 3], ["AFTERCARE_D7", 7]];

export const notificationsOf = (db, storeId) =>
  db.notifications.filter((n) => n.store_id === storeId).sort((a, b) => b.created_at.localeCompare(a.created_at));

// 알림 1건 발송. 바뀐 db 를 돌려줘요 (보낼 수 없으면 그대로)
function deliver(db, kind, r, now) {
  if (!r.alimtalk_agreed_at) return db;
  const aftercare = kind.startsWith("AFTERCARE");
  if (aftercare ? !(r.status === "COMPLETED" && r.completed_at) : !(r.status === "CONFIRMED" && new Date(r.starts_at).getTime() > now.getTime())) return db;
  if (db.notifications.some((n) => n.reservation_id === r.id && n.kind === kind && n.ref_at === r.starts_at)) return db; // 같은 알림은 한 번만
  const store = db.stores.find((s) => s.id === r.store_id);
  if (!store || !resolveAccess(store, now).booking) return db; // 만료된 매장은 발송 차단
  const treatment = db.treatments.find((t) => t.id === r.treatment_id);
  const content = renderTemplate(kind, {
    "#{고객명}": r.customer_name,
    "#{매장명}": store.name,
    "#{시술명}": treatment?.name ?? "예약 시술",
    "#{예약일시}": formatDateTime(r.starts_at),
    "#{관리링크}": `${state.settings.site}/book/${store.store_code}/manage/${r.id}`,
    "#{예약링크}": bookingUrl(store),
    "#{매장전화}": store.phone ?? "매장",
    "#{주의사항}": treatment?.caution ? `· ${treatment.caution}` : "· 시술 부위를 깨끗하게 유지하고 충분히 보습해 주세요.",
  });
  const noCredit = store.alimtalk_credits <= 0;
  const log = {
    id: newId("noti"), store_id: store.id, reservation_id: r.id, kind, ref_at: r.starts_at,
    status: noCredit ? "SKIPPED" : "SENT", channel: noCredit ? null : "SIMULATED_ALIMTALK",
    to_phone: r.customer_phone, content, error: noCredit ? "알림톡 잔여 건수 없음" : null, created_at: now.toISOString(),
  };
  return {
    ...db,
    notifications: [...db.notifications, log],
    stores: noCredit ? db.stores : db.stores.map((s) => (s.id === store.id ? { ...s, alimtalk_credits: s.alimtalk_credits - 1 } : s)),
  };
}

// 지금 보내야 할 리마인드·사후관리 알림을 찾아서 보내요. 앱이 켜져 있을 때 1분마다 돌아요.
export function runNotifications(now = new Date()) {
  const HOUR = 3600000;
  const t = now.getTime();
  const nowMin = toMinutes(localTime(now));
  const between = (from, to) => nowMin >= from * 60 && nowMin < to * 60;
  const today = localDate(now);
  let db = state.db;
  const before = db;
  for (const r of before.reservations) {
    const starts = new Date(r.starts_at).getTime();
    const created = new Date(r.created_at).getTime();
    if (r.status === "CONFIRMED" && starts > t) {
      const lead = starts - t;
      // D-1: 방문 24시간 전부터, 하루 이상 미리 잡은 예약만, 밤 9시~아침 9시 제외
      if (lead <= 24 * HOUR && lead > 2 * HOUR && starts - created > 24 * HOUR && between(9, 21)) db = deliver(db, "REMIND_D1", r, now);
      // 2시간 전: 2시간 전 ~ 15분 전, 2시간 이상 미리 잡은 예약만
      if (lead <= 2 * HOUR && lead > 15 * 60000 && starts - created > 2 * HOUR) db = deliver(db, "REMIND_2H", r, now);
    }
    if (r.status === "COMPLETED" && r.completed_at && starts > t - 9 * 24 * HOUR && between(10, 20)) {
      const treatedOn = localDate(r.starts_at);
      for (const [kind, days] of AFTERCARE) {
        const due = addDays(treatedOn, days);
        if (today === due || today === addDays(due, 1)) db = deliver(db, kind, r, now);
      }
    }
  }
  if (db !== before) saveDb(db);
}

// ───────────── 손님 예약창에서 들어온 예약 (개발자용 챗봇 실험에서 써요) ─────────────

// 손님이 예약창에서 예약한 것과 같은 예약을 만들어요: 동의 기록 있음 → 예약 확정 알림톡까지 나가요.
export function addOnlineReservation({ store_id, treatment_id, starts_at, customer_name, customer_phone }) {
  const db = state.db;
  const store = db.stores.find((s) => s.id === store_id);
  const treatment = db.treatments.find((t) => t.id === treatment_id && t.store_id === store_id);
  if (!store || !treatment) return fail("매장이나 시술을 찾지 못했어요.");
  if (!resolveAccess(store).booking) return fail("만료된 매장이라 예약창이 닫혀 있어요.");
  const start = new Date(starts_at).getTime();
  const end = start + treatment.duration_min * 60000;
  const overlapping = db.reservations.filter((r) => r.store_id === store.id && r.status === "CONFIRMED" && new Date(r.starts_at).getTime() < end && new Date(r.ends_at).getTime() > start);
  if (overlapping.length >= capacityOn(store, localDate(new Date(starts_at)))) return fail("그 시간은 방금 마감됐어요.");
  const now = new Date();
  const reservation = {
    id: newId("resv"), store_id: store.id, treatment_id: treatment.id,
    customer_name: text(customer_name, 30) || "테스트 손님", customer_phone: digits(customer_phone) || "01000000000",
    starts_at: new Date(start).toISOString(), ends_at: new Date(end).toISOString(),
    status: "CONFIRMED", source: "ONLINE", alimtalk_agreed_at: now.toISOString(), completed_at: null,
    created_at: now.toISOString(), updated_at: now.toISOString(),
  };
  saveDb(deliver({ ...db, reservations: [...db.reservations, reservation] }, "CONFIRMED", reservation, now));
  return ok({ reservation });
}

// ───────────── 상담 봇 연결 (bot/repo.js 가 이걸 써요) ─────────────
// v4 봇 코드가 부르는 이름 그대로 맞춰 둔 함수들이에요.

export const chatLogsOf = (db, storeId, sessionId) => db.chat_logs.filter((l) => l.store_id === storeId && l.session_id === sessionId);

export const botRepo = {
  getChatLead(storeId, sessionId) {
    return state.db.leads.find((l) => l.store_id === storeId && l.session_id === sessionId) || null;
  },
  appendChatLogs(rows) {
    const now = Date.now();
    const db = state.db;
    saveDb({ ...db, chat_logs: [...db.chat_logs, ...rows.map((r, i) => ({ id: newId("chat"), ...r, created_at: new Date(now + i).toISOString() }))] });
  },
  upsertChatLead(storeId, sessionId, patch) {
    const db = state.db;
    const now = nowIso();
    const { add_messages, ...rest } = patch;
    const found = db.leads.find((l) => l.store_id === storeId && l.session_id === sessionId);
    const base = found || {
      id: newId("lead"), store_id: storeId, session_id: sessionId, status: "OPEN", interested_treatment: null,
      lead_name: null, lead_phone: null, summary: null, locale: "ko", message_count: 0, escalated_at: null, last_message_at: now,
    };
    const lead = { ...base };
    for (const [k, v] of Object.entries(rest)) if (v !== undefined) lead[k] = v;
    if (add_messages) {
      lead.message_count += add_messages;
      lead.last_message_at = now;
    }
    saveDb({ ...db, leads: found ? db.leads.map((l) => (l.id === lead.id ? lead : l)) : [...db.leads, lead] });
    return lead;
  },
  listBusyIntervals(storeId, fromIso, toIso, excludeId) {
    const from = new Date(fromIso).getTime();
    const to = new Date(toIso).getTime();
    return state.db.reservations
      .filter((r) => r.store_id === storeId && r.status === "CONFIRMED" && r.id !== excludeId && new Date(r.starts_at).getTime() < to && new Date(r.ends_at).getTime() > from)
      .map((r) => ({ starts_at: r.starts_at, ends_at: r.ends_at }));
  },
  listChatHistory(storeId, sessionId, limit) {
    return chatLogsOf(state.db, storeId, sessionId).slice(-limit);
  },
  createOwnerAlert(input) {
    const db = state.db;
    const alert = { id: newId("alert"), ...input, acknowledged_at: null, created_at: nowIso() };
    saveDb({ ...db, alerts: [...db.alerts, alert] });
    return alert;
  },
};

export function logOperatorCall(call) {
  emit({ operatorCalls: [...state.operatorCalls, { ...call, at: nowIso() }].slice(-30) });
}
