import { useState } from "react";
import Icon from "../../shared/Icon.jsx";
import { useBookflow, activeTreatments, saveTreatment, removeTreatment, setDayClosed, setOpenOnHolidays, saveHours, saveStoreInfo, applyPreset } from "./data/db.js";
import { koreanHolidays } from "./data/holidays.js";
import { INDUSTRY_LABEL, TREATMENT_PRESETS } from "./data/presets.js";
import { addDays, dayLabel, formatWon, localDate, WEEKDAY_KO } from "./data/time.js";
import { Field, Group, Header, Modal, Row, Segmented, Toggle, report, ui, GREEN } from "./ui.jsx";

// ③ 매장 설정 (오르트 모드)
// 첫 화면: 자주 쓰는 4가지가 큰 글자로 떠 있어요 (지금 값도 같이 보여요). 그 아래는 나머지.
// 글자를 누르면 그 설정 화면으로 들어가고, [매장 설정]을 누르면 돌아와요.
// 설정 조각들(Hours, Closures, Treatments …)은 쉬운 모드(easy/StoreSettings.jsx)에서도 그대로 써요.

const DAYS = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"];

const PAGES = {
  schedule: { title: "영업시간 · 쉬는 날", Page: Schedule },
  treatments: { title: "시술·가격표", Page: Treatments },
  info: { title: "매장 정보", Page: Info },
  preset: { title: "1분 자동 세팅", Page: Preset },
};

// 첫 화면에 보여줄 "지금 값" 한 줄 요약
function hoursSummary(store) {
  const open = DAYS.filter((d) => store.business_hours[d]);
  if (open.length === 0) return "모두 휴무";
  const off = DAYS.filter((d) => !store.business_hours[d]).map((d) => WEEKDAY_KO[d]);
  const first = store.business_hours[open[0]];
  return `${first.open}–${first.close}${off.length ? ` · ${off.join("·")} 휴무` : " · 매일"}`;
}

export default function StoreSettings({ store, say, onLink }) {
  const { db } = useBookflow();
  const [page, setPage] = useState(null);
  const [anim, setAnim] = useState("bf-rise");
  const today = localDate();

  const open = (key) => {
    setAnim("bf-push");
    setPage(key);
  };
  const back = () => {
    setAnim("bf-pull");
    setPage(null);
  };

  if (page) {
    const { title, Page } = PAGES[page];
    return (
      <div style={ui.page}>
        <div key={page} className={anim} style={ui.narrow}>
          <Header title={title} onBack={back} backLabel="매장 설정" />
          <Page store={store} say={say} onDone={back} />
        </div>
      </div>
    );
  }

  const closedToday = store.closed_dates.includes(today);
  const later = store.closed_dates.filter((d) => d > today).length;
  const list = activeTreatments(db, store.id);
  const minPrice = Math.min(...list.filter((t) => t.price > 0).map((t) => t.price));
  const toggleToday = () => report(setDayClosed(today, !closedToday), say, closedToday ? "오늘 예약을 다시 열었어요." : "오늘 예약을 마감했어요.");

  return (
    <div style={ui.page}>
      <div key="root" className={anim} style={s.root}>
        <Header title="매장 설정" />

        <div style={s.tiles}>
          <Tile title="영업시간 · 쉬는 날" value={hoursSummary(store)} sub={later ? `임시 휴무 ${later}일 예정` : store.open_on_holidays ? "공휴일 정상 진료" : "공휴일은 쉬어요"} onClick={() => open("schedule")} />
          <Tile title="시술 · 가격" value={`${list.length}개`} sub={Number.isFinite(minPrice) ? `${formatWon(minPrice)}부터` : "시술을 추가해 주세요"} onClick={() => open("treatments")} />
          <Tile title="매장 정보" value={store.phone || "전화번호 없음"} sub={store.address || "주소 · 주차 안내를 넣어 주세요"} onClick={() => open("info")} />
          <Tile
            title="오늘 휴무"
            value={closedToday ? "오늘은 쉬어요" : "오늘 영업 중"}
            sub={closedToday ? "손님 예약이 막혀 있어요" : "누르면 오늘 예약을 바로 막아요"}
            onClick={toggleToday}
            role="switch"
            checked={closedToday}
            right={<span style={{ ...ui.toggle, background: closedToday ? GREEN : "var(--line)" }}><span style={{ ...ui.knob, transform: closedToday ? "translateX(20px)" : "none" }} /></span>}
          />
        </div>

        <Group title="그 밖에">
          <Row first label="1분 자동 세팅" sub="업종만 고르면 대표 시술 10종이 채워져요" value={INDUSTRY_LABEL[store.industry] ?? ""} onClick={() => open("preset")} />
          {onLink && <Row label="예약 링크 · QR" sub="손님에게 보낼 주소와 인쇄용 QR" onClick={onLink} />}
        </Group>
      </div>
    </div>
  );
}

