import { useMemo, useState } from "react";
import Icon from "../../../shared/Icon.jsx";
import { useBookflow, reservationsOn, setReservationStatus, activeTreatments, slotsFor, addDeskReservation, countsByDate } from "../data/db.js";
import { holidayName } from "../data/holidays.js";
import { dayStatus } from "../data/rules.js";
import { KO_PRICE_WORDS, priceLabel } from "../data/price.js";
import { addDays, dayLabel, dayTitle, formatPhone, localDate, localTime } from "../data/time.js";
import { MonthCalendar } from "../Today.jsx";
import NotiLog from "../NotiLog.jsx";
import { word } from "../bot/wording.js";
import { Card, Field, Modal, Stat, report, ui, BLUE, GREEN, GRAY, AMBER } from "./ui.jsx";

// ① 예약 (쉬운 모드): 날짜별 타임라인 + 한 번 눌러 상태 바꾸기 + 전화·방문 손님 예약 등록

const SWITCH = [
  { status: "CONFIRMED", label: "예약확정", color: BLUE },
  { status: "COMPLETED", label: "시술완료", color: GREEN },
  { status: "NO_SHOW", label: "노쇼·취소", color: GRAY },
];
const isOff = (r) => r.status === "NO_SHOW" || r.status === "CANCELED";

// 예약 카드에는 "직접 눌러야 할 일"만 보여줘요 (알림톡 안내는 목록 위 한 줄로 줄였어요)
function todoNote(r, now) {
  if (r.status === "CONFIRMED" && new Date(r.starts_at).getTime() <= now) return { text: "시술이 끝나면 [시술완료]를 눌러 주세요", color: AMBER };
  return null;
}

