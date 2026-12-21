import Icon from "../shared/Icon.jsx";
import { useMemos, updateMemo } from "../shared/store.js";
import { useArchive } from "../apps/archive/store.js";
import Glyph from "../apps/weather/Glyph.jsx";
import { useMinute } from "./wallpapers.jsx";
import { useHomeWeather, pickResurface } from "./homeData.js";

// 🧩 바탕화면 위젯 (macOS 위젯처럼 반투명 유리 카드)
//   시계 · 날씨 · 오늘 할 일(체크리스트) · 다시 꺼내 볼 생각(아카이브)
// 누르면 그 앱이 열려요. 앱 창이 열려 있으면 흐려져서 방해하지 않아요 (dim).
// 데이터는 각 앱의 저장소를 읽기만 해요. 할 일 체크만 체크리스트 저장소에 바로 써요.

export default function Widgets({ dim, openApp }) {
  return (
    <div className={`widgets${dim ? " dim" : ""}`} aria-hidden={dim}>
      <div className="widgets-row">
        <ClockWidget />
        <WeatherWidget onOpen={() => openApp("weather")} />
      </div>
      <TodoWidget onOpen={() => openApp("checklist")} />
      <ResurfaceWidget openApp={openApp} />
    </div>
  );
}

// 🕰 아날로그 시계 + 날짜
function ClockWidget() {
  const now = useMinute();
  const h = now.getHours() % 12;
  const m = now.getMinutes();
  const hourDeg = h * 30 + m * 0.5;
  const minDeg = m * 6;
  return (
    <div className="widget widget-s widget-clock">
      <svg viewBox="0 0 100 100" width="92" height="92" aria-hidden="true">
        <circle cx="50" cy="50" r="47" className="clock-face" />
        {Array.from({ length: 12 }, (_, i) => (
          <line key={i} x1="50" y1={i % 3 === 0 ? 8 : 9.5} x2="50" y2={i % 3 === 0 ? 15 : 13} className={i % 3 === 0 ? "clock-tick big" : "clock-tick"} transform={`rotate(${i * 30} 50 50)`} />
        ))}
        <line x1="50" y1="50" x2="50" y2="28" className="clock-hand hour" transform={`rotate(${hourDeg} 50 50)`} />
        <line x1="50" y1="55" x2="50" y2="16" className="clock-hand min" transform={`rotate(${minDeg} 50 50)`} />
        <circle cx="50" cy="50" r="3" className="clock-pin" />
      </svg>
      <div className="widget-clock-date">
        <b>{now.toLocaleDateString("ko-KR", { weekday: "long" })}</b>
        <span>{now.toLocaleDateString("ko-KR", { month: "long", day: "numeric" })}</span>
      </div>
    </div>
  );
}

// ⛅ 날씨 (날씨 앱에서 고른 도시)
function WeatherWidget({ onOpen }) {
  const w = useHomeWeather();
  return (
    <button className={`widget widget-s widget-weather${w && !w.isDay ? " night" : ""}`} onClick={onOpen} aria-label="날씨 열기">
      {w ? (
        <>
          <span className="ww-city">
            {w.city} <Icon name="next" size={11} stroke={2.4} />
          </span>
          <span className="ww-temp">{Math.round(w.temp)}°</span>
          <span className="ww-bottom">
            <Glyph code={w.code} day={w.isDay} size={18} />
            <span>
              <span className="ww-label">{w.label}</span>
              <span className="ww-hilo">최고 {Math.round(w.hi)}° 최저 {Math.round(w.lo)}°</span>
            </span>
          </span>
        </>
      ) : (
        <span className="widget-empty">날씨 불러오는 중…</span>
      )}
    </button>
  );
}

// ✅ 오늘 할 일: 모든 체크리스트에서 아직 안 한 일
function TodoWidget({ onOpen }) {
  const lists = useMemos().filter((m) => m.type === "check");
  const todos = lists.flatMap((l) => l.items.filter((i) => !i.done).map((i) => ({ ...i, list: l })));
  const shown = todos.slice(0, 4);

  const check = (t) => updateMemo(t.list.id, { items: t.list.items.map((i) => (i.id === t.id ? { ...i, done: true } : i)) });

  return (
    <div className="widget widget-m widget-todo">
      <button className="widget-head" onClick={onOpen}>
        <span className="widget-head-icon" style={{ background: "#0a84ff" }}><Icon name="check" size={13} stroke={2.2} /></span>
        <b>오늘 할 일</b>
        <span className="widget-count">{todos.length}</span>
      </button>
      {shown.length === 0 ? (
        <p className="widget-empty">남은 할 일이 없어요</p>
      ) : (
        <ul className="todo-list">
          {shown.map((t) => (
            <li key={`${t.list.id}-${t.id}`}>
              <button className="todo-check" onClick={() => check(t)} aria-label={`${t.text} 완료`} />
              <span className="todo-text">{t.text}</span>
              {lists.length > 1 && <span className="todo-list-name">{t.list.title || "체크리스트"}</span>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// 💭 다시 꺼내 볼 생각: 아카이브의 같은 기능을 바탕화면에 꺼내 둔 것
function ResurfaceWidget({ openApp }) {
  const { items } = useArchive();
  const picks = pickResurface(items);
  const recent = picks.length ? null : [...items].sort((a, b) => b.addedAt - a.addedAt).slice(0, 3);
  const list = picks.length ? picks : recent;
  return (
    <div className="widget widget-m widget-resurface">
      <button className="widget-head" onClick={() => openApp("archive")}>
        <span className="widget-head-icon" style={{ background: "#6c4cf7" }}><Icon name="clockBack" size={13} stroke={2.2} /></span>
        <b>{picks.length ? "다시 꺼내 볼 생각" : "최근 생각"}</b>
      </button>
      {list.length === 0 ? (
        <p className="widget-empty">아카이브에 생각을 모으면 여기에 다시 떠올려 드려요</p>
      ) : (
        <ul className="rs-list">
          {list.map((m) => (
            <li key={m.id}>
              <button onClick={() => openApp("archive", { openId: m.id })}>
                <span className="rs-name">{m.name || (m.body || "").split("\n")[0] || "이름 없는 생각"}</span>
                <span className="rs-date">{new Date(m.addedAt).toLocaleDateString("ko-KR", { month: "short", day: "numeric" })}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
