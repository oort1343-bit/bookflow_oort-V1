import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Icon from "./ArIcon.jsx";
import {
  useNodes, addNode, updateNode, deleteNode, childrenOf, ancestors, allNeeds, unlocks,
  addNeed, removeNeed, newBlock,
} from "./nodes.js";
import { useArchive, addFiles, updateItem } from "./store.js";
import { Thumb } from "./parts.jsx";

// 📄 페이지 (Notion 처럼 쓰는 화면)
//   위: 경로(수학 › 수체계 › 복소수) + 지도에서 보기
//   본문: 이모지, 제목, "먼저 필요한 것" / "이걸로 열리는 것", 글 블록, 하위 페이지, 붙인 자료
// 글 블록 단축키: "# " 큰 제목, "## " 작은 제목, "- " 목록, "[] " 할 일, "> " 인용
//                Enter 새 줄, 빈 줄에서 Backspace 지우기, ↑↓ 줄 이동

const EMOJIS = ["📘", "🧮", "🔢", "🧪", "🌌", "🪐", "🧠", "💡", "🎯", "🗺️", "⛏️", "🐉", "🔥", "🌲", "💎", "📐", "🎨", "🖥️", "🌦️", "📝"];

export default function Page({ id, onOpenPage, onOpenMap, onOpenItem }) {
  const nodes = useNodes();
  const node = nodes.find((n) => n.id === id);
  const { items } = useArchive();
  const [picking, setPicking] = useState(false);
  const [dropping, setDropping] = useState(false);

  if (!node) {
    return (
      <div className="ar-scroll">
        <div className="ar-empty"><h3>페이지를 찾을 수 없어요</h3><p>지워졌거나 옮겨졌어요.</p></div>
      </div>
    );
  }

  const path = ancestors(node.id, nodes).reverse();
  const kids = childrenOf(node.id, nodes);
  const needs = node.needs.map((k) => nodes.find((n) => n.id === k)).filter(Boolean);
  const opens = unlocks(node.id, nodes);
  const attached = items.filter((m) => m.node === node.id);
  const chain = allNeeds(node.id, nodes).size;
  const root = path[0] || node;

  function remove() {
    const n = kids.length;
    if (!confirm(`"${node.title || "제목 없음"}" 페이지를 지울까요?${n ? ` 하위 페이지 ${n}개는 한 칸 위로 올라가요.` : ""}`)) return;
    const parent = node.parent;
    deleteNode(node.id);
    onOpenPage(parent);
  }

  return (
    <>
      <header className="ar-bar">
        <nav className="ar-crumbs" aria-label="경로">
          {path.map((p) => (
            <span key={p.id} className="ar-crumb-wrap">
              <button className="ar-crumb" onClick={() => onOpenPage(p.id)}>{p.emoji && <span>{p.emoji}</span>}{p.title || "제목 없음"}</button>
              <Icon name="chevron" size={11} stroke={2.2} />
            </span>
          ))}
          <span className="ar-crumb ar-crumb-now">{node.emoji && <span>{node.emoji}</span>}{node.title || "제목 없음"}</span>
        </nav>
        <button className="ar-btn" onClick={() => onOpenMap(root.id, node.id === root.id ? null : node.id)} title="이 페이지가 들어 있는 지도를 열어요">
          <Icon name="map" size={14} /> 지도에서 보기
        </button>
        <button className="ar-btn ar-icon-btn" onClick={remove} aria-label="페이지 지우기" title="페이지 지우기">
          <Icon name="trash" size={14} />
        </button>
      </header>

      <div
        className={`ar-scroll ar-page-scroll${dropping ? " ar-page-drop" : ""}`}
        onDragOver={(e) => {
          if ([...e.dataTransfer.types].includes("Files") || [...e.dataTransfer.types].includes("text/x-oort-archive")) {
            e.preventDefault();
            e.stopPropagation();
            setDropping(true);
          }
        }}
        onDragLeave={(e) => e.currentTarget === e.target && setDropping(false)}
        onDrop={async (e) => {
          setDropping(false);
          const id = e.dataTransfer.getData("text/x-oort-archive");
          if (id) {
            e.preventDefault();
            e.stopPropagation();
            updateItem(id, { node: node.id });
            return;
          }
          if (e.dataTransfer.files.length) {
            e.preventDefault();
            e.stopPropagation();
            const added = await addFiles([...e.dataTransfer.files]);
            added.forEach((m) => updateItem(m.id, { node: node.id }));
          }
        }}
      >
        <article className="ar-page">
          <EmojiButton value={node.emoji} onChange={(emoji) => updateNode(node.id, { emoji })} />
          <TitleInput key={`title-${node.id}`} node={node} />

          <div className="ar-links">
            <div className="ar-links-row">
              <span className="ar-links-label"><Icon name="arrowRight" size={13} stroke={2.2} /> 먼저 필요한 것</span>
              {needs.map((n) => (
                <span key={n.id} className="ar-pill">
                  <button onClick={() => onOpenPage(n.id)}>{n.emoji} {n.title || "제목 없음"}</button>
                  <button className="ar-pill-x" onClick={() => removeNeed(node.id, n.id)} aria-label={`${n.title} 연결 빼기`}><Icon name="close" size={9} stroke={2.6} /></button>
                </span>
              ))}
              <span style={{ position: "relative" }}>
                <button className="ar-pill ar-pill-add" onClick={() => setPicking(!picking)}><Icon name="plus" size={11} stroke={2.4} /> 연결</button>
                {picking && (
                  <NodePicker
                    exclude={new Set([node.id, ...node.needs])}
                    onPick={(pid) => {
                      if (!addNeed(node.id, pid)) alert("서로 먼저 필요하다고 하면 빙빙 돌게 돼서 이 연결은 넣지 않았어요.");
                      setPicking(false);
                    }}
                    onCreate={(title) => {
                      const made = addNode({ title, parent: node.parent });
                      addNeed(node.id, made.id);
                      setPicking(false);
                    }}
                    onClose={() => setPicking(false)}
                  />
                )}
              </span>
            </div>
            {opens.length > 0 && (
              <div className="ar-links-row">
                <span className="ar-links-label"><Icon name="target" size={13} stroke={2} /> 이걸로 열리는 것</span>
                {opens.map((n) => (
                  <span key={n.id} className="ar-pill ar-pill-soft">
                    <button onClick={() => onOpenPage(n.id)}>{n.emoji} {n.title || "제목 없음"}</button>
                  </span>
                ))}
              </div>
            )}
            {chain > 1 && (
              <button className="ar-chain-hint" onClick={() => onOpenMap(root.id, node.id)}>
                이걸 하려면 거쳐야 할 단계가 {chain}개 있어요. 지도에서 길 보기 <Icon name="chevron" size={11} stroke={2.4} />
              </button>
            )}
          </div>

          <Blocks key={`blocks-${node.id}`} node={node} />

          <section className="ar-sub">
            <div className="ar-sub-head">
              <span>하위 페이지{kids.length ? ` ${kids.length}` : ""}</span>
              <button className="ar-btn" onClick={() => onOpenPage(addNode({ parent: node.id }).id)}>
                <Icon name="plus" size={13} stroke={2.2} /> 하위 페이지
              </button>
            </div>
            {kids.map((k) => (
              <button key={k.id} className="ar-subrow" onClick={() => onOpenPage(k.id)}>
                <span className="ar-subrow-emoji">{k.emoji || <Icon name="page" size={15} />}</span>
                <span className="ar-subrow-title">{k.title || "제목 없음"}</span>
                <span className="ar-subrow-meta">
                  {childrenOf(k.id, nodes).length > 0 && `하위 ${childrenOf(k.id, nodes).length}`}
                  {k.needs.length > 0 && ` · 선행 ${k.needs.length}`}
                </span>
                <Icon name="chevron" size={12} stroke={2.2} />
              </button>
            ))}
          </section>

          <section className="ar-sub">
            <div className="ar-sub-head">
              <span>붙인 자료{attached.length ? ` ${attached.length}` : ""}</span>
            </div>
            {attached.length === 0 ? (
              <p className="ar-sub-hint">PDF, 그림 파일이나 아카이브 카드를 이 페이지에 끌어다 놓으면 여기에 붙어요.</p>
            ) : (
              <div className="ar-attached">
                {attached.map((m) => (
                  <button key={m.id} className="ar-card" onClick={() => onOpenItem(m.id)} title={m.name}>
                    <Thumb item={m} />
                    <span className="ar-card-name">{m.name || "이름 없음"}</span>
                  </button>
                ))}
              </div>
            )}
          </section>
        </article>
      </div>
    </>
  );
}

