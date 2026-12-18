// 🤖 BookFlow v4 웹사이트의 상담 봇 코드를 그대로 옮긴 파일이에요 (원본: src/lib/chat/guardrails.ts)
// 봇의 말투·규칙을 고치려면 여기를 고치면 돼요.
/**
 * 의료법 가드레일 (CLAUDE.md §3-4) — AI 호출 "전"과 "후" 모두 서버에서 강제한다.
 *  1) 컴플레인(환불·부작용·화상·고소 등) → AI 응답 즉시 중단 + 원장님 긴급 확인 필요 상태 전환
 *  2) 진단·처방·완치 보장 질문 → AI 가 판단하지 않고 고정 문구로만 응답
 *  3) AI 가 만든 답변에 진단/효과 보장 표현이 섞이면 고정 문구로 교체 (이중 안전장치)
 */
const COMPLAINT_PATTERNS = [
    // 한국어
    /환불/, /부작용/, /화상/, /고소/, /소송/, /고발/, /신고/, /민원/, /항의/, /컴플레인/, /클레임/,
    /피해\s*보상/, /보상\s*해/, /배상/, /의료\s*사고/, /의료\s*분쟁/, /변호사/, /소비자\s*원/,
    /불만/, /불친절/, /효과가?\s*(하나도\s*|전혀\s*)?없었/, /돈\s*(을\s*)?돌려/, /재시술\s*해\s*(주|줘)/,
    /흉터가?\s*(생|남)/, /염증이?\s*(생|났)/, /고름/, /진물/, /물집/, /괴사/, /망쳤/, /망가졌/,
    // English
    /\brefund/i, /side[\s-]?effect/i, /\bburn(ed|s)?\b/i, /\bsue\b/i, /lawsuit/i, /lawyer/i, /complain/i, /malpractice/i,
    // 日本語
    /返金/, /副作用/, /やけど/, /火傷/, /訴え/, /訴訟/, /弁護士/, /クレーム/,
    // 中文
    /退款/, /退钱/, /副作用/, /烧伤/, /烫伤/, /起诉/, /投诉/, /律师/,
];
const MEDICAL_PATTERNS = [
    // 진단·처방·완치·효과 보장
    /진단/, /처방/, /완치/, /보장/, /확실히\s*(낫|좋아|효과)/, /100\s*%/, /낫(나요|을까|겠|는지)/, /나을\s*수/, /치료\s*(되|될|가능)/,
    /약(을|은)?\s*(먹|복용|끊)/, /복용/, /질환/, /질병/, /병(인가|일까|이에요|인지)/, /증상/, /암(인가|일까)/,
    /임신/, /임산부/, /수유/, /항생제/, /스테로이드/, /수술해야/,
    /고혈압/, /혈압\s*약/, /당뇨/, /아스피린/, /와파린/, /항응고/, /피임약/, /로아큐탄/, /이소티논/, /여드름\s*약/, /약\s*(을\s*)?(먹고|복용\s*중)/, /알레르기/, /알러지/,
    // English
    /diagnos/i, /prescri/i, /\bcure/i, /guarantee/i, /medication/i, /\bdisease/i, /symptom/i, /pregnan/i, /breastfeed/i,
    // 日本語
    /診断/, /処方/, /完治/, /保証/, /薬を/, /病気/, /症状/, /妊娠/,
    // 中文
    /诊断/, /处方/, /治愈/, /根治/, /保证/, /吃药/, /疾病/, /症状/, /怀孕/,
];
/** AI 출력 검사: 진단·효과 보장·처방성 표현 */
const UNSAFE_OUTPUT_PATTERNS = [
    /완치/, /100\s*%/, /보장(합니다|해요|해 드)/, /확실히\s*(낫|좋아)/, /진단(입니다|으로 보|하자면)/, /처방(합니다|해 드)/,
    /(먹|복용)(하세요|하시면 됩니다)/, /\bguarantee/i, /\bcure(s|d)?\b/i, /you (have|might have) /i, /必ず治/, /保证治愈/,
];
export function isComplaint(text) {
    return COMPLAINT_PATTERNS.some((re) => re.test(text));
}
/**
 * 1순위 차단: 의약품(처방약·다이어트약·연고)·진단·병명·치료·효능·부작용 판별 질문.
 * "예약·약속·약간" 같은 일반 단어 속 '약'은 지우고 검사한다.
 */
const SAFE_WORDS_RE = /(예약|약속|약간|요약|계약|절약|약도|규약|공약|해약|약관|약\s*\d+\s*분|약\s*\d)/g;
const DRUG_PATTERNS = [
    // 의약품 처방·구매·복용 (일반 단어 속 '약'은 SAFE_WORDS 로 먼저 지움)
    /(살\s*빼는|다이어트|처방|감기|두통|진통|수면|탈모|먹는|바르는|피부|여드름|한)\s*약/,
    /약\s*(물|국|을|를|좀|도|은|이|지어|처방|먹|복용|파|사|팔|있|추천|받|같은|뭐|$)/,
    /처방/, /연고/, /복용/, /스테로이드/,
    // 질병 진단·병명
    /진단/, /병명/, /(무슨|어떤|무엇|뭔)\s*병/, /증상이?\s*(뭐|무엇|무슨)/,
    // 의학적 치료·부작용 판별
    /부작용/, /치료\s*(돼|되|될|가능|해야|법|방법|받아야|해\s*주)/, /(연고|약)\s*(을\s*)?(발라|바르)/,
    /\b(drugs?|pills?|medicines?|ointments?|tablets?)\b/i, /side[\s-]?effects?/i,
    /薬/, /軟膏/, /药/, /药膏/,
];
function stripTreatmentNames(text, treatmentNames) {
    // 등록된 시술명(예: "신경 치료", "약침", "다이어트 한약 상담")은 예약 대상이므로 검사에서 뺀다
    let out = text;
    for (const name of [...treatmentNames].sort((a, b) => b.length - a.length)) {
        const core = name.replace(/\(.*?\)|（.*?）/g, "").trim();
        for (const n of [name, core]) {
            if (n.length < 2)
                continue;
            const re = new RegExp(n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s*"), "gi");
            out = out.replace(re, " ");
        }
    }
    return out;
}
export function isMedicalQuestion(text, treatmentNames = []) {
    const cleaned = stripTreatmentNames(text, treatmentNames).replace(SAFE_WORDS_RE, " ");
    return MEDICAL_PATTERNS.some((re) => re.test(cleaned)) || DRUG_PATTERNS.some((re) => re.test(cleaned));
}
export function isUnsafeAnswer(text) {
    return UNSAFE_OUTPUT_PATTERNS.some((re) => re.test(text));
}
