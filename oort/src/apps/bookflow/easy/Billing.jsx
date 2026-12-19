import { useState } from "react";
import Icon from "../../../shared/Icon.jsx";
import { useBookflow, paymentsOf, requestBankRenewal, demoConfirmDeposit, saveTaxInfo, cardOf, setAutoPay, notificationsOf } from "../data/db.js";
import { MONTHLY_FEE } from "../data/rules.js";
import { formatDateTime, formatDay, formatPhone, formatWon } from "../data/time.js";
import { BankAccount, CardForm, NOTI_KIND } from "../Billing.jsx";
import { Card, Field, Modal, Toggle, ddayText, report, ui, BLUE, GREEN, GRAY } from "./ui.jsx";
import { STATUS_LABEL } from "../data/rules.js";

// ④ 구독·결제 (쉬운 모드): 이용 기간 / 계좌이체 연장 / 세금계산서 정보 / 결제 내역
// 잠금(유예·만료) 상태에서도 이 화면은 항상 열려 있어요.

const PAY_STATUS = {
  PAID: { label: "결제 완료", color: GREEN, bg: "rgba(22,163,74,0.13)" },
  PENDING: { label: "입금 대기", color: BLUE, bg: "var(--accent-soft)" },
  FAILED: { label: "결제 실패", color: "var(--danger)", bg: "rgba(220,38,38,0.1)" },
  CANCELED: { label: "취소", color: GRAY, bg: "rgba(107,114,128,0.16)" },
  REFUNDED: { label: "환불", color: GRAY, bg: "rgba(107,114,128,0.16)" },
};

