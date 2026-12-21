import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "../../shared/Icon.jsx";
import { generatePassword, newRecoveryCode, normalizeCode, strength } from "./crypto.js";
import {
  readVault, createVault, unlockWithPassword, unlockWithCode, changeMaster, changeRecoveryCode,
  saveItems, exportBackup, importBackup, getTries, failTry, resetTries,
} from "./storage.js";
import "./vault.css";

// 🔑 비밀번호 앱 화면
// 화면 순서: 처음 만들기 → 복구 코드 보여주기 → (잠김 ↔ 열림). 마스터 비밀번호를 잊으면 복구 코드로 열고 새로 정해요.
// 열려 있는 동안만 열쇠가 메모리에 있어요. 창을 닫거나, 5분 동안 손대지 않거나, 창을 내리면 잠겨요.

const IDLE_MS = 5 * 60 * 1000;
const CLIP_MS = 30 * 1000;
const MIN_MASTER = 8;

export default function VaultApp() {
  const [phase, setPhase] = useState(() => (readVault() ? "locked" : "setup"));
  const [session, setSession] = useState(null); // { dataKey, items }
  const [newCode, setNewCode] = useState(""); // 방금 만든 복구 코드 (보여주는 동안만)

  function lock() {
    setSession(null);
    setNewCode("");
    setPhase(readVault() ? "locked" : "setup");
  }

  // 자동 잠금: 5분 동안 손대지 않거나, 창을 내리면
  const rootRef = useRef(null);
  useEffect(() => {
    if (!session) return;
    let t = setTimeout(lock, IDLE_MS);
    const bump = () => { clearTimeout(t); t = setTimeout(lock, IDLE_MS); };
    const onHide = () => { if (document.hidden) lock(); };
    const el = rootRef.current;
    ["pointerdown", "keydown", "wheel"].forEach((ev) => el?.addEventListener(ev, bump));
    document.addEventListener("visibilitychange", onHide);
    return () => {
      clearTimeout(t);
      ["pointerdown", "keydown", "wheel"].forEach((ev) => el?.removeEventListener(ev, bump));
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [session]);

  let body;
  if (phase === "setup") {
    body = (
      <MasterForm
        title="비밀번호 금고 만들기"
        desc="마스터 비밀번호 하나만 기억하면 나머지 비밀번호는 여기서 꺼내 볼 수 있어요. 모든 내용은 이 컴퓨터 안에만 암호화해서 저장돼요."
        button="금고 만들기"
        onSubmit={async (master, hint) => {
          const code = newRecoveryCode();
          const { dataKey } = await createVault(master, code, hint);
          setSession({ dataKey, items: [] });
          setNewCode(code);
          setPhase("code");
        }}
        extra={<BackupImport onDone={() => setPhase("locked")} />}
      />
    );
  } else if (phase === "code") {
    body = <ShowCode code={newCode} onDone={() => { setNewCode(""); setPhase("open"); }} />;
  } else if (phase === "locked") {
    body = (
      <Unlock
        onOpen={(s) => { setSession(s); setPhase("open"); }}
        onForgot={() => setPhase("recover")}
      />
    );
  } else if (phase === "recover") {
    body = <Recover onBack={() => setPhase("locked")} onOpen={(s) => { setSession(s); setPhase("reset"); }} />;
  } else if (phase === "reset") {
    body = (
      <MasterForm
        title="새 마스터 비밀번호"
        desc="복구 코드로 열었어요. 앞으로 쓸 마스터 비밀번호를 새로 정해 주세요. 복구 코드는 그대로 다시 쓸 수 있어요."
        button="저장하고 열기"
        onSubmit={async (master, hint) => {
          await changeMaster(session.dataKey, master, hint);
          resetTries();
          setPhase("open");
        }}
      />
    );
  } else {
    body = (
      <Opened
        session={session}
        setItems={(items) => {
          setSession((s) => ({ ...s, items }));
          saveItems(session.dataKey, items);
        }}
        onLock={lock}
        onNewCode={(code) => { setNewCode(code); setPhase("code"); }}
      />
    );
  }

  return <div className="vault" ref={rootRef}>{body}</div>;
}

/* ───────── 잠긴 화면들 ───────── */

function Gate({ title, desc, children }) {
  return (
    <div className="vault-gate">
      <div className="vault-gate-box">
        <div className="vault-gate-icon"><Icon name="lock" size={30} stroke={1.5} /></div>
        <h2>{title}</h2>
        {desc && <p className="vault-desc">{desc}</p>}
        {children}
      </div>
    </div>
  );
}

function MasterForm({ title, desc, button, onSubmit, extra }) {
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [hint, setHint] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const st = strength(a);

  async function submit(e) {
    e.preventDefault();
    if (a.length < MIN_MASTER) return setErr(`${MIN_MASTER}자 이상으로 정해 주세요.`);
    if (a !== b) return setErr("두 칸의 비밀번호가 달라요.");
    if (hint && a.toLowerCase().includes(hint.toLowerCase())) return setErr("힌트에 비밀번호가 그대로 들어 있어요.");
    setBusy(true);
    try {
      await onSubmit(a, hint.trim());
    } catch {
      setErr("저장하지 못했어요. 다시 해 주세요.");
      setBusy(false);
    }
  }

  return (
    <Gate title={title} desc={desc}>
      <form onSubmit={submit} className="vault-form">
        <input type="password" autoFocus placeholder="마스터 비밀번호 (8자 이상)" value={a} onChange={(e) => { setA(e.target.value); setErr(""); }} autoComplete="new-password" />
        <Meter value={st} />
        <input type="password" placeholder="한 번 더" value={b} onChange={(e) => { setB(e.target.value); setErr(""); }} autoComplete="new-password" />
        <input placeholder="힌트 (선택, 잠긴 화면에 보여요)" value={hint} onChange={(e) => setHint(e.target.value)} />
        {err && <p className="vault-err">{err}</p>}
        <button className="ui-btn ui-btn-primary vault-wide" disabled={busy}>{busy ? "잠그는 중…" : button}</button>
      </form>
      <p className="vault-small">마스터 비밀번호는 어디에도 저장되지 않아요. 잊어버리면 다음 화면의 복구 코드로만 열 수 있어요.</p>
      {extra}
    </Gate>
  );
}

function ShowCode({ code, onDone }) {
  const [ok, setOk] = useState(false);
  function download() {
    const text = `오르트 비밀번호 금고 복구 코드\n\n${code}\n\n마스터 비밀번호를 잊었을 때 이 코드로 금고를 열 수 있어요.\n이 파일은 컴퓨터가 아닌 곳(종이, USB)에 옮겨 두고 지우는 게 안전해요.\n`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const a = Object.assign(document.createElement("a"), { href: url, download: "오르트-복구코드.txt" });
    a.click();
    URL.revokeObjectURL(url);
  }
  return (
    <Gate title="복구 코드" desc="마스터 비밀번호를 잊어버렸을 때 금고를 여는 유일한 방법이에요. 종이에 적거나 사진을 찍어 컴퓨터 밖에 보관해 주세요. 이 화면을 닫으면 다시 볼 수 없어요.">
      <div className="vault-code">{code}</div>
      <div className="vault-row">
        <button className="ui-btn" onClick={() => copyText(code, false)}><Icon name="copy" size={15} /> 복사</button>
        <button className="ui-btn" onClick={download}><Icon name="upload" size={15} /> 파일로 저장</button>
      </div>
      <label className="vault-check">
        <input type="checkbox" checked={ok} onChange={(e) => setOk(e.target.checked)} /> 복구 코드를 안전한 곳에 적어 뒀어요
      </label>
      <button className="ui-btn ui-btn-primary vault-wide" disabled={!ok} onClick={onDone}>금고 열기</button>
    </Gate>
  );
}

function useWait() {
  const [tries, setTries] = useState(getTries);
  const [now, setNow] = useState(() => Date.now());
  const left = Math.max(0, Math.ceil((tries.until - now) / 1000));
  useEffect(() => {
    if (!left) return;
    const t = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(t);
  }, [left]);
  return { left, fail: () => { setTries(failTry()); setNow(Date.now()); }, tries };
}

function Unlock({ onOpen, onForgot }) {
  const [pw, setPw] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [showHint, setShowHint] = useState(false);
  const hint = readVault()?.hint;
  const { left, fail, tries } = useWait();

  async function submit(e) {
    e.preventDefault();
    if (!pw || left) return;
    setBusy(true);
    const s = await unlockWithPassword(pw);
    setBusy(false);
    if (s) {
      resetTries();
      onOpen(s);
    } else {
      fail();
      setPw("");
      setErr("비밀번호가 맞지 않아요.");
    }
  }

  return (
    <Gate title="비밀번호 금고" desc="마스터 비밀번호를 입력하면 열려요.">
      <form onSubmit={submit} className="vault-form">
        <input type="password" autoFocus placeholder="마스터 비밀번호" value={pw} onChange={(e) => { setPw(e.target.value); setErr(""); }} disabled={!!left} autoComplete="current-password" />
        {left > 0 ? (
          <p className="vault-err">{tries.count}번 틀려서 {left}초 뒤에 다시 할 수 있어요.</p>
        ) : err ? <p className="vault-err">{err}</p> : null}
        <button className="ui-btn ui-btn-primary vault-wide" disabled={busy || !!left || !pw}>{busy ? "여는 중…" : "열기"}</button>
      </form>
      <div className="vault-links">
        {hint && (showHint ? <span className="vault-hint">힌트: {hint}</span> : <button className="vault-link" onClick={() => setShowHint(true)}>힌트 보기</button>)}
        <button className="vault-link" onClick={onForgot}>마스터 비밀번호를 잊었어요</button>
      </div>
    </Gate>
  );
}

function Recover({ onBack, onOpen }) {
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const { left, fail } = useWait();

  async function submit(e) {
    e.preventDefault();
    if (left) return;
    setBusy(true);
    const s = await unlockWithCode(normalizeCode(code));
    setBusy(false);
    if (s) onOpen(s);
    else { fail(); setErr("복구 코드가 맞지 않아요. 대시(-)나 띄어쓰기는 상관없어요."); }
  }

  return (
    <Gate title="복구 코드로 열기" desc="금고를 만들 때 받은 32자리 복구 코드를 입력해 주세요.">
      <form onSubmit={submit} className="vault-form">
        <input autoFocus className="vault-mono" placeholder="XXXX-XXXX-XXXX-…" value={code} onChange={(e) => { setCode(e.target.value); setErr(""); }} spellCheck={false} disabled={!!left} />
        {left > 0 ? <p className="vault-err">{left}초 뒤에 다시 할 수 있어요.</p> : err && <p className="vault-err">{err}</p>}
        <button className="ui-btn ui-btn-primary vault-wide" disabled={busy || !!left || normalizeCode(code).length < 39}>{busy ? "확인 중…" : "열기"}</button>
      </form>
      <div className="vault-links"><button className="vault-link" onClick={onBack}>돌아가기</button></div>
    </Gate>
  );
}

function BackupImport({ onDone }) {
  const ref = useRef(null);
  return (
    <div className="vault-links">
      <button className="vault-link" onClick={() => ref.current.click()}>백업 파일에서 가져오기</button>
      <input ref={ref} type="file" accept=".json,application/json" hidden onChange={async (e) => {
        const f = e.target.files[0];
        e.target.value = "";
        if (!f) return;
        try {
          importBackup(await f.text());
          onDone();
        } catch (er) {
          alert(er.message || "가져오지 못했어요");
        }
      }} />
    </div>
  );
}

/* ───────── 열린 화면 ───────── */

function Opened({ session, setItems, onLock, onNewCode }) {
  const items = session.items;
  const [selId, setSelId] = useState(items[0]?.id ?? null);
  const [q, setQ] = useState("");
  const [panel, setPanel] = useState(null); // "settings"
  const [toast, setToast] = useState("");
  const sel = items.find((i) => i.id === selId) || null;

  const shown = useMemo(() => {
    const k = q.trim().toLowerCase();
    return [...items]
      .filter((i) => !k || [i.title, i.url, i.user, i.note].join(" ").toLowerCase().includes(k))
      .sort((a, b) => (a.title || "").localeCompare(b.title || "", "ko"));
  }, [items, q]);

  function add() {
    const now = Date.now();
    const it = { id: `${now}-${Math.random().toString(36).slice(2, 7)}`, title: "", url: "", user: "", password: "", note: "", history: [], createdAt: now, updatedAt: now };
    setItems([it, ...items]);
    setSelId(it.id);
    setQ("");
  }
  function update(id, changes) {
    setItems(items.map((i) => (i.id === id ? { ...i, ...changes, updatedAt: Date.now() } : i)));
  }
  function remove(id) {
    if (!confirm("이 항목을 지울까요? 되돌릴 수 없어요.")) return;
    const rest = items.filter((i) => i.id !== id);
    setItems(rest);
    setSelId(rest[0]?.id ?? null);
  }
  const toastT = useRef(0);
  function say(msg) {
    setToast(msg);
    clearTimeout(toastT.current);
    toastT.current = setTimeout(() => setToast(""), 2400);
  }
  async function copy(text, what) {
    if (!text) return;
    const ok = await copyText(text, true);
    say(ok ? `${what} 복사했어요 · 30초 뒤 클립보드에서 지워져요` : "복사하지 못했어요");
  }

  return (
    <div className="vault-open">
      <aside className="vault-side">
        <div className="vault-head">
          <span className="vault-head-title">비밀번호</span>
          <span className="vault-count">{items.length}</span>
          <span style={{ marginLeft: "auto", display: "flex" }}>
            <button className="ui-icon-btn" onClick={() => setPanel("settings")} title="금고 설정" aria-label="금고 설정"><Icon name="gear" size={17} /></button>
            <button className="ui-icon-btn" onClick={onLock} title="잠그기" aria-label="잠그기"><Icon name="lock" size={17} /></button>
            <button className="ui-icon-btn" style={{ color: "var(--accent)" }} onClick={add} title="새 비밀번호" aria-label="새 비밀번호"><Icon name="plus" size={18} /></button>
          </span>
        </div>
        <label className="vault-search">
          <Icon name="search" size={15} />
          <input placeholder="사이트, 아이디 검색" value={q} onChange={(e) => setQ(e.target.value)} aria-label="비밀번호 검색" />
        </label>
        <div className="vault-list">
          {shown.length === 0 && <p className="vault-empty">{q ? "검색 결과가 없어요" : "아직 저장한 비밀번호가 없어요"}</p>}
          {shown.map((i) => (
            <div key={i.id} className={`vault-item ${i.id === selId ? "on" : "ui-row"}`} onClick={() => setSelId(i.id)}>
              <Avatar title={i.title || i.url} />
              <div style={{ minWidth: 0 }}>
                <div className="vault-item-title">{i.title || hostOf(i.url) || "이름 없음"}</div>
                <div className="vault-item-sub">{i.user || "아이디 없음"}</div>
              </div>
            </div>
          ))}
        </div>
      </aside>

      <main className="vault-main">
        {sel ? (
          <Entry key={sel.id} item={sel} onChange={(c) => update(sel.id, c)} onDelete={() => remove(sel.id)} onCopy={copy} />
        ) : (
          <div className="vault-none">
            <Icon name="lock" size={40} stroke={1.3} />
            <p>사이트마다 아이디와 비밀번호를 적어 두세요.</p>
            <button className="ui-btn ui-btn-primary" onClick={add}><Icon name="plus" size={15} /> 새 비밀번호</button>
          </div>
        )}
      </main>

      {panel === "settings" && <Settings session={session} onClose={() => setPanel(null)} say={say} onNewCode={onNewCode} />}
      {toast && <div className="vault-toast">{toast}</div>}
    </div>
  );
}

function Entry({ item, onChange, onDelete, onCopy }) {
  const [show, setShow] = useState(false);
  const [gen, setGen] = useState(false);
  const before = useRef(item.password);
  const [showHist, setShowHist] = useState(false);

  // 비밀번호를 바꾸고 칸을 떠나면 예전 비밀번호를 기록에 남겨요 (최근 5개)
  function commitPassword() {
    const old = before.current;
    if (old && old !== item.password) {
      onChange({ history: [{ password: old, until: Date.now() }, ...(item.history || [])].slice(0, 5) });
    }
    before.current = item.password;
  }

  return (
    <div className="vault-entry">
      <div className="vault-entry-top">
        <Avatar title={item.title || item.url} big />
        <input className="vault-title" value={item.title} placeholder="사이트·앱 이름" onChange={(e) => onChange({ title: e.target.value })} autoFocus={!item.title} />
        <button className="ui-icon-btn" onClick={onDelete} title="삭제" aria-label="삭제"><Icon name="trash" size={18} /></button>
      </div>

      <div className="vault-card">
        <Field label="아이디">
          <input value={item.user} placeholder="아이디 또는 이메일" onChange={(e) => onChange({ user: e.target.value })} spellCheck={false} autoComplete="off" />
          <button className="ui-icon-btn" onClick={() => onCopy(item.user, "아이디")} title="아이디 복사" aria-label="아이디 복사"><Icon name="copy" size={16} /></button>
        </Field>
        <Field label="비밀번호">
          <input
            type={show ? "text" : "password"}
            className="vault-mono"
            value={item.password}
            placeholder="비밀번호"
            onChange={(e) => onChange({ password: e.target.value })}
            onBlur={commitPassword}
            spellCheck={false}
            autoComplete="new-password"
          />
          <button className="ui-icon-btn" onClick={() => setShow(!show)} title={show ? "가리기" : "보기"} aria-label={show ? "비밀번호 가리기" : "비밀번호 보기"}><Eye off={show} /></button>
          <button className="ui-icon-btn" onClick={() => onCopy(item.password, "비밀번호")} title="비밀번호 복사" aria-label="비밀번호 복사"><Icon name="copy" size={16} /></button>
          <button className="ui-icon-btn" onClick={() => setGen(!gen)} title="새 비밀번호 만들기" aria-label="새 비밀번호 만들기"><Icon name="sparkle" size={16} /></button>
        </Field>
        {item.password && <div className="vault-meter-row"><Meter value={strength(item.password)} /></div>}
        {gen && (
          <Generator onUse={(pw) => {
            const old = item.password;
            const history = old ? [{ password: old, until: Date.now() }, ...(item.history || [])].slice(0, 5) : item.history || [];
            onChange({ password: pw, history });
            before.current = pw;
            setShow(true);
            setGen(false);
          }} />
        )}
        <Field label="주소">
          <input value={item.url} placeholder="https://" onChange={(e) => onChange({ url: e.target.value })} spellCheck={false} />
          {/* 메인 창에는 새 창 막기가 없어서(security.md W8) 링크로 열지 않고 주소 복사만 해요 */}
          <button className="ui-icon-btn" onClick={() => onCopy(item.url, "주소")} title="주소 복사" aria-label="주소 복사"><Icon name="copy" size={16} /></button>
        </Field>
      </div>

      <div className="vault-card">
        <textarea className="vault-note" value={item.note} placeholder="메모 (보안 질문 답, 복구 이메일, PIN 등. 이것도 암호화돼요)" onChange={(e) => onChange({ note: e.target.value })} />
      </div>

      {item.history?.length > 0 && (
        <div className="vault-hist">
          <button className="vault-link" onClick={() => setShowHist(!showHist)}>예전 비밀번호 {item.history.length}개 {showHist ? "숨기기" : "보기"}</button>
          {showHist && item.history.map((h, n) => (
            <div key={n} className="vault-hist-row">
              <span className="vault-mono">{h.password}</span>
              <span className="vault-item-sub">{new Date(h.until).toLocaleDateString("ko-KR")}까지</span>
              <button className="ui-icon-btn" onClick={() => onCopy(h.password, "예전 비밀번호")} aria-label="예전 비밀번호 복사"><Icon name="copy" size={15} /></button>
            </div>
          ))}
        </div>
      )}

      <p className="vault-item-sub vault-stamp">
        만든 날 {new Date(item.createdAt).toLocaleDateString("ko-KR")} · 고친 날 {new Date(item.updatedAt).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" })}
      </p>
    </div>
  );
}

function Generator({ onUse }) {
  const [len, setLen] = useState(20);
  const [sym, setSym] = useState(true);
  const [pw, setPw] = useState(() => generatePassword({ length: 20, symbols: true }));
  const again = (l = len, s = sym) => setPw(generatePassword({ length: l, symbols: s }));
  return (
    <div className="vault-gen">
      <div className="vault-gen-pw vault-mono">{pw}</div>
      <div className="vault-row">
        <label className="vault-gen-len">
          길이 {len}
          <input type="range" min={8} max={40} value={len} onChange={(e) => { const l = +e.target.value; setLen(l); again(l, sym); }} />
        </label>
        <label className="vault-check">
          <input type="checkbox" checked={sym} onChange={(e) => { setSym(e.target.checked); again(len, e.target.checked); }} /> 특수문자
        </label>
        <button className="ui-btn" onClick={() => again()}>다시</button>
        <button className="ui-btn ui-btn-primary" onClick={() => onUse(pw)}>이걸로 쓰기</button>
      </div>
    </div>
  );
}

function Settings({ session, onClose, say, onNewCode }) {
  const [mode, setMode] = useState(null); // "master"
  const [a, setA] = useState("");
  const [b, setB] = useState("");
  const [hint, setHint] = useState(readVault()?.hint || "");
  const [err, setErr] = useState("");

  async function saveMaster(e) {
    e.preventDefault();
    if (a.length < MIN_MASTER) return setErr(`${MIN_MASTER}자 이상으로 정해 주세요.`);
    if (a !== b) return setErr("두 칸의 비밀번호가 달라요.");
    if (hint && a.toLowerCase().includes(hint.toLowerCase())) return setErr("힌트에 비밀번호가 그대로 들어 있어요.");
    await changeMaster(session.dataKey, a, hint.trim());
    say("마스터 비밀번호를 바꿨어요");
    onClose();
  }
  async function newCode() {
    if (!confirm("새 복구 코드를 만들까요? 예전 복구 코드는 더 이상 쓸 수 없어요.")) return;
    const code = newRecoveryCode();
    await changeRecoveryCode(session.dataKey, code);
    onClose();
    onNewCode(code);
  }
  function backup() {
    const text = exportBackup();
    if (!text) return;
    const d = new Date().toISOString().slice(0, 10);
    const url = URL.createObjectURL(new Blob([text], { type: "application/json" }));
    const el = Object.assign(document.createElement("a"), { href: url, download: `오르트-금고-백업-${d}.json` });
    el.click();
    URL.revokeObjectURL(url);
    say("암호화된 백업 파일을 저장했어요");
  }

  return (
    <div className="vault-sheet-dim" onClick={onClose}>
      <div className="vault-sheet" onClick={(e) => e.stopPropagation()}>
        <div className="vault-sheet-head">
          <b>금고 설정</b>
          <button className="ui-icon-btn" onClick={onClose} aria-label="닫기"><Icon name="close" size={16} /></button>
        </div>
        {mode === "master" ? (
          <form className="vault-form" onSubmit={saveMaster}>
            <input type="password" autoFocus placeholder="새 마스터 비밀번호" value={a} onChange={(e) => { setA(e.target.value); setErr(""); }} autoComplete="new-password" />
            <Meter value={strength(a)} />
            <input type="password" placeholder="한 번 더" value={b} onChange={(e) => { setB(e.target.value); setErr(""); }} autoComplete="new-password" />
            <input placeholder="힌트 (선택)" value={hint} onChange={(e) => setHint(e.target.value)} />
            {err && <p className="vault-err">{err}</p>}
            <div className="vault-row">
              <button type="button" className="ui-btn" onClick={() => setMode(null)}>취소</button>
              <button className="ui-btn ui-btn-primary">바꾸기</button>
            </div>
          </form>
        ) : (
          <div className="vault-menu">
            <button className="vault-menu-row" onClick={() => setMode("master")}>
              <b>마스터 비밀번호 바꾸기</b><span>힌트도 여기서 바꿔요</span>
            </button>
            <button className="vault-menu-row" onClick={newCode}>
              <b>새 복구 코드 만들기</b><span>복구 코드를 잃어버렸거나 남이 봤을 때</span>
            </button>
            <button className="vault-menu-row" onClick={backup}>
              <b>백업 파일 내보내기</b><span>암호화된 그대로 저장해요. 열려면 마스터 비밀번호나 복구 코드가 필요해요</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

/* ───────── 작은 부품 ───────── */

function Field({ label, children }) {
  return (
    <div className="vault-field">
      <span className="vault-field-label">{label}</span>
      {children}
    </div>
  );
}

function Meter({ value }) {
  const names = ["", "약해요", "보통", "좋아요", "아주 좋아요"];
  return (
    <div className="vault-meter" data-v={value}>
      <div className="vault-meter-bar">{[1, 2, 3, 4].map((n) => <i key={n} className={n <= value ? "on" : ""} />)}</div>
      <span>{names[value]}</span>
    </div>
  );
}

function Avatar({ title, big }) {
  const ch = (title || "?").replace(/^https?:\/\/(www\.)?/, "").trim().charAt(0).toUpperCase() || "?";
  return <span className={`vault-avatar ${big ? "big" : ""}`}>{ch}</span>;
}

function Eye({ off }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.75 12s3.25-6.25 9.25-6.25S21.25 12 21.25 12s-3.25 6.25-9.25 6.25S2.75 12 2.75 12z" />
      <circle cx="12" cy="12" r="2.75" />
      {off && <path d="M4 4l16 16" />}
    </svg>
  );
}

function hostOf(url) {
  try {
    return new URL(/^https?:\/\//.test(url) ? url : `https://${url}`).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}
// 복사하고, clear 면 30초 뒤에 클립보드가 그대로일 때만 비워요
async function copyText(text, clear) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    return false;
  }
  if (clear) {
    setTimeout(async () => {
      try {
        if ((await navigator.clipboard.readText()) === text) await navigator.clipboard.writeText("");
      } catch {
        // 읽기가 막혀 있으면 그냥 비워요
        navigator.clipboard.writeText("").catch(() => {});
      }
    }, CLIP_MS);
  }
  return true;
}
