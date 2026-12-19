import { useState } from "react";
import { useBookflow, paymentsOf, requestBankRenewal, demoConfirmDeposit, saveTaxInfo, cardOf, registerCard, setAutoPay, notificationsOf } from "./data/db.js";
import { MONTHLY_FEE } from "./data/rules.js";
import { formatDateTime, formatDay, formatPhone, formatWon } from "./data/time.js";
import { Field, Group, Header, Modal, Row, StatusBadge, Summary, Toggle, ddayText, report, ui, AMBER, GREEN } from "./ui.jsx";

// ④ 구독·결제: 이용 기간 / 카드 자동결제(모의) / 계좌이체 연장 / 세금계산서 / 결제 내역 / 알림톡 발송 기록
// 잠금(유예·만료) 상태에서도 이 화면은 항상 열려 있어요.

const PAY_STATUS = { PAID: "결제 완료", PENDING: "입금 대기", FAILED: "결제 실패", CANCELED: "취소", REFUNDED: "환불" };
export const NOTI_KIND = {
  CONFIRMED: "예약 확정 안내",
  REMIND_D1: "방문 하루 전 리마인드",
  REMIND_2H: "방문 2시간 전 리마인드",
  AFTERCARE_D1: "사후관리 D+1",
  AFTERCARE_D3: "사후관리 D+3",
  AFTERCARE_D7: "사후관리 D+7",
};
const CARD_COMPANIES = ["신한", "삼성", "현대", "국민", "롯데", "우리", "하나", "BC", "농협"];

export default function Billing({ store, access, say }) {
  const { db, settings } = useBookflow();
  const [modal, setModal] = useState(null); // "card" | "bank" | "tax" | { noti }
  const [allNoti, setAllNoti] = useState(false);
  const payments = paymentsOf(db, store.id);
  const pending = payments.find((p) => p.status === "PENDING") ?? null;
  const card = cardOf(db, store.id);
  const autoPay = store.billing_method === "TOSS_BILLING" && !!card;
  const notis = notificationsOf(db, store.id);
  const close = () => setModal(null);

  return (
    <div style={ui.page}>
      <div style={ui.narrow}>
        <Header title="구독·결제" />

        <section className="bf-rise" style={s.hero}>
          <StatusBadge access={access} withDday={false} />
          <p style={s.heroDate}>{formatDay(access.expires_at)}</p>
          <p style={ui.sub}>
            {access.days_left >= 0 ? `만료까지 ${ddayText(access)}` : ddayText(access)}
            {autoPay ? " · 만료일에 카드로 자동결제" : ""}
            {access.status === "GRACE_PERIOD" ? ` · 손님 예약창은 ${formatDay(access.grace_until)}까지` : ""}
          </p>
        </section>

        <Summary
          items={[
            { label: "월 이용료 (VAT 별도)", value: formatWon(MONTHLY_FEE) },
            { label: "알림톡 잔여", value: `${store.alimtalk_credits.toLocaleString("ko-KR")}건` },
          ]}
        />

        <Group title="카드 자동결제" footer="모의 결제예요. 실제 카드사와 연결되지 않고 돈도 빠져나가지 않아요.">
          {card ? (
            <>
              <Row first label="자동결제" sub={`${card.card_company} ${card.card_number_masked}`} right={<Toggle on={autoPay} label="카드 자동결제" onChange={(v) => report(setAutoPay(v), say, v ? "만료일마다 카드로 자동결제해요." : "자동결제를 껐어요. 계좌이체로 연장해 주세요.")} />} />
              <Row label="카드 변경" onClick={() => setModal("card")} />
            </>
          ) : (
            <Row first label="카드 등록" sub="등록하면 바로 30일이 연장되고, 이후 자동으로 결제돼요." onClick={() => setModal("card")} />
          )}
        </Group>

        <Group title="계좌이체" footer={pending ? "입금하시면 운영팀이 확인하는 대로 30일 연장돼요." : null}>
          {pending ? (
            <>
              <Row first label="입금 확인 대기" sub={`입금자 ${pending.depositor_name ?? "-"} · ${formatDay(pending.created_at)} 신청`} value={formatWon(pending.amount)} />
              <BankAccount settings={settings} say={say} />
              <Row label="입금 확인된 것으로 처리" sub="임시데이터 전용 · 실제로는 운영팀이 확인해요" onClick={() => report(demoConfirmDeposit(), say, "입금 확인 처리했어요. 30일 연장됐어요.")} />
            </>
          ) : (
            <Row first label="계좌이체로 30일 연장" value={formatWon(MONTHLY_FEE)} onClick={() => setModal("bank")} />
          )}
        </Group>

        <Group title="세금계산서">
          <Row first label="발행 정보" value={store.tax_company_name ?? store.tax_invoice_email ?? "입력 안 함"} onClick={() => setModal("tax")} />
        </Group>

        <Group title="결제 내역">
          {payments.length === 0 ? (
            <p style={{ ...ui.sub, ...ui.pad }}>아직 결제 내역이 없어요.</p>
          ) : (
            payments.slice(0, 12).map((p, i) => (
              <Row
                key={p.id}
                first={i === 0}
                label={formatWon(p.amount)}
                sub={`${p.method === "TOSS_BILLING" ? "카드" : "계좌이체"} · ${formatDay(p.paid_at ?? p.created_at)}${p.period_end ? ` · ${formatDay(p.period_end)}까지` : ""}`}
                right={<span style={{ ...s.state, color: p.status === "PAID" ? GREEN : p.status === "PENDING" ? AMBER : "var(--sub)" }}>{PAY_STATUS[p.status]}</span>}
              />
            ))
          )}
        </Group>

        <Group title="알림톡 발송 기록" footer="지금은 실제로 보내지 않고 보낸 것으로 기록만 남겨요. 줄을 누르면 보낸 내용이 보여요.">
          {notis.length === 0 ? (
            <p style={{ ...ui.sub, ...ui.pad }}>아직 보낸 알림톡이 없어요.</p>
          ) : (
            <>
              {notis.slice(0, allNoti ? 60 : 5).map((n, i) => (
                <Row
                  key={n.id}
                  first={i === 0}
                  label={NOTI_KIND[n.kind] ?? n.kind}
                  sub={`${formatPhone(n.to_phone) || "번호 없음"} · ${formatDateTime(n.created_at)}`}
                  right={<span style={{ ...s.state, color: n.status === "SENT" ? GREEN : AMBER }}>{n.status === "SENT" ? "발송" : "건너뜀"}</span>}
                  onClick={() => setModal({ noti: n })}
                />
              ))}
              {notis.length > 5 && !allNoti && (
                <button className="bf-row" style={{ ...ui.row, ...ui.rowBtn, ...ui.rowLine, color: "var(--accent)", fontSize: 14.5, fontWeight: 500 }} onClick={() => setAllNoti(true)}>
                  전체 {notis.length}건 보기
                </button>
              )}
            </>
          )}
        </Group>
      </div>

      {modal === "card" && <CardForm card={card} say={say} onClose={close} />}
      {modal === "bank" && <RenewalForm store={store} settings={settings} say={say} onClose={close} />}
      {modal === "tax" && <TaxForm store={store} say={say} onClose={close} />}
      {modal?.noti && (
        <Modal title={NOTI_KIND[modal.noti.kind] ?? modal.noti.kind} desc={`${formatPhone(modal.noti.to_phone) || "번호 없음"} · ${formatDateTime(modal.noti.created_at)}${modal.noti.error ? ` · ${modal.noti.error}` : ""}`} onClose={close} width={400}>
          <p style={s.talk}>{modal.noti.content}</p>
        </Modal>
      )}
    </div>
  );
}