// 큰 글자 타일 하나. 상자 없이 떠 있다가, 마우스를 올리면 밑줄이 길어지고 바탕이 살짝 생겨요.
function Tile({ title, value, sub, onClick, right, role, checked }) {
  return (
    <button className="bf-tile" style={s.tile} onClick={onClick} role={role} aria-checked={role ? checked : undefined}>
      <span className="bf-tile-in" style={s.tileIn}>
        <span style={s.tileTop}>
          <span style={s.tileTitle}>{title}</span>
          {right ?? <span style={s.tileArrow}><Icon name="next" size={17} stroke={2.2} /></span>}
        </span>
        <span className="bf-tile-bar" style={s.tileBar} />
        <span style={s.tileValue}>{value}</span>
        <span style={s.tileSub}>{sub}</span>
      </span>
    </button>
  );
}

// ───────────── 영업시간 · 쉬는 날 (한 화면) ─────────────

function Schedule({ store, say }) {
  return (
    <>
      <Hours key={JSON.stringify([store.business_hours, store.lunch_start, store.lunch_end, store.capacity])} store={store} say={say} />
      <Closures store={store} say={say} />
      <Holidays store={store} say={say} />
    </>
  );
}

// 임시 휴무
export function Closures({ store, say }) {
  const today = localDate();
  const tomorrow = addDays(today, 1);
  const [newDate, setNewDate] = useState("");
  const closed = new Set(store.closed_dates);
  const later = store.closed_dates.filter((d) => d > tomorrow).sort();

  const toggle = (date, next) => report(setDayClosed(date, next), say, next ? `${dayLabel(date)} 예약을 마감했어요.` : `${dayLabel(date)} 예약을 다시 열었어요.`);

  return (
    <Group title="임시 휴무" footer="휴무로 바꾸면 그날 손님 예약이 막혀요. 이미 잡힌 예약은 그대로예요.">
      <Row first label="오늘" sub={dayLabel(today)} right={<Toggle on={closed.has(today)} label="오늘 휴무" onChange={(v) => toggle(today, v)} />} />
      <Row label="내일" sub={dayLabel(tomorrow)} right={<Toggle on={closed.has(tomorrow)} label="내일 휴무" onChange={(v) => toggle(tomorrow, v)} />} />
      {later.map((d) => (
        <Row key={d} label={`${d.slice(0, 4)}년 ${dayLabel(d)}`} right={<button style={{ ...ui.textBtn, ...ui.danger }} onClick={() => toggle(d, false)} aria-label={`${dayLabel(d)} 휴무 취소`}>취소</button>} />
      ))}
      <div style={{ ...s.addRow, ...ui.rowLine }}>
        <input type="date" style={{ ...ui.input, flex: 1 }} value={newDate} min={today} onChange={(e) => setNewDate(e.target.value)} aria-label="휴무로 지정할 날짜" />
        <button style={{ ...ui.tinted, height: 40 }} disabled={!newDate} onClick={() => toggle(newDate, true) && setNewDate("")}>휴무 추가</button>
      </div>
    </Group>
  );
}

// 공휴일
export function Holidays({ store, say }) {
  const today = localDate();
  const year = Number(today.slice(0, 4));
  const upcoming = [...koreanHolidays(year), ...koreanHolidays(year + 1)].filter(([d]) => d >= today && d < addDays(today, 366)).slice(0, 4);
  const on = store.open_on_holidays;
  return (
    <Group title="공휴일" footer={on ? "공휴일에도 그 요일 영업시간대로 예약을 받아요." : "설날·추석·대체공휴일에는 자동으로 예약을 받지 않아요."}>
      <Row first label="공휴일 정상 진료" right={<Toggle on={on} label="공휴일 정상 진료" onChange={(v) => report(setOpenOnHolidays(v), say, v ? "공휴일에도 예약을 받아요." : "공휴일은 자동으로 쉬어요.")} />} />
      {upcoming.map(([date, name]) => (
        <Row key={date} label={name} sub={dayLabel(date)} value={on ? "영업" : "휴무"} />
      ))}
    </Group>
  );
}

// ───────────── 시술·가격 ─────────────