function TitleInput({ node }) {
  const ref = useRef(null);
  useEffect(() => {
    if (!node.title) ref.current?.focus();
  }, [node.title]);
  return (
    <textarea
      ref={ref}
      rows={1}
      className="ar-page-title"
      value={node.title}
      placeholder="제목 없음"
      aria-label="페이지 제목"
      onChange={(e) => updateNode(node.id, { title: e.target.value.replace(/\n/g, "") })}
      onKeyDown={(e) => {
        if (e.key === "Enter" && !e.nativeEvent.isComposing) {
          e.preventDefault();
          document.querySelector(".ar-block textarea")?.focus();
        }
      }}
    />
  );
}

function EmojiButton({ value, onChange }) {
  const [open, setOpen] = useState(false);
  return (
    <div style={{ position: "relative", width: "fit-content" }}>
      <button className={`ar-emoji${value ? "" : " ar-emoji-empty"}`} onClick={() => setOpen(!open)} aria-label="아이콘 고르기">
        {value || <><Icon name="sparkle" size={14} /> 아이콘</>}
      </button>
      {open && (
        <div className="ar-emoji-pop" onMouseLeave={() => setOpen(false)}>
          {EMOJIS.map((em) => (
            <button key={em} onClick={() => { onChange(em); setOpen(false); }}>{em}</button>
          ))}
          <button className="ar-emoji-none" onClick={() => { onChange(""); setOpen(false); }}>없음</button>
        </div>
      )}
    </div>
  );
}

