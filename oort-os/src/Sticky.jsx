import { useState, useEffect } from "react";

// 🎨 색상 목록 (dark: true면 글자를 밝게)
const COLORS = {
  // 파스텔
  yellow: { bg: "#fff59d" },
  pink: { bg: "#f8bbd0" },
  sky: { bg: "#bbdefb" },
  mint: { bg: "#c8e6c9" },
  lilac: { bg: "#e1bee7" },
  peach: { bg: "#ffe0b2" },
  // 선명
  lemon: { bg: "#ffeb3b" },
  hotpink: { bg: "#ff80ab" },
  cyan: { bg: "#40c4ff" },
  lime: { bg: "#69f0ae" },
  violet: { bg: "#b388ff" },
  tangerine: { bg: "#ffab40" },
  // 다크
  charcoal: { bg: "#2b2b2b", dark: true },
  slate: { bg: "#263238", dark: true },
  navy: { bg: "#1a237e", dark: true },
  forest: { bg: "#1b5e20", dark: true },
  plum: { bg: "#4a148c", dark: true },
  cocoa: { bg: "#3e2723", dark: true },
  // 그라데이션
  sunset: { bg: "linear-gradient(135deg, #ff9a9e, #fecfef)" },
  ocean: { bg: "linear-gradient(135deg, #a1c4fd, #c2e9fb)" },
  apricot: { bg: "linear-gradient(135deg, #ffecd2, #fcb69f)" },
  spring: { bg: "linear-gradient(135deg, #d4fc79, #96e6a1)" },
  dream: { bg: "linear-gradient(135deg, #e0c3fc, #8ec5fc)" },
  aurora: { bg: "linear-gradient(135deg, #30cfd0, #330867)", dark: true },
};

// 테마별로 묶기
const THEMES = {
  "파스텔": ["yellow", "pink", "sky", "mint", "lilac", "peach"],
  "선명": ["lemon", "hotpink", "cyan", "lime", "violet", "tangerine"],
  "다크": ["charcoal", "slate", "navy", "forest", "plum", "cocoa"],
  "그라데이션": ["sunset", "ocean", "apricot", "spring", "dream", "aurora"],
};

// 이 색이 어느 테마에 들어 있는지 찾기
function themeOf(colorKey) {
  return Object.keys(THEMES).find((t) => THEMES[t].includes(colorKey)) || "파스텔";
}

function load() {
  try {
    return JSON.parse(localStorage.getItem("memos")) || [];
  } catch {
    return [];
  }
}

