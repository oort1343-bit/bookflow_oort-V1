// 📅 언어별 날짜 표기 (BookFlow v4 웹사이트 src/lib/i18n/booking.ts 의 날짜 부분)
export const LOCALES = ["ko", "en", "ja", "zh"];
export const LOCALE_LABEL = { ko: "한국어", en: "English", ja: "日本語", zh: "中文" };
export const INTL_TAG = { ko: "ko-KR", en: "en-US", ja: "ja-JP", zh: "zh-CN" };

export function formatDateLabel(date, locale) {
  const [y, m, d] = date.split("-").map(Number);
  const at = new Date(Date.UTC(y, m - 1, d, 12));
  const tag = INTL_TAG[locale];
  return {
    weekday: new Intl.DateTimeFormat(tag, { weekday: "short", timeZone: "UTC" }).format(at),
    day: String(d),
    monthDay: new Intl.DateTimeFormat(tag, { month: "short", day: "numeric", weekday: "short", timeZone: "UTC" }).format(at),
  };
}

export function formatDateTime(iso, locale, tz) {
  return new Intl.DateTimeFormat(INTL_TAG[locale], { timeZone: tz, month: "long", day: "numeric", weekday: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));
}
