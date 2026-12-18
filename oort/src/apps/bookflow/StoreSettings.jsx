import { useState } from "react";
import Icon from "../../shared/Icon.jsx";
import { useBookflow, activeTreatments, saveTreatment, removeTreatment, setDayClosed, setOpenOnHolidays, saveHours } from "./data/db.js";
import { koreanHolidays } from "./data/holidays.js";
import { addDays, dayLabel, formatWon, localDate, WEEKDAY_KO } from "./data/time.js";
import { Card, Field, Modal, Toggle, report, ui } from "./ui.jsx";

// ③ 매장 설정: 임시 휴무 / 공휴일 / 시술·가격 / 영업시간·점심시간·베드 수

export default function StoreSettings({ store, say }) {
  return (
    <div style={ui.page}>
      <h1 style={ui.h1}>매장 설정</h1>
      <div style={ui.grid2}>
        <Card icon="calendar" title="임시 휴무 · 예약 마감" desc="갑자기 쉬는 날, 한 번 누르면 그날 손님 예약을 바로 막아요. (이미 잡힌 예약은 그대로예요)">
          <Closures store={store} say={say} />
        </Card>
        <Card icon="sparkle" title="공휴일 진료" desc="설날·추석·대체공휴일 같은 공휴일은 기본으로 예약을 받지 않아요.">
          <Holidays store={store} say={say} />
        </Card>
      </div>
      <div style={ui.grid2}>
        <Treatments store={store} say={say} />
        <Card icon="clock" title="영업시간 · 점심시간 · 베드 수" desc="점심시간에는 예약을 받지 않고, 같은 시간엔 베드 수만큼만 받아요.">
          <Hours key={JSON.stringify([store.business_hours, store.lunch_start, store.lunch_end, store.capacity])} store={store} say={say} />
        </Card>
      </div>
    </div>
  );
}

// ───────────── 임시 휴무 ─────────────

