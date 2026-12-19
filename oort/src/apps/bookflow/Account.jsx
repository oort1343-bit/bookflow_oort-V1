import { useState } from "react";
import { useBookflow, paymentsOf, cancelPendingPayment, requestRefund, withdrawStore, refundQuote, REFUND_WINDOW_DAYS, REFUND_FEE_RATE } from "./data/db.js";
import { formatDateTime, formatDay, formatWon } from "./data/time.js";
import { Field, Group, Modal, Row, report, ui, AMBER } from "./ui.jsx";

// 🧾 결제 취소 · 환불 요청 · 서비스 탈퇴 (v5 의 [결제취소·탈퇴] 탭)
// 구독·결제 화면 아래에 있어요. 잠금(유예·만료) 상태에서도 쓸 수 있어요.
//  - 입금 확인 전인 계좌이체 신청은 바로 취소돼요.
//  - 환불은 "요청"만 해요. 실제 환불은 운영팀이 확인하고 처리하는 일이에요.
//  - 탈퇴하면 매장이 바로 닫히고 매장 목록에서 사라져요.

const PERCENT = REFUND_FEE_RATE * 100;
const REFUND_RULE = `결제일로부터 ${REFUND_WINDOW_DAYS}일 이내에 요청하면 환불 수수료(결제 금액의 ${PERCENT}%)를 빼고 돌려드려요. ${REFUND_WINDOW_DAYS}일이 지나면 환불되지 않지만, 언제든 다음 결제를 멈출 수 있고 남은 기간은 만료일까지 그대로 쓸 수 있어요. 회사 사정으로 서비스를 쓰지 못했거나 잘못·중복 결제된 경우는 기간과 상관없이 운영팀이 확인 후 돌려드려요.`;

export default function Account({ store, say }) {
  const { db } = useBookflow();
  const [modal, setModal] = useState(null); // { refund: payment } | "withdraw"
  const [askCancel, setAskCancel] = useState(null);
  const [showRule, setShowRule] = useState(false);
  const now = Date.now();
  const payments = paymentsOf(db, store.id);
  const pending = payments.filter((p) => p.method === "BANK_TRANSFER" && p.status === "PENDING");
  // 이용 기간이 아직 남은 결제만 보여줘요
  const paid = payments.filter((p) => p.status === "PAID" && (!p.period_end || new Date(p.period_end).getTime() > now)).slice(0, 6);

  return (
    <>
      <Group title="결제 취소 · 환불" footer={showRule ? REFUND_RULE : null}>
        {pending.length === 0 && paid.length === 0 && <p style={{ ...ui.sub, ...ui.pad }}>취소하거나 환불을 요청할 결제가 없어요.</p>}
        {pending.map((p, i) => (
          <Row
            key={p.id}
            first={i === 0}
            label={`${formatWon(p.amount)} 계좌이체 · 확인 대기`}
            sub={`입금자 ${p.depositor_name ?? "-"} · ${formatDay(p.created_at)} 신청`}
            right={
              askCancel === p.id ? (
                <span style={ui.row2}>
                  <button type="button" style={{ ...ui.plain, ...ui.danger }} onClick={() => { report(cancelPendingPayment(p.id), say, "계좌이체 신청을 취소했어요."); setAskCancel(null); }}>네, 취소</button>
                  <button type="button" style={ui.plain} onClick={() => setAskCancel(null)}>아니요</button>
                </span>
              ) : (
                <button type="button" style={ui.textBtn} onClick={() => setAskCancel(p.id)}>신청 취소</button>
              )
            }
          />
        ))}
        {paid.map((p, i) => {
          const q = refundQuote(p, now);
          const sub = p.refund_requested_at
            ? `${formatDateTime(p.refund_requested_at)}에 요청했어요. 운영팀이 확인 후 돌려드려요.`
            : q.eligible
              ? `환불 예정 ${formatWon(q.refund)} (수수료 ${formatWon(q.fee)} 제외) · ${formatDay(q.deadline)}까지`
              : `결제 후 ${REFUND_WINDOW_DAYS}일이 지나 환불할 수 없어요. 만료일까지는 그대로 쓸 수 있어요.`;
          return (
            <Row
              key={p.id}
              first={i === 0 && pending.length === 0}
              label={`${formatWon(p.amount)} ${p.method === "BANK_TRANSFER" ? "계좌이체" : "카드"} · ${formatDay(p.paid_at ?? p.created_at)} 결제`}
              sub={sub}
              right={
                p.refund_requested_at ? (
                  <span style={{ flex: "none", fontSize: 13, fontWeight: 550, color: AMBER }}>환불 요청됨</span>
                ) : q.eligible ? (
                  <button type="button" style={ui.textBtn} onClick={() => setModal({ refund: p })}>환불 요청</button>
                ) : null
              }
            />
          );
        })}
        <Row first={pending.length === 0 && paid.length === 0} label="환불 기준 보기" right={<button type="button" style={ui.textBtn} onClick={() => setShowRule(!showRule)} aria-expanded={showRule}>{showRule ? "접기" : "보기"}</button>} />
      </Group>

      <Group title="서비스 탈퇴" footer="탈퇴하면 바로 적용되고 되돌릴 수 없어요.">
        <Row first danger label="서비스 탈퇴" sub="예약 링크·AI 상담·알림톡이 멈추고 자동결제가 해지돼요" onClick={() => setModal("withdraw")} />
      </Group>

      {modal?.refund && <RefundForm payment={modal.refund} say={say} onClose={() => setModal(null)} />}
      {modal === "withdraw" && <WithdrawForm store={store} say={say} onClose={() => setModal(null)} />}
    </>
  );
}

