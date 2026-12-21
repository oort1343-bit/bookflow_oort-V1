import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Icon from "./ArIcon.jsx";
import {
  useNodes, childrenOf, descendants, allNeeds, addNeed, updateNode, updateNodes, addNode, removeNeed, deleteNode, newBlock,
} from "./nodes.js";

// 🗺 연결 지도
// 마인크래프트 진행도처럼, 먼저 해야 하는 것이 왼쪽, 목표가 오른쪽에 놓여요.
//   점선 = 트리(상위 → 하위 페이지)   실선 화살표 = 먼저 필요한 것 → 다음 단계
// 조작
//   바탕 끌기 = 이동 · 휠 = 확대/축소 · 카드 끌기 = 자리 옮기기
//   카드 누르기 = "이걸 하려면" 길 보기 · 두 번 누르기 = 페이지 열기
//   편집 모드 = 카드 오른쪽 점을 끌어 다른 카드에 놓으면 화살표로 이어짐 (빈 곳에 놓으면 새 카드)
//   우클릭 = 그 자리에 포스트잇 노트 · 카드에 우클릭 = 그 카드에 붙은 노트
//   포스트잇을 끌어 카드 위에 놓으면 그 카드에 붙어요 (그 카드의 "먼저 필요한 것"이 돼요)
//   줄 정리하기 = 옮긴 카드가 부드럽게 원래 자리로

const BW = 172; // 카드 기본 너비 (크기 1배일 때)
const BH = 58;
const SW = 184; // 포스트잇 기본 크기
const SH = 124;
const GAP_X = 64;
const GAP_Y = 24;
const STICK = { dx: BW * 0.55, dy: -(SH + 16) }; // 붙은 노트의 기본 자리 (카드 오른쪽 위)

export const MAP_THEMES = [
  { id: "basic", name: "기본", hint: "OS 테마를 따라가요" },
  { id: "terminal", name: "터미널", hint: "초록 코드가 흐르는 컴퓨터" },
  { id: "retro", name: "1950 아메리칸", hint: "크림색 종이와 빨강·청록" },
  { id: "pixel", name: "블록 모험 지도", hint: "양피지 위 네모난 진행도" },
  { id: "space", name: "우주", hint: "별 사이를 잇는 항로" },
  { id: "blueprint", name: "청사진", hint: "설계도처럼 또렷하게" },
];
const STICKY_COLORS = ["yellow", "pink", "green", "blue", "purple"];

const readPref = (k, d) => {
  try {
    const v = localStorage.getItem(k);
    return v == null ? d : JSON.parse(v);
  } catch {
    return d;
  }
};
const writePref = (k, v) => {
  try {
    localStorage.setItem(k, JSON.stringify(v));
  } catch {
    /* 저장 못 해도 괜찮아요 */
  }
};

// 자동 배치: 앞 단계가 왼쪽에 오도록 단계(열)를 정하고, 열 안에서는 이어진 것끼리 가까이
function autoLayout(list, edges, W, H) {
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
  const want = (id) => avg((preds.get(id) || []).map((p) => y.get(p)).filter((v) => v !== undefined));
  cols.forEach((col) => {
    col.sort((a, b) => (want(a.id) ?? order.get(a.id) * 1000) - (want(b.id) ?? order.get(b.id) * 1000) || order.get(a.id) - order.get(b.id));
    // 바라는 자리(앞 단계들의 가운데)에 두되 겹치지 않게
    let last = -Infinity;
    col.forEach((n) => {
      const next = last === -Infinity ? 0 : last + H + GAP_Y;
      const v = Math.max(want(n.id) ?? next, next);
      y.set(n.id, v);
      last = v;
    });
  });
  const pos = new Map();
  for (const n of list) pos.set(n.id, { x: level.get(n.id) * (W + GAP_X), y: y.get(n.id) || 0 });
  return pos;
}
const avg = (a) => (a.length ? a.reduce((s, v) => s + v, 0) / a.length : undefined);
const ease = (t) => 1 - Math.pow(1 - t, 3);
const tilt = (id) => {
  let h = 0;
  for (const c of id) h = (h * 31 + c.charCodeAt(0)) | 0;
  return ((Math.abs(h) % 50) / 10 - 2.5).toFixed(1);
};

// 터미널 테마 바탕에 흐르는 코드 (꾸미기용)
const CODE = [
  "$ oort map --route 엔더드래곤",
  "> resolving needs ......... ok",
  "const route = allNeeds(goal);",
  "for (const step of route) {",
  "  unlock(step);  // 하나씩 열기",
  "}",
  "> 27 steps found",
  "if (idea.isNew) archive.save(idea);",
  "while (curious) learn();",
  "git commit -m \"생각 하나 더\"",
  "> connecting nodes ▓▓▓▓▓▓▓░░ 78%",
  "function think(a, b) { return link(a, b); }",
  "$ _",
];