function Closures({ store, say }) {
  const today = localDate();
  const tomorrow = addDays(today, 1);
  const [newDate, setNewDate] = useState("");
  const closed = new Set(store.closed_dates);
  const later = store.closed_dates.filter((d) => d > tomorrow);

  const toggle = (date, next) => report(setDayClosed(date, next), say, next ? `${dayLabel(date)} 예약을 마감했어요.` : `${dayLabel(date)} 예약을 다시 열었어요.`);

  const big = (label, date) => {
    const on = closed.has(date);
    return (
      <button role="switch" aria-checked={on} onClick={() => toggle(date, !on)} style={{ ...s.bigSwitch, ...(on ? s.bigSwitchOn : {}) }}>
        <span>
          <b style={{ display: "block", fontSize: 15 }}>{label} {on ? "휴무" : "영업"}</b>
          <span style={{ fontSize: 12, opacity: 0.8 }}>{dayLabel(date)}</span>
        </span>
        <span style={{ fontSize: 12, fontWeight: 700 }}>{on ? "눌러서 다시 열기" : "눌러서 마감"}</span>
      </button>
    );
  };

  return (
    <div style={s.col}>
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {big("오늘", today)}
        {big("내일", tomorrow)}
      </div>
      <div style={{ display: "flex", gap: 8 }}>
        <input type="date" style={ui.input} value={newDate} min={today} onChange={(e) => setNewDate(e.target.value)} aria-label="휴무로 지정할 날짜" />
        <button style={{ ...ui.ghost, flex: "none", height: 40 }} disabled={!newDate} onClick={() => toggle(newDate, true) && setNewDate("")}>
          <Icon name="plus" size={16} /> 휴무 추가
        </button>
      </div>
      {later.length > 0 && (
        <ul style={s.chips}>
          {later.map((d) => (
            <li key={d} style={s.chip}>
              {d.slice(0, 4)}년 {dayLabel(d)}
              <button style={s.chipX} onClick={() => toggle(d, false)} aria-label={`${dayLabel(d)} 휴무 취소`}><Icon name="close" size={13} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ───────────── 공휴일 ─────────────

function Holidays({ store, say }) {
  const today = localDate();
  const year = Number(today.slice(0, 4));
  const upcoming = [...koreanHolidays(year), ...koreanHolidays(year + 1)].filter(([d]) => d >= today && d < addDays(today, 366)).slice(0, 6);
  const on = store.open_on_holidays;
  return (
    <div style={s.col}>
      <div style={s.line}>
        <span>
          <b style={{ display: "block", fontSize: 14.5 }}>공휴일 정상 진료</b>
          <span style={ui.sub}>{on ? "공휴일에도 그 요일 영업시간대로 예약을 받아요." : "공휴일은 자동으로 쉬어요."}</span>
        </span>
        <Toggle on={on} label="공휴일 정상 진료" onChange={(v) => report(setOpenOnHolidays(v), say, v ? "공휴일에도 예약을 받아요." : "공휴일은 자동으로 쉬어요.")} />
      </div>
      <ul style={s.holidays}>
        {upcoming.map(([date, name]) => (
          <li key={date} style={s.holiday}>
            <span style={{ fontWeight: 700 }}>{dayLabel(date)}</span>
            <span style={{ color: "var(--sub)" }}>{name}</span>
            <span style={{ marginLeft: "auto", fontWeight: 700, color: on ? "var(--accent)" : "var(--sub)" }}>{on ? "영업" : "휴무"}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

// ───────────── 시술·가격 ─────────────

function Treatments({ store, say }) {
  const { db } = useBookflow();
  const list = activeTreatments(db, store.id);
  const [editing, setEditing] = useState(null); // null = 닫힘, {} = 새 시술, {id,…} = 수정

  return (
    <Card icon="check" title={`시술·가격표 (${list.length}개)`} desc="추가·수정·삭제하면 손님 예약창과 AI 상담 답변에 바로 반영돼요.">
      <div style={s.col}>
        <button style={{ ...ui.ghost, alignSelf: "flex-start", color: "var(--accent)" }} onClick={() => setEditing({})}>
          <Icon name="plus" size={16} /> 시술 추가
        </button>
        {list.length === 0 && <p style={ui.sub}>등록된 시술이 없어요.</p>}
        <ul style={s.treatments}>
          {list.map((t) => (
            <li key={t.id} style={s.treatment}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <b style={{ fontSize: 14.5 }}>{t.name}</b>
                <p style={s.tMeta}>{t.duration_min}분 · {formatWon(t.price)}</p>
                {t.description && <p style={s.tDesc}>{t.description}</p>}
                {t.caution && <p style={{ ...s.tDesc, color: "#d97706" }}>주의: {t.caution}</p>}
              </div>
              <button style={ui.iconBtn} onClick={() => setEditing(t)} aria-label={`${t.name} 수정`} title="수정"><Icon name="edit" size={16} /></button>
            </li>
          ))}
        </ul>
      </div>
      {editing && <TreatmentForm initial={editing} onClose={() => setEditing(null)} say={say} />}
    </Card>
  );
}

function TreatmentForm({ initial, onClose, say }) {
  const isNew = !initial.id;
  const [f, setF] = useState({
    name: initial.name ?? "",
    duration_min: initial.duration_min ?? 30,
    price: initial.price ?? 0,
    description: initial.description ?? "",
    caution: initial.caution ?? "",
  });
  const [error, setError] = useState(null);
  const [askDelete, setAskDelete] = useState(false);
  const ch = (k) => (e) => setF({ ...f, [k]: e.target.value });

  function submit(e) {
    e.preventDefault();
    const res = saveTreatment({ ...f, id: initial.id });
    if (!res.ok) return setError(res.error);
    say(isNew ? `${f.name.trim()} 시술을 추가했어요.` : `${f.name.trim()} 시술을 고쳤어요.`);
    onClose();
  }

  function remove() {
    if (report(removeTreatment(initial.id), say, `${initial.name} 시술을 삭제했어요.`)) onClose();
  }

  return (
    <Modal title={isNew ? "시술 추가" : "시술 수정"} onClose={onClose}>
      <form style={s.col} onSubmit={submit}>
        <Field label="시술 이름"><input style={ui.input} value={f.name} onChange={ch("name")} placeholder="예: 아쿠아필" autoFocus /></Field>
        <div style={{ display: "flex", gap: 10 }}>
          <Field label="소요시간 (분)" style={{ flex: 1 }}><input style={ui.input} type="number" min={5} max={600} step={5} value={f.duration_min} onChange={ch("duration_min")} /></Field>
          <Field label="가격 (원)" style={{ flex: 1 }}><input style={ui.input} type="number" min={0} step={1000} value={f.price} onChange={ch("price")} /></Field>
        </div>
        <Field label="한 줄 설명 (선택)"><input style={ui.input} value={f.description} onChange={ch("description")} placeholder="손님 예약창에 보여요" /></Field>
        <Field label="주의사항 (선택)"><input style={ui.input} value={f.caution} onChange={ch("caution")} placeholder="예: 시술 후 3일간 사우나를 피해 주세요" /></Field>
        {error && <p role="alert" style={ui.err}>{error}</p>}
        <div style={{ ...ui.modalBtns, justifyContent: "space-between" }}>
          {isNew ? <span /> : askDelete ? (
            <span style={ui.row}>
              <button type="button" style={{ ...ui.ghost, ...ui.danger }} onClick={remove}>정말 삭제</button>
              <button type="button" style={ui.ghost} onClick={() => setAskDelete(false)}>아니요</button>
            </span>
          ) : (
            <button type="button" style={{ ...ui.ghost, ...ui.danger }} onClick={() => setAskDelete(true)}><Icon name="trash" size={15} /> 삭제</button>
          )}
          <span style={ui.row}>
            <button type="button" style={ui.ghost} onClick={onClose}>취소</button>
            <button type="submit" style={ui.primary}>저장</button>
          </span>
        </div>
      </form>
    </Modal>
  );
}

// ───────────── 영업시간 ─────────────

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

function Hours({ store, say }) {
  const [hours, setHours] = useState(store.business_hours);
  const [lunchOn, setLunchOn] = useState(!!(store.lunch_start && store.lunch_end));
  const [lunch, setLunch] = useState({ start: store.lunch_start || "13:00", end: store.lunch_end || "14:00" });
  const [capacity, setCapacity] = useState(store.capacity);
  const [error, setError] = useState(null);

  const setDay = (day, value) => setHours({ ...hours, [day]: value });

  function submit(e) {
    e.preventDefault();
    const res = saveHours({ hours, lunch: lunchOn ? lunch : null, capacity });
    if (!res.ok) return setError(res.error);
    setError(null);
    say("영업시간을 저장했어요.");
  }

  return (
    <form style={s.col} onSubmit={submit}>
      <ul style={s.days}>
        {DAYS.map((day) => {
          const h = hours[day];
          return (
            <li key={day} style={s.day}>
              <b style={s.dayName}>{WEEKDAY_KO[day]}</b>
              <Toggle on={!!h} label={`${WEEKDAY_KO[day]}요일 영업`} onChange={(v) => setDay(day, v ? { open: "10:00", close: "20:00" } : null)} />
              {h ? (
                <>
                  <input type="time" style={s.time} value={h.open} step={1800} onChange={(e) => setDay(day, { ...h, open: e.target.value })} aria-label={`${WEEKDAY_KO[day]}요일 여는 시간`} />
                  <span style={{ color: "var(--sub)" }}>~</span>
                  <input type="time" style={s.time} value={h.close} step={1800} onChange={(e) => setDay(day, { ...h, close: e.target.value })} aria-label={`${WEEKDAY_KO[day]}요일 닫는 시간`} />
                </>
              ) : (
                <span style={{ color: "var(--sub)", fontSize: 13.5 }}>휴무</span>
              )}
            </li>
          );
        })}
      </ul>

      <div style={s.day}>
        <b style={{ ...s.dayName, width: "auto" }}>점심시간</b>
        <Toggle on={lunchOn} label="점심시간 사용" onChange={setLunchOn} />
        {lunchOn ? (
          <>
            <input type="time" style={s.time} value={lunch.start} step={1800} onChange={(e) => setLunch({ ...lunch, start: e.target.value })} aria-label="점심 시작" />
            <span style={{ color: "var(--sub)" }}>~</span>
            <input type="time" style={s.time} value={lunch.end} step={1800} onChange={(e) => setLunch({ ...lunch, end: e.target.value })} aria-label="점심 끝" />
          </>
        ) : (
          <span style={{ color: "var(--sub)", fontSize: 13.5 }}>없음</span>
        )}
      </div>

      <div style={s.day}>
        <b style={{ ...s.dayName, width: "auto" }}>베드 수 (같은 시간에 받는 손님 수)</b>
        <span style={{ ...ui.row, marginLeft: "auto" }}>
          <button type="button" style={ui.iconBtn} onClick={() => setCapacity(Math.max(1, Number(capacity) - 1))} aria-label="베드 수 줄이기"><Icon name="minus" size={16} /></button>
          <b style={{ minWidth: 28, textAlign: "center", fontSize: 17 }}>{capacity}</b>
          <button type="button" style={ui.iconBtn} onClick={() => setCapacity(Math.min(50, Number(capacity) + 1))} aria-label="베드 수 늘리기"><Icon name="plus" size={16} /></button>
        </span>
      </div>

      {error && <p role="alert" style={ui.err}>{error}</p>}
      <button type="submit" style={{ ...ui.primary, alignSelf: "flex-end" }}>영업시간 저장</button>
    </form>
  );
}

const s = {
  col: { display: "flex", flexDirection: "column", gap: 10 },
  line: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12 },

  bigSwitch: { flex: "1 1 150px", minHeight: 76, display: "flex", flexDirection: "column", alignItems: "flex-start", justifyContent: "space-between", gap: 6, padding: 14, border: "2px solid var(--line)", borderRadius: 16, background: "var(--input)", color: "var(--text)", textAlign: "left" },
  bigSwitchOn: { background: "#475569", borderColor: "#475569", color: "#fff" },
  chips: { margin: 0, padding: 0, listStyle: "none", display: "flex", gap: 6, flexWrap: "wrap" },
  chip: { display: "flex", alignItems: "center", gap: 4, padding: "5px 6px 5px 11px", borderRadius: 999, background: "var(--hover)", fontSize: 12.5, fontWeight: 600 },
  chipX: { width: 22, height: 22, display: "flex", alignItems: "center", justifyContent: "center", border: "none", borderRadius: "50%", background: "transparent", color: "var(--sub)" },

  holidays: { margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 4 },
  holiday: { display: "flex", alignItems: "center", gap: 10, padding: "7px 10px", borderRadius: 10, background: "var(--hover)", fontSize: 13 },

  treatments: { margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 },
  treatment: { display: "flex", alignItems: "center", gap: 10, padding: "10px 12px", borderRadius: 12, background: "var(--win)", border: "1px solid var(--line)" },
  tMeta: { margin: "2px 0 0", fontSize: 13, fontWeight: 600, color: "var(--accent)" },
  tDesc: { margin: "3px 0 0", fontSize: 12.5, lineHeight: 1.45, color: "var(--sub)" },

  days: { margin: 0, padding: 0, listStyle: "none", display: "flex", flexDirection: "column", gap: 6 },
  day: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", minHeight: 40, padding: "4px 10px", borderRadius: 12, background: "var(--win)", border: "1px solid var(--line)" },
  dayName: { width: 22, fontSize: 14.5 },
  time: { height: 34, boxSizing: "border-box", padding: "0 8px", border: "1px solid var(--line)", borderRadius: 8, background: "var(--input)", color: "var(--text)", fontSize: 13.5, outline: "none" },
};
