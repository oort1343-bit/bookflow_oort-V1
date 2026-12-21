// 🕒 시간, 숫자를 보기 좋은 글자로
// 도시 시간은 "2026-12-21T15:00" 같은 그 도시 기준 글자로 다뤄요.

const pad = (n) => String(n).padStart(2, "0");

// 지금 그 도시의 시각 (offset: UTC 와의 차이, 초)
export function localNow(offset) {
  const d = new Date(Date.now() + offset * 1000);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}T${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

const ampm = (h) => (h < 12 ? "오전" : "오후");
const h12 = (h) => (h % 12 === 0 ? 12 : h % 12);

export function hourLabel(iso) {
  const h = +iso.slice(11, 13);
  return `${ampm(h)} ${h12(h)}시`;
}

export function timeLabel(iso) {
  const h = +iso.slice(11, 13);
  return `${ampm(h)} ${h12(h)}:${iso.slice(14, 16)}`;
}

const WEEK = ["일", "월", "화", "수", "목", "금", "토"];
export function dayLabel(date, i) {
  if (i === 0) return "오늘";
  return WEEK[new Date(date.slice(0, 10) + "T00:00:00Z").getUTCDay()];
}

export const deg = (t) => (t == null || Number.isNaN(t) ? "--" : `${Math.round(t)}°`);
export const round1 = (n) => Math.round(n * 10) / 10;

const DIRS = ["북", "북북동", "북동", "동북동", "동", "동남동", "남동", "남남동", "남", "남남서", "남서", "서남서", "서", "서북서", "북서", "북북서"];
export const windName = (d) => DIRS[Math.round(((d % 360) + 360) % 360 / 22.5) % 16] + "풍";

// 몇 분 전
export function ago(at) {
  const m = Math.round((Date.now() - at) / 60000);
  if (m < 1) return "방금";
  if (m < 60) return `${m}분 전`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h}시간 전`;
  return `${Math.round(h / 24)}일 전`;
}
