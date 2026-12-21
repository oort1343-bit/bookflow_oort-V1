import { useState } from "react";
import ListLayout from "../../shared/ListLayout.jsx";
import Icon from "../../shared/Icon.jsx";

// ✅ 체크리스트 앱
// 이 폴더(src/apps/checklist) 안만 고치면 체크리스트 앱만 바뀌어요.

function Editor({ memo, onChange }) {
  const [input, setInput] = useState("");
  const items = memo.items;
  const done = items.filter((i) => i.done).length;

  function addItem() {
    if (!input.trim()) return;
    onChange({ items: [...items, { id: Date.now(), text: input.trim(), done: false }] });
    setInput("");
  }

  function toggle(id) {
    onChange({ items: items.map((i) => (i.id === id ? { ...i, done: !i.done } : i)) });
  }

  function remove(id) {
    onChange({ items: items.filter((i) => i.id !== id) });
  }

  return (
    <div style={s.wrap}>
      <input
        style={s.titleInput}
        value={memo.title}
        placeholder="체크리스트 제목"
        onChange={(e) => onChange({ title: e.target.value })}
      />

      {items.length > 0 && (
        <div style={s.progress}>
          <div style={s.progressBar}>
            <div style={{ ...s.progressFill, width: `${(done / items.length) * 100}%` }} />
          </div>
          <span>{done} / {items.length}</span>
        </div>
      )}

      {items.map((item) => (
        <div key={item.id} style={s.item}>
          <label style={s.label}>
            <input type="checkbox" checked={item.done} onChange={() => toggle(item.id)} style={s.checkbox} />
            <span style={{ textDecoration: item.done ? "line-through" : "none", color: item.done ? "var(--sub)" : "var(--text)" }}>
              {item.text}
            </span>
          </label>
          <button style={s.xBtn} onClick={() => remove(item.id)} aria-label="항목 지우기" className="ui-icon-btn"><Icon name="close" size={14} /></button>
        </div>
      ))}

      <input
        style={s.addInput}
        value={input}
        placeholder="새로운 할 일 (Enter)"
        onChange={(e) => setInput(e.target.value)}
        onKeyDown={(e) => {
          // 한글 입력 중에 Enter가 두 번 처리되는 문제 막기
          if (e.key === "Enter" && !e.nativeEvent.isComposing) addItem();
        }}
      />

      {done > 0 && (
        <button style={s.clearBtn} onClick={() => onChange({ items: items.filter((i) => !i.done) })}>
          완료한 항목 지우기
        </button>
      )}
    </div>
  );
}

function ChecklistApp() {
  return (
    <ListLayout
      type="check"
      icon="check"
      label="체크리스트"
      getTitle={(m) => m.title || "새 체크리스트"}
      getMeta={(m) => (m.items.length > 0 ? `${m.items.filter((i) => i.done).length}/${m.items.length} 완료 · ` : "")}
      Editor={Editor}
    />
  );
}

const s = {
  wrap: { flex: 1, overflowY: "auto", maxWidth: 640 },
  titleInput: { width: "100%", boxSizing: "border-box", fontSize: 26, fontWeight: 700, letterSpacing: "-0.02em", padding: 0, border: "none", outline: "none", background: "transparent", color: "var(--text)", marginBottom: 16 },
  progress: { display: "flex", alignItems: "center", gap: 10, fontSize: 13, color: "var(--sub)", marginBottom: 16 },
  progressBar: { flex: 1, height: 4, background: "var(--hover)", borderRadius: 3, overflow: "hidden" },
  progressFill: { height: "100%", background: "var(--accent-btn)", borderRadius: 2, transition: "width 0.35s cubic-bezier(.2,.8,.2,1)" },
  item: { display: "flex", alignItems: "center", gap: 10, padding: "9px 2px", borderBottom: "0.5px solid var(--line)", fontSize: 15 },
  label: { flex: 1, display: "flex", alignItems: "center", gap: 10, cursor: "pointer" },
  checkbox: { width: 18, height: 18, margin: 0, cursor: "pointer", accentColor: "var(--accent-btn)" },
  xBtn: { width: 24, height: 24, border: "none", borderRadius: 6, background: "transparent", color: "var(--faint)", fontSize: 12 },
  addInput: { width: "100%", boxSizing: "border-box", marginTop: 12, padding: "9px 2px", border: "none", borderBottom: "0.5px solid var(--line)", borderRadius: 0, fontSize: 15, background: "transparent", color: "var(--text)", outline: "none" },
  clearBtn: { marginTop: 12, border: "none", background: "transparent", color: "var(--accent)", fontSize: 13, padding: 0 },
};

export default {
  id: "checklist",
  name: "체크리스트",
  icon: "check",
  color: ["#5ac8fa", "#0a84ff"],
  tile: "light",
  dock: true,
  Component: ChecklistApp,
};