// 입금 계좌 한 줄 (설정 앱에서 입력한 계좌)
export function BankAccount({ settings, say, first }) {
  const has = settings.bank_name && settings.bank_account;
  async function copy() {
    try {
      await navigator.clipboard.writeText(settings.bank_account);
      say("계좌번호를 복사했어요.");
    } catch {
      say("복사하지 못했어요.", false);
    }
  }
  return has ? (
    <Row first={first} label="입금 계좌" sub={`${settings.bank_name} ${settings.bank_account}${settings.bank_holder ? ` · ${settings.bank_holder}` : ""}`} right={<button type="button" style={ui.textBtn} onClick={copy}>복사</button>} />
  ) : (
    <Row first={first} label="입금 계좌" sub="아직 없어요. Oort 설정 앱 → 예약 관리에서 입력해 주세요." />
  );
}

// 카드 등록·변경 (모의)
export function CardForm({ card, say, onClose }) {
  const [company, setCompany] = useState(card?.card_company ?? CARD_COMPANIES[0]);
  const [number, setNumber] = useState("");
  const [error, setError] = useState(null);

  function submit(e) {
    e.preventDefault();
    const res = registerCard({ number, company });
    if (!res.ok) return setError(res.error);
    say(res.charged ? `${formatWon(MONTHLY_FEE)} 결제 완료 · 30일 연장됐어요.` : "카드를 변경했어요.");
    onClose();
  }

  return (
    <Modal title={card ? "카드 변경" : "카드 등록"} desc={card ? "다음 결제부터 새 카드로 결제돼요." : `등록하면 ${formatWon(MONTHLY_FEE)}이 바로 결제되고 30일이 연장돼요. (모의 결제)`} onClose={onClose} width={400}>
      <form style={s.col} onSubmit={submit}>
        <Field label="카드사">
          <select style={ui.input} value={company} onChange={(e) => setCompany(e.target.value)}>
            {CARD_COMPANIES.map((c) => <option key={c}>{c}</option>)}
          </select>
        </Field>
        <Field label="카드번호">
          <input style={ui.input} value={number} onChange={(e) => { setNumber(e.target.value); setError(null); }} placeholder="아무 숫자 16자리" inputMode="numeric" autoFocus />
        </Field>
        {error && <p role="alert" style={ui.err}>{error}</p>}
        <div style={ui.modalBtns}>
          <button type="button" style={ui.plain} onClick={onClose}>취소</button>
          <button type="submit" style={ui.primary}>{card ? "변경" : "등록하고 결제"}</button>
        </div>
      </form>
    </Modal>
  );
}

