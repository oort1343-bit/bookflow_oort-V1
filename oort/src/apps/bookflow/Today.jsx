import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "../../shared/Icon.jsx";
import { useBookflow, reservationsOn, setReservationStatus, activeTreatments, slotsFor, addDeskReservation, countsByDate } from "./data/db.js";
import { holidayName } from "./data/holidays.js";
import { dayStatus } from "./data/rules.js";
import { KO_PRICE_WORDS, priceLabel } from "./data/price.js";
import { addDays, dayLabel, dayTitle, formatPhone, localDate, localTime, weekdayOf, WEEKDAYS } from "./data/time.js";
import NotiLog from "./NotiLog.jsx";
import { Field, Header, Modal, Segmented, Summary, report, ui, GREEN, GRAY } from "./ui.jsx";

// ① 예약: 날짜별 예약 목록 + 한 번 눌러 상태 바꾸기 + 전화·방문 손님 예약 등록

const SWITCH = [
  { key: "CONFIRMED", label: "확정", color: "var(--accent-btn)" },
  { key: "COMPLETED", label: "완료", color: GREEN },
  { key: "NO_SHOW", label: "노쇼·취소", color: GRAY },
];
const isOff = (r) => r.status === "NO_SHOW" || r.status === "CANCELED";

// 예약 아래에는 "직접 눌러야 할 일"만 보여줘요 (알림톡 안내는 목록 위 한 줄로 줄였어요)
function todoNote(r, now) {
  if (r.status === "CONFIRMED" && new Date(r.starts_at).getTime() <= now) return "시술이 끝나면 완료로 바꿔 주세요";
  return null;
}

export default function Today({ store, say, goTab }) {
  const { db } = useBookflow();
  const today = localDate();
  const [date, setDate] = useState(today);
  const [showNew, setShowNew] = useState(false);
  const [showCal, setShowCal] = useState(false);
  const [dir, setDir] = useState("bf-rise"); // 날짜를 넘길 때 미는 방향

  const list = useMemo(() => reservationsOn(db, store.id, date), [db, store.id, date]);
  const treatments = useMemo(() => new Map(db.treatments.map((t) => [t.id, t])), [db.treatments]);
  const counts = useMemo(() => countsByDate(db, store.id), [db, store.id]);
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

  function go(next) {
    if (next === date) return;
    setDir(next > date ? "bf-push" : "bf-pull");
    setDate(next);
  }

  function change(r, status) {
    const cur = r.status === "CANCELED" ? "NO_SHOW" : r.status;
    if (cur === status) return;
    const label = SWITCH.find((o) => o.key === status).label;
    report(setReservationStatus(r.id, status), say, `${r.customer_name} 님 · ${label}`);
  }

  return (
    <div style={ui.page}>
      <Header
        title={dayTitle(date, today)}
        right={
          <div style={s.nav}>
            {date !== today && <button style={ui.tinted} onClick={() => go(today)}>오늘</button>}
            <button style={ui.round} onClick={() => go(addDays(date, -1))} aria-label="이전 날" title="이전 날"><Icon name="back" size={17} /></button>
            <button style={ui.round} onClick={() => setShowCal((v) => !v)} aria-label="달력" title="달력" aria-expanded={showCal}><Icon name="calendar" size={17} /></button>
            <button style={ui.round} onClick={() => go(addDays(date, 1))} aria-label="다음 날" title="다음 날"><Icon name="next" size={17} /></button>
            <button style={{ ...ui.primary, marginLeft: 4 }} onClick={() => setShowNew(true)}><Icon name="plus" size={16} stroke={2.2} /> 새 예약</button>
            {showCal && <MonthCalendar store={store} date={date} today={today} counts={counts} onPick={(d) => { go(d); setShowCal(false); }} onClose={() => setShowCal(false)} />}
          </div>
        }
      />

      <div key={date} className={dir} style={s.day}>
        <Summary
          items={[
            { label: "전체", value: list.length },
            { label: "확정", value: count((r) => r.status === "CONFIRMED"), color: "var(--accent)" },
            { label: "완료", value: count((r) => r.status === "COMPLETED"), color: GREEN },
            { label: "노쇼·취소", value: count(isOff), color: GRAY },
          ]}
        />

        {closed !== "OPEN" && (
          <p style={ui.note}>
            <span style={{ flex: 1 }}>
              {closed === "CLOSED_TEMP" ? "임시 휴무일이에요. 손님 예약은 받지 않아요." : closed === "CLOSED_HOLIDAY" ? `공휴일(${holidayName(date)})이라 손님 예약을 받지 않아요.` : "정기 휴무일이에요."}
            </span>
            {closed !== "CLOSED_WEEKLY" && <button style={ui.textBtn} onClick={() => goTab("settings")}>휴무 설정</button>}
          </p>
        )}

        {list.length === 0 ? (
          <div style={ui.empty}>
            <b style={ui.emptyTitle}>예약이 없어요</b>
            전화·방문 손님은 [새 예약]으로 등록해요.
          </div>
        ) : (
          <ol className="bf-stagger" style={s.timeline}>
            {byHour.map(({ hour, items }) => (
              <li key={hour} style={s.hourRow}>
                <span style={{ ...s.hour, ...(hour === nowHour ? s.hourNow : {}) }}>{hour}</span>
                <ul style={s.cards}>
                  {items.map((r, i) => {
                    const t = treatments.get(r.treatment_id);
                    const off = isOff(r);
                    return (
                      <li key={r.id} style={{ ...s.card, ...(i ? ui.rowLine : {}) }}>
                        <div style={{ ...s.info, opacity: off ? 0.5 : 1 }}>
                          <p style={{ ...s.name, textDecoration: off ? "line-through" : "none" }}>
                            {r.customer_name}
                            <span style={s.treat}>{t?.name ?? "시술"}</span>
                            {r.source === "DESK" && <span style={ui.tag}>데스크</span>}
                          </p>
                          <p style={s.meta}>
                            {localTime(r.starts_at)} – {localTime(r.ends_at)}
                            {r.customer_phone ? ` · ${formatPhone(r.customer_phone)}` : ""}
                            {r.status === "CANCELED" ? " · 손님 취소" : ""}
                            {todoNote(r, now) ? ` · ${todoNote(r, now)}` : ""}
                          </p>
                        </div>
                        <Segmented label={`${r.customer_name} 님 예약 상태`} options={SWITCH} value={r.status === "CANCELED" ? "NO_SHOW" : r.status} onChange={(k) => change(r, k)} />
                      </li>
                    );
                  })}
                </ul>
              </li>
            ))}
          </ol>
        )}
        {list.length > 0 && <p style={s.hint}>알림톡(예약 확정 · 방문 리마인드 · 사후관리)은 동의한 손님에게 자동으로 나가요.</p>}
      </div>

      <div style={s.log}><NotiLog store={store} /></div>

      {showNew && (
        <NewReservation
          store={store}
          date={date}
          onClose={() => setShowNew(false)}
          onSaved={(r) => {
            setShowNew(false);
            go(localDate(r.starts_at));
            say(`${dayLabel(localDate(r.starts_at))} ${localTime(r.starts_at)} ${r.customer_name} 님 예약을 등록했어요.`);
          }}
        />
      )}
    </div>
  );
}

