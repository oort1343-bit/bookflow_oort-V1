import { useState, useEffect } from "react";
import Icon from "../../shared/Icon.jsx";
import { useMemos } from "../../shared/store.js";
import { capUrl } from "../../copyImage.js";
import Viewer from "./Viewer.jsx";

// 그림 크기 선택지 (한 칸의 최소 너비)
const SIZES = [
  { key: "small", label: "작게", px: 110 },
  { key: "medium", label: "보통", px: 170 },
  { key: "large", label: "크게", px: 260 },
];

// 날짜 제목 만들기: 오늘 / 어제 / 12월 5일 (금)
function dayLabel(time) {
  const d = new Date(time);
  const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((start(new Date()) - start(d)) / 86400000);
  if (diff === 0) return "오늘";
  if (diff === 1) return "어제";
  return d.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric", weekday: "short" });
}

export default function Gallery({ payload }) {
  // 캡쳐 그림만, 최신 순으로
  const images = useMemos().filter((m) => m.type === "image").sort((a, b) => b.id - a.id);
  const [openId, setOpenId] = useState(payload?.openId ?? null);
  const [size, setSize] = useState(() => localStorage.getItem("gallerySize") || "medium");

  // 방금 캡쳐해서 넘어온 경우 그 그림을 바로 열기
  useEffect(() => {
    if (payload?.openId) setOpenId(payload.openId);
  }, [payload]);

  const index = images.findIndex((m) => m.id === openId);
  if (index !== -1) {
    return (
      <Viewer
        image={images[index]}
        position={`${index + 1} / ${images.length}`}
        onBack={() => setOpenId(null)}
        onPrev={index > 0 ? () => setOpenId(images[index - 1].id) : null}
        onNext={index < images.length - 1 ? () => setOpenId(images[index + 1].id) : null}
        onDeleted={() => setOpenId(images[index + 1]?.id ?? images[index - 1]?.id ?? null)}
      />
    );
  }

  // 날짜별로 묶기
  const groups = [];
  for (const m of images) {
    const label = dayLabel(m.id);
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(m);
    else groups.push({ label, items: [m] });
  }

  const px = (SIZES.find((x) => x.key === size) || SIZES[1]).px;

  function changeSize(key) {
    setSize(key);
    localStorage.setItem("gallerySize", key);
  }

  return (
    <div style={s.page}>
      <header style={s.header}>
        <div>
          <h1 style={s.h1}>갤러리</h1>
          <div style={s.count}>캡쳐 {images.length}장</div>
        </div>
        <div style={s.tools}>
          <div style={s.seg} role="group" aria-label="그림 크기">
            {SIZES.map((x) => (
              <button
                key={x.key}
                onClick={() => changeSize(x.key)}
                aria-pressed={size === x.key}
                style={{ ...s.segBtn, ...(size === x.key ? s.segOn : {}) }}
              >
                {x.label}
              </button>
            ))}
          </div>
          {window.electronAPI && (
            <button style={s.capBtn} onClick={() => window.electronAPI.startCapture()}>
              <Icon name="camera" size={17} /> 캡쳐하기
            </button>
          )}
        </div>
      </header>

      <div style={s.scroll}>
        {images.length === 0 && (
          <div style={s.empty}>
            <Icon name="image" size={44} stroke={1.4} />
            <p style={{ margin: "12px 0 4px", fontWeight: 600, color: "var(--text)" }}>아직 캡쳐한 그림이 없어요</p>
            <p style={{ margin: 0 }}>Ctrl + Shift + Q 를 누르거나 아래 캡쳐 버튼을 눌러 보세요</p>
          </div>
        )}

        {groups.map((g) => (
          <section key={g.label} style={{ marginBottom: 22 }}>
            <h2 style={s.day}>{g.label}</h2>
            <div style={{ ...s.grid, gridTemplateColumns: `repeat(auto-fill, minmax(${px}px, 1fr))` }}>
              {g.items.map((m) => (
                <button key={m.id} style={s.thumb} onClick={() => setOpenId(m.id)} aria-label={m.text.split("\n")[0] || "캡쳐 이미지 열기"}>
                  <img src={capUrl(m.file)} style={s.thumbImg} alt="" draggable={false} />
                  {m.text && <span style={s.caption}>{m.text.split("\n")[0]}</span>}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}

const s = {
  page: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column" },
  header: { flex: "none", display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 12, padding: "20px 28px 14px" },
  h1: { margin: 0, fontSize: 24, fontWeight: 700 },
  count: { marginTop: 2, fontSize: 13, color: "var(--sub)" },
  tools: { display: "flex", alignItems: "center", gap: 10 },
  seg: { display: "flex", padding: 3, borderRadius: 11, background: "var(--hover)" },
  segBtn: { padding: "6px 12px", border: "none", borderRadius: 8, background: "transparent", color: "var(--sub)", fontSize: 13 },
  segOn: { background: "var(--input)", color: "var(--text)", fontWeight: 600, boxShadow: "0 1px 3px rgba(0,0,0,0.15)" },
  capBtn: { display: "flex", alignItems: "center", gap: 6, height: 36, padding: "0 14px", border: "none", borderRadius: 11, background: "var(--accent-btn)", color: "#fff", fontSize: 13, fontWeight: 600 },
  scroll: { flex: 1, minHeight: 0, overflowY: "auto", padding: "0 28px 16px" },
  day: { margin: "0 0 10px", fontSize: 14, fontWeight: 700 },
  grid: { display: "grid", gap: 6 },
  thumb: { position: "relative", aspectRatio: "1 / 1", padding: 0, border: "none", borderRadius: 14, overflow: "hidden", background: "var(--stage)" },
  thumbImg: { width: "100%", height: "100%", objectFit: "cover", display: "block" },
  caption: { position: "absolute", left: 0, right: 0, bottom: 0, padding: "14px 8px 6px", background: "linear-gradient(transparent, rgba(0,0,0,0.7))", color: "#fff", fontSize: 12, textAlign: "left", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  empty: { display: "flex", flexDirection: "column", alignItems: "center", marginTop: 70, color: "var(--sub)", fontSize: 14 },
};
