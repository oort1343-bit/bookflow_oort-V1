import { useState, useEffect, useRef } from "react";
import { copyImage } from "./copyImage.js";

// 📷 캡쳐 화면: 찍어둔 화면 위에서 드래그로 영역 고르기
export default function Capture() {
  const [shot, setShot] = useState(null);   // 찍어둔 화면 그림
  const [start, setStart] = useState(null); // 드래그 시작 점
  const [end, setEnd] = useState(null);     // 드래그 끝 점
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false); // 저장하는 중 (버튼 두 번 눌림 방지)
  const imgRef = useRef(null);

  // 고른 영역 (네모)
  const rect =
    start && end
      ? {
          x: Math.min(start.x, end.x),
          y: Math.min(start.y, end.y),
          w: Math.abs(end.x - start.x),
          h: Math.abs(end.y - start.y),
        }
      : null;
  const hasRect = rect && rect.w > 4 && rect.h > 4;

  // 찍어둔 화면 받아오기
  useEffect(() => {
    window.electronAPI.getCaptureImage().then(setShot);
  }, []);

  // 키보드: Esc = 취소, Enter = 갤러리에 저장
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === "Escape") window.electronAPI.captureCancel();
      if (e.key === "Enter" && hasRect && !dragging) finish("memo");
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  // 고른 부분만 잘라서 보내기
  async function finish(action) {
    if (busy) return;
    setBusy(true);
    try {
      const img = imgRef.current;
      const scale = img.naturalWidth / window.innerWidth; // 고해상도 화면 보정
      const canvas = document.createElement("canvas");
      canvas.width = Math.round(rect.w * scale);
      canvas.height = Math.round(rect.h * scale);
      canvas
        .getContext("2d")
        .drawImage(img, rect.x * scale, rect.y * scale, canvas.width, canvas.height, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/png");
      await copyImage(dataUrl); // 어떤 버튼이든 클립보드엔 항상 복사 (실패해도 계속 진행)
      window.electronAPI.captureDone({ dataUrl, action, rect });
    } catch (err) {
      console.log("캡쳐 실패:", err);
      window.electronAPI.captureCancel(); // 문제가 생기면 캡쳐 화면을 닫기
    }
  }

  function onMouseDown(e) {
    if (busy) return;
    if (e.button === 2) return window.electronAPI.captureCancel(); // 오른쪽 클릭 = 취소
    setStart({ x: e.clientX, y: e.clientY });
    setEnd({ x: e.clientX, y: e.clientY });
    setDragging(true);
  }

  // 툴바는 영역 아래에, 화면 아래쪽이면 위에
  // (위아래 다 자리가 없으면 영역 안쪽 아래에)
  let barTop = 0;
  if (hasRect) {
    barTop = rect.y + rect.h + 8;
    if (barTop + 42 > window.innerHeight) barTop = rect.y - 44;
    if (barTop < 0) barTop = rect.y + rect.h - 48;
  }
  const barLeft = hasRect ? Math.min(Math.max(rect.x + rect.w - 330, 8), window.innerWidth - 338) : 0;

  return (
    <div
      style={s.page}
      onMouseDown={onMouseDown}
      onMouseMove={(e) => dragging && setEnd({ x: e.clientX, y: e.clientY })}
      onMouseUp={() => setDragging(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {shot && (
        <img
          ref={imgRef}
          src={shot}
          style={s.shot}
          draggable={false}
          onLoad={() => window.electronAPI.captureReady()}
        />
      )}

      {/* 영역 밖은 어둡게 */}
      {hasRect ? (
        <div style={{ ...s.sel, left: rect.x, top: rect.y, width: rect.w, height: rect.h }}>
          <span style={s.size}>{Math.round(rect.w)} × {Math.round(rect.h)}</span>
        </div>
      ) : (
        <div style={s.dim}>
          <div style={s.hint}>드래그해서 영역을 고르세요 · Esc 취소</div>
        </div>
      )}

      {/* 다 고르면 나오는 버튼들 */}
      {hasRect && !dragging && !busy && (
        <div style={{ ...s.bar, top: barTop, left: barLeft }} onMouseDown={(e) => e.stopPropagation()}>
          <button style={s.btn} onClick={() => finish("copy")}>📋 복사</button>
          <button style={{ ...s.btn, ...s.main }} onClick={() => finish("memo")}>🖼 갤러리에 저장</button>
          <button style={s.btn} onClick={() => finish("pin")}>📌 화면에 붙이기</button>
          <button style={s.btn} onClick={() => window.electronAPI.captureCancel()}>✕</button>
        </div>
      )}
    </div>
  );
}

const s = {
  page: { position: "fixed", inset: 0, cursor: "crosshair", userSelect: "none", overflow: "hidden", fontFamily: "'Malgun Gothic', sans-serif" },
  shot: { position: "absolute", inset: 0, width: "100vw", height: "100vh", display: "block" },
  dim: { position: "absolute", inset: 0, background: "rgba(0,0,0,0.35)", display: "flex", justifyContent: "center", alignItems: "flex-start" },
  hint: { marginTop: 40, padding: "8px 16px", borderRadius: 8, background: "rgba(0,0,0,0.7)", color: "#fff", fontSize: 15 },
  sel: { position: "absolute", outline: "2px solid #4f46e5", boxShadow: "0 0 0 9999px rgba(0,0,0,0.45)" },
  size: { position: "absolute", top: -26, left: 0, padding: "2px 8px", borderRadius: 4, background: "#4f46e5", color: "#fff", fontSize: 12, whiteSpace: "nowrap" },
  bar: { position: "absolute", display: "flex", gap: 4, padding: 4, borderRadius: 10, background: "#fff", boxShadow: "0 4px 16px rgba(0,0,0,0.3)", cursor: "default" },
  btn: { padding: "6px 10px", border: "none", borderRadius: 7, background: "transparent", color: "#222", fontSize: 13, cursor: "pointer", whiteSpace: "nowrap" },
  main: { background: "#4f46e5", color: "#fff" },
};