export default function Today({ store, say, goTab }) {
  const { db } = useBookflow();
  const today = localDate();
  const [date, setDate] = useState(today);
  const [showNew, setShowNew] = useState(false);
  const [showCal, setShowCal] = useState(false);
  const counts = useMemo(() => countsByDate(db, store.id), [db, store.id]);

  const list = useMemo(() => reservationsOn(db, store.id, date), [db, store.id, date]);
  const treatments = useMemo(() => new Map(db.treatments.map((t) => [t.id, t])), [db.treatments]);
  const now = Date.now();
  const nowHour = date === today ? `${localTime(now).slice(0, 2)}:00` : null;

  // 시간대(10:00, 11:00 …)별로 묶기
  const byHour = [];
  for (const r of list) {
    const hour = `${localTime(r.starts_at).slice(0, 2)}:00`;
    const last = byHour[byHour.length - 1];
    if (last?.hour === hour) last.items.push(r);
    else byHour.push({ hour, items: [r] });
  }

  const count = (fn) => list.filter(fn).length;
  const closed = dayStatus(store, date);

  function change(r, status) {
    const cur = r.status === "CANCELED" ? "NO_SHOW" : r.status;
    if (cur === status) return;
    const label = SWITCH.find((o) => o.status === status).label;
    report(setReservationStatus(r.id, status), say, `${r.customer_name} 님 → ${label}`);
  }

  return (
    <div style={ui.page}>
      <header style={s.head}>
        <h1 style={{ ...ui.h1, marginRight: "auto" }}>{dayTitle(date, today)}</h1>
        <div style={s.nav}>
          {date !== today && <button style={s.todayBtn} onClick={() => setDate(today)}>오늘</button>}
          <button style={ui.iconBtn} onClick={() => setDate(addDays(date, -1))} aria-label="이전 날" title="이전 날"><Icon name="back" size={18} /></button>
          <button style={ui.ghost} onClick={() => setShowCal((v) => !v)} aria-label="달력" aria-expanded={showCal}><Icon name="calendar" size={16} /> 날짜 고르기</button>
          <button style={ui.iconBtn} onClick={() => setDate(addDays(date, 1))} aria-label="다음 날" title="다음 날"><Icon name="next" size={18} /></button>
          <button style={ui.primary} onClick={() => setShowNew(true)}><Icon name="plus" size={17} /> 새 예약</button>
          {showCal && <MonthCalendar store={store} date={date} today={today} counts={counts} onPick={(d) => { setDate(d); setShowCal(false); }} onClose={() => setShowCal(false)} />}
        </div>
      </header>

      <div style={ui.stats}>
        <Stat label="전체" value={list.length} />
        <Stat label="예약확정" value={count((r) => r.status === "CONFIRMED")} color={BLUE} />
        <Stat label="시술완료" value={count((r) => r.status === "COMPLETED")} color={GREEN} />
        <Stat label="노쇼·취소" value={count(isOff)} color={GRAY} />
      </div>

      {closed !== "OPEN" && (
        <div style={ui.note}>
          <Icon name="alert" size={18} />
          <span style={{ flex: 1 }}>
            {closed === "CLOSED_TEMP"
              ? "이 날은 임시 휴무로 손님 예약이 마감돼 있어요."
              : closed === "CLOSED_HOLIDAY"
                ? `공휴일(${holidayName(date)})이라 손님 예약을 받지 않아요. 여신다면 매장 설정에서 '공휴일 정상 ${word("work", store.industry)}'을 켜 주세요.`
                : "정기 휴무일이라 손님 예약을 받지 않아요."}
          </span>
          {closed !== "CLOSED_WEEKLY" && <button style={ui.ghost} onClick={() => goTab("settings")}>휴무 설정</button>}
        </div>
      )}

      {list.length === 0 ? (
        <div style={ui.empty}>
          <b style={ui.emptyTitle}>예약이 없어요</b>
          전화·방문 손님은 위의 [새 예약]으로 바로 등록할 수 있어요.
        </div>
      ) : (
        <>
        <p style={{ ...ui.sub, margin: 0 }}>알림톡(예약 확정 · 방문 리마인드 · 사후관리 D+1·D+3·D+7)은 동의한 손님에게 자동으로 나가요.</p>
        <ol style={s.timeline}>
          {byHour.map(({ hour, items }) => (
            <li key={hour} style={s.hourRow}>
              <div style={s.hourCol}>
                <span style={{ ...s.hour, color: hour === nowHour ? "var(--accent)" : "var(--sub)" }}>{hour}</span>
                {hour === nowHour && <span style={s.nowTag}>지금</span>}
              </div>
              <ul style={s.cards}>
                {items.map((r) => {
                  const t = treatments.get(r.treatment_id);
                  const off = isOff(r);
                  const note = todoNote(r, now);
                  const active = r.status === "CANCELED" ? "NO_SHOW" : r.status;
                  return (
                    <li key={r.id} style={{ ...s.card, opacity: off ? 0.66 : 1, borderColor: r.status === "COMPLETED" ? "rgba(22,163,74,0.45)" : "var(--line)" }}>
                      <div style={s.info}>
                        <p style={s.time}>
                          {localTime(r.starts_at)} ~ {localTime(r.ends_at)}
                          {t && ` · ${t.duration_min}분`}
                          {r.status === "CANCELED" && " · 손님 직접 취소"}
                          {r.source === "DESK" && <span style={s.desk}>데스크 등록</span>}
                        </p>
                        <p style={{ ...s.name, textDecoration: off ? "line-through" : "none" }}>
                          {r.customer_name} <span style={s.treat}>· {t?.name ?? "시술"}</span>
                        </p>
                        <p style={s.meta}>
                          <span style={s.phone}><Icon name="phone" size={13} /> {r.customer_phone ? formatPhone(r.customer_phone) : "전화번호 없음"}</span>
                          {note && <span style={{ color: note.color, fontWeight: 600 }}>{note.text}</span>}
                        </p>
                      </div>
                      <div style={s.switch} role="radiogroup" aria-label={`${r.customer_name} 님 예약 상태`}>
                        {SWITCH.map((o) => {
                          const on = active === o.status;
                          return (
                            <button
                              key={o.status}
                              role="radio"
                              aria-checked={on}
                              onClick={() => change(r, o.status)}
                              style={{ ...s.switchBtn, ...(on ? { background: o.color, borderColor: o.color, color: "#fff" } : {}) }}
                            >
                              {on ? <Icon name="done" size={14} stroke={2.6} /> : <span style={{ ...s.dot, background: o.color }} />}
                              {o.label}
                            </button>
                          );
                        })}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </li>
          ))}
        </ol>
        </>
      )}

      <Card icon="bell" title="알림톡 발송 기록" desc="손님에게 나간 알림톡이에요. 줄을 누르면 보낸 문구가 보여요.">
        <NotiLog store={store} title={null} />
      </Card>

      {showNew && (
        <NewReservation
          store={store}
          date={date}
          onClose={() => setShowNew(false)}
          onSaved={(r) => {
            setShowNew(false);
            setDate(localDate(r.starts_at));
            say(`${dayLabel(localDate(r.starts_at))} ${localTime(r.starts_at)} ${r.customer_name} 님 예약을 등록했어요.`);
          }}
        />
      )}
    </div>
  );
}

// ───────────── 새 예약 등록 (전화·방문 손님) ─────────────
// 순서: 시술 고르기 → 날짜 → 빈 시간 누르기 → 이름·전화번호

function NewReservation({ store, date: initialDate, onClose, onSaved }) {
  const { db } = useBookflow();
  const treatments = activeTreatments(db, store.id);
  const [treatmentId, setTreatmentId] = useState(treatments[0]?.id ?? "");
  const [date, setDate] = useState(initialDate);
  const [time, setTime] = useState(null);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [error, setError] = useState(null);

  const treatment = treatments.find((t) => t.id === treatmentId);
  const slots = treatment ? slotsFor(db, store, treatment, date) : [];
  const closed = dayStatus(store, date);
  const picked = slots.find((sl) => sl.time === time && sl.available) ? time : null;

  function submit(e) {
    e.preventDefault();
    if (!picked) return setError("시간을 골라 주세요.");
    const res = addDeskReservation({ treatment_id: treatmentId, date, time: picked, customer_name: name, customer_phone: phone });
    if (!res.ok) return setError(res.error);
    onSaved(res.reservation);
  }

  if (treatments.length === 0) {
    return (
      <Modal title="새 예약 등록" onClose={onClose}>
        <p style={ui.sub}>등록된 시술이 없어요. 매장 설정에서 시술을 먼저 추가해 주세요.</p>
      </Modal>
    );
  }

  return (
    <Modal title="새 예약 등록" desc="전화·방문 손님 예약을 바로 넣어요. 빈 시간만 누를 수 있어요." onClose={onClose} width={600}>
      <form style={s.form} onSubmit={submit}>
        <div style={s.formRow}>
          <Field label="① 시술" style={{ flex: 2 }}>
            <select style={ui.input} value={treatmentId} onChange={(e) => { setTreatmentId(e.target.value); setError(null); }}>
              {treatments.map((t) => (
                <option key={t.id} value={t.id}>{t.name} · {t.duration_min}분 · {priceLabel(t, KO_PRICE_WORDS)}</option>
              ))}
            </select>
          </Field>
          <Field label="② 날짜" style={{ flex: 1 }}>
            <input type="date" style={ui.input} value={date} onChange={(e) => { if (e.target.value) { setDate(e.target.value); setError(null); } }} required />
          </Field>
        </div>

        <div style={ui.field}>
          <span style={ui.label}>③ 시간 — {dayLabel(date)}</span>
          {slots.length === 0 ? (
            <p style={ui.note}>
              {closed === "OPEN" ? "이 시술을 넣을 수 있는 영업시간이 없어요." : closed === "CLOSED_TEMP" ? "임시 휴무일이에요." : closed === "CLOSED_HOLIDAY" ? `공휴일(${holidayName(date)})이에요.` : "정기 휴무일이에요."}
            </p>
          ) : (
            <div style={s.slots}>
              {slots.map((sl) => {
                const on = sl.time === picked;
                return (
                  <button
                    key={sl.time}
                    type="button"
                    disabled={!sl.available}
                    aria-pressed={on}
                    title={sl.reason === "FULL" ? "예약이 꽉 찼어요" : sl.reason === "LUNCH" ? "점심시간과 겹쳐요" : ""}
                    onClick={() => { setTime(sl.time); setError(null); }}
                    style={{ ...s.slot, ...(on ? s.slotOn : {}), ...(sl.available ? {} : s.slotOff) }}
                  >
                    {sl.time}
                  </button>
                );
              })}
            </div>
          )}
        </div>

        <div style={s.formRow}>
          <Field label="④ 손님 이름" style={{ flex: 1 }}>
            <input style={ui.input} value={name} onChange={(e) => setName(e.target.value)} placeholder="홍길동" />
          </Field>
          <Field label="전화번호 (선택)" style={{ flex: 1 }}>
            <input style={ui.input} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="010-0000-0000" inputMode="tel" />
          </Field>
        </div>

        {error && <p role="alert" style={ui.err}>{error}</p>}
        <div style={ui.modalBtns}>
          <button type="button" style={ui.ghost} onClick={onClose}>취소</button>
          <button type="submit" style={ui.primary}>예약 등록</button>
        </div>
      </form>
    </Modal>
  );
}

const s = {
  head: { display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" },
  nav: { position: "relative", display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" },
  todayBtn: { height: 42, padding: "0 14px", border: "none", borderRadius: 10, background: "var(--accent-soft)", color: "var(--accent)", fontSize: 13, fontWeight: 700 },

  timeline: { margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 14 },
  hourRow: { display: "grid", gridTemplateColumns: "52px 1fr", gap: 10 },
  hourCol: { display: "flex", flexDirection: "column", alignItems: "flex-end", paddingTop: 14 },
  hour: { fontSize: 14, fontWeight: 800, fontVariantNumeric: "tabular-nums" },
  nowTag: { marginTop: 2, fontSize: 10.5, fontWeight: 800, color: "var(--accent)" },
  cards: { margin: 0, padding: "0 0 0 10px", listStyle: "none", display: "flex", flexDirection: "column", gap: 8, borderLeft: "2px solid var(--accent-soft)" },
  card: { display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", padding: "12px 14px", borderRadius: 16, background: "var(--side)", border: "1.5px solid" },
  info: { flex: "1 1 240px", minWidth: 0 },
  time: { margin: 0, display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap", fontSize: 12.5, fontWeight: 600, color: "var(--sub)" },
  desk: { padding: "1px 7px", borderRadius: 6, background: "var(--accent-soft)", color: "var(--accent)", fontSize: 11, fontWeight: 700 },
  name: { margin: "3px 0 0", fontSize: 17, fontWeight: 800 },
  treat: { fontWeight: 600, color: "var(--sub)" },
  meta: { margin: "5px 0 0", display: "flex", alignItems: "center", gap: "4px 12px", flexWrap: "wrap", fontSize: 12.5 },
  phone: { display: "inline-flex", alignItems: "center", gap: 4, fontWeight: 600 },

  switch: { flex: "none", display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 6 },
  switchBtn: { height: 44, minWidth: 92, display: "flex", alignItems: "center", justifyContent: "center", gap: 6, padding: "0 8px", border: "2px solid var(--line)", borderRadius: 14, background: "var(--input)", color: "var(--sub)", fontSize: 13, fontWeight: 700, whiteSpace: "nowrap" },
  dot: { width: 9, height: 9, borderRadius: "50%", opacity: 0.65 },

  form: { display: "flex", flexDirection: "column", gap: 14 },
  formRow: { display: "flex", gap: 10, flexWrap: "wrap" },
  slots: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(72px, 1fr))", gap: 6, maxHeight: 190, overflowY: "auto", padding: 2 },
  slot: { height: 38, border: "1px solid var(--line)", borderRadius: 10, background: "var(--input)", color: "var(--text)", fontSize: 13.5, fontWeight: 700, fontVariantNumeric: "tabular-nums" },
  slotOn: { background: "var(--accent-btn)", borderColor: "var(--accent-btn)", color: "#fff" },
  slotOff: { opacity: 0.35, textDecoration: "line-through", cursor: "not-allowed" },
};
