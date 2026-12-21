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
        <div style={s.head}>
          <span style={s.headTitle}>{label}</span>
          <span style={s.count}>{memos.length}</span>
          <button className="ui-icon-btn" style={{ marginLeft: "auto", color: "var(--accent)" }} onClick={add} aria-label={`새 ${label}`} title={`새 ${label}`}>
            <Icon name="edit" size={18} />
          </button>
        </div>

        <label style={s.search}>
          <Icon name="search" size={15} />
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
              className={m.id === selectedId ? undefined : "ui-row"}
              onClick={() => setSelectedId(m.id)}
              draggable={!!window.electronAPI}
              onDragEnd={() => window.electronAPI?.dragOut(m.id)}
              title="창 밖으로 끌어내면 포스트잇이 돼요"
              style={{ ...s.item, ...(m.id === selectedId ? s.itemOn : null) }}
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
                <Icon name={icon} size={16} /> {new Date(selected.updatedAt).toLocaleString("ko-KR", { dateStyle: "long", timeStyle: "short" })}
              </span>
              <div style={{ display: "flex", gap: 2 }}>
                {window.electronAPI && (
                  <button className="ui-icon-btn" onClick={() => window.electronAPI.openSticky(selected.id)} aria-label="포스트잇으로 띄우기" title="포스트잇으로 띄우기">
                    <Icon name="pin" size={18} />
                  </button>
                )}
                <button className="ui-icon-btn" onClick={remove} aria-label={`${label} 삭제`} title="삭제">
                  <Icon name="trash" size={18} />
                </button>
              </div>
            </div>
            <Editor key={selected.id} memo={selected} onChange={(changes) => updateMemo(selected.id, changes)} />
          </>
        ) : (
          <div style={s.emptyBox}>
            <Icon name={icon} size={40} stroke={1.3} />
            <p style={{ margin: 0 }}>{label}가 없어요</p>
            <button className="ui-btn ui-btn-primary" onClick={add}>
              <Icon name="plus" size={15} /> 새 {label}
            </button>
          </div>
        )}
      </main>
    </div>
  );
}

const s = {
  page: { flex: 1, minHeight: 0, display: "flex" },
  sidebar: { width: 264, flex: "none", boxSizing: "border-box", padding: "12px 10px", display: "flex", flexDirection: "column", gap: 8, background: "var(--side)", borderRight: "0.5px solid var(--line)" },
  head: { display: "flex", alignItems: "center", gap: 8, padding: "0 2px 0 8px", height: 32 },
  headTitle: { fontSize: 15, fontWeight: 700, letterSpacing: -0.2 },
  count: { fontSize: 12, fontWeight: 500, color: "var(--sub)", fontVariantNumeric: "tabular-nums" },
  search: { display: "flex", alignItems: "center", gap: 6, height: 30, padding: "0 9px", margin: "0 2px", borderRadius: 8, background: "var(--hover)", color: "var(--sub)" },
  searchInput: { flex: 1, minWidth: 0, border: "none", outline: "none", background: "transparent", fontSize: 13, color: "var(--text)" },
  list: { flex: 1, minHeight: 0, overflowY: "auto", display: "flex", flexDirection: "column", gap: 1, marginTop: 4 },
  item: { padding: "9px 10px", borderRadius: 8, cursor: "default" },
  itemOn: { background: "var(--accent-soft)" },
  itemTitle: { fontWeight: 600, fontSize: 13.5, letterSpacing: -0.1, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  itemDate: { fontSize: 11.5, color: "var(--sub)", marginTop: 3, fontVariantNumeric: "tabular-nums" },
  editor: { flex: 1, minWidth: 0, display: "flex", flexDirection: "column", padding: "14px 32px 24px" },
  toolbar: { display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 },
  typeLabel: { display: "flex", alignItems: "center", gap: 7, fontSize: 12, color: "var(--sub)" },
  empty: { color: "var(--sub)", textAlign: "center", marginTop: 40, fontSize: 13 },
  emptyBox: { margin: "auto", display: "flex", flexDirection: "column", alignItems: "center", gap: 12, color: "var(--faint)", fontSize: 14 },
};