// ───────────── 달력 (날짜마다 예약 수가 보여요) ─────────────

export function MonthCalendar({ store, date, today, counts, onPick, onClose }) {
  const [month, setMonth] = useState(date.slice(0, 7)); // "2026-12"
  const box = useRef(null);

  // 달력 바깥을 누르거나 Esc 를 누르면 닫기
  useEffect(() => {
    const onDown = (e) => box.current && !box.current.contains(e.target) && !e.target.closest("[aria-label='달력']") && onClose();
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);

  const [y, m] = month.split("-").map(Number);
  const first = `${month}-01`;
  const lead = WEEKDAYS.indexOf(weekdayOf(first)); // 1일 앞의 빈 칸 수
  const days = new Date(Date.UTC(y, m, 0)).getUTCDate();
  const move = (n) => {
    const d = new Date(Date.UTC(y, m - 1 + n, 1));
    setMonth(`${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}`);
  };

  return (
    <div ref={box} className="bf-pop" style={s.cal} role="dialog" aria-label="날짜 고르기">
      <div style={s.calHead}>
        <b style={s.calTitle}>{y}년 {m}월</b>
        <button style={ui.closeBtn} onClick={() => move(-1)} aria-label="이전 달"><Icon name="back" size={14} stroke={2.2} /></button>
        <button style={ui.closeBtn} onClick={() => move(1)} aria-label="다음 달"><Icon name="next" size={14} stroke={2.2} /></button>
      </div>
      <div style={s.calGrid}>
        {["일", "월", "화", "수", "목", "금", "토"].map((w) => <span key={w} style={s.calWeek}>{w}</span>)}
        {Array.from({ length: lead }, (_, i) => <span key={`b${i}`} />)}
        {Array.from({ length: days }, (_, i) => {
          const d = `${month}-${String(i + 1).padStart(2, "0")}`;
          const on = d === date;
          const closed = dayStatus(store, d) !== "OPEN";
          const n = counts[d] || 0;
          return (
            <button key={d} onClick={() => onPick(d)} aria-pressed={on} aria-label={`${dayLabel(d)}${closed ? " 휴무" : ""} 예약 ${n}건`} style={{ ...s.calDay, ...(on ? s.calOn : {}) }}>
              <span style={{ ...s.calNum, ...(d === today && !on ? { color: "var(--accent)", fontWeight: 700 } : {}), ...(closed && !on ? { opacity: 0.35 } : {}) }}>{i + 1}</span>
              <span style={{ ...s.calCount, ...(on ? { color: "#fff", opacity: 0.85 } : {}) }}>{n > 0 ? n : closed ? "휴" : ""}</span>
            </button>
          );
        })}
      </div>
      <p style={s.calFoot}>숫자는 그 날 예약 수예요.</p>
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
    <Modal title="새 예약 등록" onClose={onClose} width={600}>
      <form style={s.form} onSubmit={submit}>
        <div style={s.formRow}>
          <Field label="시술" style={{ flex: 2 }}>
            <select style={ui.input} value={treatmentId} onChange={(e) => { setTreatmentId(e.target.value); setError(null); }}>
              {treatments.map((t) => (
                <option key={t.id} value={t.id}>{t.name} · {t.duration_min}분 · {priceLabel(t, KO_PRICE_WORDS)}</option>
              ))}
            </select>
          </Field>
          <Field label="날짜" style={{ flex: 1 }}>
            <input type="date" style={ui.input} value={date} onChange={(e) => { if (e.target.value) { setDate(e.target.value); setError(null); } }} required />
          </Field>
        </div>

        <div style={ui.field}>
          <span style={ui.label}>시간 · {dayLabel(date)}</span>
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
          <Field label="손님 이름" style={{ flex: 1 }}>
            <input style={ui.input} value={name} onChange={(e) => setName(e.target.value)} placeholder="홍길동" />
          </Field>
          <Field label="전화번호 (선택)" style={{ flex: 1 }}>
            <input style={ui.input} value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="010-0000-0000" inputMode="tel" />
          </Field>
        </div>

        {error && <p role="alert" style={ui.err}>{error}</p>}
        <div style={ui.modalBtns}>
          <button type="button" style={ui.plain} onClick={onClose}>취소</button>
          <button type="submit" style={ui.primary}>예약 등록</button>
        </div>
      </form>
    </Modal>
  );
}

const s = {
  hint: { margin: "14px 4px 0", fontSize: 12.5, color: "var(--sub)" },
  log: { marginTop: 30 },
  nav: { position: "relative", display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" },
  day: { display: "flex", flexDirection: "column", gap: 22 },

  timeline: { margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 12 },
  hourRow: { display: "grid", gridTemplateColumns: "46px 1fr", gap: 10 },
  hour: { paddingTop: 16, fontSize: 13, fontWeight: 550, color: "var(--sub)", textAlign: "right", fontVariantNumeric: "tabular-nums" },
  hourNow: { color: "var(--accent)", fontWeight: 700 },
  cards: { margin: 0, padding: 0, listStyle: "none", borderRadius: 14, background: "var(--side)", overflow: "hidden" },
  card: { display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap", padding: "11px 12px 11px 16px" },
  info: { flex: "1 1 220px", minWidth: 0, transition: "opacity .25s ease" },
  name: { margin: 0, display: "flex", alignItems: "center", gap: 8, fontSize: 15.5, fontWeight: 650, letterSpacing: "-0.01em" },
  treat: { fontSize: 14, fontWeight: 450, color: "var(--sub)" },
  meta: { margin: "3px 0 0", fontSize: 12.5, color: "var(--sub)", fontVariantNumeric: "tabular-nums" },

  cal: { position: "absolute", top: 46, right: 0, zIndex: 15, width: 304, boxSizing: "border-box", padding: 14, borderRadius: 18, background: "var(--win)", boxShadow: "0 0 0 1px var(--line), 0 18px 48px rgba(0,0,0,0.22)", transformOrigin: "top right" },
  calHead: { display: "flex", alignItems: "center", gap: 6, padding: "0 2px 10px 6px" },
  calTitle: { marginRight: "auto", fontSize: 15.5, fontWeight: 650 },
  calGrid: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 2 },
  calWeek: { padding: "2px 0 6px", fontSize: 11.5, color: "var(--sub)", textAlign: "center" },
  calDay: { height: 42, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 0, padding: 0, border: "none", borderRadius: 10, background: "transparent", color: "var(--text)" },
  calOn: { background: "var(--accent-btn)", color: "#fff" },
  calNum: { fontSize: 14, fontWeight: 500, lineHeight: 1.25, fontVariantNumeric: "tabular-nums" },
  calCount: { height: 12, fontSize: 10.5, lineHeight: "12px", fontWeight: 600, color: "var(--accent)" },
  calFoot: { margin: "8px 0 0", fontSize: 11.5, color: "var(--sub)", textAlign: "center" },

  form: { display: "flex", flexDirection: "column", gap: 14 },
  formRow: { display: "flex", gap: 10, flexWrap: "wrap" },
  slots: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(72px, 1fr))", gap: 6, maxHeight: 190, overflowY: "auto", padding: 2 },
  slot: { height: 36, border: "none", borderRadius: 9, background: "var(--hover)", color: "var(--text)", fontSize: 13.5, fontWeight: 550, fontVariantNumeric: "tabular-nums" },
  slotOn: { background: "var(--accent-btn)", color: "#fff" },
  slotOff: { opacity: 0.3, textDecoration: "line-through" },
};
