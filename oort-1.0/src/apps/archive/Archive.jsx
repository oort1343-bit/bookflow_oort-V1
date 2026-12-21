import { useEffect, useMemo, useRef, useState } from "react";
import Icon from "./ArIcon.jsx";
import {
  useArchive, addFiles, addNote, updateItem, toggleStar, deleteItem, addTag, addFolder, renameFolder, deleteFolder, renameTag, deleteTag,
  allTags, searchItems, matchSnippet,
} from "./store.js";
import { Thumb, KINDS, tagColor, shortDate, dateGroup, useFileUrl } from "./parts.jsx";
import Detail from "./Detail.jsx";
import Page from "./Page.jsx";
import MapView from "./MapView.jsx";
import { useNodes, childrenOf, addNode, moveNode, searchNodes, ancestors } from "./nodes.js";
import { seedOnce, addExamples } from "./examples.js";
import "./archive.css";

// 🗂 아카이브 메인 화면
//   왼쪽: 찾기 + 보관함(종류별) + 지식 트리(페이지) + 연결 지도 + 폴더 + 태그
//   지식 트리의 페이지는 Page.jsx, 연결 지도는 MapView.jsx 에서 그려요.
//   오른쪽: 썸네일 격자. 누르면 크게 보기(Detail.jsx)
// 파일을 창에 끌어다 놓으면 들어가요. 카드를 왼쪽 폴더나 태그에 끌어다 놓으면 분류돼요.

const DRAG_TYPE = "text/x-oort-archive"; // 카드를 끌 때 쓰는 표시

const LIBRARY = [
  { id: "all", label: "모든 생각", icon: "archive" },
  { id: "starred", label: "즐겨찾기", icon: "star" },
  { id: "recent", label: "최근 7일", icon: "clockBack" },
  { id: "kind:note", label: "글", icon: "edit" },
  { id: "kind:pdf", label: "PDF", icon: "pdf" },
  { id: "kind:image", label: "그림", icon: "image" },
  { id: "kind:sdocx", label: "삼성노트", icon: "notebook" },
  { id: "none", label: "폴더 없음", icon: "folder" },
];

function filterBy(items, view) {
  if (view === "all") return items;
  if (view === "recent") return items.filter((m) => m.addedAt > Date.now() - 7 * 86400000);
  if (view === "none") return items.filter((m) => !m.folder);
  if (view === "starred") return items.filter((m) => m.starred);
  const [type, value] = [view.slice(0, view.indexOf(":")), view.slice(view.indexOf(":") + 1)];
  if (type === "kind") return items.filter((m) => m.kind === value);
  if (type === "folder") return items.filter((m) => m.folder === value);
  if (type === "tag") return items.filter((m) => m.tags.includes(value));
  if (type === "node") return items.filter((m) => m.node === value);
  return items;
}

function viewTitle(view) {
  const lib = LIBRARY.find((x) => x.id === view);
  if (lib) return lib.label;
  if (view.startsWith("folder:")) return view.slice(7);
  if (view.startsWith("tag:")) return "#" + view.slice(4);
  if (view.startsWith("map:")) return "연결 지도";
  if (view.startsWith("node:")) return "페이지";
  return "아카이브";
}

