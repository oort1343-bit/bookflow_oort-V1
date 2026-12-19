// 📏 BookFlow 규칙 모음 (v4 웹사이트와 같은 규칙)
//   - 구독 잠금: 만료 후 48시간은 "유예"(원장님 화면만 잠김), 그 뒤는 "만료"(전부 잠김)
//   - 예약 가능 시간: 영업시간 안 + 점심시간 제외 + 베드 수(동시 수용 인원)만큼만
import { holidayName } from "./holidays.js";
import { toMinutes, fromMinutes, weekdayOf, zonedToUtc } from "./time.js";

const HOUR = 60 * 60 * 1000;
export const GRACE_HOURS = 48; // 만료 후 유예 시간
export const MONTHLY_FEE = 30000; // 월 이용료 (VAT 별도)
export const PERIOD_DAYS = 30; // 한 번 결제하면 늘어나는 날 수
export const MONTHLY_CREDITS = 1000; // 매월 기본 알림톡 건수
export const SLOT_STEP = 30; // 예약 칸 간격(분)

export const STATUS_LABEL = {
  TRIAL: "무료 체험",
  ACTIVE: "이용 중",
  PENDING_PAYMENT: "입금 확인 중",
  GRACE_PERIOD: "유예 기간",
  EXPIRED: "만료",
};

export const graceUntil = (expiresAt) => new Date(new Date(expiresAt).getTime() + GRACE_HOURS * HOUR).toISOString();

// 지금 이 순간의 구독 상태와 쓸 수 있는 범위
export function resolveAccess(store, now = new Date()) {
  const t = now.getTime();
  const expires = new Date(store.expires_at).getTime();
  const grace = store.grace_until ? new Date(store.grace_until).getTime() : expires + GRACE_HOURS * HOUR;
  let status;
  if (t < expires) status = ["GRACE_PERIOD", "EXPIRED"].includes(store.subscription_status) ? "ACTIVE" : store.subscription_status;
  else if (t < grace) status = "GRACE_PERIOD";
  else status = "EXPIRED";
  return {
    status,
    admin: status !== "EXPIRED" && status !== "GRACE_PERIOD", // 원장님 화면을 쓸 수 있는지
    booking: status !== "EXPIRED", // 손님 예약창이 열려 있는지
    expires_at: store.expires_at,
    grace_until: new Date(grace).toISOString(),
    days_left: Math.ceil((expires - t) / (24 * HOUR)),
  };
}

// 만료 7일·3일·1일 전 안내 단계 (없으면 null)
export function expiryStage(daysLeft) {
  if (daysLeft < 1) return null;
  if (daysLeft <= 1) return 1;
  if (daysLeft <= 3) return 3;
  if (daysLeft <= 7) return 7;
  return null;
}

// 그 날 영업하는지: "OPEN" | "CLOSED_TEMP"(임시 휴무) | "CLOSED_HOLIDAY"(공휴일) | "CLOSED_WEEKLY"(정기 휴무)
export function dayStatus(store, date) {
  if (store.closed_dates?.includes(date)) return "CLOSED_TEMP";
  if (!store.open_on_holidays && holidayName(date)) return "CLOSED_HOLIDAY";
  return store.business_hours[weekdayOf(date)] ? "OPEN" : "CLOSED_WEEKLY";
}

// 그 날(요일)에 동시에 받을 수 있는 손님 수. 요일별 값이 있으면 그것, 없으면 매장 기본값이에요.
export function capacityOn(store, date) {
  const c = store.business_hours[weekdayOf(date)]?.capacity;
  return typeof c === "number" && c >= 1 ? c : store.capacity;
}

// 데스크(전화·방문) 예약용 시간 칸. 손님 예약창과 달리 지난 시간·임박한 시간도 고를 수 있어요.
//   busy: 그 날 확정 예약들 [{ starts_at, ends_at }]
export function deskSlots(store, durationMin, date, busy) {
  if (dayStatus(store, date) !== "OPEN") return [];
  const hours = store.business_hours[weekdayOf(date)];
  const open = toMinutes(hours.open);
  const close = toMinutes(hours.close);
  const lunchS = store.lunch_start ? toMinutes(store.lunch_start) : null;
  const lunchE = store.lunch_end ? toMinutes(store.lunch_end) : null;
  const hasLunch = lunchS !== null && lunchE !== null;
  const intervals = busy.map((b) => [new Date(b.starts_at).getTime(), new Date(b.ends_at).getTime()]);
  const slots = [];
  for (let m = open; m + durationMin <= close; m += SLOT_STEP) {
    if (hasLunch && m >= lunchS && m < lunchE) continue; // 점심시간에 시작하는 칸은 안 보여줘요
    const time = fromMinutes(m);
    const start = zonedToUtc(date, time).getTime();
    const end = start + durationMin * 60000;
    let reason = null;
    if (hasLunch && m < lunchE && m + durationMin > lunchS) reason = "LUNCH";
    else if (intervals.filter(([s, e]) => s < end && e > start).length >= capacityOn(store, date)) reason = "FULL";
    slots.push({ time, starts_at: new Date(start).toISOString(), available: !reason, reason });
  }
  return slots;
}
