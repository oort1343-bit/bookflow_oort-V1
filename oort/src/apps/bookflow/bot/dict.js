// 🤖 BookFlow v5 웹사이트의 상담 봇 코드를 그대로 옮긴 파일이에요 (원본: src/lib/i18n/chat.ts)
// 봇의 말투·규칙을 고치려면 여기를 고치면 돼요.
import { koCopula } from "../data/price.js";
const ko = {
  fab: "24시간 문의",
  title: "AI 상담",
  subtitle: "시술 추천·소요시간·예약 시간을 바로 알려 드려요",
  placeholder: "궁금한 점을 입력해 주세요",
  send: "보내기",
  close: "닫기",
  greeting: (store) => `안녕하세요, ${store} AI 상담이에요 😊
고민별 시술 추천·소요시간·예약 가능한 시간을 24시간 바로 안내해 드려요.`,
  quick: ["시술 리스트 알려주세요", "오늘 예약 가능한 시간", "영업시간 및 주차 안내", "예약 변경·취소 방법"],
  typing: "답변을 준비하고 있어요…",
  pausedBanner: "🚨 {staff} 긴급 확인 필요 — AI 답변을 멈추고 {staff}께 바로 전달했어요. 곧 직접 연락드릴게요.",
  disclaimer: "AI 상담은 참고용이며 진단·처방을 대신하지 않아요.",
  medicalGuard: "죄송하지만 이곳은 시술 예약 및 매장 이용 안내 전용 채팅창으로, 약 처방이나 의학적 상담에 관한 질문은 답변드리지 않으니 해당 문의는 삼가해 주세요. 시술 리스트, 소요시간, 예약 가능 일정 등 매장 이용에 대해 궁금한 점만 질문해 주시면 빠르게 도와드리겠습니다.",
  complaintHandoff: (store) => `불편을 드려 정말 죄송합니다. 이 내용은 AI가 답변드리지 않고 ${store} {staff}께 바로 전달했어요. 확인 후 직접 연락드릴게요. 연락받으실 휴대폰 번호를 남겨 주시면 더 빨리 도와드릴 수 있어요.`,
  pausedReply: "남겨 주신 내용도 {staff}께 함께 전달했어요. 확인 후 바로 연락드릴게요.",
  askTreatment: "어떤 시술을 받고 싶으세요? 아래에서 고르시면 가능한 시간을 바로 보여 드릴게요.",
  slotsIntro: (name, date) => `${name} · ${date}에 예약 가능한 시간이에요. 누르면 바로 예약으로 이어져요.`,
  slotsMoved: (asked, date) => `${asked}에는 빈 시간이 없어서, 가장 빠른 ${date} 시간을 보여 드려요.`,
  noSlots: "2주 안에 남은 시간이 없어요. 매장으로 전화 주시면 확인해 드릴게요.",
  price: (name, dur, price, desc) => `${name}은(는) 약 ${dur}분 걸리고, 가격은 ${price}${koCopula(price)}. ${desc}`.trim(),
  priceOnConsult: "상담 후 안내",
  won: (n) => `${n.toLocaleString("ko-KR")}원`,
  wonFrom: (n) => `${n.toLocaleString("ko-KR")}원부터`,
  caution: (name, c) => `${name} 후에는 ${c}`,
  noCaution: (name) => `${name}은(는) 특별한 주의사항이 등록되어 있지 않아요. 자세한 관리법은 시술 후 안내해 드려요.`,
  topPrices: (store, list) => `${store}에서 많이 찾는 시술이에요.
${list}
궁금한 시술명을 말씀해 주시면 자세히 알려 드릴게요.`,
  hours: (lines, lunch) => `영업시간이에요.
${lines}${lunch ? `
점심시간 ${lunch}에는 예약을 받지 않아요.` : ""}`,
  closedDay: "휴무",
  bookingNudge: "원하시는 날짜를 말씀해 주시면(예: 내일, 토요일, 12월 20일) 빈 시간을 바로 보여 드릴게요.",
  leadThanks: "연락처 감사합니다. 필요하면 {staff}께서 직접 연락드릴게요.",
  fallback: '이렇게 물어보시면 바로 알려 드려요.\n· "모공이 고민이에요" (고민별 시술 추천)\n· "아쿠아필 몇 분 걸려요?" · "아픈가요?"\n· "오늘 / 내일 / 주말 / 이번 주 빈 시간"\n· "주차 되나요?" · "영업시간" · "예약 취소 방법"',
  error: "잠시 연결이 불안정해요. 다시 한 번 보내 주세요.",
  bookThis: "이 시간으로 예약",
  superlativeLabel: { CHEAPEST: "가장 저렴한 시술", PRICIEST: "가장 비싼 시술", SHORTEST: "시간이 가장 짧은 시술", LONGEST: "시간이 가장 오래 걸리는 시술" },
  superlativeLine: (label, items) => `${label}은 ${items}이에요.`,
  treatmentItem: (name, dur, price) => `${name}(${dur}분 · ${price})`,
  priceList: (store, lines) => `${store} 시술 가격표예요.
${lines}`,
  budgetList: (max, lines) => `${max} 이하 시술이에요.
${lines}`,
  budgetNone: (max, cheapest) => `${max} 이하 시술은 없어요. 가장 저렴한 시술은 ${cheapest}이에요.`,
  rangeHeader: (from, to, basis) => `${from} ~ ${to} 예약 가능한 시간이에요 (${basis} 기준).`,
  basisTreatment: (name, dur) => `${name} ${dur}분`,
  basisDefault: (dur) => `${dur}분 시술`,
  dayLine: (label, times, more) => `· ${label}: ${times}${more ? ` 외 ${more}개` : ""}`,
  dayClosed: (label, why) => `· ${label}: ${why}`,
  dayFullWord: "마감",
  dayTempClosedWord: "임시휴무",
  dayHolidayWord: "공휴일 휴무",
  rangeNone: "이 기간에는 빈 시간이 없어요. 매장으로 전화 주시면 확인해 드릴게요.",
  pickForButtons: "시술을 고르시면 바로 예약할 수 있는 시간 버튼을 보여 드려요.",
  dateSummary: (label, basis, times, more) => `${label}에는 ${times}${more ? ` 외 ${more}개` : ""} 시간이 비어 있어요 (${basis} 기준).`,
  dateClosed: (label, why) => `${label}은 쉬는 날(${why})이라 예약을 받지 않아요.`,
  dateFull: (label) => `${label}은 예약이 모두 찼어요.`,
  outsideWindow: (days) => `온라인 예약은 오늘부터 ${days}일 안의 날짜만 받을 수 있어요.`,
  // ── 확장 의도 (가격은 예약 확정 직전 화면에서만 보여 줌) ──
  pricePolicy: "가격은 시술을 고르시면 예약 마지막 단계([예약 확정하기] 바로 위)에서 '최종 결제(방문 결제) 예정 금액'으로 투명하게 보여 드려요. 아래에서 시술을 골라 보세요.",
  priceHidden: "(금액은 예약 확정 직전 화면에서 안내)",
  priceGuide: (name, dur, desc) => `${name}은(는) 약 ${dur}분 걸려요.${desc ? ` ${desc}` : ""}
정확한 금액은 이 시술로 시간을 고르시면 예약 확정 직전 화면에서 바로 확인하실 수 있어요.`,
  treatmentList: (store, lines) => `${store}에서 받을 수 있는 시술이에요.
${lines}

아래 버튼을 누르면 그 시술의 빈 시간을 바로 보여 드려요.`,
  recommend: (label, lines) => `${label} 고민이시라면 이런 시술을 많이 받으세요.
${lines}
정확한 시술은 {visit} 시 {staff}과 상담해 결정해요.`,
  recommendNone: (label) => `${label} 고민에 딱 맞는 시술이 목록에 따로 없어요. {visit}하셔서 {staff}과 상담해 보시는 걸 권해 드려요.`,
  recommendAsk: "어떤 고민이 있으신가요? 부위나 고민을 말씀해 주시면 맞는 시술을 골라 드릴게요.\n예: 모공, 기미·잡티, 주름, 탄력·리프팅, 여드름, 건조함, 사각턱",
  duration: (name, dur, desc) => `${name}은(는) 약 ${dur}분 걸려요.${desc ? ` ${desc}` : ""}`,
  durationList: (lines) => `시술별 소요시간이에요. (상담·준비 시간에 따라 조금 달라질 수 있어요)
${lines}`,
  pain: (name) => `${name ? `${name}의 ` : ""}통증은 사람마다 느끼는 정도가 달라요. 불편함을 줄이는 방법(마취 크림 등)은 {visit} 시 {staff}과 상담해 정해요.`,
  aftercareList: (lines) => `시술별 시술 후 주의사항이에요.
${lines}`,
  aftercareAsk: "어떤 시술의 주의사항이 궁금하세요? 시술명을 말씀해 주시면 자세히 알려 드릴게요.",
  location: (store, address, parking, phone) => [
    address ? `${store} 주소: ${address}` : `${store}의 정확한 위치는 예약 확정 알림톡으로 안내해 드려요.`,
    parking ? `주차: ${parking}` : "주차 가능 여부는 매장에 확인해 주세요.",
    phone ? `길 안내·주차 문의: ${phone}` : null
  ].filter(Boolean).join("\n"),
  manageHow: (hours, phone) => `예약 변경·취소는 방문 ${hours}시간 전까지 직접 하실 수 있어요.
· 예약 확정 때 받은 알림톡(또는 완료 화면)의 [예약 관리하기] 링크를 누르세요.
· 거기서 [날짜·시간 변경] 또는 [예약 취소]를 누르면 끝이에요.
방문 ${hours}시간 이내라면 매장${phone ? `(${phone})` : ""}으로 전화 주세요.`
};
const en = {
  fab: "24/7 Help",
  title: "AI assistant",
  subtitle: "Prices, durations and open times, instantly",
  placeholder: "Type your question",
  send: "Send",
  close: "Close",
  greeting: (store) => `Hi, this is the ${store} AI assistant 😊
Ask me about prices, durations and available times — 24/7.`,
  quick: ["Show the treatment list", "Open times today", "Hours & parking", "Change or cancel booking"],
  typing: "Preparing an answer…",
  pausedBanner: "🚨 Urgent review by {staff} — AI replies are paused and this was passed on. They will contact you soon.",
  disclaimer: "AI answers are for reference only and are not a diagnosis.",
  medicalGuard: "Sorry, this chat is only for treatment bookings and {place} information, so we do not answer questions about prescriptions or medical advice. Please ask about our treatment list, durations, available times or visiting {place} and we will help you right away.",
  complaintHandoff: (store) => `We're very sorry for the trouble. The AI will not answer this — it has been passed directly to ${store}. They will contact you personally. Leaving your phone number helps us reach you faster.`,
  pausedReply: "Your message has also been passed to {staff}. They will contact you soon.",
  askTreatment: "Which treatment are you interested in? Pick one below and I'll show the open times.",
  slotsIntro: (name, date) => `Open times for ${name} on ${date}. Tap one to book.`,
  slotsMoved: (asked, date) => `${asked} is fully booked, so here is the earliest day: ${date}.`,
  noSlots: "No open times in the next 2 weeks. Please call {place}.",
  price: (name, dur, price, desc) => `${name} takes about ${dur} min and costs ${price}. ${desc}`.trim(),
  priceOnConsult: "price on consultation",
  won: (n) => `₩${n.toLocaleString("en-US")}`,
  wonFrom: (n) => `from ₩${n.toLocaleString("en-US")}`,
  caution: (name, c) => `After ${name}: ${c}`,
  noCaution: (name) => `There are no special precautions listed for ${name}. Aftercare is explained after the treatment.`,
  topPrices: (store, list) => `Popular treatments at ${store}:
${list}
Tell me a treatment name for details.`,
  hours: (lines, lunch) => `Opening hours:
${lines}${lunch ? `
No bookings during lunch (${lunch}).` : ""}`,
  closedDay: "Closed",
  bookingNudge: "Tell me a date (e.g. tomorrow, Saturday, Dec 20) and I'll show open times.",
  leadThanks: "Thank you for your contact. {staff} will reach out if needed.",
  fallback: 'Try asking me:\n· "I worry about pores" (recommendations)\n· "How long is aqua peel?" · "Does it hurt?"\n· "open times today / tomorrow / this weekend / this week"\n· "parking?" · "opening hours" · "how to cancel"',
  error: "Connection is unstable. Please send again.",
  bookThis: "Book this time",
  superlativeLabel: { CHEAPEST: "The cheapest treatment", PRICIEST: "The most expensive treatment", SHORTEST: "The shortest treatment", LONGEST: "The longest treatment" },
  superlativeLine: (label, items) => `${label} is ${items}.`,
  treatmentItem: (name, dur, price) => `${name} (${dur} min · ${price})`,
  priceList: (store, lines) => `Price list at ${store}:
${lines}`,
  budgetList: (max, lines) => `Treatments up to ${max}:
${lines}`,
  budgetNone: (max, cheapest) => `Nothing is under ${max}. The cheapest is ${cheapest}.`,
  rangeHeader: (from, to, basis) => `Open times ${from} – ${to} (based on ${basis}):`,
  basisTreatment: (name, dur) => `${name}, ${dur} min`,
  basisDefault: (dur) => `a ${dur}-min treatment`,
  dayLine: (label, times, more) => `· ${label}: ${times}${more ? ` +${more} more` : ""}`,
  dayClosed: (label, why) => `· ${label}: ${why}`,
  dayFullWord: "fully booked",
  dayTempClosedWord: "closed",
  dayHolidayWord: "public holiday",
  rangeNone: "No open times in this period. Please call {place}.",
  pickForButtons: "Pick a treatment and I'll show bookable time buttons.",
  dateSummary: (label, basis, times, more) => `${label}: open at ${times}${more ? ` (+${more} more)` : ""} (based on ${basis}).`,
  dateClosed: (label, why) => `${label} is ${why}, so no bookings that day.`,
  dateFull: (label) => `${label} is fully booked.`,
  outsideWindow: (days) => `Online booking is open for the next ${days} days only.`,
  pricePolicy: "Prices are shown clearly as the 'estimated total' right above [Confirm booking] in the last step. Pick a treatment below to see it.",
  priceHidden: "(amount shown right before confirming)",
  priceGuide: (name, dur, desc) => `${name} takes about ${dur} min.${desc ? ` ${desc}` : ""}
Pick a time for it and you'll see the exact amount right before confirming.`,
  treatmentList: (store, lines) => `Treatments at ${store}:
${lines}

Tap a button below to see open times.`,
  recommend: (label, lines) => `For ${label}, people often choose:
${lines}
The final choice is made with {staff} at your visit.`,
  recommendNone: (label) => `There is no specific treatment listed for ${label}. We recommend a consultation with {staff}.`,
  recommendAsk: "What would you like to improve? Tell me the area or concern (e.g. pores, spots, wrinkles, lifting, acne, dryness).",
  duration: (name, dur, desc) => `${name} takes about ${dur} min.${desc ? ` ${desc}` : ""}`,
  durationList: (lines) => `Treatment durations (may vary slightly):
${lines}`,
  pain: (name) => `How much ${name ?? "a treatment"} hurts varies from person to person. Ways to reduce discomfort (e.g. numbing cream) are decided with {staff} at your visit.`,
  aftercareList: (lines) => `Aftercare by treatment:
${lines}`,
  aftercareAsk: "Which treatment's aftercare would you like to know? Tell me the name.",
  location: (store, address, parking, phone) => [
    address ? `${store} address: ${address}` : `The exact location of ${store} is sent with your booking confirmation.`,
    parking ? `Parking: ${parking}` : "Please check parking with {place}.",
    phone ? `Directions & parking: ${phone}` : null
  ].filter(Boolean).join("\n"),
  manageHow: (hours, phone) => `You can change or cancel up to ${hours} hours before your visit.
· Open the [Manage booking] link from your confirmation message (or the done screen).
· Tap [Change date/time] or [Cancel].
Within ${hours} hours, please call {place}${phone ? ` (${phone})` : ""}.`
};
const ja = {
  fab: "24時間 お問い合わせ",
  title: "AI相談",
  subtitle: "施術・料金・空き時間をすぐにご案内",
  placeholder: "ご質問を入力してください",
  send: "送信",
  close: "閉じる",
  greeting: (store) => `こんにちは、${store}のAI相談です😊
料金・所要時間・空き時間を24時間ご案内します。`,
  quick: ["施術メニューを教えて", "今日の空き時間", "営業時間と駐車場", "予約の変更・キャンセル方法"],
  typing: "回答を準備しています…",
  pausedBanner: "🚨 {staff}の緊急確認が必要です — AIの回答を停止し、{staff}へ直接お伝えしました。まもなくご連絡します。",
  disclaimer: "AI相談は参考情報であり、診断・処方の代わりにはなりません。",
  medicalGuard: "申し訳ございませんが、こちらは施術のご予約・店舗のご利用案内専用のチャットのため、お薬の処方や医学的なご相談にはお答えしておりません。施術メニュー、所要時間、予約可能な日程など店舗のご利用についてご質問いただければ、すぐにご案内いたします。",
  complaintHandoff: (store) => `ご不便をおかけし大変申し訳ございません。この内容はAIではお答えせず、${store}の{staff}へ直接お伝えしました。確認後にご連絡いたします。お電話番号を残していただくとより早く対応できます。`,
  pausedReply: "いただいた内容も{staff}へお伝えしました。確認後すぐにご連絡します。",
  askTreatment: "ご希望の施術はどれですか？下から選ぶと空き時間をすぐ表示します。",
  slotsIntro: (name, date) => `${name}・${date}の空き時間です。タップするとそのまま予約できます。`,
  slotsMoved: (asked, date) => `${asked}は満席のため、最短の${date}の時間を表示します。`,
  noSlots: "2週間以内に空きがありません。お電話でお問い合わせください。",
  price: (name, dur, price, desc) => `${name}は約${dur}分、料金は${price}です。${desc}`.trim(),
  priceOnConsult: "カウンセリング後にご案内",
  won: (n) => `${n.toLocaleString("ja-JP")}ウォン`,
  wonFrom: (n) => `${n.toLocaleString("ja-JP")}ウォン〜`,
  caution: (name, c) => `${name}の後は：${c}`,
  noCaution: (name) => `${name}には特別な注意事項は登録されていません。施術後にケア方法をご案内します。`,
  topPrices: (store, list) => `${store}の人気施術です。
${list}
施術名を教えていただければ詳しくご案内します。`,
  hours: (lines, lunch) => `営業時間です。
${lines}${lunch ? `
昼休み（${lunch}）は予約を受け付けていません。` : ""}`,
  closedDay: "休診",
  bookingNudge: "ご希望の日付（例：明日、土曜日、12月20日）を教えていただければ空き時間を表示します。",
  leadThanks: "ご連絡先ありがとうございます。必要に応じて{staff}からご連絡します。",
  fallback: "こんな質問にすぐお答えします。\n・「毛穴が気になります」（おすすめ施術）\n・「何分かかりますか？」・「痛いですか？」\n・「今日／明日／週末／今週の空き時間」\n・「駐車場は？」・「営業時間」・「キャンセル方法」",
  error: "接続が不安定です。もう一度送信してください。",
  bookThis: "この時間で予約",
  superlativeLabel: { CHEAPEST: "一番安い施術", PRICIEST: "一番高い施術", SHORTEST: "一番短い施術", LONGEST: "一番時間がかかる施術" },
  superlativeLine: (label, items) => `${label}は${items}です。`,
  treatmentItem: (name, dur, price) => `${name}（${dur}分・${price}）`,
  priceList: (store, lines) => `${store}の料金表です。
${lines}`,
  budgetList: (max, lines) => `${max}以下の施術です。
${lines}`,
  budgetNone: (max, cheapest) => `${max}以下の施術はありません。一番安いのは${cheapest}です。`,
  rangeHeader: (from, to, basis) => `${from}〜${to}の空き時間です（${basis}基準）。`,
  basisTreatment: (name, dur) => `${name} ${dur}分`,
  basisDefault: (dur) => `${dur}分の施術`,
  dayLine: (label, times, more) => `・${label}：${times}${more ? ` ほか${more}枠` : ""}`,
  dayClosed: (label, why) => `・${label}：${why}`,
  dayFullWord: "満席",
  dayTempClosedWord: "臨時休診",
  dayHolidayWord: "祝日休診",
  rangeNone: "この期間は空きがありません。お電話でお問い合わせください。",
  pickForButtons: "施術を選ぶと、予約できる時間ボタンを表示します。",
  dateSummary: (label, basis, times, more) => `${label}は${times}${more ? ` ほか${more}枠` : ""}が空いています（${basis}基準）。`,
  dateClosed: (label, why) => `${label}は${why}のため予約を受け付けていません。`,
  dateFull: (label) => `${label}は満席です。`,
  outsideWindow: (days) => `オンライン予約は本日から${days}日以内のみ受け付けています。`,
  pricePolicy: "料金は施術を選ぶと、予約の最終ステップ（［予約を確定する］のすぐ上）に「お支払い予定金額」として表示されます。下から施術を選んでください。",
  priceHidden: "（金額は確定直前の画面でご案内）",
  priceGuide: (name, dur, desc) => `${name}は約${dur}分です。${desc}
この施術で時間を選ぶと、確定直前の画面で正確な金額をご確認いただけます。`,
  treatmentList: (store, lines) => `${store}の施術一覧です。
${lines}

下のボタンで空き時間を表示します。`,
  recommend: (label, lines) => `${label}のお悩みには、こちらの施術がよく選ばれています。
${lines}
最終的な施術はご{visit}時に{staff}と相談して決めます。`,
  recommendNone: (label) => `${label}に合う施術は一覧にありません。ご{visit}のうえ{staff}にご相談ください。`,
  recommendAsk: "どんなお悩みですか？部位やお悩み（例：毛穴、シミ、しわ、たるみ、ニキビ、乾燥）を教えてください。",
  duration: (name, dur, desc) => `${name}は約${dur}分です。${desc}`,
  durationList: (lines) => `施術ごとの所要時間です（多少前後します）。
${lines}`,
  pain: (name) => `${name ? `${name}の` : ""}痛みの感じ方には個人差があります。痛みを和らげる方法（麻酔クリームなど）はご{visit}時に{staff}と相談して決めます。`,
  aftercareList: (lines) => `施術後の注意事項です。
${lines}`,
  aftercareAsk: "どの施術の注意事項が知りたいですか？施術名を教えてください。",
  location: (store, address, parking, phone) => [
    address ? `${store}の住所：${address}` : `${store}の場所は予約確定のお知らせでご案内します。`,
    parking ? `駐車場：${parking}` : "駐車場の有無は店舗にご確認ください。",
    phone ? `道案内・駐車のお問い合わせ：${phone}` : null
  ].filter(Boolean).join("\n"),
  manageHow: (hours, phone) => `予約の変更・キャンセルはご{visit}${hours}時間前までご自身でできます。
・予約確定時のお知らせ（または完了画面）の［予約を管理］リンクを開きます。
・［日時の変更］または［予約キャンセル］を押してください。
${hours}時間以内の場合はお電話${phone ? `（${phone}）` : ""}でご連絡ください。`
};
const zh = {
  fab: "24小时咨询",
  title: "AI咨询",
  subtitle: "项目、价格、可预约时间即时解答",
  placeholder: "请输入您的问题",
  send: "发送",
  close: "关闭",
  greeting: (store) => `您好，这里是${store}的AI咨询😊
24小时为您解答价格、所需时间和可预约时间。`,
  quick: ["告诉我项目列表", "今天可预约的时间", "营业时间与停车", "改约·取消方法"],
  typing: "正在准备回答…",
  pausedBanner: "🚨 需要{staff}紧急确认 — AI已暂停回复并直接转交{staff}，我们会尽快与您联系。",
  disclaimer: "AI咨询仅供参考，不能替代诊断或处方。",
  medicalGuard: "抱歉，这里是项目预约和门店使用咨询专用聊天窗口，不回答有关药物处方或医学咨询的问题，请勿咨询此类内容。如有项目列表、所需时间、可预约时间等门店使用方面的问题，我们会尽快为您解答。",
  complaintHandoff: (store) => `非常抱歉给您带来不便。此内容AI不作回复，已直接转交${store}{staff}，确认后会亲自联系您。留下手机号码可以更快为您处理。`,
  pausedReply: "您留下的内容也已一并转交{staff}，确认后会尽快联系您。",
  askTreatment: "您想做哪个项目？在下方选择后，马上为您显示可预约时间。",
  slotsIntro: (name, date) => `${name} · ${date} 可预约的时间。点击即可直接预约。`,
  slotsMoved: (asked, date) => `${asked}已约满，为您显示最早的 ${date}。`,
  noSlots: "两周内没有空余时间，请致电门店咨询。",
  price: (name, dur, price, desc) => `${name}约需${dur}分钟，价格为${price}。${desc}`.trim(),
  priceOnConsult: "咨询后告知",
  won: (n) => `${n.toLocaleString("zh-CN")}韩元`,
  wonFrom: (n) => `${n.toLocaleString("zh-CN")}韩元起`,
  caution: (name, c) => `${name}后：${c}`,
  noCaution: (name) => `${name}没有登记特别的注意事项，术后会为您说明护理方法。`,
  topPrices: (store, list) => `${store}的热门项目：
${list}
告诉我项目名称，我为您详细介绍。`,
  hours: (lines, lunch) => `营业时间：
${lines}${lunch ? `
午休时间（${lunch}）不接受预约。` : ""}`,
  closedDay: "休息",
  bookingNudge: "告诉我您想要的日期（例：明天、周六、12月20日），马上为您显示空余时间。",
  leadThanks: "感谢留下联系方式，如有需要{staff}会直接联系您。",
  fallback: "您可以这样问我：\n· “毛孔是我的困扰”（推荐项目）\n· “需要多长时间？” · “会疼吗？”\n· “今天 / 明天 / 周末 / 这周有空的时间”\n· “可以停车吗？” · “营业时间” · “怎么取消预约”",
  error: "连接不稳定，请再发送一次。",
  bookThis: "预约这个时间",
  superlativeLabel: { CHEAPEST: "最便宜的项目", PRICIEST: "最贵的项目", SHORTEST: "时间最短的项目", LONGEST: "时间最长的项目" },
  superlativeLine: (label, items) => `${label}是${items}。`,
  treatmentItem: (name, dur, price) => `${name}（${dur}分钟 · ${price}）`,
  priceList: (store, lines) => `${store}价目表：
${lines}`,
  budgetList: (max, lines) => `${max}以内的项目：
${lines}`,
  budgetNone: (max, cheapest) => `没有${max}以内的项目，最便宜的是${cheapest}。`,
  rangeHeader: (from, to, basis) => `${from} ~ ${to} 可预约时间（按${basis}计算）：`,
  basisTreatment: (name, dur) => `${name} ${dur}分钟`,
  basisDefault: (dur) => `${dur}分钟项目`,
  dayLine: (label, times, more) => `· ${label}：${times}${more ? ` 等另外${more}个` : ""}`,
  dayClosed: (label, why) => `· ${label}：${why}`,
  dayFullWord: "已约满",
  dayTempClosedWord: "临时休息",
  dayHolidayWord: "公休日休息",
  rangeNone: "这段时间没有空余时间，请致电门店咨询。",
  pickForButtons: "选择项目后，会显示可直接预约的时间按钮。",
  dateSummary: (label, basis, times, more) => `${label}有空的时间：${times}${more ? ` 等另外${more}个` : ""}（按${basis}计算）。`,
  dateClosed: (label, why) => `${label}${why}，不接受预约。`,
  dateFull: (label) => `${label}已约满。`,
  outsideWindow: (days) => `在线预约仅限今天起${days}天内。`,
  pricePolicy: "选择项目后，价格会在预约最后一步（[确认预约]按钮正上方）以“最终应付金额”清楚显示。请在下方选择项目。",
  priceHidden: "（金额在确认预约前的页面显示）",
  priceGuide: (name, dur, desc) => `${name}约需${dur}分钟。${desc}
选择该项目的时间后，确认前的页面会显示准确金额。`,
  treatmentList: (store, lines) => `${store}的项目：
${lines}

点击下方按钮即可查看空余时间。`,
  recommend: (label, lines) => `有${label}困扰的顾客常选择这些项目：
${lines}
具体项目会在{visit}时与{staff}商量决定。`,
  recommendNone: (label) => `列表中没有专门针对${label}的项目，建议{visit}与{staff}面诊。`,
  recommendAsk: "您有什么困扰？告诉我部位或问题（例：毛孔、色斑、皱纹、松弛、痘痘、干燥），我为您推荐。",
  duration: (name, dur, desc) => `${name}约需${dur}分钟。${desc}`,
  durationList: (lines) => `各项目所需时间（会略有不同）：
${lines}`,
  pain: (name) => `${name ? `${name}的` : ""}疼痛感因人而异。减轻不适的方法（如麻醉膏）会在{visit}时与{staff}商量决定。`,
  aftercareList: (lines) => `各项目术后注意事项：
${lines}`,
  aftercareAsk: "想了解哪个项目的注意事项？请告诉我项目名称。",
  location: (store, address, parking, phone) => [
    address ? `${store}地址：${address}` : `${store}的具体位置会在预约确认通知中告知。`,
    parking ? `停车：${parking}` : "能否停车请向门店确认。",
    phone ? `路线·停车咨询：${phone}` : null
  ].filter(Boolean).join("\n"),
  manageHow: (hours, phone) => `到店前${hours}小时为止可以自行改约或取消。
· 打开预约确认通知（或完成页面）里的[管理预约]链接。
· 点击[更改日期·时间]或[取消预约]即可。
${hours}小时以内请致电门店${phone ? `（${phone}）` : ""}。`
};
const CHAT_DICT = { ko, en, ja, zh };
export {
  CHAT_DICT
};