// 다른 페이지 고르기 (찾아서 고르거나, 없으면 새로 만들기)
export function NodePicker({ exclude, onPick, onCreate, onClose }) {
  const nodes = useNodes();
  const [q, setQ] = useState("");
  const list = useMemo(() => {
    const w = q.trim().toLowerCase();
    return nodes
      .filter((n) => !exclude.has(n.id) && (!w || (n.title || "").toLowerCase().includes(w)))
      .slice(0, 8);
  }, [nodes, q, exclude]);
  return (
    <div className="ar-picker" onKeyDown={(e) => e.key === "Escape" && onClose()}>
      <input
        autoFocus
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder="페이지 찾기 또는 새 이름"
        aria-label="연결할 페이지 찾기"
        onKeyDown={(e) => {
          if (e.key !== "Enter" || e.nativeEvent.isComposing) return;
          if (list[0]) onPick(list[0].id);
          else if (q.trim()) onCreate(q.trim());
        }}
      />
      {list.map((n) => {
        const where = ancestors(n.id, nodes).reverse().map((a) => a.title).join(" › ");
        return (
          <button key={n.id} onClick={() => onPick(n.id)}>
            <span>{n.emoji} {n.title || "제목 없음"}</span>
            {where && <small>{where}</small>}
          </button>
        );
      })}
      {q.trim() && !list.some((n) => n.title === q.trim()) && (
        <button className="ar-picker-new" onClick={() => onCreate(q.trim())}>
          <Icon name="plus" size={12} stroke={2.4} /> "{q.trim()}" 새 페이지로 만들기
        </button>
      )}
    </div>
  );
}