export function Treatments({ store, say }) {
  const { db } = useBookflow();
  const list = activeTreatments(db, store.id);
  const [editing, setEditing] = useState(null); // null = 닫힘, {} = 새 시술, {id,…} = 수정

  return (
    <>
      <Group footer="고치면 손님 예약창과 AI 상담 답변에 바로 반영돼요.">
        {list.map((t, i) => (
          <Row key={t.id} first={i === 0} label={t.name} sub={[`${t.duration_min}분`, t.description].filter(Boolean).join(" · ")} value={formatWon(t.price)} onClick={() => setEditing(t)} />
        ))}
        <button className="bf-row" style={{ ...ui.row, ...ui.rowBtn, ...(list.length ? ui.rowLine : {}), color: "var(--accent)", fontSize: 14.5, fontWeight: 500 }} onClick={() => setEditing({})}>
          <Icon name="plus" size={16} stroke={2.2} /> 시술 추가
        </button>
      </Group>
      {editing && <TreatmentForm initial={editing} onClose={() => setEditing(null)} say={say} />}
    </>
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
        <div style={{ ...ui.modalBtns, justifyContent: "space-between", alignItems: "center" }}>
          {isNew ? <span /> : askDelete ? (
            <span style={ui.row2}>
              <button type="button" style={{ ...ui.plain, ...ui.danger }} onClick={remove}>정말 삭제</button>
              <button type="button" style={ui.plain} onClick={() => setAskDelete(false)}>아니요</button>
            </span>
          ) : (
            <button type="button" style={{ ...ui.textBtn, ...ui.danger }} onClick={() => setAskDelete(true)}>삭제</button>
          )}
          <span style={ui.row2}>
            <button type="button" style={ui.plain} onClick={onClose}>취소</button>
            <button type="submit" style={ui.primary}>저장</button>
          </span>
        </div>
      </form>
    </Modal>
  );
}

// ───────────── 영업시간 · 점심시간 · 베드 수 ─────────────
// 여는 요일은 동그라미로 고르고, 시간은 한 줄만. 요일마다 시간이 다를 때만 [요일마다 다르게]를 켜요.

const sameHours = (hours) => {
  const open = DAYS.map((d) => hours[d]).filter(Boolean);
  return open.every((h) => h.open === open[0].open && h.close === open[0].close);
};

