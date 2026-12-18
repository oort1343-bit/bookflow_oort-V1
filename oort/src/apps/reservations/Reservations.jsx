import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "../../shared/Icon.jsx";
import SetupForm from "./SetupForm.jsx";
import {
  useBookflow, loadConfig, sync, setStatus, addReservation, openRenewal, hasBridge,
  normalize, statusInfo, todayStr, shiftDate, prettyDate, clock,
} from "./store.js";

// 📅 예약 관리 메인 화면 (원장님용)

const INACTIVE = ["CANCELLED", "CANCELED", "NO_SHOW", "NOSHOW"];
const ACTIONS = [
  { status: "CONFIRMED", label: "예약확정", color: "#2563eb" },
  { status: "COMPLETED", label: "시술완료", color: "#16a34a" },
  { status: "CANCELLED", label: "노쇼·취소", color: "#6b7280" },
];

export default function Reservations() {
  const { config, snapshot, syncing, error, lastSyncAt } = useBookflow();
  const [date, setDate] = useState(todayStr());
  const [showSetup, setShowSetup] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [toast, setToast] = useState(null);
  const picker = useRef(null);

  useEffect(() => {
    loadConfig().then((c) => c?.configured && sync());
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  const all = useMemo(() => (snapshot?.reservations || []).map(normalize), [snapshot]);
  const today = useMemo(
    () => all.filter((r) => r.date === date).sort((a, b) => a.time.localeCompare(b.time)),
    [all, date]
  );
  const count = (fn) => today.filter(fn).length;

  if (!hasBridge()) {
    return <div style={s.center}><p style={s.sub}>예약 관리는 데스크톱 앱(.exe)에서 동작해요.</p></div>;
  }
  if (!config) return <div style={s.center}><p style={s.sub}>불러오는 중…</p></div>;

  if (!config.configured || showSetup) {
    return (
      <div style={s.setupPage}>
        <div style={s.setupCard}>
          <div style={s.setupHead}>
            <h2 style={s.h2}>예약 관리 초기 설정</h2>
            {config.configured && <button style={s.ghost} onClick={() => setShowSetup(false)}>닫기</button>}
          </div>
          <p style={s.sub}>BookFlow 웹사이트와 같은 Google Drive 파일을 쓰도록 한 번만 등록해 주세요.</p>
          <SetupForm onDone={() => setShowSetup(false)} />
        </div>
      </div>
    );
  }

  const lock = snapshot?.lock;

  async function changeStatus(r, status) {
    if (r.status === status || (status === "CANCELLED" && INACTIVE.includes(r.status))) return;
    setBusyId(r.id);
    const res = await setStatus(r.id, status);
    setBusyId(null);
    setToast(res.ok ? { ok: true, text: `${r.name} 님 → ${statusInfo(status).label} (웹사이트에 반영됨)` } : { ok: false, text: res.error });
  }

  function openPicker() {
    try {
      picker.current?.showPicker();
    } catch {
      picker.current?.focus();
    }
  }

  return (
    <div style={s.page}>
      {/* 윗줄: 날짜 이동 + 동기화 */}
      <header style={s.head}>
        <div style={s.dateNav}>
          <button style={s.navBtn} onClick={() => setDate(shiftDate(date, -1))} aria-label="이전 날짜" title="이전 날짜"><Icon name="back" size={18} /></button>
          <button style={s.dateBtn} onClick={openPicker} title="달력에서 날짜 고르기">
            <Icon name="calendar" size={17} />
            {prettyDate(date)}
          </button>
          <input
            ref={picker}
            type="date"
            value={date}
            onChange={(e) => e.target.value && setDate(e.target.value)}
            style={s.hiddenDate}
            tabIndex={-1}
            aria-hidden="true"
          />
          <button style={s.navBtn} onClick={() => setDate(shiftDate(date, 1))} aria-label="다음 날짜" title="다음 날짜"><Icon name="next" size={18} /></button>
          {date !== todayStr() && <button style={s.todayBtn} onClick={() => setDate(todayStr())}>오늘</button>}
        </div>

        <div style={s.headRight}>
          <span style={s.syncText} title={error || ""}>
            <span style={{ ...s.dot, background: error ? "#dc2626" : syncing ? "#f59e0b" : "#16a34a" }} />
            {syncing ? "동기화 중…" : lastSyncAt ? `마지막 동기화 ${clock(lastSyncAt)}` : "아직 동기화 전"}
          </span>
          <button style={s.ghost} onClick={() => sync()} disabled={syncing}>🔄 지금 동기화</button>
          <button style={s.iconBtn} onClick={() => setShowSetup(true)} title="예약 관리 설정" aria-label="예약 관리 설정"><Icon name="sliders" size={17} /></button>
        </div>
      </header>

      <div style={s.bar}>
        <div style={s.chips}>
          <span style={s.store}>{snapshot?.store?.store_name || config.storeCode}</span>
          <Chip label="전체" n={today.length} color="var(--text)" />
          <Chip label="확정" n={count((r) => r.status === "CONFIRMED")} color="#2563eb" />
          <Chip label="완료" n={count((r) => r.status === "COMPLETED")} color="#16a34a" />
          <Chip label="노쇼·취소" n={count((r) => INACTIVE.includes(r.status))} color="#6b7280" />
        </div>
        <button style={s.addBtn} onClick={() => setShowNew(true)} disabled={lock?.locked}>
          <Icon name="plus" size={16} /> 새 예약 수동 등록
        </button>
      </div>

      {error && <div style={s.error}>⚠️ {error}</div>}

      {/* 타임라인 */}
      <div style={s.timeline}>
        {!snapshot && !error && <p style={s.empty}>드라이브에서 예약을 불러오는 중…</p>}
        {snapshot && today.length === 0 && <p style={s.empty}>이 날은 예약이 없어요.</p>}
        {today.map((r) => {
          const st = statusInfo(r.status);
          const off = INACTIVE.includes(r.status);
          return (
            <div key={r.id} style={s.row}>
              <div style={s.timeCol}>
                <span style={{ ...s.time, opacity: off ? 0.45 : 1 }}>{r.time || "--:--"}</span>
                <span style={s.dur}>{r.duration}분</span>
              </div>
              <div style={{ ...s.rail, background: st.color }} />
              <div style={{ ...s.card, opacity: off ? 0.62 : 1, borderLeftColor: st.color }}>
                <div style={s.cardTop}>
                  <div style={s.who}>
                    <strong style={{ ...s.name, textDecoration: off ? "line-through" : "none" }}>{r.name}</strong>
                    {r.phone && <span style={s.meta}>{r.phone}</span>}
                    {r.source === "DESK" && <span style={s.desk}>데스크 등록</span>}
                  </div>
                  <span style={{ ...s.badge, color: st.color, background: st.soft }}>{st.label}</span>
                </div>
                {(r.service || r.memo) && (
                  <div style={s.detail}>
                    {r.service && <span>💆 {r.service}</span>}
                    {r.memo && <span style={s.memo}>📝 {r.memo}</span>}
                  </div>
                )}
                <div style={s.actions}>
                  {ACTIONS.map((a) => {
                    const on = a.status === r.status || (a.status === "CANCELLED" && off);
                    return (
                      <button
                        key={a.status}
                        style={{ ...s.act, ...(on ? { background: a.color, color: "#fff", borderColor: a.color } : { color: a.color, borderColor: a.color }) }}
                        onClick={() => changeStatus(r, a.status)}
                        disabled={busyId === r.id || lock?.locked}
                        aria-pressed={on}
                      >
                        {a.label}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {toast && <div style={{ ...s.toast, background: toast.ok ? "#111827" : "#b91c1c" }}>{toast.text}</div>}

      {showNew && (
        <NewReservation
          date={date}
          existing={all}
          onClose={() => setShowNew(false)}
          onSaved={(r) => {
            setShowNew(false);
            setDate(r.date);
            setToast({ ok: true, text: `${r.date} ${r.time} ${r.customer_name} 님 예약을 등록했어요.` });
          }}
        />
      )}

      {/* 구독 잠금 오버레이 */}
      {lock?.locked && (
        <div style={s.lock}>
          <div style={s.lockCard}>
            <div style={s.lockIcon}>🔒</div>
            <h2 style={s.lockTitle}>이용 기간이 만료되었습니다.</h2>
            <p style={s.lockText}>웹사이트에서 구독을 연장해 주세요.</p>
            {lock.status && <p style={s.lockMeta}>구독 상태: {lock.status}{lock.expiresAt ? ` · 만료일 ${new Date(lock.expiresAt).toLocaleDateString("ko-KR")}` : ""}</p>}
            <button style={s.lockBtn} onClick={() => openRenewal(lock.renewalUrl)} disabled={!lock.renewalUrl}>
              웹사이트에서 구독 연장하기 →
            </button>
            <button style={s.lockSync} onClick={() => sync()} disabled={syncing}>
              {syncing ? "확인 중…" : "연장했어요 · 다시 확인"}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

function Chip({ label, n, color }) {
  return (
    <span style={s.chip}>
      {label} <b style={{ color }}>{n}</b>
    </span>
  );
}

// ───────────── 새 예약 수동 등록 ─────────────

const toMin = (t) => {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + (m || 0);
};

function NewReservation({ date, existing, onClose, onSaved }) {
  const [f, setF] = useState({ date, time: "10:00", duration_min: 30, customer_name: "", phone: "", service: "", memo: "" });
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  const ch = (k) => (e) => setF({ ...f, [k]: e.target.value });

  // 화면에서 미리 보는 중복 체크 (최종 체크는 저장할 때 드라이브 최신 파일로 한 번 더 해요)
  const clash = useMemo(() => {
    if (!f.time) return null;
    const start = toMin(f.time);
    const end = start + (Number(f.duration_min) || 30);
    return existing.find((r) => r.date === f.date && r.time && !INACTIVE.includes(r.status) && toMin(r.time) < end && start < toMin(r.time) + r.duration);
  }, [f.date, f.time, f.duration_min, existing]);

  useEffect(() => {
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  async function submit(e) {
    e.preventDefault();
    if (!f.customer_name.trim()) return setErr("고객 이름을 입력해 주세요.");
    if (clash) return setErr(`같은 시간대에 이미 예약이 있어요: ${clash.time} ${clash.name}`);
    setBusy(true);
    setErr(null);
    const res = await addReservation({ ...f, duration_min: Number(f.duration_min) || 30 });
    setBusy(false);
    if (!res.ok) return setErr(res.error);
    onSaved({ ...f });
  }

  return (
    <div style={s.modalBg} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <form style={s.modal} onSubmit={submit}>
        <h3 style={s.h2}>+ 새 예약 수동 등록</h3>
        <p style={s.sub}>데스크 전화·방문 손님 예약을 등록하면 웹사이트에도 바로 반영돼요.</p>
        <div style={s.grid}>
          <Field label="날짜"><input type="date" style={s.input} value={f.date} onChange={ch("date")} required /></Field>
          <Field label="시간"><input type="time" style={s.input} value={f.time} onChange={ch("time")} step={300} required /></Field>
          <Field label="소요 시간">
            <select style={s.input} value={f.duration_min} onChange={ch("duration_min")}>
              {[15, 30, 45, 60, 90, 120].map((m) => <option key={m} value={m}>{m}분</option>)}
            </select>
          </Field>
          <Field label="고객 이름 *"><input style={s.input} value={f.customer_name} onChange={ch("customer_name")} autoFocus placeholder="홍길동" /></Field>
          <Field label="연락처"><input style={s.input} value={f.phone} onChange={ch("phone")} placeholder="010-0000-0000" /></Field>
          <Field label="시술/진료 항목"><input style={s.input} value={f.service} onChange={ch("service")} placeholder="예: 상담, 레이저" /></Field>
        </div>
        <Field label="메모"><input style={s.input} value={f.memo} onChange={ch("memo")} placeholder="요청 사항 등" /></Field>

        {clash && !err && <p style={s.warn}>⚠️ 같은 시간대 예약 있음: {clash.time} {clash.name}</p>}
        {err && <p style={s.formErr}>{err}</p>}

        <div style={s.modalBtns}>
          <button type="button" style={s.ghost} onClick={onClose}>취소</button>
          <button type="submit" style={s.addBtn} disabled={busy || !!clash}>{busy ? "등록 중…" : "예약 등록"}</button>
        </div>
      </form>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <label style={s.field}>
      <span style={s.label}>{label}</span>
      {children}
    </label>
  );
}

const s = {
  page: { position: "relative", flex: 1, minHeight: 0, display: "flex", flexDirection: "column" },
  center: { flex: 1, display: "flex", alignItems: "center", justifyContent: "center" },
  sub: { margin: "0 0 4px", fontSize: 13, color: "var(--sub)" },
  h2: { margin: 0, fontSize: 18, fontWeight: 800 },

  setupPage: { flex: 1, minHeight: 0, overflowY: "auto", display: "flex", justifyContent: "center", padding: "28px 20px", boxSizing: "border-box" },
  setupCard: { width: "100%", maxWidth: 560, height: "fit-content", display: "flex", flexDirection: "column", gap: 10, padding: 24, borderRadius: 18, background: "var(--side)", border: "1px solid var(--line)" },
  setupHead: { display: "flex", justifyContent: "space-between", alignItems: "center" },

  head: { flex: "none", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 12, flexWrap: "wrap", padding: "14px 22px 10px" },
  dateNav: { position: "relative", display: "flex", alignItems: "center", gap: 6 },
  navBtn: { width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid var(--line)", borderRadius: 10, background: "var(--input)", color: "var(--text)" },
  dateBtn: { height: 34, display: "flex", alignItems: "center", gap: 8, padding: "0 14px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--input)", color: "var(--text)", fontSize: 15, fontWeight: 700 },
  hiddenDate: { position: "absolute", left: 40, top: 34, width: 1, height: 1, opacity: 0, pointerEvents: "none", border: 0, padding: 0 },
  todayBtn: { height: 34, padding: "0 12px", border: "none", borderRadius: 10, background: "var(--accent-soft)", color: "var(--accent)", fontSize: 13, fontWeight: 700 },
  headRight: { display: "flex", alignItems: "center", gap: 8 },
  syncText: { display: "flex", alignItems: "center", gap: 6, fontSize: 12.5, color: "var(--sub)", fontVariantNumeric: "tabular-nums" },
  dot: { width: 8, height: 8, borderRadius: "50%" },
  ghost: { height: 34, padding: "0 12px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--input)", color: "var(--text)", fontSize: 13, fontWeight: 600 },
  iconBtn: { width: 34, height: 34, display: "flex", alignItems: "center", justifyContent: "center", border: "1px solid var(--line)", borderRadius: 10, background: "var(--input)", color: "var(--sub)" },

  bar: { flex: "none", display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap", padding: "0 22px 12px", borderBottom: "1px solid var(--line)" },
  chips: { display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" },
  store: { marginRight: 6, fontSize: 13, fontWeight: 800, color: "var(--accent)" },
  chip: { padding: "4px 10px", borderRadius: 999, background: "var(--hover)", fontSize: 12.5, color: "var(--sub)" },
  addBtn: { height: 36, display: "flex", alignItems: "center", gap: 6, padding: "0 16px", border: "none", borderRadius: 10, background: "var(--accent-btn)", color: "#fff", fontSize: 13.5, fontWeight: 700 },

  error: { margin: "10px 22px 0", padding: "10px 14px", borderRadius: 10, background: "rgba(220,38,38,0.1)", color: "var(--danger)", fontSize: 13 },

  timeline: { flex: 1, minHeight: 0, overflowY: "auto", padding: "14px 22px 24px", display: "flex", flexDirection: "column", gap: 10 },
  empty: { margin: "40px 0", textAlign: "center", color: "var(--sub)", fontSize: 14 },
  row: { display: "flex", alignItems: "stretch", gap: 12 },
  timeCol: { width: 54, flex: "none", display: "flex", flexDirection: "column", alignItems: "flex-end", paddingTop: 12 },
  time: { fontSize: 17, fontWeight: 800, fontVariantNumeric: "tabular-nums" },
  dur: { fontSize: 11, color: "var(--sub)" },
  rail: { width: 3, flex: "none", borderRadius: 2, opacity: 0.5 },
  card: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 8, padding: "12px 14px", borderRadius: 14, background: "var(--side)", border: "1px solid var(--line)", borderLeft: "4px solid" },
  cardTop: { display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 },
  who: { display: "flex", alignItems: "baseline", gap: 10, flexWrap: "wrap", minWidth: 0 },
  name: { fontSize: 15.5 },
  meta: { fontSize: 12.5, color: "var(--sub)" },
  desk: { fontSize: 11, padding: "2px 7px", borderRadius: 6, background: "var(--accent-soft)", color: "var(--accent)" },
  badge: { flex: "none", padding: "3px 10px", borderRadius: 999, fontSize: 12, fontWeight: 700 },
  detail: { display: "flex", gap: 14, flexWrap: "wrap", fontSize: 13, color: "var(--text)" },
  memo: { color: "var(--sub)" },
  actions: { display: "flex", gap: 6, flexWrap: "wrap" },
  act: { height: 30, padding: "0 14px", border: "1.5px solid", borderRadius: 8, background: "transparent", fontSize: 12.5, fontWeight: 700 },

  toast: { position: "absolute", left: "50%", bottom: 18, transform: "translateX(-50%)", zIndex: 5, padding: "10px 16px", borderRadius: 10, color: "#fff", fontSize: 13, boxShadow: "0 8px 24px rgba(0,0,0,0.25)", maxWidth: "80%" },

  modalBg: { position: "absolute", inset: 0, zIndex: 6, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(10,12,30,0.35)", backdropFilter: "blur(3px)" },
  modal: { width: "min(560px, 92%)", maxHeight: "92%", overflowY: "auto", boxSizing: "border-box", display: "flex", flexDirection: "column", gap: 10, padding: 22, borderRadius: 18, background: "var(--win)", border: "1px solid var(--line)", boxShadow: "0 24px 60px rgba(0,0,0,0.3)" },
  grid: { display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 10 },
  field: { display: "flex", flexDirection: "column", gap: 5, minWidth: 0 },
  label: { fontSize: 12, fontWeight: 700, color: "var(--sub)" },
  input: { boxSizing: "border-box", width: "100%", height: 36, padding: "0 10px", border: "1px solid var(--line)", borderRadius: 9, background: "var(--input)", color: "var(--text)", fontSize: 13.5, outline: "none" },
  warn: { margin: 0, fontSize: 13, color: "#d97706", fontWeight: 600 },
  formErr: { margin: 0, fontSize: 13, color: "var(--danger)", fontWeight: 600 },
  modalBtns: { display: "flex", justifyContent: "flex-end", gap: 8, marginTop: 4 },

  lock: { position: "absolute", inset: 0, zIndex: 10, display: "flex", alignItems: "center", justifyContent: "center", background: "rgba(15,17,35,0.35)", backdropFilter: "blur(14px) saturate(0.8)" },
  lockCard: { width: "min(420px, 88%)", display: "flex", flexDirection: "column", alignItems: "center", gap: 6, padding: "30px 28px 24px", borderRadius: 22, background: "var(--win)", border: "1px solid var(--line)", boxShadow: "0 30px 80px rgba(0,0,0,0.35)", textAlign: "center" },
  lockIcon: { fontSize: 38, marginBottom: 4 },
  lockTitle: { margin: 0, fontSize: 19, fontWeight: 800 },
  lockText: { margin: 0, fontSize: 14, color: "var(--sub)" },
  lockMeta: { margin: "4px 0 0", fontSize: 12, color: "var(--sub)" },
  lockBtn: { marginTop: 16, width: "100%", height: 44, border: "none", borderRadius: 12, background: "linear-gradient(135deg, #4f46e5, #7c3aed)", color: "#fff", fontSize: 15, fontWeight: 800 },
  lockSync: { marginTop: 6, width: "100%", height: 36, border: "none", borderRadius: 10, background: "transparent", color: "var(--sub)", fontSize: 13 },
};
