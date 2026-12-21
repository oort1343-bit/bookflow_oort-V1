import { useState } from "react";
import Icon from "./Icon.jsx";
import { useMemos, addMemo, updateMemo, deleteMemo } from "./store.js";

// 📋 "왼쪽 목록 + 오른쪽 편집" 화면 틀
// 메모, 체크리스트, 코드 앱이 같이 써요.
//   type      : 어떤 종류의 메모를 보여줄지 ("note", "check", "code")
//   icon      : 아이콘 이름
//   label     : 종류 이름 ("메모" 등)
//   getTitle  : 목록에 보일 제목을 만드는 함수
//   getMeta   : (선택) 날짜 앞에 붙일 글자를 만드는 함수
//   Editor    : 오른쪽에 보일 편집 화면
export default function ListLayout({ type, icon, label, getTitle, getMeta, Editor }) {
  const memos = useMemos().filter((m) => m.type === type);
  const [selectedId, setSelectedId] = useState(memos[0]?.id ?? null);
  const [search, setSearch] = useState("");
  const selected = memos.find((m) => m.id === selectedId) || null;

  function add() {
    const m = addMemo({ type });
    setSelectedId(m.id);
    setSearch("");
  }

  function remove() {
    if (!confirm(`이 ${label}를 지울까요?`)) return;
    const rest = memos.filter((m) => m.id !== selectedId);
    deleteMemo(selectedId);
    setSelectedId(rest[0]?.id ?? null);
  }

  // 검색어로 걸러내기
  const q = search.trim().toLowerCase();
  const shown = memos.filter((m) => {
    if (!q) return true;
    const all = [m.title, m.text, ...m.items.map((i) => i.text)].join(" ").toLowerCase();
    return all.includes(q);
  });

  return (
    <div style={s.page}>
      {/* 왼쪽: 목록 */}
      <aside style={s.sidebar}>
        <button style={s.newBtn} onClick={add}>
          <Icon name="plus" size={18} /> 새 {label}
        </button>

        <label style={s.search}>
          <Icon name="search" size={16} />
          <input
            style={s.searchInput}
            placeholder="검색"
            aria-label={`${label} 검색`}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>

        <div style={s.list}>
          {shown.length === 0 && <p style={s.empty}>{q ? "검색 결과가 없어요" : `${label}가 없어요`}</p>}
          {shown.map((m) => (
            <div
              key={m.id}
              onClick={() => setSelectedId(m.id)}
              draggable={!!window.electronAPI}
              onDragEnd={() => window.electronAPI?.dragOut(m.id)}
              title="창 밖으로 끌어내면 포스트잇이 돼요"
              style={{ ...s.item, background: m.id === selectedId ? "var(--accent-soft)" : "transparent" }}
            >
              <div style={s.itemTitle}>{getTitle(m)}</div>
              <div style={s.itemDate}>
                {getMeta?.(m)}
                {new Date(m.updatedAt).toLocaleString("ko-KR")}
              </div>
            </div>
          ))}
        </div>
      </aside>

      {/* 오른쪽: 편집 화면 */}
      <main style={s.editor}>
        {selected ? (
          <>
            <div style={s.toolbar}>
              <span style={s.typeLabel}>
                <Icon name={icon} size={18} /> {label}
              </span>
              <div style={{ display: "flex", gap: 8 }}>
                {window.electronAPI && (
                  <button style={{ ...s.btn, color: "var(--accent)" }} onClick={() => window.electronAPI.openSticky(selected.id)}>
                    <Icon name="pin" size={16} /> 포스트잇
                  </button>
                )}
                <button style={{ ...s.btn, color: "var(--danger)" }} onClick={remove}>삭제</button>
              </div>
            </div>
            <Editor key={selected.id} memo={selected} onChange={(changes) => updateMemo(selected.id, changes)} />
          </>
        ) : (
          <p style={s.empty}>왼쪽 위 "새 {label}" 버튼으로 시작해 보세요</p>
        )}
      </main>
    </div>
  );
}

const s = {
  page: { flex: 1, minHeight: 0, display: "flex" },
  sidebar: { width: 280, flex: "none", boxSizing: "border-box", padding: 14, display: "flex", flexDirection: "column", gap: 10, background: "var(--side)", borderRight: "1px solid var(--line)" },
  newBtn: { display: "flex", alignItems: "center", justifyContent: "center", gap: 6, height: 40, border: "none", borderRadius: 12, background: "var(--accent-btn)", color: "#fff", fontSize: 14, fontWeight: 600 },
  search: { display: "flex", alignItems: "center", gap: 8, height: 38, padding: "0 12px", borderRadius: 12, background: "var(--hover)", color: "var(--sub)" },
  searchInput: { flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", fontSize: 14, color: "var(--text)" },
  list: { flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", gap: 4 },
  item: { padding: "10px 12px", borderRadius: 12, cursor: "pointer" },
  itemTitle: { fontWeight: 600, fontSize: 14.5, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  itemDate: { fontSize: 12, color: "var(--sub)", marginTop: 4 },
  editor: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", padding: "20px 28px" },
  toolbar: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 12 },
  typeLabel: { display: "flex", alignItems: "center", gap: 8, fontSize: 14, color: "var(--sub)" },
  btn: { display: "flex", alignItems: "center", gap: 6, padding: "7px 14px", border: "1px solid var(--line)", borderRadius: 10, background: "var(--input)", fontSize: 13 },
  empty: { color: "var(--sub)", textAlign: "center", marginTop: 40, fontSize: 14 },
};