export function Hours({ store, say }) {
  const [hours, setHours] = useState(store.business_hours);
  const [each, setEach] = useState(!sameHours(store.business_hours));
  const [lunchOn, setLunchOn] = useState(!!(store.lunch_start && store.lunch_end));
  const [lunch, setLunch] = useState({ start: store.lunch_start || "13:00", end: store.lunch_end || "14:00" });
  const [capacity, setCapacity] = useState(store.capacity);
  const [error, setError] = useState(null);

  const openDays = DAYS.filter((d) => hours[d]);
  const common = hours[openDays[0]] ?? { open: "10:00", close: "20:00" };
  const dirty = JSON.stringify([hours, lunchOn && lunch, Number(capacity)]) !== JSON.stringify([store.business_hours, !!(store.lunch_start && store.lunch_end) && { start: store.lunch_start, end: store.lunch_end }, store.capacity]);

  const edit = (next) => {
    setHours(next);
    setError(null);
  };
  const toggleDay = (day) => edit({ ...hours, [day]: hours[day] ? null : { ...common } });
  // 한 줄 모드에서는 여는 날 전부에 같은 시간을 넣어요
  const setCommon = (patch) => edit(Object.fromEntries(DAYS.map((d) => [d, hours[d] ? { ...common, ...patch } : null])));
  const setDay = (day, patch) => edit({ ...hours, [day]: { ...hours[day], ...patch } });
  const switchEach = (on) => {
    setEach(on);
    if (!on) setCommon({});
  };

  function submit(e) {
    e.preventDefault();
    const res = saveHours({ hours, lunch: lunchOn ? lunch : null, capacity });
    if (!res.ok) return setError(res.error);
    say("영업시간을 저장했어요.");
  }

  const times = (value, onChange, labels) => (
    <span style={s.times}>
      <input type="time" style={s.time} value={value[0]} step={1800} onChange={(e) => onChange(0, e.target.value)} aria-label={labels[0]} />
      <span style={{ color: "var(--sub)" }}>–</span>
      <input type="time" style={s.time} value={value[1]} step={1800} onChange={(e) => onChange(1, e.target.value)} aria-label={labels[1]} />
    </span>
  );

  return (
    <form style={s.form} onSubmit={submit}>
      <Group title="영업시간" footer="점심시간에는 예약을 받지 않고, 같은 시간에는 베드 수만큼만 받아요.">
        <div style={s.dayRow} role="group" aria-label="여는 요일">
          {DAYS.map((day) => {
            const on = !!hours[day];
            return (
              <button key={day} type="button" aria-pressed={on} aria-label={`${WEEKDAY_KO[day]}요일 ${on ? "영업" : "휴무"}`} onClick={() => toggleDay(day)} style={{ ...s.dayChip, ...(on ? s.dayChipOn : {}) }}>
                {WEEKDAY_KO[day]}
              </button>
            );
          })}
        </div>

        {openDays.length === 0 ? (
          <Row label="모든 요일이 휴무예요" sub="여는 요일을 눌러 주세요" />
        ) : each ? (
          openDays.map((day) => {
            const h = hours[day];
            const ko = WEEKDAY_KO[day];
            return <Row key={day} label={`${ko}요일`} right={times([h.open, h.close], (k, v) => setDay(day, { [k ? "close" : "open"]: v }), [`${ko}요일 여는 시간`, `${ko}요일 닫는 시간`])} />;
          })
        ) : (
          <Row label="시간" sub={`${openDays.map((d) => WEEKDAY_KO[d]).join(" ")}`} right={times([common.open, common.close], (k, v) => setCommon({ [k ? "close" : "open"]: v }), ["여는 시간", "닫는 시간"])} />
        )}
        <Row label="요일마다 다르게" right={<Toggle on={each} label="요일마다 다르게" onChange={switchEach} />} />
        <Row
          label="점심시간"
          right={
            <>
              {lunchOn && times([lunch.start, lunch.end], (k, v) => setLunch({ ...lunch, [k ? "end" : "start"]: v }), ["점심 시작", "점심 끝"])}
              <Toggle on={lunchOn} label="점심시간 사용" onChange={setLunchOn} />
            </>
          }
        />
        <Row
          label="베드 수"
          sub="같은 시간에 받는 손님 수"
          right={
            <span style={s.stepper}>
              <button type="button" style={s.stepBtn} onClick={() => setCapacity(Math.max(1, Number(capacity) - 1))} aria-label="베드 수 줄이기"><Icon name="minus" size={15} stroke={2.2} /></button>
              <b style={s.stepNum}>{capacity}</b>
              <button type="button" style={s.stepBtn} onClick={() => setCapacity(Math.min(50, Number(capacity) + 1))} aria-label="베드 수 늘리기"><Icon name="plus" size={15} stroke={2.2} /></button>
            </span>
          }
        />
      </Group>
      {error && <p role="alert" style={ui.err}>{error}</p>}
      {dirty && <button type="submit" className="bf-rise" style={{ ...ui.primary, height: 44 }}>영업시간 저장</button>}
    </form>
  );
}

// ───────────── 매장 정보 (AI 상담 봇이 이 내용으로 안내해요) ─────────────

export function Info({ store, say, onDone }) {
  const [f, setF] = useState({ phone: store.phone ?? "", address: store.address ?? "", parking_info: store.parking_info ?? "" });
  const ch = (k) => (e) => setF({ ...f, [k]: e.target.value });

  function submit(e) {
    e.preventDefault();
    if (report(saveStoreInfo(f), say, "매장 정보를 저장했어요.")) onDone?.();
  }

  return (
    <form style={s.formWide} onSubmit={submit}>
      <Group footer="AI 상담이 위치·주차·전화 문의에 이 내용으로 답해요.">
        <div style={{ ...ui.pad, ...s.col }}>
          <Field label="전화번호"><input style={ui.input} value={f.phone} onChange={ch("phone")} placeholder="02-000-0000" inputMode="tel" /></Field>
          <Field label="주소 · 오시는 길"><input style={ui.input} value={f.address} onChange={ch("address")} placeholder="예: 서울 강남구 테헤란로 1, 3층" /></Field>
          <Field label="주차 안내"><input style={ui.input} value={f.parking_info} onChange={ch("parking_info")} placeholder="예: 건물 지하주차장 1시간 무료" /></Field>
        </div>
      </Group>
      <button type="submit" style={{ ...ui.primary, height: 44 }}>저장</button>
    </form>
  );
}

// ───────────── 1분 자동 세팅 ─────────────

