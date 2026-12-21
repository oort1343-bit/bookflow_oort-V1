import { useCallback, useEffect, useRef, useState } from "react";
import "./weather.css";
import { useCities, selectCity, addCity, removeCity } from "./storage.js";
import { getWeather, searchPlaces } from "./api.js";
import { describe, sceneOf, skyGradient } from "./sky.js";
import { localNow, timeLabel, deg, ago } from "./format.js";
import Sky from "./Sky.jsx";
import { HourlyCard, DailyCard, Tiles } from "./cards.jsx";

// ☀️ 날씨 앱 화면
// 왼쪽: 도시 검색 + 저장한 도시 카드들 / 오른쪽: 고른 도시의 날씨

const REFRESH = 15 * 60 * 1000;

// 모든 저장 도시의 날씨를 받아 두고 15분마다 새로 받아요
function useAllWeather(cities) {
  const [map, setMap] = useState({});
  const load = useCallback(async (list, force) => {
    await Promise.all(
      list.map(async (c) => {
        const w = await getWeather(c, { force });
        setMap((m) => ({ ...m, [c.id]: w }));
      })
    );
  }, []);
  const ids = cities.map((c) => c.id).join(",");
  useEffect(() => {
    load(cities);
    const t = setInterval(() => load(cities), REFRESH);
    return () => clearInterval(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ids, load]);
  return [map, (c) => load([c], true)];
}

// 1분마다 화면 시계를 다시 그려요
function useMinute() {
  const [, setT] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setT((x) => x + 1), 30000);
    return () => clearInterval(t);
  }, []);
}

function SearchBox({ onPick }) {
  const [q, setQ] = useState("");
  const [res, setRes] = useState({ list: [], state: "idle" });
  useEffect(() => {
    if (!q.trim()) return setRes({ list: [], state: "idle" });
    setRes((r) => ({ ...r, state: "loading" }));
    let alive = true;
    const t = setTimeout(() => {
      searchPlaces(q)
        .then((list) => alive && setRes({ list, state: list.length ? "done" : "empty" }))
        .catch(() => alive && setRes({ list: [], state: "offline" }));
    }, 280);
    return () => {
      alive = false;
      clearTimeout(t);
    };
  }, [q]);
  const pick = (p) => {
    setQ("");
    onPick(p);
  };
  return (
    <>
      <label className="wx-search">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
          <path d="M11 18a7 7 0 1 0 0-14a7 7 0 0 0 0 14z M20 20l-4-4" />
        </svg>
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.nativeEvent.isComposing && res.list[0]) pick(res.list[0]);
            if (e.key === "Escape") setQ("");
          }}
          placeholder="도시 또는 공항 검색"
          spellCheck={false}
        />
        {q && (
          <button className="wx-x" onClick={() => setQ("")} aria-label="검색 지우기">
            ×
          </button>
        )}
      </label>
      {q.trim() && (
        <div className="wx-results">
          {res.list.map((p) => (
            <button key={p.id} className="wx-result" onClick={() => pick(p)}>
              <b>{p.name}</b>
              <span>{p.sub}</span>
            </button>
          ))}
          {res.state === "loading" && !res.list.length && <p className="wx-hint">찾는 중…</p>}
          {res.state === "empty" && <p className="wx-hint">"{q}"에 맞는 곳을 찾지 못했어요.</p>}
          {res.state === "offline" && <p className="wx-hint">이 도시는 인터넷에 연결되어야 찾을 수 있어요.</p>}
        </div>
      )}
      {q.trim() && <div className="wx-dim" />}
    </>
  );
}

function CityCard({ city, w, active, onClick, onRemove, canRemove }) {
  const now = w ? localNow(w.offset) : null;
  const scene = w ? sceneOf(w.current.weather_code, w.current.is_day) : null;
  return (
    <div className={`wx-city${active ? " on" : ""}`} style={{ background: scene ? skyGradient(scene) : undefined }}>
      <button className="wx-city-btn" onClick={onClick} aria-pressed={active}>
        <span className="wx-city-top">
          <span>
            <b>{city.here ? "나의 위치" : city.name}</b>
            <small>{city.here ? city.name : now ? timeLabel(now) : " "}</small>
          </span>
          <strong>{w ? deg(w.current.temperature_2m) : "--"}</strong>
        </span>
        <span className="wx-city-bot">
          <span>{w ? describe(w.current.weather_code).label : "불러오는 중"}</span>
          {w && (
            <span>
              최고:{deg(w.daily.temperature_2m_max[0])} 최저:{deg(w.daily.temperature_2m_min[0])}
            </span>
          )}
        </span>
      </button>
      {canRemove && (
        <button className="wx-city-del" onClick={onRemove} aria-label={`${city.name} 지우기`} title="목록에서 지우기">
          ×
        </button>
      )}
    </div>
  );
}

