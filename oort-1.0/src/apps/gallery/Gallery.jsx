import { useState, useEffect, useRef } from "react";
import Icon from "../../shared/Icon.jsx";
import { useMemos, addMemo } from "../../shared/store.js";
import { capUrl } from "../../copyImage.js";
import Viewer from "./Viewer.jsx";

// 그림 크기 선택지 (한 칸의 최소 너비)
const SIZES = [
  { key: "small", label: "작게", px: 110 },
  { key: "medium", label: "보통", px: 170 },
  { key: "large", label: "크게", px: 260 },
];

// 그림 파일 하나를 PNG 로 바꾸기 (jpg, webp, gif, bmp 등 브라우저가 열 수 있는 그림이면 다 돼요)
async function toPng(file) {
  const bmp = await createImageBitmap(file);
  const c = document.createElement("canvas");
  c.width = bmp.width;
  c.height = bmp.height;
  c.getContext("2d").drawImage(bmp, 0, 0);
  bmp.close();
  return c.toDataURL("image/png");
}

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
  const [importing, setImporting] = useState(0); // 추가 중인 그림 수
  const [dragOver, setDragOver] = useState(false);
  const [notice, setNotice] = useState("");
  const fileRef = useRef(null);
  const canImport = !!window.electronAPI?.importImage;

  // 📥 그림 파일 추가 (버튼 또는 끌어다 놓기)
  async function importFiles(list) {
    const files = [...list].filter((f) => f.type.startsWith("image/"));
    if (!files.length) {
      setNotice("그림 파일만 넣을 수 있어요");
      return;
    }
    setImporting(files.length);
    let ok = 0;
    for (const f of files) {
      try {
        const file = await window.electronAPI.importImage(await toPng(f));
        if (file) {
          addMemo({ type: "image", file });
          ok += 1;
        }
      } catch (err) {
        console.log("그림 추가 실패:", f.name, err);
      }
      setImporting((n) => n - 1);
    }
    setNotice(ok === files.length ? `${ok}장을 추가했어요` : `${ok}장 추가, ${files.length - ok}장은 열 수 없는 그림이었어요`);
  }
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(""), 2600);
    return () => clearTimeout(t);
  }, [notice]);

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
    <div
      style={s.page}
      onDragOver={(e) => {
        if (!canImport || !e.dataTransfer.types.includes("Files")) return;
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setDragOver(false);
      }}
      onDrop={(e) => {
        if (!canImport || !e.dataTransfer.files.length) return;
        e.preventDefault();
        setDragOver(false);
        importFiles(e.dataTransfer.files);
      }}
    >
      {dragOver && (
        <div style={s.dropLayer}>
          <Icon name="upload" size={36} stroke={1.6} />
          <span>여기에 놓으면 갤러리에 추가돼요</span>
        </div>
      )}
      {(notice || importing > 0) && <div style={s.notice}>{importing > 0 ? `그림 ${importing}장 추가하는 중…` : notice}</div>}
      <header style={s.header}>
        <div>
          <h1 style={s.h1}>갤러리</h1>
          <div style={s.count}>그림 {images.length}장</div>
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
          {canImport && (
            <>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                hidden
                onChange={(e) => {
                  importFiles(e.target.files);
                  e.target.value = "";
                }}
              />
              <button className="ui-btn" style={{ height: 34 }} onClick={() => fileRef.current?.click()}>
                <Icon name="plus" size={16} /> 파일 추가
              </button>
            </>
          )}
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
            <p style={{ margin: "12px 0 4px", fontWeight: 600, color: "var(--text)" }}>아직 그림이 없어요</p>
            <p style={{ margin: 0 }}>Ctrl + Shift + Q 로 캡쳐하거나, "파일 추가" 를 누르거나, 그림 파일을 여기로 끌어다 놓아 보세요</p>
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
  page: { position: "relative", flex: 1, minHeight: 0, display: "flex", flexDirection: "column" },
  dropLayer: { position: "absolute", inset: 10, zIndex: 5, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, borderRadius: 14, border: "2px dashed var(--accent-btn)", background: "color-mix(in srgb, var(--win) 85%, var(--accent-btn))", color: "var(--accent)", fontSize: 15, fontWeight: 600, pointerEvents: "none" },
  notice: { position: "absolute", left: "50%", bottom: 18, zIndex: 6, transform: "translateX(-50%)", padding: "8px 14px", borderRadius: 10, background: "var(--tip)", color: "var(--tip-text)", boxShadow: "0 0 0 0.5px var(--dock-line), 0 8px 24px rgba(0,0,0,0.2)", fontSize: 13, fontWeight: 500, whiteSpace: "nowrap" },
  header: { flex: "none", display: "flex", justifyContent: "space-between", alignItems: "flex-end", flexWrap: "wrap", gap: 12, padding: "20px 28px 14px" },
  h1: { margin: 0, fontSize: 26, fontWeight: 700, letterSpacing: "-0.02em" },
  count: { marginTop: 2, fontSize: 13, color: "var(--sub)" },
  tools: { display: "flex", alignItems: "center", gap: 10 },
  seg: { display: "flex", padding: 3, borderRadius: 11, background: "var(--hover)" },
  segBtn: { padding: "6px 12px", border: "none", borderRadius: 8, background: "transparent", color: "var(--sub)", fontSize: 13 },
  segOn: { background: "var(--input)", color: "var(--text)", fontWeight: 600, boxShadow: "0 1px 3px rgba(0,0,0,0.15)" },
  capBtn: { display: "flex", alignItems: "center", gap: 6, height: 34, padding: "0 14px", border: "none", borderRadius: 8, background: "var(--accent-btn)", color: "#fff", fontSize: 13, fontWeight: 600 },
  scroll: { flex: 1, minHeight: 0, overflowY: "auto", padding: "0 28px 16px" },
  day: { margin: "0 0 10px", fontSize: 14, fontWeight: 700 },
  grid: { display: "grid", gap: 6 },
  thumb: { position: "relative", aspectRatio: "1 / 1", padding: 0, border: "none", borderRadius: 14, overflow: "hidden", background: "var(--stage)" },
  thumbImg: { width: "100%", height: "100%", objectFit: "cover", display: "block" },
  caption: { position: "absolute", left: 0, right: 0, bottom: 0, padding: "14px 8px 6px", background: "linear-gradient(transparent, rgba(0,0,0,0.7))", color: "#fff", fontSize: 12, textAlign: "left", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  empty: { display: "flex", flexDirection: "column", alignItems: "center", marginTop: 70, color: "var(--sub)", fontSize: 14 },
};
