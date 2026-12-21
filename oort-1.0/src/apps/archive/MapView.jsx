import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Icon from "./ArIcon.jsx";
import { useNodes, childrenOf, descendants, allNeeds, addNeed, updateNode, addNode, removeNeed } from "./nodes.js";

// 🗺 연결 지도
// 마인크래프트 진행도처럼, 먼저 해야 하는 것이 왼쪽, 목표가 오른쪽에 놓여요.
//   점선 = 트리(상위 → 하위 페이지)   실선 화살표 = 먼저 필요한 것 → 다음 단계
// 조작: 바탕을 끌면 이동, 휠로 확대·축소, 카드를 끌면 자리 옮기기,
//       카드를 누르면 "이걸 하려면" 길이 밝게 보이고, 두 번 누르면 페이지가 열려요.
//       "연결하기"를 켜고 카드 두 개를 차례로 누르면 (앞 → 뒤) 선행 연결이 생겨요.

const W = 172; // 카드 너비
const H = 58; // 카드 높이
const GAP_X = 64;
const GAP_Y = 22;

// 자동 배치: 앞 단계가 왼쪽에 오도록 단계(열)를 정하고, 열 안에서는 이어진 것끼리 가까이
function autoLayout(list, edges) {
  const ids = list.map((n) => n.id);
  const preds = new Map(ids.map((id) => [id, []]));
  for (const [a, b] of edges) preds.get(b)?.push(a);
  const level = new Map();
  const visiting = new Set();
  const lv = (id) => {
    if (level.has(id)) return level.get(id);
    if (visiting.has(id)) return 0;
    visiting.add(id);
    const p = preds.get(id) || [];
    const v = p.length ? Math.max(...p.map(lv)) + 1 : 0;
    visiting.delete(id);
    level.set(id, v);
    return v;
  };
  ids.forEach(lv);
  const cols = [];
  for (const n of list) (cols[level.get(n.id)] ||= []).push(n);
  const y = new Map();
  const order = new Map(list.map((n, i) => [n.id, i]));
  cols.forEach((col) => {
    col.sort((a, b) => {
      const ya = avg((preds.get(a.id) || []).map((p) => y.get(p)).filter((v) => v !== undefined));
      const yb = avg((preds.get(b.id) || []).map((p) => y.get(p)).filter((v) => v !== undefined));
      return (ya ?? order.get(a.id) * 1000) - (yb ?? order.get(b.id) * 1000) || order.get(a.id) - order.get(b.id);
    });
    // 바라는 자리(앞 단계들의 가운데)에 두되 겹치지 않게
    let last = -Infinity;
    col.forEach((n) => {
      const next = last === -Infinity ? 0 : last + H + GAP_Y;
      const want = avg((preds.get(n.id) || []).map((p) => y.get(p)).filter((v) => v !== undefined)) ?? next;
      const v = Math.max(want, next);
      y.set(n.id, v);
      last = v;
    });
  });
  const pos = new Map();
  for (const n of list) pos.set(n.id, { x: level.get(n.id) * (W + GAP_X), y: y.get(n.id) || 0 });
  return pos;
}
const avg = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : undefined);