export default function Sticky({ id }) {
  const [memos, setMemos] = useState(load);
  const memo = memos.find((m) => String(m.id) === id);

  // 처음 띄우는 포스트잇이면 꾸미기 창을 열어두기
  const [showPanel, setShowPanel] = useState(!memo?.color && memo?.type !== "image");
  const [tab, setTab] = useState(themeOf(memo?.color || "yellow"));

  // 창 배경을 투명하게 (둥근 모서리 바깥이 안 보이게)
  useEffect(() => {
    document.documentElement.style.background = "transparent";
    document.body.style.background = "transparent";
  }, []);

  // 메모장에서 고치면 포스트잇도 따라 바뀌기
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === "memos") setMemos(load());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  // 포스트잇에서 고친 내용 저장하기
  function update(changes) {
    const next = memos.map((m) =>
      String(m.id) === id ? { ...m, ...changes, updatedAt: Date.now() } : m
    );
    setMemos(next);
    localStorage.setItem("memos", JSON.stringify(next));
  }

  // 지금 모양과 색
  const colorKey = memo?.color || (memo?.type === "image" ? "charcoal" : "yellow");
  const c = COLORS[colorKey] || COLORS.yellow;
  const shape = memo?.shape || "square";
  const wrapStyle = {
    ...s.wrap,
    background: c.bg,
    color: c.dark ? "#f1f1f1" : "#333",
    borderRadius: shape === "round" ? 14 : 0,
  };
  const barStyle = {
    ...s.bar,
    background: c.dark ? "rgba(255,255,255,0.12)" : "rgba(0,0,0,0.08)",
  };

  if (!memo) {
    return (
      <div style={wrapStyle}>
        <div style={barStyle}>
          <span style={s.title}>삭제된 메모예요</span>
          <button style={s.iconBtn} onClick={() => window.close()}>✕</button>
        </div>
      </div>
    );
  }

  const items = memo.items || [];
  const title =
    memo.type === "check"
      ? memo.title || "체크리스트"
      : (memo.text || "").split("\n")[0] || (memo.type === "image" ? "캡쳐" : "메모");

  return (
    <div style={wrapStyle}>
      {/* 윗부분: 잡고 끌어서 옮기는 곳 */}
      <div style={barStyle}>
        <span style={s.title}>📌 {title}</span>
        <div style={s.btnGroup}>
          <button style={s.iconBtn} onClick={() => setShowPanel(!showPanel)} title="꾸미기">🎨</button>
          <button style={s.iconBtn} onClick={() => window.close()} title="닫기">✕</button>
        </div>
      </div>

      {/* 꾸미기 창 */}
      {showPanel && (
        <div style={s.panel}>
          <div style={s.row}>
            <span style={s.label}>모양</span>
            {[["square", "▢ 네모"], ["round", "◯ 둥글게"]].map(([k, label]) => (
              <button
                key={k}
                onClick={() => update({ shape: k })}
                style={{ ...s.seg, ...(shape === k ? s.segOn : {}) }}
              >
                {label}
              </button>
            ))}
          </div>

          <div style={s.row}>
            <span style={s.label}>테마</span>
            {Object.keys(THEMES).map((t) => (
              <button
                key={t}
                onClick={() => setTab(t)}
                style={{ ...s.seg, ...(tab === t ? s.segOn : {}) }}
              >
                {t}
              </button>
            ))}
          </div>

          <div style={s.row}>
            <span style={s.label}>색상</span>
            {THEMES[tab].map((key) => (
              <button
                key={key}
                title={key}
                onClick={() => update({ color: key })}
                style={{
                  ...s.dot,
                  background: COLORS[key].bg,
                  outline: colorKey === key ? "2px solid #333" : "none",
                }}
              />
            ))}
          </div>

          <div style={{ textAlign: "right" }}>
            <button style={{ ...s.seg, ...s.segOn }} onClick={() => setShowPanel(false)}>완료</button>
          </div>
        </div>
      )}

      {/* 내용 */}
      {memo.type === "image" ? (
        <img src={`capture://img/${memo.file}`} style={s.img} draggable={false} alt="캡쳐" />
      ) : memo.type === "check" ? (
        <div style={s.list}>
          {items.length === 0 && <p style={{ opacity: 0.6 }}>할 일이 없어요</p>}
          {items.map((it) => (
            <label key={it.id} style={s.item}>
              <input
                type="checkbox"
                checked={it.done}
                onChange={() =>
                  update({
                    items: items.map((i) => (i.id === it.id ? { ...i, done: !i.done } : i)),
                  })
                }
              />
              <span style={{ textDecoration: it.done ? "line-through" : "none", opacity: it.done ? 0.5 : 1 }}>
                {it.text}
              </span>
            </label>
          ))}
        </div>
      ) : (
        <textarea
          style={{ ...s.text, fontFamily: memo.type === "code" ? "Consolas, monospace" : "inherit" }}
          value={memo.text || ""}
          onChange={(e) => update({ text: e.target.value })}
          spellCheck={false}
        />
      )}
    </div>
  );
}

const s = {
  wrap: { position: "fixed", inset: 0, display: "flex", flexDirection: "column", overflow: "hidden", border: "1px solid rgba(0,0,0,0.12)", fontFamily: "'Malgun Gothic', sans-serif", textAlign: "left" },
  bar: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "6px 8px 6px 14px", WebkitAppRegion: "drag", cursor: "move" },
  title: { fontSize: 13, fontWeight: 700, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  btnGroup: { display: "flex", gap: 2, WebkitAppRegion: "no-drag" },
  iconBtn: { border: "none", background: "transparent", fontSize: 14, cursor: "pointer", color: "inherit", padding: "2px 6px", borderRadius: 6 },
  panel: { display: "flex", flexDirection: "column", gap: 8, padding: "10px 12px", background: "rgba(255,255,255,0.88)", color: "#333", borderBottom: "1px solid rgba(0,0,0,0.08)" },
  row: { display: "flex", alignItems: "center", flexWrap: "wrap", gap: 6 },
  label: { fontSize: 12, fontWeight: 700, width: 30, color: "#666" },
  seg: { padding: "3px 8px", fontSize: 12, border: "1px solid #ccc", borderRadius: 6, background: "#fff", color: "#333", cursor: "pointer" },
  segOn: { background: "#333", color: "#fff", borderColor: "#333" },
  dot: { width: 22, height: 22, borderRadius: "50%", border: "1px solid rgba(0,0,0,0.15)", cursor: "pointer", outlineOffset: 2, padding: 0 },
  text: { flex: 1, border: "none", outline: "none", resize: "none", background: "transparent", padding: 14, fontSize: 15, lineHeight: 1.6, color: "inherit" },
  img: { flex: 1, minHeight: 0, width: "100%", objectFit: "contain", display: "block" },
  list: { flex: 1, overflowY: "auto", padding: 14 },
  item: { display: "flex", alignItems: "center", gap: 8, padding: "4px 0", fontSize: 15, cursor: "pointer" },
};