// 🤖 BookFlow v4 웹사이트의 상담 봇 코드를 그대로 옮긴 파일이에요 (원본: src/lib/booking/time.ts)
// 봇의 말투·규칙을 고치려면 여기를 고치면 돼요.
/**
 * 매장 시간대(기본 Asia/Seoul) 기준 날짜·시각 변환 (서버·클라이언트 공용, 외부 라이브러리 없음)
 * 날짜는 "YYYY-MM-DD", 시각은 "HH:mm" 문자열로 다룬다.
 */
export const WEEKDAY_KEYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
const fmtCache = new Map();
function partsFormatter(tz) {
    let f = fmtCache.get(tz);
    if (!f) {
        f = new Intl.DateTimeFormat("en-US", {
            timeZone: tz,
            hourCycle: "h23",
            year: "numeric",
            month: "2-digit",
            day: "2-digit",
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
        });
        fmtCache.set(tz, f);
    }
    return f;
}
function zonedParts(at, tz) {
    const m = {};
    for (const p of partsFormatter(tz).formatToParts(at))
        m[p.type] = p.value;
    return { y: +m.year, mo: +m.month, d: +m.day, h: +m.hour % 24, mi: +m.minute, s: +m.second };
}
/** tz 의 UTC 대비 오프셋(분) */
function offsetMinutes(at, tz) {
    const p = zonedParts(at, tz);
    return (Date.UTC(p.y, p.mo - 1, p.d, p.h, p.mi, p.s) - Math.floor(at.getTime() / 1000) * 1000) / 60000;
}
/** 매장 현지 "YYYY-MM-DD" + "HH:mm" → 실제 시각(UTC Date) */
export function zonedToUtc(date, time, tz) {
    const [y, mo, d] = date.split("-").map(Number);
    const [h, mi] = time.split(":").map(Number);
    const guess = Date.UTC(y, mo - 1, d, h, mi);
    const first = guess - offsetMinutes(new Date(guess), tz) * 60000;
    // DST 경계 보정 (한국은 DST 없음)
    return new Date(guess - offsetMinutes(new Date(first), tz) * 60000);
}
const pad = (n) => String(n).padStart(2, "0");
/** 실제 시각 → 매장 현지 날짜 "YYYY-MM-DD" */
export function localDate(at, tz) {
    const p = zonedParts(at, tz);
    return `${p.y}-${pad(p.mo)}-${pad(p.d)}`;
}
/** 실제 시각 → 매장 현지 시각 "HH:mm" */
export function localTime(at, tz) {
    const p = zonedParts(at, tz);
    return `${pad(p.h)}:${pad(p.mi)}`;
}
export function addDays(date, n) {
    const [y, mo, d] = date.split("-").map(Number);
    const t = new Date(Date.UTC(y, mo - 1, d + n));
    return `${t.getUTCFullYear()}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}
export function weekdayOf(date) {
    const [y, mo, d] = date.split("-").map(Number);
    return WEEKDAY_KEYS[new Date(Date.UTC(y, mo - 1, d)).getUTCDay()];
}
export function toMinutes(hhmm) {
    const [h, m] = hhmm.split(":").map(Number);
    return h * 60 + m;
}
export function fromMinutes(min) {
    return `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
}
export const DATE_RE = /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;
export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