export default function Billing({ store, access, say }) {
  const { db, settings } = useBookflow();
  const [showCard, setShowCard] = useState(false);
  const [noti, setNoti] = useState(null);
  const card = cardOf(db, store.id);
  const autoPay = store.billing_method === "TOSS_BILLING" && !!card;
  const notis = notificationsOf(db, store.id);
  const payments = paymentsOf(db, store.id);
  const pending = payments.find((p) => p.status === "PENDING") ?? null;

  return (
    <div style={ui.page}>
      <h1 style={ui.h1}>구독·결제</h1>

      <section style={s.hero}>
        <div style={{ flex: "1 1 240px" }}>
          <span style={s.heroBadge}>{STATUS_LABEL[access.status]}</span>
          <p style={s.heroLabel}>이용 만료일</p>
          <p style={s.heroDate}>{formatDay(access.expires_at)}</p>
          <p style={s.heroSub}>
            {ddayText(access)} · {autoPay ? "만료일에 카드로 자동결제" : "계좌이체로 연장"}
            {access.status === "GRACE_PERIOD" && ` · 손님 예약창은 ${formatDay(access.grace_until)}까지 열려 있어요`}
          </p>
        </div>
        <div style={s.heroBoxes}>
          <div style={s.heroBox}><span style={s.heroBoxLabel}>월 이용료</span><b>{formatWon(MONTHLY_FEE)}</b></div>
          <div style={s.heroBox}><span style={s.heroBoxLabel}>알림톡 잔여</span><b>{store.alimtalk_credits.toLocaleString("ko-KR")}건</b></div>
        </div>
      </section>

      <Card icon="card" title="카드 자동결제 (모의 결제)" desc="카드를 등록하면 바로 30일이 연장되고, 이후 만료일마다 자동으로 결제돼요. 지금은 모의 결제라 실제로 돈이 빠져나가지 않아요.">
        {card ? (
          <div style={s.cardLine}>
            <span style={{ flex: 1, minWidth: 0 }}>
              <b style={{ display: "block", fontSize: 15 }}>{card.card_company} {card.card_number_masked}</b>
              <span style={ui.sub}>{autoPay ? "자동결제가 켜져 있어요." : "자동결제가 꺼져 있어요. 계좌이체로 연장해 주세요."}</span>
            </span>
            <Toggle on={autoPay} label="카드 자동결제" onChange={(v) => report(setAutoPay(v), say, v ? "만료일마다 카드로 자동결제해요." : "자동결제를 껐어요.")} />
            <button style={ui.ghost} onClick={() => setShowCard(true)}>카드 변경</button>
          </div>
        ) : (
          <button style={ui.primary} onClick={() => setShowCard(true)}><Icon name="card" size={17} /> 카드 등록하고 30일 연장</button>
        )}
      </Card>

      <div style={ui.grid2}>
        <Card icon="swap" title="계좌이체로 30일 연장" desc="신청 후 입금하면 운영팀이 확인하는 즉시 30일 연장돼요. (VAT 별도)">
          <div style={s.account}><BankAccount first settings={settings} say={say} /></div>
          {pending ? <PendingDeposit payment={pending} say={say} /> : <RenewalForm store={store} say={say} />}
        </Card>
        <Card icon="note" title="세금계산서 정보" desc="입력한 정보로 매달 세금계산서를 발행해 드려요.">
          <TaxForm key={store.id} store={store} say={say} />
        </Card>
      </div>

      <Card icon="check" title="결제 내역">
        {payments.length === 0 ? (
          <p style={ui.sub}>아직 결제 내역이 없어요.</p>
        ) : (
          <ul style={s.payments}>
            {payments.slice(0, 12).map((p) => {
              const st = PAY_STATUS[p.status];
              return (
                <li key={p.id} style={s.payment}>
                  <div style={{ minWidth: 0 }}>
                    <b style={{ fontSize: 14.5 }}>{formatWon(p.amount)}</b>
                    <p style={s.payMeta}>
                      {p.method === "TOSS_BILLING" ? "카드" : "계좌이체"} · {formatDay(p.paid_at ?? p.created_at)}
                      {p.period_end ? ` · ~${formatDay(p.period_end)}` : ""}
                      {p.depositor_name ? ` · 입금자 ${p.depositor_name}` : ""}
                    </p>
                  </div>
                  <span style={{ ...ui.badge, color: st.color, background: st.bg }}>{st.label}</span>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Card icon="bell" title="알림톡 발송 기록" desc="손님에게 나간 알림톡이에요. 지금은 실제로 보내지 않고 기록만 남겨요. [내용 보기]를 누르면 보낸 문구가 보여요.">
        {notis.length === 0 ? (
          <p style={ui.sub}>아직 보낸 알림톡이 없어요.</p>
        ) : (
          <ul style={s.payments}>
            {notis.slice(0, 20).map((n) => (
              <li key={n.id} style={s.payment}>
                <div style={{ minWidth: 0 }}>
                  <b style={{ fontSize: 14.5 }}>{NOTI_KIND[n.kind] ?? n.kind}</b>
                  <p style={s.payMeta}>{formatPhone(n.to_phone) || "번호 없음"} · {formatDateTime(n.created_at)} · {n.status === "SENT" ? "발송" : "건너뜀"}</p>
                </div>
                <button style={ui.ghost} onClick={() => setNoti(n)}>내용 보기</button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      {showCard && <CardForm card={card} say={say} onClose={() => setShowCard(false)} />}
      {noti && (
        <Modal title={NOTI_KIND[noti.kind] ?? noti.kind} desc={`${formatPhone(noti.to_phone) || "번호 없음"} · ${formatDateTime(noti.created_at)}`} onClose={() => setNoti(null)} width={400}>
          <p style={s.talk}>{noti.content}</p>
        </Modal>
      )}
    </div>
  );
}

// 연장 신청서
function RenewalForm({ store, say }) {
  const [f, setF] = useState({ depositor_name: store.tax_company_name ?? store.name, business_reg_no: store.tax_business_reg_no ?? "", tax_invoice_email: store.tax_invoice_email ?? "" });
  const [error, setError] = useState(null);
  const ch = (k) => (e) => setF({ ...f, [k]: e.target.value });

  function submit(e) {
    e.preventDefault();
    const res = requestBankRenewal(f);
    if (!res.ok) return setError(res.error);
    say("연장 신청을 접수했어요. 입금하시면 확인 후 바로 연장돼요.");
  }

  return (
    <form style={s.col} onSubmit={submit}>
      <div style={s.amount}>
        <span>입금하실 금액</span>
        <b style={{ fontSize: 18 }}>{formatWon(MONTHLY_FEE)}</b>
      </div>
      <Field label="입금자명"><input style={ui.input} value={f.depositor_name} onChange={ch("depositor_name")} /></Field>
      <Field label="사업자등록번호 (선택)"><input style={ui.input} value={f.business_reg_no} onChange={ch("business_reg_no")} placeholder="숫자 10자리" inputMode="numeric" /></Field>
      <Field label="세금계산서 이메일 (선택)"><input style={ui.input} value={f.tax_invoice_email} onChange={ch("tax_invoice_email")} placeholder="tax@example.com" /></Field>
      {error && <p role="alert" style={ui.err}>{error}</p>}
      <button type="submit" style={ui.primary}>30일 연장 신청</button>
    </form>
  );
}

// 입금 확인을 기다리는 중
function PendingDeposit({ payment, say }) {
  return (
    <div style={s.col}>
      <div style={s.pendingBox}>
        <b style={{ display: "flex", alignItems: "center", gap: 6 }}><Icon name="clock" size={17} /> 입금 확인을 기다리고 있어요</b>
        <span>{formatWon(payment.amount)} · 입금자 {payment.depositor_name ?? "-"} · {formatDay(payment.created_at)} 신청</span>
      </div>
      <div style={s.demoBox}>
        <p style={{ margin: 0, fontSize: 12.5, lineHeight: 1.55 }}>
          <b>임시데이터 전용</b> · 실제로는 운영팀이 입금을 확인해요. 테스트할 때는 아래 버튼으로 확인된 것처럼 넘어갈 수 있어요.
        </p>
        <button style={ui.ghost} onClick={() => report(demoConfirmDeposit(), say, "입금 확인 처리했어요. 30일 연장됐어요.")}>(테스트) 입금 확인된 것으로 처리</button>
      </div>
    </div>
  );
}

function TaxForm({ store, say }) {
  const [f, setF] = useState({ company_name: store.tax_company_name ?? "", business_reg_no: store.tax_business_reg_no ?? "", invoice_email: store.tax_invoice_email ?? "" });
  const [error, setError] = useState(null);
  const ch = (k) => (e) => setF({ ...f, [k]: e.target.value });

  function submit(e) {
    e.preventDefault();
    const res = saveTaxInfo(f);
    if (!res.ok) return setError(res.error);
    setError(null);
    say("세금계산서 정보를 저장했어요.");
  }

  return (
    <form style={s.col} onSubmit={submit}>
      <Field label="상호 (법인명)"><input style={ui.input} value={f.company_name} onChange={ch("company_name")} placeholder={store.name} /></Field>
      <Field label="사업자등록번호"><input style={ui.input} value={f.business_reg_no} onChange={ch("business_reg_no")} placeholder="숫자 10자리" inputMode="numeric" /></Field>
      <Field label="세금계산서 받을 이메일"><input style={ui.input} value={f.invoice_email} onChange={ch("invoice_email")} placeholder="tax@example.com" /></Field>
      {error && <p role="alert" style={ui.err}>{error}</p>}
      <button type="submit" style={{ ...ui.ghost, height: 42, color: "var(--accent)" }}>정보 저장</button>
    </form>
  );
}

const s = {
  heroBadge: { display: "inline-flex", padding: "3px 10px", borderRadius: 999, background: "rgba(255,255,255,0.16)", fontSize: 12.5, fontWeight: 650 },
  cardLine: { display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" },
  account: { marginBottom: 12, borderRadius: 12, background: "var(--side)", overflow: "hidden" },
  talk: { margin: 0, padding: "12px 14px", borderRadius: 16, borderBottomLeftRadius: 6, background: "#fee500", color: "#191600", fontSize: 13.5, lineHeight: 1.6, whiteSpace: "pre-wrap", userSelect: "text" },
  col: { display: "flex", flexDirection: "column", gap: 10 },
  hero: { display: "flex", alignItems: "center", gap: 16, flexWrap: "wrap", padding: 20, borderRadius: 20, background: "linear-gradient(145deg, #312e81, #4f46e5)", color: "#fff" },
  heroLabel: { margin: "10px 0 0", fontSize: 12.5, opacity: 0.7 },
  heroDate: { margin: "2px 0 0", fontSize: 26, fontWeight: 800, letterSpacing: -0.5 },
  heroSub: { margin: "4px 0 0", fontSize: 13, opacity: 0.75 },
  heroBoxes: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, flex: "0 1 260px" },
  heroBox: { display: "flex", flexDirection: "column", alignItems: "center", gap: 3, padding: 12, borderRadius: 14, background: "rgba(255,255,255,0.12)", fontSize: 15 },
  heroBoxLabel: { fontSize: 12, opacity: 0.65 },

  amount: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", borderRadius: 12, background: "var(--accent-soft)", fontSize: 13.5 },
  pendingBox: { display: "flex", flexDirection: "column", gap: 4, padding: 14, borderRadius: 14, background: "var(--accent-soft)", fontSize: 13.5, lineHeight: 1.5 },
  demoBox: { display: "flex", flexDirection: "column", gap: 8, padding: 12, borderRadius: 14, border: "1px dashed var(--line)" },

  payments: { margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column" },
  payment: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, padding: "10px 0", borderTop: "1px solid var(--line)" },
  payMeta: { margin: "2px 0 0", fontSize: 12.5, color: "var(--sub)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
};
