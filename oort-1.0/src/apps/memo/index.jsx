import ListLayout from "../../shared/ListLayout.jsx";

// 📝 메모 앱
// 이 폴더(src/apps/memo) 안만 고치면 메모 앱만 바뀌어요.

function Editor({ memo, onChange }) {
  return (
    <textarea
      style={s.textarea}
      value={memo.text}
      onChange={(e) => onChange({ text: e.target.value })}
      placeholder="여기에 메모를 써보세요. 첫 줄이 제목이 돼요."
      autoFocus
    />
  );
}

function MemoApp() {
  return (
    <ListLayout
      type="note"
      icon="note"
      label="메모"
      getTitle={(m) => m.text.split("\n")[0] || "새 메모"}
      Editor={Editor}
    />
  );
}

const s = {
  textarea: { flex: 1, border: "none", outline: "none", resize: "none", background: "transparent", fontSize: 16, lineHeight: 1.7, letterSpacing: "-0.005em", color: "var(--text)", padding: 0 },
};

// 앱 정보 (아래 툴바와 앱스 화면에 이렇게 보여요)
export default {
  id: "memo",
  name: "메모",
  icon: "note",
  color: ["#ffd60a", "#ff9f0a"],
  tile: "light",
  dock: false, // 처음엔 툴바에 없고 앱스 화면에만 있어요 (앱스에서 길게 누르면 툴바에 넣을 수 있어요)
  Component: MemoApp,
};
