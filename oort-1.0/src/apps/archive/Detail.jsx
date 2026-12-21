import { useEffect, useRef, useState } from "react";
import Icon from "../../shared/Icon.jsx";
import { updateItem, deleteItem, addTag, removeTag, toggleStar, relatedItems } from "./store.js";
import { readFile, canOpenOutside, openOutside } from "./storage.js";
import { openPdf, closePdf, renderPage } from "./thumbs.js";
import { KINDS, tagColor, useFileUrl, Thumb } from "./parts.jsx";

// 🔍 하나를 크게 보는 화면
//   왼쪽: 미리보기 (PDF 는 모든 페이지, 그림은 크게)
//   오른쪽: 정보 패널 (이름, 폴더, 태그, 메모)
// 키보드: ← → 이전/다음, Esc 목록으로

export default function Detail({ item, backLabel, folders, tags, onBack, onPrev, onNext, onDeleted, onOpenItem }) {
  useEffect(() => {
    const onKey = (e) => {
      const tag = e.target.tagName;
      if (tag === "TEXTAREA" || tag === "INPUT" || tag === "SELECT") return;
      if (e.key === "ArrowLeft") onPrev?.();
      if (e.key === "ArrowRight") onNext?.();
      if (e.key === "Escape") onBack();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function remove() {
    if (!confirm(`"${item.name}"을(를) 아카이브에서 지울까요? 저장된 파일도 같이 지워져요.`)) return;
    onDeleted();
    deleteItem(item.id);
  }

  return (
    <>
      <header className="ar-bar">
        <button className="ar-btn" onClick={onBack}>
          <Icon name="back" size={14} stroke={2.2} /> {backLabel}
        </button>
        <div className="ar-title" />
        <button
          className={`ar-btn ar-icon-btn${item.starred ? " on" : ""}`}
          onClick={() => toggleStar(item.id)}
          aria-pressed={!!item.starred}
          aria-label="즐겨찾기"
          title={item.starred ? "즐겨찾기에서 빼기" : "즐겨찾기"}
        >
          <Icon name="star" size={15} stroke={2} />
        </button>
        <button className="ar-btn ar-icon-btn" onClick={onPrev} disabled={!onPrev} style={{ opacity: onPrev ? 1 : 0.35 }} aria-label="이전">
          <Icon name="back" size={15} stroke={2.2} />
        </button>
        <button className="ar-btn ar-icon-btn" onClick={onNext} disabled={!onNext} style={{ opacity: onNext ? 1 : 0.35 }} aria-label="다음">
          <Icon name="next" size={15} stroke={2.2} />
        </button>
      </header>

      <div className="ar-detail">
        <Preview key={item.id} item={item} />
        <Inspector item={item} folders={folders} tags={tags} onRemove={remove} onOpenItem={onOpenItem} />
      </div>
    </>
  );
}

function Preview({ item }) {
  if (item.kind === "note") return <NoteWriter item={item} />;
  if (item.kind === "pdf") return <PdfPreview item={item} />;
  if (item.kind === "image") return <ImagePreview item={item} />;
  const k = KINDS[item.kind] || KINDS.file;
  return (
    <div className="ar-stage">
      <div className="ar-noview">
        <div className="ar-empty-icon">
          <Icon name={k.icon} size={30} stroke={1.6} />
        </div>
        <h3>{item.kind === "sdocx" ? "삼성노트 파일이에요" : "미리보기가 없는 파일이에요"}</h3>
        <p style={{ margin: "0 0 16px" }}>
          {item.kind === "sdocx"
            ? "삼성노트 형식은 아직 여기서 펼쳐 볼 수 없어요. 삼성노트에서 PDF로 내보내서 넣으면 썸네일과 모든 페이지가 보여요."
            : "원래 프로그램으로 열어서 볼 수 있어요."}
        </p>
        {canOpenOutside() && (
          <button className="ar-btn primary" onClick={() => openOutside(item.file)}>
            <Icon name="external" size={14} stroke={2} /> {item.kind === "sdocx" ? "삼성노트로 열기" : "원래 프로그램으로 열기"}
          </button>
        )}
      </div>
    </div>
  );
}

// 글 생각 쓰는 종이
function NoteWriter({ item }) {
  const fresh = !item.name && !item.body;
  return (
    <div className="ar-stage">
      <div className="ar-writer">
        <input
          value={item.name}
          onChange={(e) => updateItem(item.id, { name: e.target.value })}
          placeholder="제목"
          aria-label="제목"
          autoFocus={fresh}
        />
        <textarea
          value={item.body}
          onChange={(e) => updateItem(item.id, { body: e.target.value })}
          placeholder="떠오른 생각을 자유롭게 적어 보세요."
          aria-label="생각"
          autoFocus={!fresh && !item.body}
        />
      </div>
    </div>
  );
}

function ImagePreview({ item }) {
  const url = useFileUrl(item.file);
  return <div className="ar-stage" style={{ justifyContent: "center" }}>{url && <img className="ar-full-img" src={url} alt={item.name} />}</div>;
}

// PDF 페이지를 위에서부터 차례로 그려요
function PdfPreview({ item }) {
  const box = useRef(null);
  const [status, setStatus] = useState("loading"); // loading | done | error

  useEffect(() => {
    let cancelled = false;
    let pdf = null;
    const el = box.current;
    (async () => {
      try {
        const blob = await readFile(item.file);
        if (cancelled || !blob) throw new Error("파일이 없어요");
        pdf = await openPdf(blob);
        const width = Math.min(el.clientWidth - 48, 860);
        for (let i = 1; i <= pdf.numPages && !cancelled; i++) {
          const canvas = document.createElement("canvas");
          await renderPage(pdf, i, canvas, width);
          if (cancelled) break;
          el.appendChild(canvas);
          if (pdf.numPages > 1) {
            const no = document.createElement("span");
            no.className = "ar-page-no";
            no.textContent = `${i} / ${pdf.numPages}`;
            el.appendChild(no);
          }
          if (i === 1) setStatus("done");
        }
      } catch (err) {
        console.log("PDF를 열지 못했어요:", err);
        if (!cancelled) setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
      closePdf(pdf);
      el.replaceChildren();
    };
  }, [item.file]);

  return (
    <div className="ar-stage" style={{ position: "relative" }}>
      {status === "loading" && <div className="ar-noview"><span className="ar-spin" style={{ borderColor: "var(--line)", borderTopColor: "var(--sub)", display: "inline-block" }} /></div>}
      {status === "error" && (
        <div className="ar-noview">
          <h3>PDF를 열지 못했어요</h3>
          {canOpenOutside() && <button className="ar-btn" onClick={() => openOutside(item.file)}>원래 프로그램으로 열기</button>}
        </div>
      )}
      <div ref={box} style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: 18 }} />
    </div>
  );
}

function Inspector({ item, folders, tags, onRemove, onOpenItem }) {
  const related = relatedItems(item);
  const [tagText, setTagText] = useState("");
  const k = KINDS[item.kind] || KINDS.file;
  const suggestions = tags.map(([t]) => t).filter((t) => !item.tags.includes(t)).slice(0, 8);

  function submitTag() {
    tagText.split(/[,\s]+/).forEach((t) => addTag(item.id, t));
    setTagText("");
  }

  return (
    <aside className="ar-inspector" aria-label="정보">
      <div className="ar-field">
        {item.kind !== "note" && <input
          className="ar-name-input"
          value={item.name}
          onChange={(e) => updateItem(item.id, { name: e.target.value })}
          aria-label="이름"
          placeholder="이름 없음"
        />}
        <dl className="ar-kv" style={{ marginTop: 8 }}>
          <dt>종류</dt>
          <dd>{k.label}{item.ext ? ` (.${item.ext})` : ""}</dd>
          {item.pages && (
            <>
              <dt>페이지</dt>
              <dd>{item.pages}쪽</dd>
            </>
          )}
          {item.kind === "note" && (
            <>
              <dt>글자 수</dt>
              <dd>{(item.body || "").length.toLocaleString()}자</dd>
            </>
          )}
          <dt>{item.kind === "note" ? "만든 날" : "보관한 날"}</dt>
          <dd>{new Date(item.addedAt).toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" })}</dd>
          <dt>고친 날</dt>
          <dd>{new Date(item.updatedAt).toLocaleDateString("ko-KR", { month: "long", day: "numeric" })}</dd>
        </dl>
      </div>

      <div className="ar-field">
        <label className="ar-label" htmlFor="ar-folder">폴더</label>
        <select
          id="ar-folder"
          className="ar-select"
          value={item.folder || ""}
          onChange={(e) => updateItem(item.id, { folder: e.target.value || null })}
        >
          <option value="">폴더 없음</option>
          {folders.map((f) => (
            <option key={f} value={f}>{f}</option>
          ))}
        </select>
      </div>

      <div className="ar-field">
        <span className="ar-label">태그</span>
        {item.tags.length > 0 && (
          <div className="ar-tags">
            {item.tags.map((t) => (
              <span key={t} className="ar-chip">
                <span className="ar-dot" style={{ background: tagColor(t) }} />
                {t}
                <button onClick={() => removeTag(item.id, t)} aria-label={`${t} 태그 빼기`}>
                  <Icon name="close" size={9} stroke={2.6} />
                </button>
              </span>
            ))}
          </div>
        )}
        <input
          className="ar-tag-input"
          value={tagText}
          onChange={(e) => setTagText(e.target.value)}
          onKeyDown={(e) => {
            if (e.nativeEvent.isComposing) return;
            if (e.key === "Enter") submitTag();
            if (e.key === "Backspace" && !tagText && item.tags.length) removeTag(item.id, item.tags[item.tags.length - 1]);
          }}
          onBlur={() => tagText.trim() && submitTag()}
          placeholder="태그 쓰고 Enter"
          aria-label="태그 추가"
        />
        {suggestions.length > 0 && (
          <div className="ar-suggest">
            {suggestions.map((t) => (
              <button key={t} onClick={() => addTag(item.id, t)}>＋ {t}</button>
            ))}
          </div>
        )}
      </div>

      {related.length > 0 && (
        <div className="ar-field">
          <span className="ar-label">연결된 생각</span>
          <div className="ar-related">
            {related.map(({ m, shared }) => (
              <button key={m.id} className="ar-rel" onClick={() => onOpenItem(m.id)}>
                <Thumb item={m} />
                <span style={{ minWidth: 0 }}>
                  <span className="ar-rel-name" style={{ display: "block" }}>
                    {m.name || (m.kind === "note" ? m.body.split("\n")[0] || "새 생각" : "이름 없음")}
                  </span>
                  <span className="ar-rel-why" style={{ display: "block" }}>
                    {shared.length ? shared.map((t) => "#" + t).join(" ") : `📁 ${m.folder}`}
                  </span>
                </span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="ar-field">
        <label className="ar-label" htmlFor="ar-note">생각 메모</label>
        <textarea
          id="ar-note"
          className="ar-textarea"
          value={item.note}
          onChange={(e) => updateItem(item.id, { note: e.target.value })}
          placeholder="이 자료에 대한 생각을 적어 두세요. 찾기에도 걸려요."
        />
      </div>

      <div className="ar-actions">
        {canOpenOutside() && item.file && (
          <button className="ar-btn" onClick={() => openOutside(item.file)}>
            <Icon name="external" size={14} stroke={2} /> {item.kind === "sdocx" ? "삼성노트로 열기" : "원래 프로그램으로 열기"}
          </button>
        )}
        <button className="ar-btn danger" onClick={onRemove}>
          <Icon name="trash" size={14} /> 아카이브에서 지우기
        </button>
      </div>
    </aside>
  );
}
