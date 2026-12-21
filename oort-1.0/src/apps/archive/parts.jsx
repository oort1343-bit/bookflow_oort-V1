import { useEffect, useState } from "react";
import Icon from "../../shared/Icon.jsx";
import { fileUrl, loadUrl } from "./storage.js";

// 아카이브 화면 여러 곳에서 같이 쓰는 작은 조각들

// 태그 색: 태그 이름마다 항상 같은 색 (애플 시스템 색)
const COLORS = ["#ff3b30", "#ff9500", "#ffcc00", "#34c759", "#00c7be", "#0a7aff", "#5856d6", "#af52de", "#ff2d55", "#a2845e"];
export function tagColor(tag) {
  let h = 2166136261;
  for (const ch of tag) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0;
  return COLORS[(h >>> 8) % COLORS.length];
}

export const KINDS = {
  note: { label: "글", icon: "edit", color: ["#ffd60a", "#ff9f0a"] },
  pdf: { label: "PDF", icon: "pdf", color: ["#ff6a5c", "#e5383b"] },
  image: { label: "그림", icon: "image", color: ["#5ac8fa", "#0a7aff"] },
  sdocx: { label: "삼성노트", icon: "notebook", color: ["#ffb340", "#ff6a3d"] },
  file: { label: "파일", icon: "note", color: ["#a1a1aa", "#71717a"] },
};

// 저장된 파일의 화면용 주소 (브라우저 모드에서는 불러오는 데 잠깐 걸려요)
export function useFileUrl(key) {
  const [url, setUrl] = useState(() => fileUrl(key));
  useEffect(() => {
    let alive = true;
    loadUrl(key).then((u) => alive && setUrl(u));
    return () => {
      alive = false;
    };
  }, [key]);
  return url;
}

// 썸네일 (없으면 종류별 색 카드)
export function Thumb({ item }) {
  if (item.kind === "note") return <NoteThumb item={item} />;
  return <FileThumb item={item} />;
}

// 글 생각은 애플 메모 갤러리처럼 종이 위에 글 미리보기
function NoteThumb({ item }) {
  return (
    <div className="ar-paper ar-note-paper">
      <div className="ar-note-text">
        {item.name && <strong>{item.name}</strong>}
        {item.body || (!item.name && <span className="ar-note-empty">빈 생각</span>)}
      </div>
    </div>
  );
}

function FileThumb({ item }) {
  const url = useFileUrl(item.thumb);
  const k = KINDS[item.kind] || KINDS.file;
  return (
    <div className={`ar-paper${item.kind === "image" ? " ar-image" : ""}`}>
      {url ? (
        <img src={url} alt="" draggable={false} loading="lazy" />
      ) : (
        <div className="ar-placeholder" style={{ background: `linear-gradient(160deg, ${k.color[0]}, ${k.color[1]})` }}>
          <Icon name={k.icon} size={34} stroke={1.5} />
          {item.ext ? `.${item.ext}` : k.label}
        </div>
      )}
      {item.kind !== "image" && url && <span className="ar-badge">{(item.ext || k.label).toUpperCase()}</span>}
    </div>
  );
}

// 날짜: 오늘이면 시각, 올해면 월일, 아니면 연월일
export function shortDate(t) {
  const d = new Date(t);
  const now = new Date();
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString("ko-KR", { hour: "numeric", minute: "2-digit" });
  if (d.getFullYear() === now.getFullYear()) return d.toLocaleDateString("ko-KR", { month: "long", day: "numeric" });
  return d.toLocaleDateString("ko-KR", { year: "numeric", month: "long", day: "numeric" });
}

// 애플 메모처럼 날짜 묶음 이름: 오늘 / 지난 7일 / 지난 30일 / 2026년 11월
export function dateGroup(t) {
  const start = new Date();
  start.setHours(0, 0, 0, 0);
  const days = (start.getTime() - new Date(t).setHours(0, 0, 0, 0)) / 86400000;
  if (days <= 0) return "오늘";
  if (days < 7) return "지난 7일";
  if (days < 30) return "지난 30일";
  const d = new Date(t);
  return `${d.getFullYear()}년 ${d.getMonth() + 1}월`;
}