// 계좌이체 연장 신청
function RenewalForm({ store, settings, say, onClose }) {
  const [f, setF] = useState({ depositor_name: store.tax_company_name ?? store.name, business_reg_no: store.tax_business_reg_no ?? "", tax_invoice_email: store.tax_invoice_email ?? "" });
  const [error, setError] = useState(null);
  const ch = (k) => (e) => setF({ ...f, [k]: e.target.value });

  function submit(e) {
    e.preventDefault();
    const res = requestBankRenewal(f);
    if (!res.ok) return setError(res.error);
    say("연장 신청을 접수했어요. 입금하시면 확인 후 연장돼요.");
    onClose();
  }

  return (
    <Modal title="계좌이체로 30일 연장" onClose={onClose} width={420}>
      <form style={s.col} onSubmit={submit}>
        <div style={ui.groupBox}>
          <Row first label="입금하실 금액" value={<b style={{ color: "var(--text)", fontWeight: 650 }}>{formatWon(MONTHLY_FEE)}</b>} />
          <BankAccount settings={settings} say={say} />
        </div>
        <Field label="입금자명"><input style={ui.input} value={f.depositor_name} onChange={ch("depositor_name")} /></Field>
        <Field label="사업자등록번호 (선택)"><input style={ui.input} value={f.business_reg_no} onChange={ch("business_reg_no")} placeholder="숫자 10자리" inputMode="numeric" /></Field>
        <Field label="세금계산서 이메일 (선택)"><input style={ui.input} value={f.tax_invoice_email} onChange={ch("tax_invoice_email")} placeholder="tax@example.com" /></Field>
        {error && <p role="alert" style={ui.err}>{error}</p>}
        <div style={ui.modalBtns}>
          <button type="button" style={ui.plain} onClick={onClose}>취소</button>
          <button type="submit" style={ui.primary}>연장 신청</button>
        </div>
      </form>
    </Modal>
  );
}

function TaxForm({ store, say, onClose }) {
  const [f, setF] = useState({ company_name: store.tax_company_name ?? "", business_reg_no: store.tax_business_reg_no ?? "", invoice_email: store.tax_invoice_email ?? "" });
  const [error, setError] = useState(null);
  const ch = (k) => (e) => setF({ ...f, [k]: e.target.value });

  function submit(e) {
    e.preventDefault();
    const res = saveTaxInfo(f);
    if (!res.ok) return setError(res.error);
    say("세금계산서 정보를 저장했어요.");
    onClose();
  }

  return (
    <Modal title="세금계산서 정보" desc="이 정보로 매달 세금계산서를 발행해요." onClose={onClose} width={420}>
      <form style={s.col} onSubmit={submit}>
        <Field label="상호 (법인명)"><input style={ui.input} value={f.company_name} onChange={ch("company_name")} placeholder={store.name} /></Field>
        <Field label="사업자등록번호"><input style={ui.input} value={f.business_reg_no} onChange={ch("business_reg_no")} placeholder="숫자 10자리" inputMode="numeric" /></Field>
        <Field label="받을 이메일"><input style={ui.input} value={f.invoice_email} onChange={ch("invoice_email")} placeholder="tax@example.com" /></Field>
        {error && <p role="alert" style={ui.err}>{error}</p>}
        <div style={ui.modalBtns}>
          <button type="button" style={ui.plain} onClick={onClose}>취소</button>
          <button type="submit" style={ui.primary}>저장</button>
        </div>
      </form>
    </Modal>
  );
}

const s = {
  col: { display: "flex", flexDirection: "column", gap: 12 },
  hero: { display: "flex", flexDirection: "column", alignItems: "flex-start", gap: 4, padding: "4px 14px 0" },
  heroDate: { margin: "6px 0 0", fontSize: 34, fontWeight: 700, letterSpacing: "-0.035em", lineHeight: 1.15, fontVariantNumeric: "tabular-nums" },
  state: { flex: "none", fontSize: 13, fontWeight: 550 },
  talk: { margin: 0, padding: "12px 14px", borderRadius: 16, borderBottomLeftRadius: 6, background: "#fee500", color: "#191600", fontSize: 13.5, lineHeight: 1.6, whiteSpace: "pre-wrap", userSelect: "text" },
};
