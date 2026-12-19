// 🤖 BookFlow v5 웹사이트 코드를 그대로 옮긴 파일이에요 (원본: src/lib/wording.ts)
// 업종(병원/미용실/에스테틱)에 따라 손님에게 보이는 호칭을 바꿔 줘요.
function wordingGroup(industry) {
  switch (industry) {
    case "DERMATOLOGY":
    case "PLASTIC_SURGERY":
    case "DENTAL":
    case "KOREAN_MEDICINE":
      return "MEDICAL";
    case "HAIR_SALON":
      return "HAIR";
    case "AESTHETIC":
      return "AESTHETIC";
    default:
      return "GENERIC";
  }
}
const WORDS = {
  ko: {
    MEDICAL: { staff: "원장님", visit: "내원", place: "병원", work: "진료" },
    HAIR: { staff: "디자이너님", visit: "방문", place: "매장", work: "영업" },
    AESTHETIC: { staff: "담당 선생님", visit: "방문", place: "샵", work: "영업" },
    GENERIC: { staff: "담당자님", visit: "방문", place: "매장", work: "영업" }
  },
  en: {
    MEDICAL: { staff: "the doctor", visit: "visit", place: "the clinic", work: "open" },
    HAIR: { staff: "your stylist", visit: "visit", place: "the salon", work: "open" },
    AESTHETIC: { staff: "your therapist", visit: "visit", place: "the salon", work: "open" },
    GENERIC: { staff: "our staff", visit: "visit", place: "the store", work: "open" }
  },
  ja: {
    MEDICAL: { staff: "院長", visit: "来院", place: "医院", work: "診療" },
    HAIR: { staff: "担当スタイリスト", visit: "来店", place: "サロン", work: "営業" },
    AESTHETIC: { staff: "担当スタッフ", visit: "来店", place: "サロン", work: "営業" },
    GENERIC: { staff: "担当者", visit: "来店", place: "店舗", work: "営業" }
  },
  zh: {
    MEDICAL: { staff: "院长", visit: "到院", place: "医院", work: "营业" },
    HAIR: { staff: "发型师", visit: "到店", place: "门店", work: "营业" },
    AESTHETIC: { staff: "美容师", visit: "到店", place: "门店", work: "营业" },
    GENERIC: { staff: "工作人员", visit: "到店", place: "门店", work: "营业" }
  }
};
function word(key, industry, locale = "ko") {
  return WORDS[locale][wordingGroup(industry)][key];
}
function fillWords(text, industry, locale = "ko") {
  const w = WORDS[locale][wordingGroup(industry)];
  return text.replace(/(^|[.!?]\s+|\n)?\{(staff|visit|place|work)\}/g, (_m, lead, key) => {
    const v = w[key];
    return (lead ?? "") + (locale === "en" && lead !== void 0 ? v.charAt(0).toUpperCase() + v.slice(1) : v);
  });
}
function localizeDeep(value, industry, locale) {
  if (typeof value === "string") return fillWords(value, industry, locale);
  if (typeof value === "function") {
    const fn = value;
    return ((...a) => {
      const out = fn(...a);
      return typeof out === "string" ? fillWords(out, industry, locale) : out;
    });
  }
  if (Array.isArray(value)) return value.map((v) => localizeDeep(v, industry, locale));
  if (value && typeof value === "object") {
    const out = {};
    for (const [k, v] of Object.entries(value)) out[k] = localizeDeep(v, industry, locale);
    return out;
  }
  return value;
}
const cache = /* @__PURE__ */ new WeakMap();
function withWording(dict, industry, locale) {
  const key = `${locale}:${wordingGroup(industry)}`;
  let byKey = cache.get(dict);
  if (!byKey) cache.set(dict, byKey = /* @__PURE__ */ new Map());
  const hit = byKey.get(key);
  if (hit) return hit;
  const made = localizeDeep(dict, industry, locale);
  byKey.set(key, made);
  return made;
}
export {
  fillWords,
  withWording,
  word,
  wordingGroup
};
