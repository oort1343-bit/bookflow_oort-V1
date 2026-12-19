// 🤖 BookFlow v4 웹사이트의 상담 봇 코드를 그대로 옮긴 파일이에요 (원본: src/lib/booking/slots.ts)
// 봇의 말투·규칙을 고치려면 여기를 고치면 돼요.
import { holidayName } from "../data/holidays.js";
import { addDays, localDate, toMinutes, fromMinutes, weekdayOf, zonedToUtc } from "./time.js";
/**
 * 예약 가능 시간 계산 (CLAUDE.md §3-3) — 서버·클라이언트 공용 순수 함수
 *  - 요일별 영업시간 안에서, 시술 소요시간이 마감 전에 끝나는 시각만
 *  - 점심시간과 겹치면 제외
 *  - 임시 휴무일(closed_dates)·대한민국 공휴일(설정으로 해제 가능)·정기 휴무 요일 차단
 *  - 겹치는 확정 예약 수가 동시 수용 인원(capacity) 이상이면 마감
 *  - 지금으로부터 BOOKING_LEAD_MINUTES 이내 시각은 제외
 * 서버 RPC(create_reservation)도 같은 겹침 규칙으로 최종 확인한다 → 화면과 서버 판단이 일치.
 */
export const SLOT_STEP_MINUTES = 30;
export const BOOKING_LEAD_MINUTES = 30;
/** 온라인 예약을 받는 기간 (오늘 포함 730일 ≈ 2년). 달력에 이 기간의 날짜가 열린다 (영업일만 선택 가능) */
export const BOOKING_WINDOW_DAYS = 730;
/** 손님 직접 변경·취소 마감 (예약 시각 기준) */
export const MANAGE_CUTOFF_HOURS = 3;
export function dayStatus(store, date) {
    if (store.closed_dates?.includes(date))
        return "CLOSED_TEMP";
    // 대한민국 공휴일(대체공휴일 포함)은 자동 휴무. 원장님이 '공휴일 정상 진료'를 켜면 그 요일 영업시간대로 연다
    if (!store.open_on_holidays && holidayName(date))
        return "CLOSED_HOLIDAY";
    return store.business_hours[weekdayOf(date)] ? "OPEN" : "CLOSED_WEEKLY";
}
/** 오늘부터 예약 가능 기간의 날짜 목록 (매장 현지 기준) */
export function bookingDates(store, now = new Date()) {
    const today = localDate(now, store.timezone);
    return Array.from({ length: BOOKING_WINDOW_DAYS }, (_, i) => {
        const date = addDays(today, i);
        return { date, status: dayStatus(store, date) };
    });
}
/** 그 날(요일)의 동시 수용 인원: 요일별 값이 있으면 그것, 없으면 매장 기본값 */
export function capacityOn(store, date) {
    const c = store.business_hours[weekdayOf(date)]?.capacity;
    return typeof c === "number" && c >= 1 ? c : store.capacity;
}
export function computeSlots(input) {
    const { store, durationMin, date, busy } = input;
    const now = input.now ?? new Date();
    if (dayStatus(store, date) !== "OPEN")
        return [];
    const hours = store.business_hours[weekdayOf(date)];
    const open = toMinutes(hours.open);
    const close = toMinutes(hours.close);
    const cap = capacityOn(store, date);
    const lunchS = store.lunch_start ? toMinutes(store.lunch_start) : null;
    const lunchE = store.lunch_end ? toMinutes(store.lunch_end) : null;
    const earliest = now.getTime() + BOOKING_LEAD_MINUTES * 60_000;
    const intervals = busy.map((b) => [new Date(b.starts_at).getTime(), new Date(b.ends_at).getTime()]);
    const slots = [];
    for (let m = open; m + durationMin <= close; m += SLOT_STEP_MINUTES) {
        const inLunch = lunchS !== null && lunchE !== null && m >= lunchS && m < lunchE;
        if (inLunch)
            continue; // 점심시간에 시작하는 칸은 아예 표시하지 않음
        const time = fromMinutes(m);
        const start = zonedToUtc(date, time, store.timezone).getTime();
        const end = start + durationMin * 60_000;
        const overlapsLunch = lunchS !== null && lunchE !== null && m < lunchE && m + durationMin > lunchS;
        let reason;
        if (start < earliest)
            reason = "PAST";
        else if (overlapsLunch)
            reason = "LUNCH";
        else if (intervals.filter(([s, e]) => s < end && e > start).length >= cap)
            reason = "FULL";
        slots.push({ time, starts_at: new Date(start).toISOString(), available: !reason, ...(reason ? { reason } : {}) });
    }
    return slots;
}
/** 서버에서 요청 시각이 실제로 고를 수 있는 칸인지 검증 */
export function isBookableStart(input) {
    const t = input.startsAt.getTime();
    return computeSlots(input).some((s) => s.available && new Date(s.starts_at).getTime() === t);
}
/** 손님이 직접 변경·취소할 수 있는가 (예약 3시간 전까지) */
export function canSelfManage(startsAt, now = new Date()) {
    return new Date(startsAt).getTime() - now.getTime() >= MANAGE_CUTOFF_HOURS * 3600_000;
}
