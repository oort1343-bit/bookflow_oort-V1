// 🌱 임시데이터 (테스트용 샘플)
// BookFlow v4 웹사이트의 테스트 모드(src/lib/data/mock-seed.ts)와 같은 매장·계정·예약이에요.
// 구독 상태별 화면을 바로 볼 수 있게, 만든 시각을 기준으로 날짜를 정해요.
import { TREATMENT_PRESETS } from "./presets.js";
import { graceUntil } from "./rules.js";
import { addDays, localDate, zonedToUtc } from "./time.js";

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

// 테스트 계정 (v4 웹사이트 /admin/login 의 데모 계정과 같아요)
export const DEMO_EMAIL = "owner@bookflow.test";
export const DEMO_PASSWORD = "bookflow1234";

export const DEFAULT_HOURS = {
  mon: { open: "10:00", close: "20:00" },
  tue: { open: "10:00", close: "20:00" },
  wed: { open: "10:00", close: "20:00" },
  thu: { open: "10:00", close: "20:00" },
  fri: { open: "10:00", close: "20:00" },
  sat: { open: "10:00", close: "16:00" },
  sun: null,
};

const SPECS = [
  { code: "demo-active", name: "서울바른피부과", industry: "DERMATOLOGY", status: "ACTIVE", expiresIn: 28 * DAY },
  { code: "demo-trial", name: "청담글로우에스테틱", industry: "AESTHETIC", status: "TRIAL", expiresIn: 10 * DAY },
  { code: "demo-pending", name: "강남미소치과", industry: "DENTAL", status: "PENDING_PAYMENT", expiresIn: 3 * DAY },
  { code: "demo-grace", name: "한결한의원", industry: "KOREAN_MEDICINE", status: "ACTIVE", expiresIn: -6 * HOUR }, // 6시간 전 만료 → 유예 중
  { code: "demo-expired", name: "라인성형외과", industry: "PLASTIC_SURGERY", status: "ACTIVE", expiresIn: -3 * DAY }, // 3일 전 만료 → 전면 잠금
];

