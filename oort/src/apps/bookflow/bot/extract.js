// 🤖 BookFlow v4 웹사이트의 상담 봇 코드를 그대로 옮긴 파일이에요 (원본: src/lib/chat/extract.ts)
// 봇의 말투·규칙을 고치려면 여기를 고치면 돼요.
import { addDays, weekdayOf } from "./time.js";
/**
 * 상담 메시지에서 규칙으로 뽑아내는 정보 (AI 유무와 무관하게 항상 동작)
 *  - 연락처(휴대폰), 이름, 관심 시술, 희망 날짜, 의도(가격/시간/영업시간/주의사항)
 */
export function extractPhone(text) {
    const m = text.replace(/[‐-―]/g, "-").match(/(?:\+?82[\s-]?)?0?1[016789][\s.-]?\d{3,4}[\s.-]?\d{4}/);
    if (!m)
        return null;
    let digits = m[0].replace(/[^0-9]/g, "");
    if (digits.startsWith("82"))
        digits = `0${digits.slice(2)}`;
    if (!digits.startsWith("0"))
        digits = `0${digits}`;
    return /^01[016789]\d{7,8}$/.test(digits) ? digits : null;
}
export function extractName(text) {
    const m = text.match(/(?:제\s*)?(?:이름은|성함은|저는)\s*([가-힣]{2,4}?)(?:이?에요|이고|입니다|이예요|예요|요|이라고|라고|\s|[,.]|$)/) ??
        text.match(/(?:my name is|i am|i'm)\s+([A-Za-z][A-Za-z ]{1,30}?)(?:[,.!]|$)/i) ??
        text.match(/(?:名前は|私は)\s*([^\s、。]{2,10}?)(?:です|と申します)/) ??
        text.match(/(?:我叫|我是)\s*([一-龥]{2,4})/);
    const name = m?.[1]?.trim();
    if (!name || /^(예약|시술|상담|가격|손님|고객|궁금)/.test(name))
        return null;
    return name;
}
/** 괄호·공백을 뺀 시술명 기준으로 메시지에 포함된 시술 찾기 (긴 이름 우선) */
export function matchTreatment(text, treatments) {
    const msg = text.replace(/\s/g, "").toLowerCase();
    const key = (n) => n.replace(/\(.*?\)|（.*?）/g, "").replace(/\s/g, "").toLowerCase();
    return [...treatments]
        .sort((a, b) => key(b.name).length - key(a.name).length)
        .find((t) => {
        const k = key(t.name);
        return k.length >= 2 && (msg.includes(k) || msg.includes(t.name.replace(/\s/g, "").toLowerCase()));
    });
}
export const INTENT_RE = {
    PRICE: /(가격|얼마(?!\s*나\s*(걸|오래|소요|아파|아프|있|지속))|비용|금액|요금|가격표|price|cost|how much|料金|いくら|値段|价格|多少钱|费用)/i,
    AVAILABILITY: /(예약|자리|빈\s*시간|남은\s*시간|가능한\s*시간|언제|몇\s*시에|오늘|내일|모레|이번\s*주|다음\s*주|주말|\d+\s*일|[월화수목금토일]요일|available|availability|book|appointment|slot|tomorrow|today|weekend|予約|空き|明日|今日|预约|有空|明天|今天|周[一二三四五六日]|星期)/i,
    HOURS: /(영업\s*시간|운영\s*시간|몇\s*시까지|몇\s*시부터|문\s*(여|닫)|점심\s*시간|휴무|쉬는\s*날|hours|opening|closing|close at|open at|lunch|営業時間|休診|营业时间|休息)/i,
    // "시술"의 '술'은 음주가 아니므로 제외
    CAUTION: /(주의|(시술\s*)?(후|사후)\s*관리|관리\s*(법|방법|어떻게)|세안|샤워|세안|음주|(?<!시)술|운동|화장|사우나|다운타임|aftercare|after care|precaution|shower|drink|注意|ケア|注意事项|护理)/i,
};
export function detectIntents(text) {
    return new Set(Object.keys(INTENT_RE).filter((k) => INTENT_RE[k].test(text)));
}
export const EXTRA_RE = {
    RECOMMEND: /(추천|뭐가\s*좋|뭘\s*받|어떤\s*게\s*좋|어떤\s*시술이\s*좋|고민|맞는\s*시술|recommend|suggest|which treatment|おすすめ|お勧め|推荐|适合)/i,
    DURATION: /(소요\s*시간|몇\s*분|얼마나\s*걸|시간\s*(이|은)?\s*(얼마나|오래)|오래\s*걸리나|걸리나요|걸려요|how long|duration|所要時間|何分|多长时间|需要多久)/i,
    PAIN: /(아프|아파|아픈|통증|따가|마취|pain|hurt|痛い|痛み|疼|麻醉)/i,
    LOCATION: /(위치|주소|오시는\s*길|찾아\s*가|가는\s*길|주차|지하철|버스|역\s*에서|몇\s*번\s*출구|location|address|directions|parking|how to get|場所|住所|駐車|アクセス|地址|位置|停车|怎么走)/i,
    MANAGE: /(예약\s*(을|를)?\s*(변경|취소|바꾸|바꿀|미루|연기|옮기)|(변경|취소)\s*(하려|하고|방법|어떻게|가능|할\s*수)|시간\s*(을)?\s*바꾸|날짜\s*(를)?\s*바꾸|reschedule|cancel|change (my|the) (booking|appointment)|変更|キャンセル|改约|取消预约|更改预约)/i,
};
export function detectExtraIntents(text) {
    return new Set(Object.keys(EXTRA_RE).filter((k) => EXTRA_RE[k].test(text)));
}
/**
 * 부위·피부 고민 → 시술명·설명에서 찾을 단어. 손님 말(ask)이 걸리면 match 단어가 들어간 시술을 추천한다.
 */
export const CONCERNS = [
    { label: { ko: "모공·각질", en: "pores & dead skin", ja: "毛穴・角質", zh: "毛孔·角质" }, ask: /(모공|각질|블랙\s*헤드|피지|pore|blackhead|毛穴|角質|毛孔|角质)/i, match: /(모공|각질|아쿠아|스케일링|피지)/ },
    { label: { ko: "여드름·트러블", en: "acne & breakouts", ja: "ニキビ", zh: "痘痘" }, ask: /(여드름|트러블|뾰루지|acne|pimple|breakout|ニキビ|痘|粉刺)/i, match: /(여드름|트러블|진정)/ },
    { label: { ko: "기미·잡티·피부톤", en: "spots & skin tone", ja: "シミ・くすみ", zh: "色斑·肤色" }, ask: /(기미|잡티|색소|피부\s*톤|칙칙|피부\s*미백|하얘|spot|pigment|skin tone|brighten|シミ|くすみ|色斑|暗沉)/i, match: /(톤|색소|미백|맑|밝)/ },
    { label: { ko: "주름", en: "wrinkles", ja: "しわ", zh: "皱纹" }, ask: /(주름|미간|이마\s*(주름|에)|팔자|wrinkle|frown|しわ|シワ|皱纹)/i, match: /(주름|보톡스|필러\s*\(팔자\)|이마|미간|팔자)/ },
    { label: { ko: "탄력·리프팅·처짐", en: "lifting & firmness", ja: "たるみ・リフト", zh: "提拉·紧致" }, ask: /(탄력|처짐|처진|리프팅|당기|윤곽|이중\s*턱|lift|sagging|firm|たるみ|リフト|提拉|紧致|松弛)/i, match: /(리프팅|탄력|슈링크|실리프팅|매선|윤곽)/ },
    { label: { ko: "턱선·사각턱", en: "jawline", ja: "エラ・フェイスライン", zh: "下颌线" }, ask: /(사각\s*턱|턱\s*선|턱\s*라인|jaw|エラ|下颌|方下巴)/i, match: /(사각턱|턱|윤곽)/ },
    { label: { ko: "건조·수분", en: "dryness & hydration", ja: "乾燥・保湿", zh: "干燥·补水" }, ask: /(건조|수분|스킨\s*부스터|리쥬란|쥬베룩|물광|속\s*당김|푸석|촉촉|dry|hydrat|moistur|乾燥|保湿|干燥|补水)/i, match: /(수분|물광|촉촉|건조)/ },
    { label: { ko: "점·제모", en: "moles & hair removal", ja: "ほくろ・脱毛", zh: "痣·脱毛" }, ask: /(점\s*(빼|제거)|제모|왁싱|겨드랑이|mole|hair removal|wax|ほくろ|脱毛|痣)/i, match: /(점|제모|왁싱)/ },
    { label: { ko: "눈·코·얼굴 성형", en: "eyes, nose & face contour", ja: "目・鼻・輪郭", zh: "眼·鼻·轮廓" }, ask: /(쌍꺼풀|눈매|눈\s*(이|모양|성형)|코\s*(가|를|성형|끝)|콧대|광대|지방\s*흡입|eyelid|nose job|rhinoplasty|二重|鼻の|双眼皮|隆鼻)/i, match: /(쌍꺼풀|눈매|코|안면윤곽|지방|필러\s*\(코\))/ },
    { label: { ko: "치아·잇몸", en: "teeth & gums", ja: "歯・歯ぐき", zh: "牙齿·牙龈" }, ask: /(치아|이빨|충치|잇몸|스케일링|미백|사랑니|임플란트|교정|teeth|tooth|gum|cavity|歯|虫歯|牙|蛀牙)/i, match: /(치아|충치|잇몸|스케일링|사랑니|임플란트|교정|크라운|불소|신경)/ },
    { label: { ko: "통증·체형 (허리·목·어깨)", en: "pain & posture", ja: "痛み・姿勢", zh: "疼痛·体态" }, ask: /(허리|뒷목|목\s*(이|결림|디스크)|어깨|골반|척추|무릎|결림|교통\s*사고|back pain|neck|shoulder|posture|腰痛|肩こり|颈椎|腰疼)/i, match: /(침|추나|약침|부항|교통사고|통증)/ },
    { label: { ko: "붓기·순환·두피", en: "swelling, circulation & scalp", ja: "むくみ・頭皮", zh: "水肿·头皮" }, ask: /(붓기|부종|순환|두피|등\s*(드름|트러블|여드름|관리)|swelling|scalp|むくみ|頭皮|水肿|头皮)/i, match: /(림프|순환|두피|등\s*관리|부항)/ },
];
/** 고민에 맞는 시술 (설명·이름 기준). 고민이 없거나 맞는 시술이 없으면 빈 배열 */
export function recommendFor(text, treatments) {
    const concern = CONCERNS.find((c) => c.ask.test(text)) ?? null;
    if (!concern)
        return { concern: null, picks: [] };
    const picks = treatments.filter((x) => concern.match.test(`${x.name} ${x.description ?? ""}`));
    return { concern, picks };
}
/** "오전/오후" 시간대 */
export function dayPart(text) {
    if (/(오후|저녁|퇴근\s*후|afternoon|evening|午後|下午|晚上)/i.test(text))
        return "PM";
    if (/(오전|아침|morning|午前|上午|早上)/i.test(text))
        return "AM";
    return null;
}
export function filterDayPart(times, part) {
    if (!part)
        return times;
    const hhmm = (x) => (typeof x === "string" ? x : x.time);
    return times.filter((x) => (part === "AM" ? hhmm(x) < "12:00" : hhmm(x) >= "12:00"));
}
/** 금액 표기(50,000원 · ₩50,000 · 5만원) — 가격은 예약 확정 직전 화면에서만 보여 준다 */
export const MONEY_RE = /(₩\s?\d[\d,]*|\d{1,3}(?:,\d{3})+\s*(?:원|ウォン|韩元|won)|\d+(?:\.\d+)?\s*만\s*원|\d{4,}\s*원)/gi;
/** 메시지에서 해당 패턴이 처음 나오는 위치 (복합 질문의 답 순서를 질문 순서에 맞추기 위함) */
export function firstIndex(text, re) {
    const m = re.exec(text);
    return m ? m.index : -1;
}
export const SUPERLATIVE_RE = {
    CHEAPEST: /((가장|제일|젤|최저|제일로)\s*(싼|싸|저렴|낮은|적은|부담)|((?<!비)싼|저렴한)\s*(거|것|게|시술|순|편)|최저가|cheapest|least expensive|lowest price|most affordable|一番安い|最も安い|最安|最便宜|最实惠)/i,
    PRICIEST: /((가장|제일|젤|최고)\s*(비싼|비싸|높은|고가)|최고가|most expensive|priciest|highest price|一番高い|最も高い|最贵)/i,
    SHORTEST: /((가장|제일|젤)\s*(짧|빨리|빠른|금방|간단)|(짧은|빨리\s*끝나는|금방\s*끝나는)\s*(거|것|게|시술)|shortest|quickest|fastest|一番短い|最短|最快|时间最短)/i,
    LONGEST: /((가장|제일|젤)\s*(긴|길|오래)|오래\s*걸리는|longest|takes the most time|一番長い|最も長い|最长|时间最长)/i,
};
export function detectSuperlatives(text) {
    return Object.keys(SUPERLATIVE_RE).filter((k) => SUPERLATIVE_RE[k].test(text));
}
/** 비교 질문의 정답 시술 (동점이면 모두). 가격 비교는 "상담 후 안내(0원)" 시술 제외 */
export function pickSuperlative(kind, treatments) {
    const pool = kind === "CHEAPEST" || kind === "PRICIEST" ? treatments.filter((x) => x.price > 0) : treatments;
    if (!pool.length)
        return [];
    // 범위 가격: 가장 싼 건 최소 가격, 가장 비싼 건 최대 가격 기준
    const val = (x) => kind === "CHEAPEST" ? x.price : kind === "PRICIEST" ? Math.max(x.price, x.price_max ?? 0) : x.duration_min;
    const best = kind === "CHEAPEST" || kind === "SHORTEST" ? Math.min(...pool.map(val)) : Math.max(...pool.map(val));
    return pool.filter((x) => val(x) === best);
}
export const BUDGET_RE = /(\d+(?:\.\d+)?)\s*만\s*원?\s*(이하|미만|안쪽|아래|안으로|까지|以内|以下)|(?:under|below|less than)\s*₩?\s*([\d,]{4,})/i;
/** "10만원 이하", "under 100,000" → 원 단위 상한 */
export function parseBudget(text) {
    const m = BUDGET_RE.exec(text);
    if (!m)
        return null;
    const max = m[1] ? Math.round(Number(m[1]) * 10_000) : Number(m[3].replace(/,/g, ""));
    return Number.isFinite(max) && max > 0 ? { max, index: m.index } : null;
}
export const LIST_RE = /(가격표|전체\s*(가격|시술|메뉴)|시술\s*(목록|종류|리스트|메뉴)|어떤\s*시술(이|들이)?\s*(있|되)|시술\s*(뭐|뭣|무엇)\s*(있|해)|메뉴|price list|menu|all treatments|what treatments|メニュー|料金表|价目表|项目列表|有哪些项目)/i;
/** 특정 날짜가 아닌 "기간" 빈 시간 문의 (일주일·이번 주·빈 시간·언제 가능) */
export const RANGE_RE = /(일주일|1\s*주일|한\s*주|\d+\s*일\s*(이내|안|내|동안)|이번\s*주|이번주|다음\s*주|담주|빈\s*시간|비는\s*시간|남은\s*시간|빈\s*자리|가능한\s*(시간|날)|언제\s*(가능|돼|되|비|예약)|this week|next week|next \d+ days|within a week|open (times|slots)|availability|空き(時間)?|今週|来週|一週間|有空|空位|这周|本周|下周|一周)/i;
export function detectRange(text) {
    const index = firstIndex(text, RANGE_RE);
    if (index < 0)
        return null;
    if (/(다음\s*주|담주|next week|来週|下周)/i.test(text))
        return { kind: "NEXT_WEEK", index };
    if (/(이번\s*주|이번주|this week|今週|这周|本周)/i.test(text))
        return { kind: "THIS_WEEK", index };
    return { kind: "WEEK", index };
}
/** 기간 → [시작, 끝] (매장 현지, 끝 포함) */
export function rangeDates(kind, today) {
    const dow = DOW[weekdayOf(today)]; // 월=1 … 일=7
    if (kind === "THIS_WEEK")
        return [today, addDays(today, 7 - dow)];
    if (kind === "NEXT_WEEK") {
        const mon = addDays(today, 8 - dow);
        return [mon, addDays(mon, 6)];
    }
    return [today, addDays(today, 6)];
}
const KO_DAYS = { 일: "sun", 월: "mon", 화: "tue", 수: "wed", 목: "thu", 금: "fri", 토: "sat" };
const EN_DAYS = {
    sun: "sun", mon: "mon", tue: "tue", wed: "wed", thu: "thu", fri: "fri", sat: "sat",
};
const JA_DAYS = { 日: "sun", 月: "mon", 火: "tue", 水: "wed", 木: "thu", 金: "fri", 土: "sat" };
const ZH_DAYS = { 日: "sun", 天: "sun", 一: "mon", 二: "tue", 三: "wed", 四: "thu", 五: "fri", 六: "sat" };
const DOW = { mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6, sun: 7 };
/** 가장 가까운(오늘 포함) 해당 요일. nextWeek 이면 다음 주(월~일)의 그 요일 */
function nextWeekday(today, target, nextWeek) {
    const start = nextWeek ? 8 - DOW[weekdayOf(today)] : 0; // 다음 주 월요일까지의 일수
    for (let i = start; i < start + 7; i++) {
        const d = addDays(today, i);
        if (weekdayOf(d) === target)
            return d;
    }
    return today;
}
/**
 * "오늘/내일/모레/토요일/다음 주 월요일/12월 20일/20일/12/20" 등 → 매장 현지 날짜 "YYYY-MM-DD"
 * today 는 매장 현지 오늘 날짜.
 */
/**
 * "1. 가장 싼 시술 2. 12월 25일 예약?" 처럼 번호를 붙인 질문의 번호(1. 2. / 1) 2))를 지운다.
 * 1 로 시작해 차례로 이어지는 번호만 목록 번호로 보므로 "12. 25." 같은 날짜 표기는 그대로 남는다.
 */
export function stripListMarkers(text) {
    const first = /(^|\n)\s*1[.)]\s+/.exec(text);
    if (!first)
        return text;
    let out = text;
    let from = first.index;
    for (let n = 1; n <= 9; n++) {
        const re = new RegExp(`(^|\\s)${n}[.)]\\s+`, "g");
        re.lastIndex = from;
        const m = re.exec(out);
        if (!m)
            break;
        out = `${out.slice(0, m.index)}${m[1]}${out.slice(m.index + m[0].length)}`;
        from = m.index + m[1].length;
    }
    return out;
}
export function parseDateHint(text, today) {
    const t = stripListMarkers(text).toLowerCase();
    if (/(모레|내일\s*모레|day after tomorrow|明後日|后天)/.test(t))
        return addDays(today, 2);
    if (/(내일|tomorrow|明日|あした|明天)/.test(t))
        return addDays(today, 1);
    if (/(오늘|today|今日|きょう|今天)/.test(t))
        return today;
    const [y, mo] = today.split("-").map(Number);
    // 두 번째 숫자 뒤에 '월'이 오면("2. 12월") 그 숫자가 달이므로 이 자리는 날짜가 아니다
    const md = t.match(/(\d{1,2})\s*(?:월|月|\/|\.)\s*(\d{1,2})(?!\s*(?:월|月)|\d)\s*(?:일|日|号)?/);
    if (md) {
        const m = Number(md[1]);
        const d = Number(md[2]);
        if (m >= 1 && m <= 12 && d >= 1 && d <= 31) {
            let year = y;
            const candidate = `${year}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
            if (candidate < today)
                year += 1;
            return `${year}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        }
    }
    // "20일" 은 날짜, "7일 이내/7일 안에/3일 후" 는 기간이라 제외
    const dayOnly = t.match(/(?:^|[^\d])(\d{1,2})\s*(?:일|日|号)(?!\s*(?:간|동안|이내|안|내|후|뒤|전|치|以内|内|之内|后))/);
    if (dayOnly) {
        const d = Number(dayOnly[1]);
        if (d >= 1 && d <= 31) {
            let year = y;
            let month = mo;
            if (`${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}` < today) {
                month += 1;
                if (month > 12) {
                    month = 1;
                    year += 1;
                }
            }
            return `${year}-${String(month).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
        }
    }
    const nextWeek = /(다음\s*주|담주|next week|来週|下周|下星期)/.test(t);
    const ko = t.match(/([일월화수목금토])요일/);
    if (ko)
        return nextWeekday(today, KO_DAYS[ko[1]], nextWeek);
    const en = t.match(/\b(sun|mon|tue|wed|thu|fri|sat)[a-z]*day\b/);
    if (en)
        return nextWeekday(today, EN_DAYS[en[1]], nextWeek);
    const ja = t.match(/([日月火水木金土])曜/);
    if (ja)
        return nextWeekday(today, JA_DAYS[ja[1]], nextWeek);
    const zh = t.match(/(?:周|星期|礼拜)([日天一二三四五六])/);
    if (zh)
        return nextWeekday(today, ZH_DAYS[zh[1]], nextWeek);
    if (/(주말|weekend|週末|周末)/.test(t))
        return nextWeekday(today, "sat", nextWeek);
    return null;
}