export default function MapView({ rootId, focusId, onOpenPage, onChangeRoot }) {
  const nodes = useNodes();
  const box = useRef(null);
  const [view, setView] = useState({ x: 40, y: 40, k: 1 });
  const [selected, setSelected] = useState(focusId || null);
  const [edit, setEdit] = useState(false);
  const [theme, setThemeState] = useState(() => readPref("archiveMapTheme", "basic"));
  const [size, setSizeState] = useState(() => readPref("archiveMapCard", 1));
  const [panel, setPanel] = useState(false); // 테마·크기 고르는 창
  const drag = useRef(null);
  const [dragPos, setDragPos] = useState(null); // { id, x, y } 끌고 있는 카드의 임시 자리
  const [press, setPress] = useState(null); // 누르고 있는 카드 (눌리는 느낌)
  const [link, setLink] = useState(null); // { from, x, y, over } 편집 모드에서 잇는 중인 선
  const [hoverSticky, setHoverSticky] = useState(null); // 포스트잇을 끌어 올려 둔 카드
  const [anim, setAnim] = useState(null); // { from: Map, t } 줄 정리 애니메이션
  const [glide, setGlide] = useState(false);
  const [renaming, setRenaming] = useState(null);
  const [focusSticky, setFocusSticky] = useState(null);
  const [toast, setToast] = useState(null);
  const toastTimer = useRef(null);

  const s = size;
  const W = Math.round(BW * s), H = Math.round(BH * s);
  const setTheme = (t) => (setThemeState(t), writePref("archiveMapTheme", t));
  const setSize = (v) => (setSizeState(v), writePref("archiveMapCard", v));
  const say = (text) => {
    clearTimeout(toastTimer.current);
    setToast(text);
    toastTimer.current = setTimeout(() => setToast(null), 2600);
  };

  // 지도에 올릴 페이지: 고른 주제의 하위 전부 + 그것들이 필요로 하는 것
  const scope = useMemo(() => {
    if (!rootId) return nodes;
    const base = [nodes.find((n) => n.id === rootId), ...descendants(rootId, nodes)].filter(Boolean);
    const ids = new Set(base.map((n) => n.id));
    base.forEach((n) => allNeeds(n.id, nodes).forEach((k) => ids.add(k)));
    return nodes.filter((n) => ids.has(n.id));
  }, [nodes, rootId]);

  const stickyIds = useMemo(() => new Set(nodes.filter((n) => n.sticky).map((n) => n.id)), [nodes]);
  const cards = useMemo(() => scope.filter((n) => !n.sticky), [scope]);
  const stickies = useMemo(() => scope.filter((n) => n.sticky), [scope]);
  const inCards = useMemo(() => new Set(cards.map((n) => n.id)), [cards]);
  const realNeeds = (n) => n.needs.filter((k) => !stickyIds.has(k));

  // 트리 점선은 선행 연결이 없는 페이지만 (선행이 있으면 그 화살표가 자리를 정해요)
  const treeEdges = cards
    .filter((n) => n.parent && inCards.has(n.parent) && !n.needs.some((k) => inCards.has(k)) && !allNeeds(n.parent, nodes).has(n.id))
    .map((n) => [n.parent, n.id]);
  const needEdges = cards.flatMap((n) => n.needs.filter((k) => inCards.has(k)).map((k) => [k, n.id]));

  const layoutKey = cards.map((n) => `${n.id}:${n.parent}:${n.needs.join(",")}`).join("|");
  const layout = useMemo(() => autoLayout(cards, [...treeEdges, ...needEdges], W, H), [layoutKey, W, H]); // eslint-disable-line react-hooks/exhaustive-deps
  const byId = new Map(scope.map((n) => [n.id, n]));

  // 자리: 저장된 자리는 "크기 1배" 기준이라 카드 크기에 맞춰 늘려요
  const cardRaw = (n) => (n.pos ? { x: n.pos.x * s, y: n.pos.y * s } : layout.get(n.id) || { x: 0, y: 0 });
  const rawPos = (n) => {
    if (dragPos?.id === n.id) return dragPos;
    if (n.sticky) {
      const to = n.stickTo && inCards.has(n.stickTo) ? byId.get(n.stickTo) : null;
      if (to) {
        const c = dragPos?.id === to.id ? dragPos : cardRaw(to);
        const o = n.stick || STICK;
        return { x: c.x + o.dx * s, y: c.y + o.dy * s };
      }
      return n.pos ? { x: n.pos.x * s, y: n.pos.y * s } : { x: 0, y: -SH * s - 30 };
    }
    return cardRaw(n);
  };
  const posOf = (n) => {
    const p = rawPos(n);
    const f = anim?.from.get(n.id);
    if (!f || dragPos?.id === n.id) return p;
    const e = ease(anim.t);
    return { x: f.x + (p.x - f.x) * e, y: f.y + (p.y - f.y) * e };
  };

  // 고른 카드의 길: 이걸 하려면 거쳐야 하는 것들
  const path = useMemo(() => (selected ? allNeeds(selected, nodes) : new Set()), [selected, nodes]);
  const lit = (id) => !selected || id === selected || path.has(id);

  // 화면에 맞추기 (glide = 부드럽게 미끄러지듯)
  function fit(focus, smooth) {
    const el = box.current;
    if (!el || !scope.length) return;
    const ps = cards.length ? cards.map(posOf) : scope.map(posOf);
    const minX = Math.min(...ps.map((p) => p.x)), maxX = Math.max(...ps.map((p) => p.x)) + W;
    const minY = Math.min(...ps.map((p) => p.y)), maxY = Math.max(...ps.map((p) => p.y)) + H;
    // 너무 작아져서 글이 안 보이면 안 되니까 75% 밑으로는 안 줄이고, 넓으면 시작(왼쪽)부터 보여줘요
    const want = Math.min((el.clientWidth - 80) / (maxX - minX || 1), (el.clientHeight - 140) / (maxY - minY || 1));
    const k = Math.min(1.15, Math.max(0.75, want));
    const wide = (maxX - minX) * k > el.clientWidth - 80;
    if (smooth) {
      setGlide(true);
      setTimeout(() => setGlide(false), 520);
    }
    if (focus) {
      const f = scope.find((n) => n.id === focus);
      if (f) {
        const p = posOf(f);
        const kk = Math.max(k, 0.85);
        return setView({ k: kk, x: el.clientWidth / 2 - (p.x + W / 2) * kk, y: el.clientHeight / 2 - (p.y + H / 2) * kk });
      }
    }
    setView({
      k,
      x: wide ? 40 - minX * k : (el.clientWidth - (maxX - minX) * k) / 2 - minX * k,
      y: (el.clientHeight - (maxY - minY) * k) / 2 - minY * k + 10,
    });
  }
  const fitRef = useRef(fit);
  fitRef.current = fit;
  useLayoutEffect(() => {
    fit(focusId);
  }, [rootId]); // eslint-disable-line react-hooks/exhaustive-deps

  // 휠로 확대·축소 (마우스 있는 곳을 중심으로). Ctrl+휠이 OS 전체 확대로 새지 않게 여기서 막아요.
  useEffect(() => {
    const el = box.current;
    const onWheel = (e) => {
      if (e.target.closest?.(".ar-map-panel, .ar-route ol")) return;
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

  // Esc = 편집 모드 끄기 / 창 닫기
  useEffect(() => {
    const onKey = (e) => {
      if (e.key !== "Escape" || e.target.closest?.("textarea, input")) return;
      setPanel(false);
      setEdit(false);
      setLink(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  useEffect(() => () => clearTimeout(toastTimer.current), []);

  function zoomBy(f) {
    const el = box.current;
    const mx = el.clientWidth / 2, my = el.clientHeight / 2;
    setGlide(true);
    setTimeout(() => setGlide(false), 320);
    setView((v) => {
      const k = Math.min(2.5, Math.max(0.2, v.k * f));
      return { k, x: mx - ((mx - v.x) * k) / v.k, y: my - ((my - v.y) * k) / v.k };
    });
  }

  const world = (e) => {
    const r = box.current.getBoundingClientRect();
    return { x: (e.clientX - r.left - view.x) / view.k, y: (e.clientY - r.top - view.y) / view.k };
  };
  const cardAt = (pt, except) =>
    [...cards].reverse().find((n) => {
      if (n.id === except) return false;
      const p = posOf(n);
      return pt.x >= p.x - 6 && pt.x <= p.x + W + 6 && pt.y >= p.y - 6 && pt.y <= p.y + H + 6;
    });

  // 끌기: 바탕 = 화면 이동, 카드·노트 = 옮기기, 카드 오른쪽 점 = 잇기
  function down(e, node) {
    if (e.button !== 0) return;
    setPanel(false);
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const p = node ? posOf(node) : null;
    drag.current = { sx: e.clientX, sy: e.clientY, view, node, p, moved: false };
    if (node && !node.sticky) setPress(node.id);
  }
  function startLink(e, node) {
    e.stopPropagation();
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    drag.current = { link: node.id };
    const pt = world(e);
    setLink({ from: node.id, ...pt, over: null });
  }
  function move(e) {
    const d = drag.current;
    if (!d) return;
    if (d.link) {
      const pt = world(e);
      const over = cardAt(pt, d.link);
      return setLink({ from: d.link, ...pt, over: over?.id || null });
    }
    const dx = e.clientX - d.sx, dy = e.clientY - d.sy;
    if (Math.abs(dx) + Math.abs(dy) > 3) d.moved = true;
    if (!d.moved) return;
    if (d.node) {
      setPress(null);
      setDragPos({ id: d.node.id, x: d.p.x + dx / view.k, y: d.p.y + dy / view.k });
      if (d.node.sticky) setHoverSticky(cardAt(world(e))?.id || null);
    } else setView({ ...d.view, x: d.view.x + dx, y: d.view.y + dy });
  }
  function up(e) {
    const d = drag.current;
    drag.current = null;
    setPress(null);
    setHoverSticky(null);
    if (!d) return;
    if (d.link) return finishLink(d.link, e);
    if (d.node && d.moved && dragPos) {
      if (d.node.sticky) dropSticky(d.node, dragPos, e);
      else updateNode(d.node.id, { pos: { x: Math.round(dragPos.x / s), y: Math.round(dragPos.y / s) } });
      setDragPos(null);
      return;
    }
    setDragPos(null);
    if (!d.moved) {
      if (!d.node) return setSelected(null);
      if (!d.node.sticky) setSelected(d.node.id === selected ? null : d.node.id);
    }
  }

  // 편집 모드: 점을 끌어 다른 카드에 놓으면 "앞 → 뒤" 연결, 빈 곳이면 새 카드
  function finishLink(from, e) {
    const pt = world(e);
    const target = cardAt(pt, from);
    setLink(null);
    const a = byId.get(from);
    if (target) {
      if (target.needs.includes(from)) return say("이미 이어져 있어요");
      if (!addNeed(target.id, from)) return say("서로 먼저 필요하다고 하면 빙빙 돌게 돼서 이 연결은 넣지 않았어요");
      setSelected(target.id);
      return say(`${a?.title || "카드"} → ${target.title || "카드"} 이어졌어요`);
    }
    const n = addNode({
      title: "새 카드",
      parent: rootId || a?.parent || null,
      needs: [from],
      pos: { x: Math.round((pt.x - W / 2) / s), y: Math.round((pt.y - H / 2) / s) },
    });
    setSelected(n.id);
    setRenaming(n.id);
  }

  // 포스트잇: 카드 위에 놓으면 붙고, 아니면 그 자리에 둬요
  function dropSticky(n, p, e) {
    const target = cardAt(world(e));
    if (target) {
      const c = cardRaw(target);
      const stick = { dx: Math.round((p.x - c.x) / s), dy: Math.round((p.y - c.y) / s) };
      if (target.id !== n.stickTo) {
        if (n.stickTo) removeNeed(n.stickTo, n.id);
        updateNode(n.id, { stickTo: target.id, parent: target.id, stick, pos: null });
        addNeed(target.id, n.id);
        say(`📌 "${target.title || "카드"}"에 붙였어요`);
      } else updateNode(n.id, { stick });
      return;
    }
    if (n.stickTo && inCards.has(n.stickTo)) {
      const c = cardRaw(byId.get(n.stickTo));
      updateNode(n.id, { stick: { dx: Math.round((p.x - c.x) / s), dy: Math.round((p.y - c.y) / s) } });
    } else updateNode(n.id, { pos: { x: Math.round(p.x / s), y: Math.round(p.y / s) } });
  }
  function newSticky(e, card) {
    e.preventDefault();
    e.stopPropagation();
    setPanel(false);
    const color = STICKY_COLORS[stickies.length % STICKY_COLORS.length];
    const base = { title: "", emoji: "📝", sticky: true, color, blocks: [newBlock("text", "")] };
    let n;
    if (card) {
      n = addNode({ ...base, parent: card.id, stickTo: card.id, stick: null });
      addNeed(card.id, n.id);
    } else {
      const pt = world(e);
      n = addNode({ ...base, parent: rootId || null, pos: { x: Math.round((pt.x - 30) / s), y: Math.round((pt.y - 20) / s) } });
    }
    setFocusSticky(n.id);
  }
  function detach(n) {
    const p = rawPos(n);
    if (n.stickTo) removeNeed(n.stickTo, n.id);
    updateNode(n.id, { stickTo: null, stick: null, pos: { x: Math.round(p.x / s) + 24, y: Math.round(p.y / s) - 24 } });
    say("노트를 떼어 냈어요");
  }

  // 줄 정리하기: 지금 자리에서 원래(자동) 자리로 부드럽게
  function tidy() {
    const from = new Map(scope.map((n) => [n.id, posOf(n)]));
    const changes = {};
    scope.forEach((n) => {
      if (n.sticky) {
        if (n.stickTo && n.stick) changes[n.id] = { stick: null };
      } else if (n.pos) changes[n.id] = { pos: null };
    });
    const moved = Object.keys(changes).length;
    if (moved) updateNodes(changes);
    const t0 = performance.now();
    setAnim({ from, t: 0 });
    const step = (now) => {
      const t = Math.min(1, (now - t0) / 480);
      if (t < 1) {
        setAnim({ from, t });
        requestAnimationFrame(step);
      } else {
        setAnim(null);
        fitRef.current(null, true);
      }
    };
    requestAnimationFrame(step);
    say(moved ? "줄을 원래대로 정리했어요" : "이미 가지런해요");
  }

  // 고른 카드의 길을 순서대로 (나무 캐기 → 나무 판자 → … → 목표). 노트는 번호에서 빼요.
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
      if (n && !n.sticky) out.push(n);
    };
    visit(selected);
    return out;
  }, [selected, path, nodes]);
  const selNotes = selected ? nodes.filter((n) => n.sticky && n.stickTo === selected) : [];

  const roots = childrenOf(null, nodes).filter((n) => !n.sticky);
  const sel = nodes.find((n) => n.id === selected && !n.sticky);
  const movedCount = scope.filter((n) => (n.sticky ? n.stickTo && n.stick : n.pos)).length;

  const curve = (pa, pb) => {
    const x1 = pa.x + W, y1 = pa.y + H / 2, x2 = pb.x, y2 = pb.y + H / 2;
    const back = x2 < x1 + 20; // 뒤로 가는 선은 위로 크게 돌기
    const c = back ? 120 * s : Math.max(40, (x2 - x1) / 2);
    return `M${x1},${y1} C${x1 + c},${y1 - (back ? 60 * s : 0)} ${x2 - c},${y2 - (back ? 60 * s : 0)} ${x2},${y2}`;
  };
  const SWs = Math.round(SW * s), SHs = Math.round(SH * s);

  return (
    <>
      <header className="ar-bar">
        <div className="ar-title">
          <h1>연결 지도</h1>
          <p>
            {cards.length}개 카드 · 연결 {needEdges.length}개{stickies.length ? ` · 노트 ${stickies.length}개` : ""}
          </p>
        </div>
        <select className="ar-select ar-map-scope" value={rootId || ""} onChange={(e) => onChangeRoot(e.target.value || null)} aria-label="지도 범위">
          <option value="">모든 페이지</option>
          {roots.map((r) => (
            <option key={r.id} value={r.id}>{r.emoji} {r.title || "제목 없음"}</option>
          ))}
        </select>
        <button
          className={`ar-btn${edit ? " primary" : ""}`}
          onClick={() => setEdit(!edit)}
          aria-pressed={edit}
          title="편집 모드: 카드 오른쪽 점을 끌어 다른 카드에 놓으면 이어져요"
        >
          <Icon name={edit ? "check" : "edit"} size={14} /> {edit ? "편집 끝내기" : "편집"}
        </button>
        <button
          className="ar-btn"
          onClick={() => {
            const el = box.current;
            const pt = { x: (el.clientWidth / 2 - view.x) / view.k, y: (el.clientHeight / 2 - view.y) / view.k };
            const n = addNode({ title: "새 카드", parent: rootId || null, pos: { x: Math.round((pt.x - W / 2) / s), y: Math.round((pt.y - H / 2) / s) } });
            setSelected(n.id);
            setRenaming(n.id);
          }}
        >
          <Icon name="plus" size={14} stroke={2.2} /> 카드
        </button>
        <button className={`ar-btn${panel ? " primary" : ""}`} onClick={() => setPanel(!panel)} aria-expanded={panel} title="지도 배경 테마와 카드 크기">
          <Icon name="palette" size={14} /> 테마
        </button>
      </header>

      <div
        ref={box}
        data-own-zoom
        className={`ar-map ar-theme-${theme}${edit ? " editing" : ""}${link ? " linking" : ""}`}
        onPointerDown={(e) => down(e, null)}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onContextMenu={(e) => {
          if (e.target.closest(".ar-sticky, .ar-map-tools, .ar-route, .ar-map-panel")) return;
          newSticky(e, null);
        }}
        style={{
          "--k": view.k,
          "--cs": s,
          "--gx": `${view.x}px`,
          "--gy": `${view.y}px`,
          "--gs": `${28 * view.k}px`,
          "--px": `${view.x * 0.25}px`,
          "--py": `${view.y * 0.25}px`,
        }}
      >
        <div className="ar-map-grid" />
        {theme === "terminal" && (
          <pre className="ar-map-deco ar-deco-code" aria-hidden>
            {Array.from({ length: 6 }, () => CODE.join("\n")).join("\n\n")}
          </pre>
        )}
        {theme === "retro" && (
          <div className="ar-map-deco ar-deco-retro" aria-hidden>
            <span>★ THE GREAT ATLAS OF IDEAS ★</span>
            <small>EST. 1950 · OORT &amp; CO.</small>
          </div>
        )}

        <div className={`ar-map-world${glide ? " glide" : ""}`} style={{ transform: `translate(${view.x}px, ${view.y}px) scale(${view.k})` }}>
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
              <path key={`t${a}${b}`} d={curve(posOf(byId.get(a)), posOf(byId.get(b)))} className={`ar-edge-tree${lit(a) && lit(b) ? "" : " dim"}`} />
            ))}
            {needEdges.map(([a, b]) => {
              const on = selected && (b === selected || path.has(b)) && (a === selected || path.has(a));
              const pa = posOf(byId.get(a)), pb = posOf(byId.get(b));
              return (
                <g key={`n${a}${b}`} className={`ar-edge-need${on ? " on" : ""}${lit(a) && lit(b) ? "" : " dim"}`}>
                  <path className="ar-edge-hit" d={curve(pa, pb)} />
                  <path d={curve(pa, pb)} markerEnd={`url(#${on ? "ar-arrow-lit" : "ar-arrow"})`} />
                  {(edit || selected === b) && (
                    <foreignObject x={(pa.x + W + pb.x) / 2 - 11} y={(pa.y + pb.y + H) / 2 - 11} width="22" height="22">
                      <button className="ar-edge-x" onPointerDown={(e) => e.stopPropagation()} onClick={() => removeNeed(b, a)} title="이 연결 빼기" aria-label="이 연결 빼기">
                        <Icon name="close" size={9} stroke={3} />
                      </button>
                    </foreignObject>
                  )}
                </g>
              );
            })}
            {stickies.map((n) => {
              const to = n.stickTo && inCards.has(n.stickTo) && byId.get(n.stickTo);
              if (!to) return null;
              const a = posOf(n), b = posOf(to);
              return (
                <line
                  key={`s${n.id}`}
                  className={`ar-edge-sticky c-${n.color || "yellow"}`}
                  x1={a.x + SWs / 2} y1={a.y + SHs / 2} x2={b.x + W / 2} y2={b.y + H / 2}
                />
              );
            })}
            {link && (() => {
              const a = posOf(byId.get(link.from));
              const over = link.over && byId.get(link.over);
              const b = over ? posOf(over) : { x: link.x, y: link.y - H / 2 };
              return <path className="ar-edge-draft" d={curve(a, b)} markerEnd="url(#ar-arrow-lit)" />;
            })()}
          </svg>

          {cards.map((n) => {
            const p = posOf(n);
            const kids = childrenOf(n.id, nodes).filter((k) => !k.sticky).length;
            const needs = realNeeds(n);
            const isGoal = needs.length > 0 && !nodes.some((x) => x.needs.includes(n.id));
            const isStart = needs.length === 0 && nodes.some((x) => x.needs.includes(n.id));
            const notes = nodes.filter((x) => x.sticky && x.stickTo === n.id).length;
            const cls = [
              "ar-node",
              n.id === selected && "sel",
              !lit(n.id) && "dim",
              path.has(n.id) && "onpath",
              isGoal && "goal",
              isStart && "start",
              press === n.id && "press",
              dragPos?.id === n.id && "dragging",
              (link?.over === n.id || hoverSticky === n.id) && "target",
              link?.from === n.id && "linkfrom",
            ].filter(Boolean).join(" ");
            return (
              <div
                key={n.id}
                className={cls}
                style={{ translate: `${p.x}px ${p.y}px`, width: W, height: H }}
                onPointerDown={(e) => {
                  e.stopPropagation();
                  down(e, n);
                }}
                onDoubleClick={() => (edit ? setRenaming(n.id) : onOpenPage(n.id))}
                onContextMenu={(e) => newSticky(e, n)}
                title={edit ? "끌어서 옮기기 · 두 번 누르면 이름 바꾸기 · 오른쪽 점을 끌어 잇기" : "누르면 길 보기 · 두 번 누르면 페이지 열기 · 우클릭하면 노트 붙이기"}
              >
                <span className="ar-node-emoji">{n.emoji || "📄"}</span>
                <span className="ar-node-text">
                  {renaming === n.id ? (
                    <RenameInput
                      value={n.title}
                      onDone={(v) => {
                        setRenaming(null);
                        if (v != null) updateNode(n.id, { title: v.trim() || "새 카드" });
                      }}
                    />
                  ) : (
                    <strong>{n.title || "제목 없음"}</strong>
                  )}
                  <small>
                    {isGoal ? "🎯 목표" : isStart ? "🌱 시작" : needs.length ? `선행 ${needs.length}` : kids ? `하위 ${kids}` : "페이지"}
                    {kids > 0 && (isGoal || isStart || needs.length) ? ` · 하위 ${kids}` : ""}
                    {notes ? ` · 📝${notes}` : ""}
                  </small>
                </span>
                {edit && (
                  <button
                    className="ar-node-handle"
                    onPointerDown={(e) => startLink(e, n)}
                    aria-label={`${n.title}에서 화살표 잇기`}
                    title="끌어서 다른 카드에 놓으면 이어져요"
                  />
                )}
              </div>
            );
          })}

          {stickies.map((n) => (
            <Sticky
              key={n.id}
              n={n}
              p={posOf(n)}
              w={SWs}
              h={SHs}
              attachedTo={n.stickTo && inCards.has(n.stickTo) ? byId.get(n.stickTo) : null}
              dragging={dragPos?.id === n.id}
              autoFocus={focusSticky === n.id}
              onFocused={() => setFocusSticky(null)}
              onDown={(e) => {
                e.stopPropagation();
                down(e, n);
              }}
              onDetach={() => detach(n)}
              onOpen={() => onOpenPage(n.id)}
            />
          ))}
        </div>

        {scope.length === 0 && (
          <div className="ar-empty ar-map-empty">
            <h3>아직 지도에 올릴 페이지가 없어요</h3>
            <p>왼쪽 "지식 트리"에서 페이지를 만들고 "먼저 필요한 것"을 이어 보세요. 바탕을 우클릭하면 포스트잇 노트도 붙일 수 있어요.</p>
          </div>
        )}

        {edit && (
          <div className="ar-map-hint" onPointerDown={(e) => e.stopPropagation()}>
            <b>편집 모드</b> 카드 오른쪽 <i className="ar-dot" /> 을 끌어 다른 카드에 놓으면 이어져요 · 빈 곳에 놓으면 새 카드 · 두 번 누르면 이름 바꾸기
            <button onClick={() => setEdit(false)}>끝내기</button>
          </div>
        )}
        {toast && <div className="ar-map-toast" role="status">{toast}</div>}

        <div className="ar-map-tools" onPointerDown={(e) => e.stopPropagation()}>
          <button onClick={() => zoomBy(1 / 1.25)} aria-label="축소"><Icon name="minus" size={14} stroke={2.2} /></button>
          <span>{Math.round(view.k * 100)}%</span>
          <button onClick={() => zoomBy(1.25)} aria-label="확대"><Icon name="plus" size={14} stroke={2.2} /></button>
          <i />
          <button onClick={() => fit(null, true)} aria-label="화면에 맞추기" title="화면에 맞추기"><Icon name="fit" size={14} stroke={2} /></button>
          <button className={movedCount ? "ar-tidy on" : "ar-tidy"} onClick={tidy} title="옮긴 카드와 노트를 원래 자리로 가지런히">
            <Icon name="tidy" size={14} stroke={2} /> 줄 정리하기{movedCount ? <em>{movedCount}</em> : null}
          </button>
        </div>
        {!edit && !sel && scope.length > 0 && (
          <div className="ar-map-legend" onPointerDown={(e) => e.stopPropagation()}>
            <span><i className="l-need" /> 먼저 필요한 것</span>
            <span><i className="l-tree" /> 하위 페이지</span>
            <span>🖱 우클릭 = 포스트잇 노트</span>
          </div>
        )}

        {panel && (
          <div className="ar-map-panel" onPointerDown={(e) => e.stopPropagation()} onContextMenu={(e) => e.stopPropagation()}>
            <h4>지도 테마</h4>
            <div className="ar-theme-list">
              {MAP_THEMES.map((t) => (
                <button key={t.id} className={`ar-theme-pick${theme === t.id ? " on" : ""}`} onClick={() => setTheme(t.id)} aria-pressed={theme === t.id}>
                  <span className={`ar-theme-swatch ar-theme-${t.id}`}>
                    <i />
                    <b />
                    <b />
                  </span>
                  <strong>{t.name}</strong>
                  <small>{t.hint}</small>
                </button>
              ))}
            </div>
            <h4>
              카드·글자 크기 <output>{Math.round(s * 100)}%</output>
            </h4>
            <div className="ar-size-row">
              <span style={{ fontSize: 11 }}>가</span>
              <input
                type="range"
                min="0.8"
                max="1.6"
                step="0.05"
                value={s}
                onChange={(e) => setSize(Number(e.target.value))}
                aria-label="카드 크기"
              />
              <span style={{ fontSize: 17 }}>가</span>
            </div>
            <div className="ar-size-presets">
              {[
                [0.9, "작게"],
                [1, "보통"],
                [1.25, "크게"],
                [1.5, "아주 크게"],
              ].map(([v, label]) => (
                <button key={v} className={Math.abs(s - v) < 0.01 ? "on" : ""} onClick={() => setSize(v)}>{label}</button>
              ))}
            </div>
          </div>
        )}

        {sel && (
          <aside className={`ar-route${steps.length > 1 ? "" : " ar-route-small"}`} onPointerDown={(e) => e.stopPropagation()}>
            <div className="ar-route-head">
              <span>
                <small>{steps.length > 1 ? "이걸 하려면" : sel.needs.length ? "" : "먼저 필요한 것 없음"}</small>
                <strong>{sel.emoji} {sel.title || "제목 없음"}</strong>
              </span>
              <button className="ar-btn" onClick={() => onOpenPage(sel.id)}>열기</button>
            </div>
            {steps.length > 1 && (
              <ol>
                {steps.map((st, i) => (
                  <li key={st.id} className={st.id === sel.id ? "goal" : ""}>
                    <button onClick={() => setSelected(st.id)}>
                      <span className="ar-route-no">{i + 1}</span>
                      {st.emoji} {st.title || "제목 없음"}
                    </button>
                  </li>
                ))}
              </ol>
            )}
            {selNotes.length > 0 && (
              <div className="ar-route-notes">
                <small>붙은 노트</small>
                {selNotes.map((x) => (
                  <p key={x.id} className={`c-${x.color || "yellow"}`}>{x.blocks[0]?.text || "빈 노트"}</p>
                ))}
              </div>
            )}
          </aside>
        )}
      </div>
    </>
  );
}

function RenameInput({ value, onDone }) {
  const ref = useRef(null);
  useEffect(() => {
    ref.current?.focus();
    ref.current?.select();
  }, []);
  return (
    <input
      ref={ref}
      className="ar-node-rename"
      defaultValue={value}
      onPointerDown={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        if (e.key === "Enter") onDone(e.currentTarget.value);
        if (e.key === "Escape") onDone(null);
      }}
      onBlur={(e) => onDone(e.currentTarget.value)}
    />
  );
}