export default function MapView({ rootId, focusId, onOpenPage, onChangeRoot }) {
  const nodes = useNodes();
  const box = useRef(null);
  const [view, setView] = useState({ x: 40, y: 40, k: 1 });
  const [selected, setSelected] = useState(focusId || null);
  const [linking, setLinking] = useState(null); // null = 끔, "" = 켜짐(첫 카드 기다림), id = 첫 카드 고름
  const drag = useRef(null);
  const [dragPos, setDragPos] = useState(null); // { id, x, y } 끌고 있는 카드의 임시 자리

  // 지도에 올릴 페이지: 고른 주제의 하위 전부 + 그것들이 필요로 하는 것
  const scope = useMemo(() => {
    if (!rootId) return nodes;
    const base = [nodes.find((n) => n.id === rootId), ...descendants(rootId, nodes)].filter(Boolean);
    const ids = new Set(base.map((n) => n.id));
    base.forEach((n) => allNeeds(n.id, nodes).forEach((k) => ids.add(k)));
    return nodes.filter((n) => ids.has(n.id));
  }, [nodes, rootId]);

  const inScope = useMemo(() => new Set(scope.map((n) => n.id)), [scope]);
  // 트리 점선은 선행 연결이 없는 페이지만 (선행이 있으면 그 화살표가 자리를 정해요)
  const treeEdges = scope
    .filter((n) => n.parent && inScope.has(n.parent) && !n.needs.some((k) => inScope.has(k)) && !allNeeds(n.parent, nodes).has(n.id))
    .map((n) => [n.parent, n.id]);
  const needEdges = scope.flatMap((n) => n.needs.filter((k) => inScope.has(k)).map((k) => [k, n.id]));

  const layout = useMemo(() => autoLayout(scope, [...treeEdges, ...needEdges]), [scope]); // eslint-disable-line react-hooks/exhaustive-deps
  const posOf = (n) => (dragPos?.id === n.id ? dragPos : n.pos || layout.get(n.id) || { x: 0, y: 0 });

  // 고른 카드의 길: 이걸 하려면 거쳐야 하는 것들
  const path = useMemo(() => (selected ? allNeeds(selected, nodes) : new Set()), [selected, nodes]);
  const lit = (id) => !selected || id === selected || path.has(id);

  // 처음 열 때 화면에 맞추기
  function fit(focus) {
    const el = box.current;
    if (!el || !scope.length) return;
    const ps = scope.map(posOf);
    const minX = Math.min(...ps.map((p) => p.x)), maxX = Math.max(...ps.map((p) => p.x)) + W;
    const minY = Math.min(...ps.map((p) => p.y)), maxY = Math.max(...ps.map((p) => p.y)) + H;
    // 너무 작아져서 글이 안 보이면 안 되니까 60% 밑으로는 안 줄이고, 넓으면 시작(왼쪽)부터 보여줘요
    const want = Math.min((el.clientWidth - 80) / (maxX - minX), (el.clientHeight - 120) / (maxY - minY));
    const k = Math.min(1.1, Math.max(0.6, want));
    const wide = (maxX - minX) * k > el.clientWidth - 80;
    if (focus) {
      const f = scope.find((n) => n.id === focus);
      if (f) {
        const p = posOf(f);
        const kk = Math.max(k, 0.8);
        return setView({ k: kk, x: el.clientWidth / 2 - (p.x + W / 2) * kk, y: el.clientHeight / 2 - (p.y + H / 2) * kk });
      }
    }
    setView({
      k,
      x: wide ? 40 - minX * k : (el.clientWidth - (maxX - minX) * k) / 2 - minX * k,
      y: (el.clientHeight - (maxY - minY) * k) / 2 - minY * k + 10,
    });
  }
  useLayoutEffect(() => {
    fit(focusId);
  }, [rootId]); // eslint-disable-line react-hooks/exhaustive-deps

  // 휠로 확대·축소 (마우스 있는 곳을 중심으로). Ctrl+휠이 OS 전체 확대로 새지 않게 여기서 막아요.
  useEffect(() => {
    const el = box.current;
    const onWheel = (e) => {
      e.preventDefault();
      e.stopPropagation();
      const r = el.getBoundingClientRect();
      const mx = e.clientX - r.left, my = e.clientY - r.top;
      setView((v) => {
        const k = Math.min(2.5, Math.max(0.2, v.k * Math.exp(-e.deltaY * 0.0015)));
        return { k, x: mx - ((mx - v.x) * k) / v.k, y: my - ((my - v.y) * k) / v.k };
      });
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  function zoomBy(f) {
    const el = box.current;
    const mx = el.clientWidth / 2, my = el.clientHeight / 2;
    setView((v) => {
      const k = Math.min(2.5, Math.max(0.2, v.k * f));
      return { k, x: mx - ((mx - v.x) * k) / v.k, y: my - ((my - v.y) * k) / v.k };
    });
  }

  // 끌기: 바탕 = 화면 이동, 카드 = 카드 옮기기
  function down(e, node) {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const p = node ? posOf(node) : null;
    drag.current = { sx: e.clientX, sy: e.clientY, view, node, p, moved: false };
  }
  function move(e) {
    const d = drag.current;
    if (!d) return;
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
    if (!d.moved) return;
    if (d.node) setDragPos({ id: d.node.id, x: d.p.x + dx / view.k, y: d.p.y + dy / view.k });
    else setView({ ...d.view, x: d.view.x + dx, y: d.view.y + dy });
  }
  function up() {
    const d = drag.current;
    drag.current = null;
    if (!d) return;
    if (d.node && d.moved && dragPos) {
      updateNode(d.node.id, { pos: { x: Math.round(dragPos.x), y: Math.round(dragPos.y) } });
      setDragPos(null);
      return;
    }
    setDragPos(null);
    if (!d.moved) {
      if (!d.node) return setSelected(null);
      clickNode(d.node);
    }
  }

  function clickNode(n) {
    if (linking !== null) {
      if (!linking) return setLinking(n.id);
      if (linking !== n.id && !addNeed(n.id, linking)) alert("서로 먼저 필요하다고 하면 빙빙 돌게 돼서 이 연결은 넣지 않았어요.");
      setLinking("");
      setSelected(n.id);
      return;
    }
    setSelected(n.id === selected ? null : n.id);
  }

  // 고른 카드의 길을 순서대로 (나무 캐기 → 나무 판자 → … → 목표)
  const steps = useMemo(() => {
    if (!selected) return [];
    const need = new Set([...path, selected]);
    const out = [];
    const done = new Set();
    const visit = (id) => {
      if (done.has(id) || !need.has(id)) return;
      done.add(id);
      const n = nodes.find((x) => x.id === id);
      (n?.needs || []).forEach(visit);
      out.push(n);
    };
    visit(selected);
    return out.filter(Boolean);
  }, [selected, path, nodes]);

  const roots = childrenOf(null, nodes);
  const sel = nodes.find((n) => n.id === selected);
  const hasPos = scope.some((n) => n.pos);

  const curve = (a, b) => {
    const pa = posOf(a), pb = posOf(b);
    const x1 = pa.x + W, y1 = pa.y + H / 2, x2 = pb.x, y2 = pb.y + H / 2;
    const back = x2 < x1 + 20; // 뒤로 가는 선은 위로 크게 돌기
    const c = back ? 120 : Math.max(40, (x2 - x1) / 2);
    return `M${x1},${y1} C${x1 + c},${y1 - (back ? 60 : 0)} ${x2 - c},${y2 - (back ? 60 : 0)} ${x2},${y2}`;
  };
  const byId = new Map(scope.map((n) => [n.id, n]));

  return (
    <>
      <header className="ar-bar">
        <div className="ar-title">
          <h1>연결 지도</h1>
          <p>{scope.length}개 페이지 · 선행 연결 {needEdges.length}개</p>
        </div>
        <select className="ar-select ar-map-scope" value={rootId || ""} onChange={(e) => onChangeRoot(e.target.value || null)} aria-label="지도 범위">
          <option value="">모든 페이지</option>
          {roots.map((r) => (
            <option key={r.id} value={r.id}>{r.emoji} {r.title || "제목 없음"}</option>
          ))}
        </select>
        <button
          className={`ar-btn${linking !== null ? " primary" : ""}`}
          onClick={() => setLinking(linking === null ? "" : null)}
          title="카드 두 개를 차례로 누르면 앞 → 뒤로 이어져요"
        >
          <Icon name="link" size={14} /> {linking === null ? "연결하기" : linking ? "다음 단계 카드를 누르세요" : "먼저 할 카드를 누르세요"}
        </button>
        <button
          className="ar-btn"
          onClick={() => {
            const n = addNode({ title: "새 페이지", parent: rootId || null });
            setSelected(n.id);
          }}
        >
          <Icon name="plus" size={14} stroke={2.2} /> 카드
        </button>
      </header>

      <div
        ref={box}
        data-own-zoom
        className={`ar-map${linking !== null ? " ar-map-linking" : ""}`}
        onPointerDown={(e) => down(e, null)}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        style={{ "--k": view.k }}
      >
        <div className="ar-map-grid" style={{ backgroundPosition: `${view.x}px ${view.y}px`, backgroundSize: `${28 * view.k}px ${28 * view.k}px` }} />
        <div className="ar-map-world" style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
          <svg className="ar-map-edges" style={{ overflow: "visible" }} width="1" height="1">
            <defs>
              <marker id="ar-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" className="ar-arrow-head" />
              </marker>
              <marker id="ar-arrow-lit" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
                <path d="M0,0 L10,5 L0,10 z" className="ar-arrow-head-lit" />
              </marker>
            </defs>
            {treeEdges.map(([a, b]) => (
              <path key={`t${a}${b}`} d={curve(byId.get(a), byId.get(b))} className={`ar-edge-tree${lit(a) && lit(b) ? "" : " dim"}`} />
            ))}
            {needEdges.map(([a, b]) => {
              const on = selected && (b === selected || path.has(b)) && (a === selected || path.has(a));
              return (
                <g key={`n${a}${b}`} className={`ar-edge-need${on ? " on" : ""}${lit(a) && lit(b) ? "" : " dim"}`}>
                  <path d={curve(byId.get(a), byId.get(b))} markerEnd={`url(#${on ? "ar-arrow-lit" : "ar-arrow"})`} />
                  {selected === b && (
                    <foreignObject x={(posOf(byId.get(a)).x + W + posOf(byId.get(b)).x) / 2 - 9} y={(posOf(byId.get(a)).y + posOf(byId.get(b)).y + H) / 2 - 9} width="18" height="18">
                      <button className="ar-edge-x" onPointerDown={(e) => e.stopPropagation()} onClick={() => removeNeed(b, a)} title="이 연결 빼기" aria-label="이 연결 빼기">
                        <Icon name="close" size={8} stroke={3} />
                      </button>
                    </foreignObject>
                  )}
                </g>
              );
            })}
          </svg>
          {scope.map((n) => {
            const p = posOf(n);
            const kids = childrenOf(n.id, nodes).length;
            const isGoal = n.needs.length > 0 && !nodes.some((x) => x.needs.includes(n.id));
            const isStart = n.needs.length === 0 && nodes.some((x) => x.needs.includes(n.id));
            return (
              <div
                key={n.id}
                className={`ar-node${n.id === selected ? " sel" : ""}${lit(n.id) ? "" : " dim"}${path.has(n.id) ? " onpath" : ""}${isGoal ? " goal" : ""}${linking === n.id ? " linkfrom" : ""}`}
                style={{ transform: `translate(${p.x}px, ${p.y}px)`, width: W, height: H }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  down(e, n);
                }}
                onDoubleClick={() => onOpenPage(n.id)}
                title="누르면 길 보기, 두 번 누르면 페이지 열기"
              >
                <span className="ar-node-emoji">{n.emoji || "📄"}</span>
                <span className="ar-node-text">
                  <strong>{n.title || "제목 없음"}</strong>
                  <small>
                    {isGoal ? "🎯 목표" : isStart ? "🌱 시작" : n.needs.length ? `선행 ${n.needs.length}` : kids ? `하위 ${kids}` : "페이지"}
                    {kids > 0 && (isGoal || isStart || n.needs.length) ? ` · 하위 ${kids}` : ""}
                  </small>
                </span>
              </div>
            );
          })}
        </div>

        {scope.length === 0 && (
          <div className="ar-empty" style={{ position: "absolute", left: "50%", top: "40%", transform: "translate(-50%, -50%)", background: "var(--win)" }}>
            <h3>아직 지도에 올릴 페이지가 없어요</h3>
            <p>왼쪽 "지식 트리"에서 페이지를 만들고 "먼저 필요한 것"을 이어 보세요.</p>
          </div>
        )}

        <div className="ar-map-tools" onPointerDown={(e) => e.stopPropagation()}>
          <button onClick={() => zoomBy(1 / 1.25)} aria-label="축소"><Icon name="minus" size={14} stroke={2.2} /></button>
          <span>{Math.round(view.k * 100)}%</span>
          <button onClick={() => zoomBy(1.25)} aria-label="확대"><Icon name="plus" size={14} stroke={2.2} /></button>
          <i />
          <button onClick={() => fit()} aria-label="화면에 맞추기" title="화면에 맞추기"><Icon name="fit" size={14} stroke={2} /></button>
          {hasPos && (
            <button
              onClick={() => {
                scope.forEach((n) => n.pos && updateNode(n.id, { pos: null }));
                setTimeout(() => fit());
              }}
              title="옮긴 카드를 모두 자동 자리로"
            >
              자동 정렬
            </button>
          )}
        </div>

        {sel && steps.length > 1 && (
          <aside className="ar-route" onPointerDown={(e) => e.stopPropagation()}>
            <div className="ar-route-head">
              <span>
                <small>이걸 하려면</small>
                <strong>{sel.emoji} {sel.title}</strong>
              </span>
              <button className="ar-btn" onClick={() => onOpenPage(sel.id)}>열기</button>
            </div>
            <ol>
              {steps.map((s, i) => (
                <li key={s.id} className={s.id === sel.id ? "goal" : ""}>
                  <button onClick={() => setSelected(s.id)}>
                    <span className="ar-route-no">{i + 1}</span>
                    {s.emoji} {s.title || "제목 없음"}
                  </button>
                </li>
              ))}
            </ol>
          </aside>
        )}
        {sel && steps.length <= 1 && (
          <aside className="ar-route ar-route-small" onPointerDown={(e) => e.stopPropagation()}>
            <div className="ar-route-head">
              <span>
                <small>{sel.needs.length ? "" : "먼저 필요한 것 없음"}</small>
                <strong>{sel.emoji} {sel.title || "제목 없음"}</strong>
              </span>
              <button className="ar-btn" onClick={() => onOpenPage(sel.id)}>열기</button>
            </div>
          </aside>
        )}
      </div>
    </>
  );
}