function RefundForm({ payment, say, onClose }) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState(null);
  const q = refundQuote(payment);

  function submit(e) {
    e.preventDefault();
    const res = requestRefund(payment.id, reason);
    if (!res.ok) return setError(res.error);
    say("환불을 요청했어요. 운영팀이 확인 후 돌려드려요.");
    onClose();
  }

  return (
    <Modal title="환불 요청" desc={`환불 예정 ${formatWon(q.refund)} (수수료 ${formatWon(q.fee)} 제외). 자동으로 환불되지 않고 운영팀이 확인한 뒤 처리해요.`} onClose={onClose} width={420}>
      <form style={col} onSubmit={submit}>
        <Field label="환불 사유 (선택)"><textarea style={{ ...ui.input, height: 70, padding: "9px 12px", resize: "none" }} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="예: 잘못 결제했어요" /></Field>
        {error && <p role="alert" style={ui.err}>{error}</p>}
        <div style={ui.modalBtns}>
          <button type="button" style={ui.plain} onClick={onClose}>닫기</button>
          <button type="submit" style={ui.primary}>환불 요청 보내기</button>
        </div>
      </form>
    </Modal>
  );
}

// 안내를 확인하고, 매장 이름을 똑같이 입력해야 탈퇴 버튼이 켜져요
function WithdrawForm({ store, say, onClose }) {
  const [agree, setAgree] = useState(false);
  const [name, setName] = useState("");
  const [reason, setReason] = useState("");
  const [error, setError] = useState(null);
  const ready = agree && name.trim() === store.name.trim();

  function submit(e) {
    e.preventDefault();
    const res = withdrawStore({ confirmName: name, reason });
    if (!res.ok) return setError(res.error);
    say(`${store.name} 탈퇴를 처리했어요.`);
  }

  return (
    <Modal title="서비스 탈퇴" desc="탈퇴하면 아래 내용이 바로 적용되고, 되돌릴 수 없어요." onClose={onClose} width={460}>
      <form style={col} onSubmit={submit}>
        <ul style={list}>
          <li>손님 예약 링크·QR, 24시간 문의(AI 상담), 알림톡이 즉시 멈춰요.</li>
          <li>카드 자동결제가 해지되고 등록된 카드 정보가 지워져요.</li>
          <li>이 매장은 목록에서 사라져 다시 들어올 수 없어요.</li>
          <li>손님 정보와 예약 기록은 개인정보 처리방침에 따라 30일 이내에 파기돼요.</li>
          <li>탈퇴만으로는 환불되지 않아요. 결제 후 {REFUND_WINDOW_DAYS}일 이내라면 먼저 [환불 요청]을 해 주세요.</li>
        </ul>
        <label style={check}>
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          위 내용을 모두 확인했고, 되돌릴 수 없다는 것을 이해했어요.
        </label>
        <Field label={`확인을 위해 매장 이름 “${store.name}” 을 똑같이 입력해 주세요`}><input style={ui.input} value={name} onChange={(e) => { setName(e.target.value); setError(null); }} placeholder={store.name} autoComplete="off" aria-label="매장 이름 확인" /></Field>
        <Field label="떠나시는 이유 (선택)"><input style={ui.input} maxLength={300} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="더 나은 서비스를 만드는 데 참고할게요" /></Field>
        {error && <p role="alert" style={ui.err}>{error}</p>}
        <div style={ui.modalBtns}>
          <button type="button" style={ui.plain} onClick={onClose}>취소</button>
          <button type="submit" disabled={!ready} style={{ ...ui.primary, background: "var(--danger)", opacity: ready ? 1 : 0.4 }}>탈퇴하기</button>
        </div>
      </form>
    </Modal>
  );
}

const col = { display: "flex", flexDirection: "column", gap: 12 };
const list = { margin: 0, padding: "12px 14px 12px 30px", borderRadius: 12, background: "var(--hover)", display: "flex", flexDirection: "column", gap: 5, fontSize: 13, lineHeight: 1.5 };
const check = { display: "flex", alignItems: "flex-start", gap: 8, fontSize: 13.5, lineHeight: 1.45 };