// 📝 포스트잇: 지도 위에 떠 있는 노트. 윗부분을 끌어 카드 위에 놓으면 붙어요.
function Sticky({ n, p, w, h, attachedTo, dragging, autoFocus, onFocused, onDown, onDetach, onOpen }) {
  const [text, setText] = useState(n.blocks[0]?.text || "");
  const ref = useRef(null);
  useEffect(() => {
    if (!autoFocus) return;
    ref.current?.focus();
    onFocused();
  }, [autoFocus]); // eslint-disable-line react-hooks/exhaustive-deps

  const save = (v) => {
    setText(v);
    const first = v.split("\n").find((l) => l.trim()) || "";
    const b0 = n.blocks[0] || newBlock();
    updateNode(n.id, { title: first.trim().slice(0, 40), blocks: [{ ...b0, text: v }, ...n.blocks.slice(1)] });
  };
  const color = n.color || "yellow";
  const nextColor = STICKY_COLORS[(STICKY_COLORS.indexOf(color) + 1) % STICKY_COLORS.length];

  return (
    <div
      className={`ar-sticky c-${color}${dragging ? " dragging" : ""}${attachedTo ? " attached" : ""}`}
      style={{ translate: `${p.x}px ${p.y}px`, width: w, height: h, rotate: dragging ? "0deg" : `${tilt(n.id)}deg` }}
      onPointerDown={onDown}
    >
      <div className="ar-sticky-bar" title="끌어서 카드 위에 놓으면 붙어요">
        <Icon name="pin" size={12} stroke={2} />
        <span>{attachedTo ? `${attachedTo.title || "카드"}에 붙음` : "노트"}</span>
        <button onPointerDown={(e) => e.stopPropagation()} onClick={() => updateNode(n.id, { color: nextColor })} title="색 바꾸기" aria-label="색 바꾸기">
          <i className={`ar-sticky-dot c-${nextColor}`} />
        </button>
        {attachedTo && (
          <button onPointerDown={(e) => e.stopPropagation()} onClick={onDetach} title="카드에서 떼기" aria-label="카드에서 떼기">
            <Icon name="link" size={11} stroke={2} />
          </button>
        )}
        <button onPointerDown={(e) => e.stopPropagation()} onClick={onOpen} title="페이지로 열기" aria-label="페이지로 열기">
          <Icon name="external" size={11} stroke={2} />
        </button>
        <button onPointerDown={(e) => e.stopPropagation()} onClick={() => deleteNode(n.id)} title="노트 지우기" aria-label="노트 지우기">
          <Icon name="close" size={11} stroke={2.4} />
        </button>
      </div>
      <textarea
        ref={ref}
        value={text}
        placeholder={"떠오른 생각, 필요한 질문…\n끌어서 카드에 붙여 보세요"}
        onPointerDown={(e) => e.stopPropagation()}
        onChange={(e) => save(e.target.value)}
        onBlur={() => {
          if (!text.trim()) deleteNode(n.id); // 아무것도 안 쓴 노트는 정리
        }}
        onKeyDown={(e) => {
          if (e.key === "Escape") e.currentTarget.blur();
        }}
      />
    </div>
  );
}