// ✍️ 글 블록 편집기
const SHORTCUTS = [
  [/^##\s/, "h2"],
  [/^#\s/, "h1"],
  [/^[-*]\s/, "bullet"],
  [/^\[\s?\]\s/, "todo"],
  [/^>\s/, "quote"],
];
const PLACEHOLDER = {
  text: "글을 쓰세요. # 제목, - 목록, [] 할 일, > 인용",
  h1: "큰 제목",
  h2: "작은 제목",
  bullet: "목록",
  todo: "할 일",
  quote: "인용",
};

function Blocks({ node }) {
  const refs = useRef(new Map());
  const [focus, setFocus] = useState(null); // { id, pos }
  const blocks = node.blocks.length ? node.blocks : [newBlock()];

  useLayoutEffect(() => {
    if (!focus) return;
    const el = refs.current.get(focus.id);
    if (el) {
      el.focus();
      const p = focus.pos === "end" ? el.value.length : focus.pos;
      el.setSelectionRange(p, p);
    }
  }, [focus]);

  // 높이를 글에 맞추기
  useLayoutEffect(() => {
    refs.current.forEach((el) => {
      el.style.height = "auto";
      el.style.height = `${el.scrollHeight}px`;
    });
  });

  const write = (next) => updateNode(node.id, { blocks: next });

  function change(i, text) {
    const b = blocks[i];
    let next = { ...b, text };
    if (b.type === "text") {
      for (const [re, type] of SHORTCUTS) {
        if (re.test(text)) {
          next = { ...b, type, text: text.replace(re, "") };
          break;
        }
      }
    }
    write(blocks.map((x, j) => (j === i ? next : x)));
  }

  function onKey(e, i) {
    if (e.nativeEvent.isComposing) return;
    const el = e.currentTarget;
    const b = blocks[i];
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      // 빈 목록/할 일에서 Enter 면 일반 글로 바꾸기
      if (!b.text && b.type !== "text") {
        write(blocks.map((x, j) => (j === i ? { ...x, type: "text" } : x)));
        return;
      }
      const before = b.text.slice(0, el.selectionStart);
      const after = b.text.slice(el.selectionEnd);
      const keep = b.type === "bullet" || b.type === "todo" ? b.type : "text";
      const nb = newBlock(keep, after);
      write([...blocks.slice(0, i), { ...b, text: before }, nb, ...blocks.slice(i + 1)]);
      setFocus({ id: nb.id, pos: 0 });
    }
    if (e.key === "Backspace" && el.selectionStart === 0 && el.selectionEnd === 0) {
      if (b.type !== "text") {
        e.preventDefault();
        write(blocks.map((x, j) => (j === i ? { ...x, type: "text" } : x)));
      } else if (i > 0) {
        e.preventDefault();
        const prev = blocks[i - 1];
        write([...blocks.slice(0, i - 1), { ...prev, text: prev.text + b.text }, ...blocks.slice(i + 1)]);
        setFocus({ id: prev.id, pos: prev.text.length });
      }
    }
    if (e.key === "ArrowUp" && i > 0 && !el.value.slice(0, el.selectionStart).includes("\n")) {
      e.preventDefault();
      setFocus({ id: blocks[i - 1].id, pos: "end" });
    }
    if (e.key === "ArrowDown" && i < blocks.length - 1 && !el.value.slice(el.selectionEnd).includes("\n")) {
      e.preventDefault();
      setFocus({ id: blocks[i + 1].id, pos: 0 });
    }
  }

  return (
    <div className="ar-blocks">
      {blocks.map((b, i) => (
        <div key={b.id} className={`ar-block ar-block-${b.type}${b.checked ? " ar-done" : ""}`}>
          {b.type === "bullet" && <span className="ar-bullet" aria-hidden="true">•</span>}
          {b.type === "todo" && (
            <button
              className="ar-check"
              aria-label={b.checked ? "다 했음 취소" : "다 했음"}
              aria-pressed={b.checked}
              onClick={() => write(blocks.map((x, j) => (j === i ? { ...x, checked: !x.checked } : x)))}
            >
              {b.checked && <Icon name="check" size={11} stroke={3} />}
            </button>
          )}
          <textarea
            ref={(el) => (el ? refs.current.set(b.id, el) : refs.current.delete(b.id))}
            rows={1}
            value={b.text}
            placeholder={PLACEHOLDER[b.type]}
            onChange={(e) => change(i, e.target.value)}
            onKeyDown={(e) => onKey(e, i)}
            aria-label={PLACEHOLDER[b.type]}
          />
        </div>
      ))}
      <button
        className="ar-block-add"
        onClick={() => {
          const nb = newBlock();
          write([...blocks, nb]);
          setFocus({ id: nb.id, pos: 0 });
        }}
      >
        <Icon name="plus" size={12} stroke={2.2} /> 줄 추가
      </button>
    </div>
  );
}