export default function Archive({ payload }) {
  const { items, folders } = useArchive();
  const nodes = useNodes();
  const [view, setView] = useState("all");
  const [mapFocus, setMapFocus] = useState(null); // 지도를 열 때 가운데 둘 페이지
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState(() => localStorage.getItem("archiveSort") || "recent");
  const [layout, setLayout] = useState(() => localStorage.getItem("archiveLayout") || "grid");
  const [zoom, setZoom] = useState(() => Number(localStorage.getItem("archiveZoom")) || 168);
  const [openId, setOpenId] = useState(payload?.openId ?? null);
  const [busy, setBusy] = useState(0); // 가져오는 중인 파일 수
  const [toast, setToast] = useState("");
  const [menu, setMenu] = useState(null); // 오른쪽 클릭 메뉴 { item, x, y }
  const [peek, setPeek] = useState(null); // 스페이스바 훑어보기 중인 항목 id
  const [dragging, setDragging] = useState(false); // 바깥 파일을 끌고 들어왔는지
  const dragDepth = useRef(0);
  const pick = useRef(null);
  const searchRef = useRef(null);

  // 처음 열 때 예시 페이지(수학, 엔더드래곤 잡기 …) 넣기
  useEffect(() => {
    seedOnce();
  }, []);

  // 다른 곳(명령, AI)에서 "이 항목 열어줘" 하고 들어온 경우
  useEffect(() => {
    if (payload?.page) {
      setOpenId(null);
      setView(`node:${payload.page}`);
    }
    if (payload?.map !== undefined) {
      setOpenId(null);
      setMapFocus(payload.focus || null);
      setView(`map:${payload.map || ""}`);
    }
    if (payload?.openId) setOpenId(payload.openId);
    if (payload?.query !== undefined) {
      setQuery(payload.query);
      setOpenId(null);
    }
  }, [payload]);

  // 지금 보고 있는 폴더/태그 (새로 넣는 것은 여기로 들어가요)
  const here = {
    folder: view.startsWith("folder:") ? view.slice(7) : null,
    tags: view.startsWith("tag:") ? [view.slice(4)] : [],
  };

  function newNote(body = "") {
    const m = addNote({ ...here, body });
    setQuery("");
    setOpenId(m.id);
  }

  // 단축키: Ctrl+F 찾기, Ctrl+N 새 생각
  // 붙여넣기(Ctrl+V): 그림·파일이면 가져오고, 글이면 새 생각으로
  const keyRef = useRef({});
  useEffect(() => {
    keyRef.current = { newNote, importFiles };
  });
  useEffect(() => {
    const typing = (el) => el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
    const onKey = (e) => {
      if (!(e.metaKey || e.ctrlKey)) return;
      const k = e.key.toLowerCase();
      if (k === "f") {
        e.preventDefault();
        setOpenId(null);
        setTimeout(() => searchRef.current?.focus());
      }
      if (k === "n") {
        e.preventDefault();
        keyRef.current.newNote();
      }
    };
    const onPaste = (e) => {
      if (typing(document.activeElement)) return;
      const files = [...(e.clipboardData?.files || [])];
      if (files.length) {
        e.preventDefault();
        keyRef.current.importFiles(files.map((f) => (f.name && f.name !== "image.png" ? f : new File([f], `붙여넣은 그림 ${new Date().toLocaleString("ko-KR")}.png`, { type: f.type }))));
        return;
      }
      const text = e.clipboardData?.getData("text/plain");
      if (text?.trim()) {
        e.preventDefault();
        keyRef.current.newNote(text);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("paste", onPaste);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("paste", onPaste);
    };
  }, []);

  const shown = useMemo(() => {
    const list = searchItems(filterBy(items, view), query);
    return [...list].sort(sort === "name"
      ? (a, b) => a.name.localeCompare(b.name, "ko", { numeric: true })
      : (a, b) => b.addedAt - a.addedAt);
  }, [items, view, query, sort]);

  const tags = useMemo(() => allTags(items), [items]);

  function flash(text) {
    setToast(text);
    setTimeout(() => setToast((t) => (t === text ? "" : t)), 2200);
  }

  // 파일 가져오기. 지금 보고 있는 폴더/태그에 바로 넣어줘요.
  async function importFiles(fileList, target = {}) {
    const files = [...fileList];
    if (!files.length) return;
    const folder = target.folder !== undefined ? target.folder : here.folder;
    const tag = target.tag || here.tags[0] || null;
    setBusy((n) => n + files.length);
    try {
      const added = await addFiles(files, { folder, tags: tag ? [tag] : [] });
      flash(`${added.length}개를 보관했어요${folder ? ` · ${folder}` : ""}`);
    } catch (err) {
      console.log("가져오기 실패:", err);
      flash("가져오지 못한 파일이 있어요");
    } finally {
      setBusy((n) => n - files.length);
    }
  }

  // ── 끌어다 놓기 ──
  const hasFiles = (e) => [...e.dataTransfer.types].includes("Files");
  const rootDrag = {
    onDragEnter: (e) => {
      if (!hasFiles(e)) return;
      dragDepth.current += 1;
      setDragging(true);
    },
    onDragLeave: (e) => {
      if (!hasFiles(e)) return;
      dragDepth.current -= 1;
      if (dragDepth.current <= 0) setDragging(false);
    },
    onDragOver: (e) => {
      if (hasFiles(e)) e.preventDefault();
    },
    onDrop: (e) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      dragDepth.current = 0;
      setDragging(false);
      importFiles(e.dataTransfer.files);
    },
  };

  // 사이드바 줄 위에 놓기: 바깥 파일이면 거기로 가져오기, 카드면 옮기기/태그 달기
  function dropTarget(target) {
    return {
      onDragOver: (e) => {
        e.preventDefault();
        e.currentTarget.classList.add("ar-drop");
      },
      onDragLeave: (e) => e.currentTarget.classList.remove("ar-drop"),
      onDrop: (e) => {
        e.preventDefault();
        e.stopPropagation();
        e.currentTarget.classList.remove("ar-drop");
        dragDepth.current = 0;
        setDragging(false);
        if (hasFiles(e)) return importFiles(e.dataTransfer.files, target);
        const id = e.dataTransfer.getData(DRAG_TYPE);
        if (!id) return;
        if (target.folder !== undefined) {
          updateItem(id, { folder: target.folder });
          flash(target.folder ? `${target.folder}(으)로 옮겼어요` : "폴더에서 뺐어요");
        }
        if (target.tag) {
          addTag(id, target.tag);
          flash(`#${target.tag} 태그를 달았어요`);
        }
      },
    };
  }

  const index = shown.findIndex((m) => m.id === openId);
  const opened = index !== -1 ? shown[index] : items.find((m) => m.id === openId);

  return (
    <div className="ar" {...rootDrag}>
      <Sidebar
        view={view}
        setView={(v) => {
          setView(v);
          setOpenId(null);
        }}
        query={query}
        setQuery={(q) => {
          setQuery(q);
          setOpenId(null);
        }}
        searchRef={searchRef}
        items={items}
        folders={folders}
        tags={tags}
        dropTarget={dropTarget}
        nodes={nodes}
        openMap={(root) => {
          setMapFocus(null);
          setView(`map:${root || ""}`);
          setOpenId(null);
        }}
      />

      <main className="ar-main">
        {!opened && view.startsWith("node:") ? (
          <Page
            id={view.slice(5)}
            onOpenPage={(id) => setView(id ? `node:${id}` : "all")}
            onOpenMap={(root, focus) => {
              setMapFocus(focus);
              setView(`map:${root || ""}`);
            }}
            onOpenItem={setOpenId}
          />
        ) : !opened && view.startsWith("map:") ? (
          <MapView
            key={view}
            rootId={view.slice(4) || null}
            focusId={mapFocus}
            onOpenPage={(id) => setView(`node:${id}`)}
            onChangeRoot={(r) => {
              setMapFocus(null);
              setView(`map:${r || ""}`);
            }}
          />
        ) : opened ? (
          <Detail
            item={opened}
            backLabel={query ? "검색 결과" : viewTitle(view)}
            folders={folders}
            tags={tags}
            onBack={() => setOpenId(null)}
            onPrev={index > 0 ? () => setOpenId(shown[index - 1].id) : null}
            onNext={index !== -1 && index < shown.length - 1 ? () => setOpenId(shown[index + 1].id) : null}
            onDeleted={() => setOpenId(shown[index + 1]?.id ?? shown[index - 1]?.id ?? null)}
            onOpenItem={setOpenId}
          />
        ) : (
          <>
            <header className="ar-bar">
              <div className="ar-title">
                <h1>{query ? `"${query}" 찾기` : viewTitle(view)}</h1>
                <p>{shown.length}개{query && ` · ${viewTitle(view)}에서`}</p>
              </div>
              <div className="ar-seg" role="group" aria-label="정렬">
                {[["recent", "최근"], ["name", "이름"]].map(([k, label]) => (
                  <button
                    key={k}
                    aria-pressed={sort === k}
                    onClick={() => {
                      setSort(k);
                      localStorage.setItem("archiveSort", k);
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="ar-seg" role="group" aria-label="보기 방식">
                {[["grid", "grid", "격자로 보기"], ["list", "list", "목록으로 보기"]].map(([k, icon, label]) => (
                  <button
                    key={k}
                    aria-pressed={layout === k}
                    aria-label={label}
                    title={label}
                    style={{ padding: "0 8px" }}
                    onClick={() => {
                      setLayout(k);
                      localStorage.setItem("archiveLayout", k);
                    }}
                  >
                    <Icon name={icon} size={14} stroke={2} />
                  </button>
                ))}
              </div>
              {layout === "grid" && <label className="ar-zoom" title="썸네일 크기">
                <Icon name="grid" size={13} />
                <input
                  type="range"
                  min="120"
                  max="260"
                  value={zoom}
                  aria-label="썸네일 크기"
                  onChange={(e) => {
                    setZoom(Number(e.target.value));
                    localStorage.setItem("archiveZoom", e.target.value);
                  }}
                />
              </label>}
              <button className="ar-btn" onClick={() => newNote()} title="새 생각 (Ctrl+N)">
                <Icon name="edit" size={14} stroke={2} /> 새 생각
              </button>
              <button className="ar-btn primary" onClick={() => pick.current?.click()}>
                <Icon name="plus" size={15} stroke={2.2} /> 가져오기
              </button>
              <input
                ref={pick}
                type="file"
                multiple
                hidden
                accept=".pdf,.sdocx,.sdoc,image/*"
                onChange={(e) => {
                  importFiles(e.target.files);
                  e.target.value = "";
                }}
              />
            </header>

            <div className="ar-scroll" onKeyDown={(e) => moveFocus(e, setPeek)}>
              {view === "all" && !query && <Resurface items={items} onOpen={setOpenId} />}
              {query && <PageResults nodes={nodes} query={query} onOpen={(id) => { setQuery(""); setView(`node:${id}`); }} />}
              {shown.length === 0 ? (
                <Empty searching={!!query} hasAny={items.length > 0} onPick={() => pick.current?.click()} onNote={() => newNote()} />
              ) : (
                <Grid
                  items={shown}
                  sort={sort}
                  zoom={zoom}
                  query={query}
                  layout={layout}
                  onOpen={setOpenId}
                  onMenu={(item, e) => {
                    e.preventDefault();
                    const box = e.currentTarget.closest(".ar-main").getBoundingClientRect();
                    // 창 밖으로 안 나가게
                    const x = Math.min(e.clientX - box.left, box.width - 200);
                    const y = Math.min(e.clientY - box.top, box.height - 260);
                    setMenu({ item, x, y: Math.max(8, y) });
                  }}
                />
              )}
            </div>
          </>
        )}

        {peek && items.find((m) => m.id === peek) && (
          <QuickLook
            item={items.find((m) => m.id === peek)}
            onClose={() => {
              const el = document.querySelector(`.ar-main [data-id="${peek}"]`);
              setPeek(null);
              el?.focus();
            }}
            onMove={(dir) => {
              const all = [...document.querySelectorAll(".ar-grid .ar-card, .ar-list .ar-lrow")];
              const i = all.findIndex((el) => el.dataset.id === peek);
              const next = all[i + dir];
              if (next) {
                setPeek(next.dataset.id);
                next.scrollIntoView({ block: "nearest" });
              }
            }}
            onOpen={() => {
              setOpenId(peek);
              setPeek(null);
            }}
          />
        )}

        {menu && (
          <ContextMenu
            menu={menu}
            folders={folders}
            onClose={() => setMenu(null)}
            onOpen={() => setOpenId(menu.item.id)}
            flash={flash}
          />
        )}

        {dragging && (
          <div className="ar-dropzone">
            <div>
              <Icon name="upload" size={30} />
              <strong>놓으면 {view.startsWith("folder:") ? `"${view.slice(7)}"에` : "아카이브에"} 보관돼요</strong>
              <span>PDF, 그림, 삼성노트 파일</span>
            </div>
          </div>
        )}

        {(busy > 0 || toast) && (
          <div className="ar-toast" role="status">
            {busy > 0 ? (
              <>
                <span className="ar-spin" /> {busy}개 가져오는 중…
              </>
            ) : (
              toast
            )}
          </div>
        )}
      </main>
    </div>
  );
}

function Sidebar({ view, setView, query, setQuery, searchRef, items, folders, tags, dropTarget, nodes, openMap }) {
  const [adding, setAdding] = useState(false);
  const [renaming, setRenaming] = useState(null);

  const count = (v) => filterBy(items, v).length;

  // 사이드바 한 줄
  function row({ id, icon, label, dot, target, extra }) {
    return (
      <div className="ar-row-wrap" key={id}>
        <button
          className="ar-row"
          aria-current={view === id && !query}
          onClick={() => {
            setView(id);
            if (query) setQuery("");
          }}
          onDoubleClick={extra?.onDoubleClick}
          {...(target ? dropTarget(target) : {})}
        >
          {dot ? <span className="ar-dot" style={{ background: dot }} /> : <span className="ar-row-icon"><Icon name={icon} size={16} /></span>}
          <span className="ar-row-label">{label}</span>
          <span className="ar-n">{count(id) || ""}</span>
        </button>
        {extra?.onDelete && (
          <button className="ar-row-x" onClick={extra.onDelete} aria-label={`${label} 지우기`} title={dot ? "태그 지우기 (항목은 남아요)" : "폴더 지우기 (안의 항목은 남아요)"}>
            <Icon name="close" size={11} stroke={2.4} />
          </button>
        )}
      </div>
    );
  }

  return (
    <aside className="ar-side" aria-label="아카이브 분류">
      <label className="ar-search">
        <Icon name="search" size={14} />
        <input
          ref={searchRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Escape" && setQuery("")}
          placeholder="찾기"
          aria-label="아카이브에서 찾기"
        />
        {query && (
          <button className="ar-clear" onClick={() => setQuery("")} aria-label="찾기 지우기">
            <Icon name="close" size={12} stroke={2.4} />
          </button>
        )}
      </label>

      <div className="ar-sec">보관함</div>
      {LIBRARY.map((x) => (
        row({ ...x, target: x.id === "none" ? { folder: null } : null })
      ))}

      <div className="ar-sec">
        지식 트리
        <button onClick={() => setView(`node:${addNode({}).id}`)} aria-label="새 페이지" title="새 페이지 (맨 위)">
          <Icon name="plus" size={14} stroke={2.2} />
        </button>
      </div>
      <div className="ar-row-wrap">
        <button className="ar-row" aria-current={view.startsWith("map:") && !query} onClick={() => openMap(null)}>
          <span className="ar-row-icon"><Icon name="map" size={16} /></span>
          <span className="ar-row-label">연결 지도</span>
        </button>
      </div>
      <Tree nodes={nodes} view={view} setView={(v) => { setView(v); if (query) setQuery(""); }} />
      {nodes.length === 0 && (
        <p className="ar-side-hint">
          ＋ 로 페이지를 만들어 지식을 나무처럼 정리해요.{" "}
          <button className="ar-linkbtn" onClick={() => addExamples()}>예시 넣기</button>
        </p>
      )}

      <div className="ar-sec">
        폴더
        <button onClick={() => setAdding(true)} aria-label="새 폴더" title="새 폴더">
          <Icon name="plus" size={14} stroke={2.2} />
        </button>
      </div>
      {folders.map((f) =>
        renaming === f ? (
          <InlineInput
            key={f}
            initial={f}
            onDone={(name) => {
              setRenaming(null);
              if (name && renameFolder(f, name) && view === `folder:${f}`) setView(`folder:${name.trim()}`);
            }}
          />
        ) : (
          row({
            id: `folder:${f}`,
            icon: "folder",
            label: f,
            target: { folder: f },
            extra: {
              onDoubleClick: () => setRenaming(f),
              onDelete: () => {
                if (!confirm(`"${f}" 폴더를 지울까요? 안에 있던 항목은 "폴더 없음"으로 옮겨져요.`)) return;
                deleteFolder(f);
                if (view === `folder:${f}`) setView("all");
              },
            },
          })
        )
      )}
      {adding && (
        <InlineInput
          initial=""
          placeholder="새 폴더 이름"
          onDone={(name) => {
            setAdding(false);
            if (name && addFolder(name)) setView(`folder:${name.trim()}`);
          }}
        />
      )}
      {folders.length === 0 && !adding && <p className="ar-side-hint">＋ 버튼으로 주제별 폴더를 만들어요.</p>}

      {tags.length > 0 && <div className="ar-sec">태그</div>}
      {tags.map(([t]) =>
        renaming === `#${t}` ? (
          <InlineInput
            key={t}
            initial={t}
            onDone={(name) => {
              setRenaming(null);
              if (name && renameTag(t, name) && view === `tag:${t}`) setView(`tag:${name.trim().replace(/^#/, "")}`);
            }}
          />
        ) : (
          row({
            id: `tag:${t}`,
            label: t,
            dot: tagColor(t),
            target: { tag: t },
            extra: {
              onDoubleClick: () => setRenaming(`#${t}`),
              onDelete: () => {
                if (!confirm(`#${t} 태그를 지울까요? 항목은 그대로 두고 태그만 빠져요.`)) return;
                deleteTag(t);
                if (view === `tag:${t}`) setView("all");
              },
            },
          })
        )
      )}
    </aside>
  );
}

// 🌳 사이드바의 지식 트리 (접고 펴기, 끌어서 다른 페이지 밑으로 옮기기, 카드를 끌어 놓으면 페이지에 붙이기)
const OPEN_KEY = "archiveTreeOpen";
function Tree({ nodes, view, setView }) {
  const [open, setOpen] = useState(() => {
    try {
      return new Set(JSON.parse(localStorage.getItem(OPEN_KEY)) || []);
    } catch {
      return new Set();
    }
  });
  const [over, setOver] = useState(null);
  const current = view.startsWith("node:") ? view.slice(5) : null;

  // 지금 연 페이지의 조상은 펼쳐 두기
  useEffect(() => {
    if (!current) return;
    const up = ancestors(current, nodes).map((a) => a.id);
    if (up.every((id) => open.has(id))) return;
    const next = new Set([...open, ...up]);
    setOpen(next);
    localStorage.setItem(OPEN_KEY, JSON.stringify([...next]));
  }, [current]); // eslint-disable-line react-hooks/exhaustive-deps

  function toggle(id) {
    const next = new Set(open);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setOpen(next);
    localStorage.setItem(OPEN_KEY, JSON.stringify([...next]));
  }

  const rows = [];
  const walk = (pid, depth) =>
    childrenOf(pid, nodes).forEach((n) => {
      const kids = childrenOf(n.id, nodes).length;
      rows.push({ n, depth, kids });
      if (kids && open.has(n.id)) walk(n.id, depth + 1);
    });
  walk(null, 0);

  return (
    <div className="ar-tree" role="tree" aria-label="지식 트리">
      {rows.map(({ n, depth, kids }) => (
        <div
          key={n.id}
          role="treeitem"
          aria-expanded={kids ? open.has(n.id) : undefined}
          aria-selected={current === n.id}
          className={`ar-trow${current === n.id ? " on" : ""}${over === n.id ? " over" : ""}`}
          style={{ paddingLeft: 4 + depth * 14 }}
          draggable
          onDragStart={(e) => {
            e.dataTransfer.setData("text/x-oort-node", n.id);
            e.dataTransfer.effectAllowed = "move";
          }}
          onDragOver={(e) => {
            const t = [...e.dataTransfer.types];
            if (t.includes("text/x-oort-node") || t.includes(DRAG_TYPE)) {
              e.preventDefault();
              e.stopPropagation();
              setOver(n.id);
            }
          }}
          onDragLeave={() => setOver((o) => (o === n.id ? null : o))}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setOver(null);
            const moving = e.dataTransfer.getData("text/x-oort-node");
            if (moving) {
              if (moveNode(moving, n.id) && !open.has(n.id)) toggle(n.id);
              return;
            }
            const item = e.dataTransfer.getData(DRAG_TYPE);
            if (item) updateItem(item, { node: n.id });
          }}
          onClick={() => setView(`node:${n.id}`)}
        >
          <button
            className={`ar-twist${kids ? "" : " none"}${open.has(n.id) ? " open" : ""}`}
            onClick={(e) => {
              e.stopPropagation();
              if (kids) toggle(n.id);
            }}
            tabIndex={-1}
            aria-hidden="true"
          >
            <Icon name="chevron" size={10} stroke={2.6} />
          </button>
          <span className="ar-temoji">{n.emoji || <Icon name="page" size={14} />}</span>
          <span className="ar-row-label">{n.title || "제목 없음"}</span>
          <button
            className="ar-tadd"
            onClick={(e) => {
              e.stopPropagation();
              const child = addNode({ parent: n.id });
              if (!open.has(n.id)) toggle(n.id);
              setView(`node:${child.id}`);
            }}
            aria-label={`${n.title} 안에 페이지 추가`}
            title="안에 페이지 추가"
          >
            <Icon name="plus" size={12} stroke={2.4} />
          </button>
        </div>
      ))}
      {rows.length > 0 && (
        <div
          className={`ar-tree-root${over === "root" ? " over" : ""}`}
          onDragOver={(e) => {
            if ([...e.dataTransfer.types].includes("text/x-oort-node")) {
              e.preventDefault();
              setOver("root");
            }
          }}
          onDragLeave={() => setOver(null)}
          onDrop={(e) => {
            setOver(null);
            const moving = e.dataTransfer.getData("text/x-oort-node");
            if (moving) moveNode(moving, null);
          }}
        >
          여기에 놓으면 맨 위로
        </div>
      )}
    </div>
  );
}

// 찾기 결과 중 페이지
function PageResults({ nodes, query, onOpen }) {
  const found = searchNodes(query, nodes).slice(0, 12);
  if (!found.length) return null;
  return (
    <section className="ar-group">
      <h2>페이지 {found.length}</h2>
      <div className="ar-pages-found">
        {found.map((n) => (
          <button key={n.id} className="ar-subrow" onClick={() => onOpen(n.id)}>
            <span className="ar-subrow-emoji">{n.emoji || <Icon name="page" size={15} />}</span>
            <span className="ar-subrow-title">{n.title || "제목 없음"}</span>
            <span className="ar-subrow-meta">{ancestors(n.id, nodes).reverse().map((a) => a.title).join(" › ")}</span>
            <Icon name="chevron" size={12} stroke={2.2} />
          </button>
        ))}
      </div>
    </section>
  );
}

// 사이드바 안에서 바로 이름 쓰는 칸 (Enter 로 확인, Esc 로 취소)
function InlineInput({ initial, placeholder, onDone }) {
  const [v, setV] = useState(initial);
  const done = useRef(false);
  const finish = (value) => {
    if (done.current) return;
    done.current = true;
    onDone(value);
  };
  return (
    <input
      className="ar-inline"
      autoFocus
      value={v}
      placeholder={placeholder}
      aria-label={placeholder || "폴더 이름"}
      onChange={(e) => setV(e.target.value)}
      onFocus={(e) => e.target.select()}
      onBlur={() => finish(v)}
      onKeyDown={(e) => {
        if (e.nativeEvent.isComposing) return;
        if (e.key === "Enter") finish(v);
        if (e.key === "Escape") finish(null);
      }}
    />
  );
}

function Grid({ items, sort, zoom, query, layout, onOpen, onMenu }) {
  const groups = [];
  for (const m of items) {
    const label = sort === "recent" ? dateGroup(m.addedAt) : "";
    const last = groups[groups.length - 1];
    if (last && last.label === label) last.items.push(m);
    else groups.push({ label, items: [m] });
  }
  return groups.map((g) => (
    <section key={g.label || "all"} className="ar-group">
      {g.label && <h2>{g.label}</h2>}
      {layout === "list" ? (
        <div className="ar-list">
          {g.items.map((m) => (
            <ListRow key={m.id} item={m} query={query} onOpen={() => onOpen(m.id)} onMenu={(e) => onMenu(m, e)} />
          ))}
        </div>
      ) : (
        <div className="ar-grid" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${zoom}px, 1fr))` }}>
          {g.items.map((m) => (
            <Card key={m.id} item={m} query={query} onOpen={() => onOpen(m.id)} onMenu={(e) => onMenu(m, e)} />
          ))}
        </div>
      )}
    </section>
  ));
}

// ⌨️ 화살표로 카드 사이 움직이기 (Finder 처럼). Enter 로 열고, Delete 로 지워요.
function moveFocus(e, setPeek) {
  const cur = e.target.closest?.(".ar-card, .ar-lrow");
  if (!cur) return;
  const all = [...e.currentTarget.querySelectorAll(".ar-grid .ar-card, .ar-list .ar-lrow")];
  const i = all.indexOf(cur);
  if (i === -1) return;
  if (e.key === " ") {
    e.preventDefault();
    setPeek(cur.dataset.id);
    return;
  }
  if (e.key === "Delete") {
    e.preventDefault();
    const name = cur.dataset.name || "이 생각";
    if (confirm(`"${name}"을(를) 지울까요?`)) {
      (all[i + 1] || all[i - 1])?.focus();
      deleteItem(cur.dataset.id);
    }
    return;
  }
  const top = cur.getBoundingClientRect().top;
  const left = cur.getBoundingClientRect().left;
  let next = null;
  if (e.key === "ArrowRight") next = all[i + 1];
  if (e.key === "ArrowLeft") next = all[i - 1];
  if (e.key === "ArrowDown" || e.key === "ArrowUp") {
    const down = e.key === "ArrowDown";
    const rows = all.filter((el) => (down ? el.getBoundingClientRect().top > top + 4 : el.getBoundingClientRect().top < top - 4));
    if (rows.length) {
      const rowTop = down ? Math.min(...rows.map((el) => el.getBoundingClientRect().top)) : Math.max(...rows.map((el) => el.getBoundingClientRect().top));
      const row = rows.filter((el) => Math.abs(el.getBoundingClientRect().top - rowTop) < 4);
      next = row.reduce((best, el) => (Math.abs(el.getBoundingClientRect().left - left) < Math.abs(best.getBoundingClientRect().left - left) ? el : best));
    }
  }
  if (next) {
    e.preventDefault();
    next.focus();
    next.scrollIntoView({ block: "nearest" });
  }
}

// 👀 훑어보기: 스페이스바로 열고 닫아요. ← → 로 넘기고, Enter 로 크게 열어요.
function QuickLook({ item, onClose, onMove, onOpen }) {
  const big = useFileUrl(item.kind === "image" ? item.file : item.thumb);
  const k = KINDS[item.kind] || KINDS.file;
  const keys = useRef({});
  useEffect(() => {
    keys.current = { onClose, onMove, onOpen };
  });
  useEffect(() => {
    const onKey = (e) => {
      const map = { " ": "close", Escape: "close", Enter: "open", ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
      const act = map[e.key];
      if (act === undefined) return;
      e.preventDefault();
      e.stopPropagation();
      if (act === "close") keys.current.onClose();
      else if (act === "open") keys.current.onOpen();
      else keys.current.onMove(act);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, []);
  return (
    <div className="ar-ql-back" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="ar-ql" role="dialog" aria-label={`${item.name} 훑어보기`}>
        <div className="ar-ql-bar">
          <button className="ar-ql-x" onClick={onClose} aria-label="닫기"><Icon name="close" size={9} stroke={3} /></button>
          <span className="ar-ql-title">{item.name || (item.kind === "note" ? "새 생각" : "이름 없음")}</span>
          <button className="ar-btn" onClick={onOpen}>열기</button>
        </div>
        <div className="ar-ql-body">
          {item.kind === "note" ? (
            <div className="ar-ql-note">
              {item.name && <h2>{item.name}</h2>}
              {item.body}
            </div>
          ) : big ? (
            <img key={item.id} src={big} alt="" />
          ) : (
            <div className="ar-noview">
              <div className="ar-empty-icon"><Icon name={k.icon} size={30} stroke={1.6} /></div>
              {k.label} 파일
            </div>
          )}
        </div>
        <div className="ar-ql-foot">
          {k.label}{item.pages ? ` · ${item.pages}쪽` : ""} · {shortDate(item.addedAt)}
          {item.folder && ` · 📁 ${item.folder}`}
          {item.tags.map((t) => (
            <span key={t} className="ar-chip ar-chip-sm" style={{ marginLeft: 6 }}><span className="ar-dot" style={{ background: tagColor(t) }} />{t}</span>
          ))}
        </div>
      </div>
    </div>
  );
}

// 💭 다시 꺼내 볼 생각: 사흘 넘게 지난 것 중 오늘의 3개 (하루 동안은 같은 3개)
function Resurface({ items, onOpen }) {
  const old = items.filter((m) => m.addedAt < Date.now() - 3 * 86400000);
  if (old.length < 3) return null;
  const day = Math.floor(Date.now() / 86400000);
  const picks = [...old]
    .map((m) => {
      let h = day;
      for (const ch of m.id) h = Math.imul(h ^ ch.charCodeAt(0), 2654435761) >>> 0;
      return { m, h };
    })
    .sort((a, b) => a.h - b.h)
    .slice(0, 3)
    .map((x) => x.m);
  return (
    <section className="ar-resurface" aria-label="다시 꺼내 볼 생각">
      <div className="ar-resurface-head">
        <Icon name="sparkle" size={15} />
        <span>
          <strong>다시 꺼내 볼 생각</strong>
          <small>예전에 모아 둔 것 중 오늘의 세 가지</small>
        </span>
      </div>
      <div className="ar-resurface-row">
        {picks.map((m) => (
          <button key={m.id} className="ar-rel ar-resurface-item" onClick={() => onOpen(m.id)}>
            <Thumb item={m} />
            <span style={{ minWidth: 0 }}>
              <span className="ar-rel-name" style={{ display: "block" }}>
                {m.name || (m.kind === "note" ? m.body.split("\n")[0] || "새 생각" : "이름 없음")}
              </span>
              <span className="ar-rel-why" style={{ display: "block" }}>
                {shortDate(m.addedAt)}
                {m.tags.length ? " · " + m.tags.map((t) => "#" + t).join(" ") : ""}
              </span>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}

// 오른쪽 클릭 메뉴 (macOS 메뉴처럼 반투명)
function ContextMenu({ menu, folders, onClose, onOpen, flash }) {
  const { item } = menu;
  const ref = useRef(null);
  useEffect(() => {
    const close = (e) => {
      if (!ref.current?.contains(e.target)) onClose();
    };
    const onKey = (e) => e.key === "Escape" && onClose();
    window.addEventListener("mousedown", close);
    window.addEventListener("keydown", onKey);
    return () => {
      window.removeEventListener("mousedown", close);
      window.removeEventListener("keydown", onKey);
    };
  }, [onClose]);
  const act = (fn) => () => {
    fn();
    onClose();
  };
  const targets = [null, ...folders].filter((f) => f !== item.folder);
  return (
    <div ref={ref} className="ar-menu" role="menu" style={{ left: menu.x, top: menu.y }}>
      <button role="menuitem" onClick={act(onOpen)}>열기</button>
      <button role="menuitem" onClick={act(() => toggleStar(item.id))}>{item.starred ? "즐겨찾기에서 빼기" : "즐겨찾기"}</button>
      {targets.length > 0 && <div className="ar-menu-sep" />}
      {targets.length > 0 && <div className="ar-menu-head">폴더로 옮기기</div>}
      {targets.map((f) => (
        <button
          key={f ?? "__none"}
          role="menuitem"
          onClick={act(() => {
            updateItem(item.id, { folder: f });
            flash(f ? `${f}(으)로 옮겼어요` : "폴더에서 뺐어요");
          })}
        >
          <Icon name="folder" size={13} /> {f ?? "폴더 없음"}
        </button>
      ))}
      <div className="ar-menu-sep" />
      <button
        role="menuitem"
        className="danger"
        onClick={act(() => {
          if (confirm(`"${item.name || "이 생각"}"을(를) 지울까요?`)) deleteItem(item.id);
        })}
      >
        지우기
      </button>
    </div>
  );
}

// 찾은 단어를 노랗게
function Highlight({ text, word }) {
  if (!word) return text;
  const i = text.toLowerCase().indexOf(word.toLowerCase());
  if (i === -1) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark>{text.slice(i, i + word.length)}</mark>
      {text.slice(i + word.length)}
    </>
  );
}

function Card({ item, query, onOpen, onMenu }) {
  const k = KINDS[item.kind] || KINDS.file;
  const word = query.trim().split(/\s+/)[0] || "";
  // 이름에 없는데 걸렸으면 어디서 찾았는지 (글 내용, PDF 속 글자) 짧게 보여줘요
  const snippet = word && !item.name.toLowerCase().includes(word.toLowerCase()) ? matchSnippet(item, query) : "";
  return (
    <button
      className="ar-card"
      data-id={item.id}
      data-name={item.name}
      onClick={onOpen}
      onContextMenu={onMenu}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_TYPE, item.id);
        e.dataTransfer.effectAllowed = "move";
      }}
      title={item.name}
    >
      <span style={{ position: "relative" }}>
        <Thumb item={item} />
        {item.starred && <span className="ar-star-badge" aria-label="즐겨찾기"><Icon name="star" size={11} stroke={2.4} /></span>}
      </span>
      <span className="ar-card-name">
        <Highlight text={item.name || (item.kind === "note" ? item.body.split("\n")[0] || "새 생각" : "이름 없음")} word={word} />
      </span>
      {snippet && (
        <span className="ar-snippet">
          <Highlight text={snippet} word={word} />
        </span>
      )}
      <span className="ar-card-meta">
        {item.tags.slice(0, 3).map((t) => (
          <span key={t} className="ar-dot" style={{ background: tagColor(t) }} title={`#${t}`} />
        ))}
        {item.tags.length > 0 && " "}
        {shortDate(item.addedAt)}
        {item.pages ? ` · ${item.pages}쪽` : ` · ${k.label}`}
      </span>
    </button>
  );
}

// 목록 보기의 한 줄 (Finder 목록처럼)
function ListRow({ item, query, onOpen, onMenu }) {
  const k = KINDS[item.kind] || KINDS.file;
  const word = query.trim().split(/\s+/)[0] || "";
  const title = item.name || (item.kind === "note" ? item.body.split("\n")[0] || "새 생각" : "이름 없음");
  const snippet = word && !title.toLowerCase().includes(word.toLowerCase()) ? matchSnippet(item, query) : "";
  return (
    <button
      className="ar-lrow"
      data-id={item.id}
      data-name={item.name}
      onClick={onOpen}
      onContextMenu={onMenu}
      draggable
      onDragStart={(e) => {
        e.dataTransfer.setData(DRAG_TYPE, item.id);
        e.dataTransfer.effectAllowed = "move";
      }}
    >
      <span className="ar-lthumb"><Thumb item={item} /></span>
      <span className="ar-lmain">
        <span className="ar-lname">
          {item.starred && <span className="ar-lstar"><Icon name="star" size={11} stroke={2.4} /></span>}
          <Highlight text={title} word={word} />
        </span>
        <span className="ar-lsub">
          {snippet ? <Highlight text={snippet} word={word} /> : item.kind === "note" ? item.body.split("\n").slice(1).join(" ").slice(0, 90) || item.note : item.note || (item.folder ? `📁 ${item.folder}` : "")}
        </span>
      </span>
      <span className="ar-ltags">
        {item.tags.slice(0, 3).map((t) => (
          <span key={t} className="ar-chip ar-chip-sm"><span className="ar-dot" style={{ background: tagColor(t) }} />{t}</span>
        ))}
      </span>
      <span className="ar-lkind">{k.label}{item.pages ? ` · ${item.pages}쪽` : ""}</span>
      <span className="ar-ldate">{shortDate(item.addedAt)}</span>
    </button>
  );
}

function Empty({ searching, hasAny, onPick, onNote }) {
  if (searching) {
    return (
      <div className="ar-empty">
        <h3>찾는 생각이 없어요</h3>
        <p>이름, 글, 메모, PDF 안의 글자까지 찾아봤어요. 태그는 #태그 처럼 찾을 수 있어요.</p>
      </div>
    );
  }
  return (
    <div className="ar-empty">
      <div className="ar-empty-icon">
        <Icon name="archive" size={30} stroke={1.6} />
      </div>
      <h3>{hasAny ? "여기는 아직 비어 있어요" : "생각을 모아 둘 곳이에요"}</h3>
      <p>
        PDF, 그림, 삼성노트 파일을 이 창에 끌어다 놓거나 붙여넣으세요.
        <br />
        떠오른 생각은 "새 생각"으로 바로 적을 수 있어요.
      </p>
      <div style={{ display: "flex", gap: 8, justifyContent: "center" }}>
        <button className="ar-btn" onClick={onNote}>
          <Icon name="edit" size={14} stroke={2} /> 새 생각
        </button>
        <button className="ar-btn primary" onClick={onPick}>
          <Icon name="plus" size={15} stroke={2.2} /> 파일 가져오기
        </button>
      </div>
    </div>
  );
}
