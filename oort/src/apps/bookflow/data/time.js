// 🕒 날짜·시간 도우미
// 매장 시간은 항상 한국 시간(KST, UTC+9)으로 계산해요. (컴퓨터 시계가 다른 나라 시간이어도 같게 보여요)

const KST_MS = 9 * 60 * 60 * 1000;
const pad = (n) => String(n).padStart(2, "0");

export const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"];
export const WEEKDAY_KO = { sun: "일", mon: "월", tue: "화", wed: "수", thu: "목", fri: "금", sat: "토" };

// 시각 → 매장 날짜 "YYYY-MM-DD"
export function localDate(d = new Date()) {
  return new Date(new Date(d).getTime() + KST_MS).toISOString().slice(0, 10);
}

// 시각 → 매장 시간 "HH:mm"
export function localTime(d) {
  return new Date(new Date(d).getTime() + KST_MS).toISOString().slice(11, 16);
}

// 매장 날짜 + 시간 → 실제 시각
export function zonedToUtc(date, time) {
  return new Date(`${date}T${time}:00+09:00`);
}

export function addDays(date, n) {
  const [y, m, d] = date.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

export function weekdayOf(date) {
  const [y, m, d] = date.split("-").map(Number);
  return WEEKDAYS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()];
}

export function toMinutes(hhmm) {
  const [h, m] = String(hhmm).split(":").map(Number);
  return h * 60 + (m || 0);
}

export function fromMinutes(min) {
  return `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
}

// "12월 18일 (금)"
export function dayLabel(date) {
  const [, m, d] = date.split("-").map(Number);
  return `${m}월 ${d}일 (${WEEKDAY_KO[weekdayOf(date)]})`;
}

// "오늘 · 12월 18일 (금)"
export function dayTitle(date, today = localDate()) {
  const rel = date === today ? "오늘" : date === addDays(today, 1) ? "내일" : date === addDays(today, -1) ? "어제" : null;
  return `${rel ? `${rel} · ` : ""}${dayLabel(date)}`;
}

// "2026년 12월 18일"
export function formatDay(iso) {
  const [y, m, d] = localDate(iso).split("-").map(Number);
  return `${y}년 ${m}월 ${d}일`;
}

// "12월 18일 14:30"
export function formatDateTime(iso) {
  const [, m, d] = localDate(iso).split("-").map(Number);
  return `${m}월 ${d}일 ${localTime(iso)}`;
}

export const formatPhone = (p) => String(p || "").replace(/^(\d{3})(\d{3,4})(\d{4})$/, "$1-$2-$3");
export const formatWon = (n) => `${Number(n || 0).toLocaleString("ko-KR")}원`;
