// 💰 시술 가격 규칙 (원본: BookFlow v5 의 src/lib/price.ts)
// 고정 가격 / 범위 가격(최소~최대) / 한계 없음(○○원부터) 을 한 곳에서 다뤄요.
const isRangePrice = (p) => !!p.price_open || p.price_max != null && p.price_max > p.price;
function priceLabel(p, w) {
  if (p.price_open) return p.price > 0 ? w.wonFrom(p.price) : w.priceOnConsult;
  if (p.price_max != null && p.price_max > p.price) return `${w.won(p.price)} ~ ${w.won(p.price_max)}`;
  return p.price > 0 ? w.won(p.price) : w.priceOnConsult;
}
const MAX_PRICE = 1e8;
const TREATMENTS_VISIBLE = 3;
function priceError(p) {
  if (!Number.isInteger(p.price) || p.price < 0 || p.price > MAX_PRICE) return "가격은 0원 ~ 1억 원 사이로 입력해 주세요.";
  if (p.price_open) return p.price === 0 ? "한계 없음으로 두려면 최소 가격을 입력해 주세요." : null;
  if (p.price_max == null) return null;
  if (!Number.isInteger(p.price_max) || p.price_max > MAX_PRICE) return "최대 가격은 1억 원 이하로 입력해 주세요.";
  if (p.price_max <= p.price) return "최대 가격은 최소 가격보다 커야 해요.";
  return null;
}
function matchesTreatment(t, query) {
  const q = query.replace(/\s/g, "").toLowerCase();
  if (!q) return true;
  return `${t.name}${t.description ?? ""}`.replace(/\s/g, "").toLowerCase().includes(q);
}
function koCopula(text) {
  const code = text.charCodeAt(text.length - 1);
  const hangul = code >= 44032 && code <= 55203;
  return hangul && (code - 44032) % 28 === 0 ? "예요" : "이에요";
}
const KO_PRICE_WORDS = {
  won: (n) => `${n.toLocaleString("ko-KR")}원`,
  wonFrom: (n) => `${n.toLocaleString("ko-KR")}원부터`,
  priceOnConsult: "상담 후 안내"
};
export {
  KO_PRICE_WORDS,
  MAX_PRICE,
  TREATMENTS_VISIBLE,
  isRangePrice,
  koCopula,
  matchesTreatment,
  priceError,
  priceLabel
};
