import { useState, useEffect } from "react";
import Icon from "../../shared/Icon.jsx";
import { updateMemo, deleteMemo } from "../../shared/store.js";
import { copyImage, capUrl } from "../../copyImage.js";

// 🔍 그림 하나를 크게 보는 화면
export default function Viewer({ image, position, onBack, onPrev, onNext, onDeleted }) {
  const [copied, setCopied] = useState(false);

  // 키보드: ← → 로 넘기기, Esc 로 목록으로
  useEffect(() => {
    const onKey = (e) => {
      if (e.target.tagName === "TEXTAREA" || e.target.tagName === "INPUT") return; // 글 쓰는 중엔 무시
      if (e.key === "ArrowLeft") onPrev?.();
      if (e.key === "ArrowRight") onNext?.();
      if (e.key === "Escape") onBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  async function copy() {
    const dataUrl = await window.electronAPI?.readCapture(image.file);
    if (!dataUrl || !(await copyImage(dataUrl))) return;
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  function remove() {
    if (!confirm("이 그림을 지울까요?")) return;
    onDeleted();
    deleteMemo(image.id);
  }

  return (
    <div style={s.page}>
      <div style={s.top}>
        <button style={s.btn} onClick={onBack}>
          <Icon name="back" size={16} /> 갤러리
        </button>
        <span style={s.date}>
          {new Date(image.id).toLocaleString("ko-KR")} · {position}
        </span>
        <div style={{ display: "flex", gap: 8 }}>
          <button style={s.btn} onClick={copy}>
            <Icon name="copy" size={16} /> {copied ? "복사됨!" : "복사"}
          </button>
          {window.electronAPI && (
            <button style={{ ...s.btn, color: "var(--accent)" }} onClick={() => window.electronAPI.openSticky(image.id)}>
              <Icon name="pin" size={16} /> 화면에 붙이기
            </button>
          )}
          <button style={{ ...s.btn, color: "var(--danger)" }} onClick={remove}>
            <Icon name="trash" size={16} /> 삭제
          </button>
        </div>
      </div>

      <div style={s.stage}>
        <button style={{ ...s.nav, left: 10, visibility: onPrev ? "visible" : "hidden" }} onClick={onPrev} aria-label="이전 그림">
          <Icon name="back" size={22} />
        </button>
        <img key={image.id} src={capUrl(image.file)} style={s.img} alt="캡쳐" draggable={false} />
        <button style={{ ...s.nav, right: 10, visibility: onNext ? "visible" : "hidden" }} onClick={onNext} aria-label="다음 그림">
          <Icon name="next" size={22} />
        </button>
      </div>

      <textarea
        key={image.id}
        style={s.note}
        value={image.text}
        onChange={(e) => updateMemo(image.id, { text: e.target.value })}
        placeholder="이 그림에 대한 메모 (첫 줄이 갤러리에 제목으로 보여요)"
        aria-label="그림 메모"
      />
    </div>
  );
}

const s = {
  page: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column", gap: 12, padding: "16px 24px 12px" },
  top: { flex: "none", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 },
  date: { fontSize: 13, color: "var(--sub)" },
  btn: { display: "flex", alignItems: "center", gap: 6, padding: "7px 12px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--input)", color: "var(--text)", fontSize: 13 },
  stage: { position: "relative", flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center", borderRadius: 16, background: "var(--stage)", overflow: "hidden" },
  img: { maxWidth: "100%", maxHeight: "100%", objectFit: "contain", display: "block" },
  nav: { position: "absolute", top: "50%", transform: "translateY(-50%)", width: 44, height: 44, display: "flex", alignItems: "center", justifyContent: "center", border: "none", borderRadius: "50%", background: "rgba(0,0,0,0.5)", color: "#fff" },
  note: { flex: "none", height: 64, padding: "10px 12px", border: "1px solid var(--line)", borderRadius: 12, outline: "none", resize: "none", background: "var(--input)", color: "var(--text)", fontSize: 14, lineHeight: 1.5 },
};