export function Preset({ store, say, onDone }) {
  const [industry, setIndustry] = useState(store.industry in TREATMENT_PRESETS ? store.industry : Object.keys(TREATMENT_PRESETS)[0]);
  const [capacity, setCapacity] = useState(store.capacity);
  const [replace, setReplace] = useState(true);
  const preset = TREATMENT_PRESETS[industry];

  function apply() {
    if (report(applyPreset({ industry, replace, capacity }), say, replace ? `${INDUSTRY_LABEL[industry]} 시술 ${preset.length}종으로 세팅했어요.` : "업종과 베드 수를 저장했어요.")) onDone?.();
  }

  return (
    <div style={s.formWide}>
      <Group title="업종">
        <div style={{ ...ui.pad, display: "flex", flexWrap: "wrap", gap: 6 }}>
          {Object.keys(TREATMENT_PRESETS).map((k) => (
            <button key={k} type="button" aria-pressed={k === industry} style={{ ...ui.plain, ...(k === industry ? { background: "var(--accent-btn)", color: "#fff" } : {}) }} onClick={() => setIndustry(k)}>{INDUSTRY_LABEL[k]}</button>
          ))}
        </div>
      </Group>

      <Group>
        <Row
          first
          label="베드 수"
          right={<Segmented label="베드 수" options={[1, 2, 3, 4, 5].map((n) => ({ key: n, label: String(n) }))} value={Number(capacity)} onChange={setCapacity} />}
        />
        <Row label="지금 시술표를 새 것으로 바꾸기" sub={replace ? "지금 시술은 숨겨지고, 지난 예약 기록은 남아요." : "시술표는 그대로 두고 업종·베드 수만 바꿔요."} right={<Toggle on={replace} label="시술표 바꾸기" onChange={setReplace} />} />
      </Group>

      <Group title={`채워질 시술 ${preset.length}종`}>
        {preset.map((t, i) => (
          <Row key={t.name} first={i === 0} label={t.name} sub={`${t.duration_min}분`} value={formatWon(t.price)} />
        ))}
      </Group>

      <button type="button" style={{ ...ui.primary, height: 44 }} onClick={apply}>이대로 세팅하기</button>
    </div>
  );
}

const s = {
  root: { width: "100%", maxWidth: 720, margin: "0 auto", display: "flex", flexDirection: "column", gap: 22 },
  tiles: { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 6, margin: "0 -14px" },
  tile: { minHeight: 148, display: "block", padding: 0, border: "none", borderRadius: 22, background: "transparent", color: "var(--text)", textAlign: "left" },
  tileIn: { height: "100%", boxSizing: "border-box", display: "flex", flexDirection: "column", alignItems: "flex-start", padding: "20px 22px" },
  tileTop: { alignSelf: "stretch", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10 },
  tileTitle: { fontSize: 23, fontWeight: 700, letterSpacing: "-0.03em", lineHeight: 1.25 },
  tileArrow: { display: "flex", color: "var(--sub)", opacity: 0.55 },
  tileBar: { display: "block", height: 4, margin: "9px 0 14px", borderRadius: 2 },
  tileValue: { fontSize: 15, fontWeight: 600, fontVariantNumeric: "tabular-nums" },
  tileSub: { marginTop: 3, maxWidth: "100%", fontSize: 13, color: "var(--sub)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },

  col: { display: "flex", flexDirection: "column", gap: 12 },
  form: { display: "flex", flexDirection: "column", gap: 14 },
  formWide: { display: "flex", flexDirection: "column", gap: 22 },
  addRow: { display: "flex", gap: 8, padding: "10px 12px 10px 16px" },
  dayRow: { display: "flex", justifyContent: "space-between", gap: 6, padding: "14px 16px" },
  dayChip: { width: 40, height: 40, flex: "none", border: "none", borderRadius: "50%", background: "var(--hover)", color: "var(--sub)", fontSize: 14.5, fontWeight: 550 },
  dayChipOn: { background: "var(--accent-btn)", color: "#fff", fontWeight: 650 },
  times: { display: "inline-flex", alignItems: "center", gap: 6 },
  time: { height: 32, boxSizing: "border-box", padding: "0 6px", border: "none", borderRadius: 8, background: "var(--hover)", color: "var(--text)", fontSize: 13.5, outline: "none", fontVariantNumeric: "tabular-nums" },
  stepper: { display: "inline-flex", alignItems: "center", borderRadius: 9, background: "var(--hover)" },
  stepBtn: { width: 36, height: 32, display: "flex", alignItems: "center", justifyContent: "center", border: "none", borderRadius: 9, background: "transparent", color: "var(--text)" },
  stepNum: { minWidth: 26, textAlign: "center", fontSize: 15, fontWeight: 650, fontVariantNumeric: "tabular-nums" },
};