export default function WeatherApp({ payload }) {
  useMinute();
  const { cities, selected } = useCities();
  const [map, refresh] = useAllWeather(cities);
  const [side, setSide] = useState(false); // 좁은 창에서 도시 목록 열기
  const [toast, setToast] = useState("");
  const [locating, setLocating] = useState(false);
  const main = useRef(null);
  const hero = useRef(null);
  const [mini, setMini] = useState(false);

  const city = cities.find((c) => c.id === selected) || cities[0];
  const w = city ? map[city.id] : null;

  // 다른 앱이나 명령에서 openApp("weather", { city: "부산" }) 으로 열 때
  useEffect(() => {
    if (!payload?.city) return;
    const c = cities.find((x) => x.name === payload.city || x.id === payload.city);
    if (c) selectCity(c.id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [payload]);

  // 도시를 바꾸면 맨 위로
  useEffect(() => {
    if (main.current) main.current.scrollTop = 0;
    setMini(false);
  }, [selected]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(""), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // 아래로 내리면 큰 제목이 흐려지고 위에 작은 제목이 나와요 (애플 날씨처럼)
  const onScroll = () => {
    const y = main.current.scrollTop;
    if (hero.current) {
      hero.current.style.opacity = String(Math.max(0, 1 - y / 150));
      hero.current.style.transform = `translateY(${Math.min(y, 150) * 0.35}px) scale(${1 - Math.min(y, 150) / 1500})`;
    }
    // 위 제목 아래에서 카드가 잘려 보이도록 자르는 위치 (내린 만큼 + 제목 높이)
    main.current.style.setProperty("--wx-cut", `${y + 46}px`);
    const on = y > 120;
    if (on !== mini) setMini(on);
  };

  const locate = () => {
    if (!navigator.geolocation) return setToast("이 기기에서는 위치를 알 수 없어요.");
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocating(false);
        const old = cities.find((c) => c.here);
        if (old) removeCity(old.id);
        addCity({ id: "here", here: true, name: "현재 위치", sub: "", lat: pos.coords.latitude, lon: pos.coords.longitude }, { front: true });
      },
      () => {
        setLocating(false);
        setToast("위치를 찾지 못했어요. 도시 이름으로 검색해 주세요.");
      },
      { timeout: 8000, maximumAge: 10 * 60 * 1000 }
    );
  };

  const scene = w ? sceneOf(w.current.weather_code, w.current.is_day) : { key: "clear-day", kind: "clear", bg: ["#1f6fd1", "#4b9ae8", "#86c1f2"], tint: "rgba(18,74,150,.32)" };
  const now = w ? localNow(w.offset) : "";
  const cond = w ? describe(w.current.weather_code).label : "";

  return (
    <div className={`wx${side ? " side-open" : ""}`} style={{ "--wx-tint": scene.tint, "--wx-top": scene.bg[0] }}>
      <Sky scene={scene} />

      <aside className="wx-side">
        <div className="wx-side-head">
          <h2>날씨</h2>
          <button className="wx-icon-btn" onClick={locate} disabled={locating} title="지금 있는 곳의 날씨" aria-label="현재 위치">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
              <path d="M21 3L3 10.5l7.5 2.9L13.4 21z" />
            </svg>
          </button>
        </div>
        <div className="wx-side-search">
          <SearchBox
            onPick={(p) => {
              addCity(p);
              setSide(false);
            }}
          />
        </div>
        <div className="wx-cities">
          {cities.map((c) => (
            <CityCard
              key={c.id}
              city={c}
              w={map[c.id]}
              active={c.id === city?.id}
              canRemove={cities.length > 1}
              onClick={() => {
                selectCity(c.id);
                setSide(false);
              }}
              onRemove={() => removeCity(c.id)}
            />
          ))}
        </div>
      </aside>
      <button className="wx-side-scrim" onClick={() => setSide(false)} aria-label="도시 목록 닫기" />

      <main className={`wx-main${mini ? " scrolled" : ""}`} ref={main} onScroll={onScroll}>
        <div className={`wx-mini${mini ? " on" : ""}`}>
          <button className="wx-icon-btn wx-list-btn" onClick={() => setSide(true)} aria-label="도시 목록" title="도시 목록">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
              <path d="M8 6h13 M8 12h13 M8 18h13 M3.5 6h.01 M3.5 12h.01 M3.5 18h.01" />
            </svg>
          </button>
          <span className="wx-mini-t">
            {city?.here ? "나의 위치" : city?.name} <i>|</i> {w ? `${deg(w.current.temperature_2m)} ${cond}` : ""}
          </span>
        </div>

        {city && (
          <div className="wx-content" key={city.id}>
            <section className="wx-hero" ref={hero}>
              {city.here && <div className="wx-here">나의 위치</div>}
              <h1>{city.here ? city.name : city.name}</h1>
              <div className="wx-temp">{w ? Math.round(w.current.temperature_2m) : "--"}<span>°</span></div>
              <div className="wx-cond">{w ? cond : "날씨를 불러오는 중"}</div>
              {w && (
                <div className="wx-hilo">
                  최고:{deg(w.daily.temperature_2m_max[0])}  최저:{deg(w.daily.temperature_2m_min[0])}
                </div>
              )}
            </section>

            {w?.sample && <div className="wx-note">인터넷에 연결되지 않아 예시 날씨를 보여주고 있어요.</div>}
            {w?.stale && <div className="wx-note">인터넷에 연결되지 않아 {ago(w.fetchedAt)}에 받은 날씨를 보여주고 있어요.</div>}

            {w ? (
              <div className="wx-grid">
                <HourlyCard w={w} now={now} />
                <DailyCard w={w} />
                <Tiles w={w} now={now} />
              </div>
            ) : (
              <div className="wx-grid">
                <section className="wx-card wx-hourly wx-skel" />
                <section className="wx-card wx-daily wx-skel" />
              </div>
            )}

            {w && (
              <footer className="wx-footer">
                {city.name} 날씨 · <button onClick={() => refresh(city)}>새로고침</button>
                <br />
                {w.sample ? "예시 데이터" : `Open-Meteo 제공 · ${ago(w.fetchedAt)} 업데이트`}
              </footer>
            )}
          </div>
        )}
      </main>

      {toast && <div className="wx-toast">{toast}</div>}
    </div>
  );
}
