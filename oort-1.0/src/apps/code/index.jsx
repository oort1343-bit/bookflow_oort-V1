import { useState, useRef } from "react";
import ListLayout from "../../shared/ListLayout.jsx";

// 💻 코드 앱
// 이 폴더(src/apps/code) 안만 고치면 코드 앱만 바뀌어요.

function Editor({ memo, onChange }) {
  const gutterRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const lineCount = memo.text.split("\n").length;

  // Tab 키를 누르면 공백 2칸 넣기
  function handleKeyDown(e) {
    if (e.key !== "Tab") return;
    e.preventDefault();
    const el = e.target;
    const start = el.selectionStart;
    const end = el.selectionEnd;
    onChange({ text: memo.text.slice(0, start) + "  " + memo.text.slice(end) });
    requestAnimationFrame(() => {
      el.selectionStart = el.selectionEnd = start + 2;
    });
  }

  function copyAll() {
    navigator.clipboard.writeText(memo.text);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div style={s.wrap}>
      <div style={s.toolbar}>
        <span>{lineCount}줄 · {memo.text.length}자</span>
        <button className="ui-btn" onClick={copyAll}>{copied ? "복사했어요" : "전체 복사"}</button>
      </div>
      <div style={s.box}>
        {/* 줄 번호 */}
        <div ref={gutterRef} style={s.gutter}>
          {Array.from({ length: lineCount }, (_, i) => (
            <div key={i}>{i + 1}</div>
          ))}
        </div>
        <textarea
          style={s.area}
          value={memo.text}
          wrap="off"
          spellCheck={false}
          autoFocus
          placeholder="// 코드를 붙여넣거나 써보세요. Tab 키로 들여쓰기가 돼요."
          onChange={(e) => onChange({ text: e.target.value })}
          onKeyDown={handleKeyDown}
          onScroll={(e) => {
            gutterRef.current.scrollTop = e.target.scrollTop;
          }}
        />
      </div>
    </div>
  );
}

function CodeApp() {
  return (
    <ListLayout
      type="code"
      icon="code"
      label="코드"
      getTitle={(m) => m.text.split("\n")[0] || "새 코드"}
      Editor={Editor}
    />
  );
}

const mono = "var(--font-mono)";

const s = {
  wrap: { flex: 1, display: "flex", flexDirection: "column", minHeight: 0 },
  toolbar: { display: "flex", justifyContent: "space-between", alignItems: "center", fontSize: 13, color: "var(--sub)", marginBottom: 8 },
  copyBtn: { padding: "6px 12px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--input)", color: "var(--text)" },
  box: { flex: 1, display: "flex", background: "#1c1d21", borderRadius: 10, overflow: "hidden", minHeight: 0, boxShadow: "inset 0 0 0 0.5px rgba(255,255,255,0.06), 0 0 0 0.5px var(--line)" },
  gutter: { padding: "16px 10px 16px 14px", minWidth: 32, background: "#1c1d21", color: "#5c6370", borderRight: "0.5px solid rgba(255,255,255,0.06)", textAlign: "right", fontFamily: mono, fontSize: 13, lineHeight: "21px", overflow: "hidden", userSelect: "none" },
  area: { flex: 1, padding: 16, border: "none", outline: "none", resize: "none", background: "transparent", color: "#e3e5e8", caretColor: "#7cf0e0", fontFamily: mono, fontSize: 13, lineHeight: "21px", whiteSpace: "pre", overflow: "auto", tabSize: 2 },
};

export default {
  id: "code",
  name: "코드",
  icon: "code",
  color: ["#4a4a4e", "#1c1c1e"],
  dock: true,
  Component: CodeApp,
};