export function buildSeed(now = new Date()) {
  const t0 = now.getTime();
  const iso = (ms) => new Date(ms).toISOString();

  const stores = SPECS.map((s, i) => {
    const expires_at = iso(t0 + s.expiresIn);
    return {
      id: `store-${i + 1}`,
      store_code: s.code,
      name: s.name,
      industry: s.industry,
      subscription_status: s.status,
      expires_at,
      grace_until: graceUntil(expires_at),
      billing_method: "BANK_TRANSFER",
      alimtalk_credits: 1000,
      capacity: 2,
      business_hours: DEFAULT_HOURS,
      lunch_start: "13:00",
      lunch_end: "14:00",
      closed_dates: [],
      open_on_holidays: false,
      phone: "02-000-0000",
      tax_company_name: null,
      tax_business_reg_no: null,
      tax_invoice_email: null,
      created_at: iso(t0 - 40 * DAY),
    };
  });

  const treatments = stores.flatMap((store) =>
    TREATMENT_PRESETS[store.industry].map((t, ti) => ({
      id: `${store.id}-t${ti + 1}`,
      store_id: store.id,
      ...t,
      is_active: true,
      sort_order: ti,
    }))
  );

  const [active, , pending, grace] = stores;
  const pay = (n, p) => ({
    id: `pay-${n}`,
    method: "BANK_TRANSFER",
    period_end: null,
    depositor_name: null,
    business_reg_no: null,
    tax_invoice_email: null,
    paid_at: null,
    created_at: iso(t0),
    ...p,
  });
  const payments = [
    pay(1, { store_id: active.id, status: "PAID", amount: 30000, depositor_name: active.name, paid_at: iso(t0 - 32 * DAY), period_end: iso(t0 - 2 * DAY), created_at: iso(t0 - 33 * DAY) }),
    pay(2, { store_id: active.id, status: "PAID", amount: 30000, depositor_name: active.name, paid_at: iso(t0 - 2 * DAY), period_end: active.expires_at, created_at: iso(t0 - 3 * DAY) }),
    pay(3, { store_id: grace.id, status: "PAID", amount: 30000, depositor_name: grace.name, paid_at: iso(t0 - 30 * DAY), created_at: iso(t0 - 30 * DAY) }),
    pay(4, { store_id: pending.id, status: "PENDING", amount: 30000, depositor_name: pending.name, business_reg_no: "1234567890", tax_invoice_email: "tax@example.com", created_at: iso(t0 - 5 * HOUR) }),
  ];

  // 서울바른피부과(demo-active)에 넣는 샘플 예약·상담
  const today = localDate(now);
  const mine = treatments.filter((t) => t.store_id === active.id);
  let n = 0;
  const resv = (date, time, ti, name, phone, status) => {
    const t = mine[ti % mine.length];
    const start = zonedToUtc(date, time);
    const created = iso(Math.min(t0, start.getTime()) - 2 * DAY);
    n++;
    return {
      id: `resv-${n}`,
      store_id: active.id,
      treatment_id: t.id,
      customer_name: name,
      customer_phone: phone,
      starts_at: start.toISOString(),
      ends_at: iso(start.getTime() + t.duration_min * 60000),
      status,
      source: "ONLINE", // ONLINE = 손님이 예약창에서, DESK = 오르트에서 직접 등록
      alimtalk_agreed_at: created,
      completed_at: status === "COMPLETED" ? start.toISOString() : null,
      created_at: created,
      updated_at: created,
    };
  };
  const yesterday = addDays(today, -1);
  const tomorrow = addDays(today, 1);
  const reservations = [
    resv(yesterday, "11:00", 0, "박서연", "01020001001", "COMPLETED"),
    resv(yesterday, "15:00", 2, "최도윤", "01020001002", "NO_SHOW"),
    resv(today, "10:00", 0, "김민지", "01020001003", "CONFIRMED"),
    resv(today, "10:30", 3, "이서준", "01020001004", "CONFIRMED"),
    resv(today, "11:30", 1, "정하은", "01020001005", "CONFIRMED"),
    resv(today, "14:00", 4, "윤지호", "01020001006", "CONFIRMED"),
    resv(today, "16:30", 2, "한예린", "01020001007", "CONFIRMED"),
    resv(tomorrow, "12:00", 5, "오지우", "01020001008", "CONFIRMED"),
  ];

  const ago = (min) => iso(t0 - min * 60000);
  const lead = (i, l) => ({
    id: `lead-${i}`,
    store_id: active.id,
    session_id: `sample-session-${i}`,
    status: "OPEN", // OPEN 일반 / NEEDS_OWNER 긴급(원장님 확인 필요) / RESOLVED 처리 완료
    interested_treatment: null,
    lead_name: null,
    lead_phone: null,
    summary: null,
    locale: "ko",
    message_count: 4,
    escalated_at: null,
    last_message_at: ago(30),
    ...l,
  });
  const leads = [
    lead(1, { status: "NEEDS_OWNER", interested_treatment: mine[0].name, lead_name: "강수빈", lead_phone: "01020002001", summary: "지난주 시술 후 붉은기가 계속된다며 환불 문의", escalated_at: ago(12), last_message_at: ago(12), message_count: 3 }),
    lead(2, { interested_treatment: mine[1].name, lead_name: "임채원", lead_phone: "01020002002", summary: "가격·소요시간 문의 후 토요일 오전 가능 시간 확인", last_message_at: ago(55), message_count: 6 }),
    lead(3, { interested_treatment: mine[3].name, summary: "처음 방문인데 시술 전 주의사항 문의 (연락처 미입력)", last_message_at: ago(180), message_count: 2 }),
  ];
  const alerts = [
    { id: "alert-1", store_id: active.id, session_id: "sample-session-1", message: "지난주에 받은 시술 후에 붉은기가 안 빠져요. 환불 받을 수 있나요?", acknowledged_at: null, created_at: ago(12) },
  ];

  return { version: 1, seeded_at: now.toISOString(), stores, treatments, payments, reservations, leads, alerts };
}
