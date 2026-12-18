import { useEffect, useState } from "react";
import { useBookflow, loadConfig, saveConfig, importKeyFile, hasBridge } from "./store.js";

// ⚙️ 예약 관리 초기 설정 (한 번만 등록하면 앱 설정에 저장돼요)
// 예약 관리 화면과 [설정] 앱 양쪽에서 같이 써요.

export default function SetupForm({ onDone, compact = false }) {
  const { config } = useBookflow();
  const [form, setForm] = useState({ storeCode: "", folderId: "", clientEmail: "", privateKey: "" });
  const [msg, setMsg] = useState(null); // { ok, text }
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!config) loadConfig();
  }, [config]);

  useEffect(() => {
    if (config) setForm((f) => ({ ...f, storeCode: config.storeCode, folderId: config.folderId, clientEmail: config.clientEmail }));
  }, [config]);

  if (!hasBridge()) {
    return <p style={s.note}>예약 관리 설정은 데스크톱 앱(.exe)에서만 할 수 있어요.</p>;
  }

  const change = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function loadKey() {
    const r = await importKeyFile();
    if (!r.ok) return setMsg({ ok: false, text: r.error });
    if (r.canceled) return;
    setForm((f) => ({ ...f, clientEmail: r.clientEmail, privateKey: r.privateKey }));
    setMsg({ ok: true, text: "키 파일을 읽었어요. [저장]을 누르면 등록돼요." });
  }

  async function save() {
    setBusy(true);
    setMsg(null);
    const r = await saveConfig(form);
    setBusy(false);
    if (!r.ok) return setMsg({ ok: false, text: r.error });
    setForm((f) => ({ ...f, privateKey: "" }));
    setMsg({ ok: true, text: "저장했어요. 드라이브와 동기화를 시작해요." });
    onDone?.();
  }

  const keySaved = config?.hasKey && !form.privateKey;

  return (
    <div style={s.form}>
      <label style={s.field}>
        <span style={s.label}>① 매장 코드 (store_code)</span>
        <input style={s.input} value={form.storeCode} onChange={change("storeCode")} placeholder="예: SAMPLE001" spellCheck={false} />
        <span style={s.help}>드라이브의 bookflow_store_<b>{form.storeCode || "매장코드"}</b>.json 파일을 읽어요.</span>
      </label>

      <label style={s.field}>
        <span style={s.label}>② Google Drive 폴더 ID</span>
        <input style={s.input} value={form.folderId} onChange={change("folderId")} placeholder="drive.google.com/drive/folders/ 뒤의 문자열" spellCheck={false} />
      </label>

      <div style={s.field}>
        <span style={s.label}>③ 서비스 계정</span>
        <button type="button" style={s.keyBtn} onClick={loadKey}>📂 서비스 계정 JSON 키 파일 불러오기</button>
        <input style={s.input} value={form.clientEmail} onChange={change("clientEmail")} placeholder="xxx@프로젝트.iam.gserviceaccount.com" spellCheck={false} />
        <textarea
          style={{ ...s.input, height: compact ? 60 : 84, resize: "vertical", fontFamily: "Consolas, monospace", fontSize: 11.5 }}
          value={form.privateKey}
          onChange={change("privateKey")}
          placeholder={keySaved ? "🔒 개인 키가 저장되어 있어요 (바꿀 때만 입력)" : "-----BEGIN PRIVATE KEY----- ..."}
          spellCheck={false}
        />
        <span style={s.help}>서비스 계정 이메일을 드라이브 폴더에 <b>편집자</b>로 공유해야 해요. 개인 키는 이 PC에 암호화되어 저장돼요.</span>
      </div>

      <div style={s.row}>
        <button type="button" style={s.saveBtn} onClick={save} disabled={busy}>{busy ? "저장 중…" : "저장"}</button>
        {msg && <span style={{ ...s.msg, color: msg.ok ? "#16a34a" : "var(--danger)" }}>{msg.text}</span>}
      </div>
    </div>
  );
}

const s = {
  form: { display: "flex", flexDirection: "column", gap: 14, width: "100%" },
  field: { display: "flex", flexDirection: "column", gap: 6 },
  label: { fontSize: 13, fontWeight: 700 },
  input: { boxSizing: "border-box", width: "100%", padding: "9px 12px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--input)", color: "var(--text)", fontSize: 13.5, outline: "none" },
  help: { fontSize: 12, color: "var(--sub)" },
  keyBtn: { alignSelf: "flex-start", padding: "8px 14px", border: "1px dashed var(--accent)", borderRadius: 10, background: "var(--accent-soft)", color: "var(--accent)", fontSize: 13, fontWeight: 600 },
  row: { display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" },
  saveBtn: { padding: "9px 22px", border: "none", borderRadius: 10, background: "var(--accent-btn)", color: "#fff", fontSize: 14, fontWeight: 700 },
  msg: { fontSize: 13 },
  note: { margin: 0, fontSize: 13, color: "var(--sub)" },
};
