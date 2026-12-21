import { useEffect, useMemo, useState } from "react";
import Icon from "../../shared/Icon.jsx";
import { UPDATED, TIERS, PROVIDERS, API, GUIDES, NEWS } from "./data.js";
import "./ai.css";

// 🧠 AI 앱 화면
// 왼쪽: 보기 고르기 / 오른쪽: 내용. 보이는 값은 전부 data.js 에서 와요.

const VIEWS = [
  { id: "plans", name: "요금제 비교", icon: "grid" },
  { id: "api", name: "API 가격", icon: "code" },
  { id: "guide", name: "활용법", icon: "sparkle" },
  { id: "news", name: "바뀐 것들", icon: "clock" },
];

const DAY = 86400000;
const daysSince = (d) => Math.max(0, Math.floor((Date.now() - new Date(d + "T00:00:00").getTime()) / DAY));
const fmtDate = (d) => { const [y, m, dd] = d.split("-"); return `${y}. ${+m}. ${+dd}.`; };
const money = (n) => (n === 0 ? "0" : Number.isInteger(n) ? String(n) : n.toFixed(2));
const host = (url) => { try { return new URL(url).hostname.replace(/^www\./, ""); } catch { return url; } };

function Source({ url, checked }) {
  return (
    <a className="ai-src" href={url} target="_blank" rel="noreferrer" title={url}>
      <span>{host(url)}</span>
      <span className="ai-src-dot">·</span>
      <span>{fmtDate(checked)} 확인</span>
      <Icon name="external" size={11} stroke={2} />
    </a>
  );
}

/* ── 요금제 비교 ─────────────────────────── */

function PlanCell({ plan, yearly }) {
  const showYearly = yearly && plan.yearly;
  const price = showYearly ? plan.yearly : plan.price;
  return (
    <div className={"ai-plan" + (plan.verified === false ? " unsure" : "")}>
      <div className="ai-plan-top">
        <span className="ai-plan-name">{plan.name}</span>
        {plan.verified === false && <span className="ai-flag" title={plan.note}>확인 필요</span>}
      </div>
      <div className="ai-price">
        {plan.from && <span className="ai-price-from">부터</span>}
        <span className="ai-price-cur">$</span>
        <span className="ai-price-num">{money(price)}</span>
        <span className="ai-price-per">/월</span>
      </div>
      <div className="ai-price-sub">
        {price === 0 ? "무료" : showYearly ? "1년 결제 시 월 환산" : plan.yearly ? `1년 결제 시 $${money(plan.yearly)}` : "월 결제"}
      </div>
      <div className="ai-plan-line">{plan.line}</div>
      <ul className="ai-points">{plan.points.map((p) => <li key={p}>{p}</li>)}</ul>
      {plan.note && <div className="ai-plan-note">{plan.note}</div>}
    </div>
  );
}

function Plans() {
  const [yearly, setYearly] = useState(false);
  const [only, setOnly] = useState(""); // 한 회사만 보기
  const cols = only ? PROVIDERS.filter((p) => p.id === only) : PROVIDERS;
  return (
    <div className="ai-page">
      <header className="ai-head">
        <div>
          <h1>요금제 비교</h1>
          <p>같은 줄끼리 비슷한 값대예요. 미국 공식 가격(USD, 세금 별도) 기준이고, 한국 결제는 원화·부가세로 조금 달라요.</p>
        </div>
        <div className="ai-tools">
          <div className="ai-seg">
            <button className={!yearly ? "on" : ""} onClick={() => setYearly(false)}>월 결제</button>
            <button className={yearly ? "on" : ""} onClick={() => setYearly(true)}>1년 결제</button>
          </div>
        </div>
      </header>

      <div className="ai-chips">
        <button className={!only ? "on" : ""} onClick={() => setOnly("")}>전체</button>
        {PROVIDERS.map((p) => (
          <button key={p.id} className={only === p.id ? "on" : ""} onClick={() => setOnly(only === p.id ? "" : p.id)}>{p.name}</button>
        ))}
      </div>

      <div className="ai-matrix" style={{ "--cols": cols.length }}>
        <div className="ai-corner" />
        {cols.map((p) => (
          <div key={p.id} className="ai-colhead">
            <span className="ai-mark">{p.mark}</span>
            <div>
              <div className="ai-colname">{p.name}</div>
              <div className="ai-colmaker">{p.maker}</div>
            </div>
          </div>
        ))}

        {TIERS.map((t) => (
          <Row key={t.id} tier={t} cols={cols} yearly={yearly} />
        ))}

        <div className="ai-corner" />
        {cols.map((p) => (
          <div key={p.id} className="ai-colfoot"><Source url={p.source} checked={p.checked} /></div>
        ))}
      </div>
    </div>
  );
}

function Row({ tier, cols, yearly }) {
  return (
    <>
      <div className="ai-rowhead">
        <div className="ai-rowname">{tier.name}</div>
        <div className="ai-rowdesc">{tier.desc}</div>
      </div>
      {cols.map((p) => {
        const plans = p.plans.filter((x) => x.tier === tier.id);
        return (
          <div key={p.id} className="ai-cell">
            {plans.length ? plans.map((pl) => <PlanCell key={pl.name} plan={pl} yearly={yearly} />) : <div className="ai-none">이 값대 요금제 없음</div>}
          </div>
        );
      })}
    </>
  );
}

/* ── API 가격 ───────────────────────────── */

function Api() {
  const [inM, setIn] = useState(1);   // 한 달 입력 (백만 토큰)
  const [outM, setOut] = useState(0.3);
  const all = API.flatMap((g) => g.models.map((m) => ({ ...m, provider: g.provider })));
  const maxCost = Math.max(...all.map((m) => m.input * inM + m.output * outM)) || 1;
  return (
    <div className="ai-page">
      <header className="ai-head">
        <div>
          <h1>API 가격</h1>
          <p>앱이나 프로그램에 AI 를 붙일 때 내는 돈이에요. 100만 토큰당 달러. 채팅 요금제와는 따로예요.</p>
        </div>
      </header>

      <div className="ai-calc">
        <div className="ai-calc-title">한 달에 이만큼 쓰면</div>
        <label>
          <span>보내는 글 (입력)</span>
          <input type="range" min="0" max="20" step="0.1" value={inM} onChange={(e) => setIn(+e.target.value)} />
          <b>{inM.toFixed(1)}M</b>
        </label>
        <label>
          <span>받는 글 (출력)</span>
          <input type="range" min="0" max="10" step="0.1" value={outM} onChange={(e) => setOut(+e.target.value)} />
          <b>{outM.toFixed(1)}M</b>
        </label>
        <div className="ai-calc-hint">1M 토큰은 한국어로 대략 책 몇 권 분량이에요. 아래 표 오른쪽에 예상 금액이 나와요.</div>
      </div>

      {API.map((g) => (
        <section key={g.provider} className="ai-card">
          <div className="ai-card-head">
            <div className="ai-card-title">{g.provider}</div>
            <Source url={g.source} checked={g.checked} />
          </div>
          <table className="ai-table">
            <thead><tr><th>모델</th><th>쓰임</th><th className="r">입력</th><th className="r">출력</th><th className="r">예상 / 월</th></tr></thead>
            <tbody>
              {g.models.map((m) => {
                const cost = m.input * inM + m.output * outM;
                return (
                  <tr key={m.name}>
                    <td className="ai-model">{m.name}{m.extra && <span className="ai-extra">{m.extra}</span>}</td>
                    <td className="ai-role">{m.role}</td>
                    <td className="r num">${money(m.input)}</td>
                    <td className="r num">${money(m.output)}</td>
                    <td className="r num ai-cost">
                      <span className="ai-bar" style={{ width: `${(cost / maxCost) * 100}%` }} />
                      <span>${cost < 10 ? cost.toFixed(2) : cost.toFixed(0)}</span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {g.note && <div className="ai-card-note">{g.note}</div>}
        </section>
      ))}
    </div>
  );
}

/* ── 활용법 ─────────────────────────────── */

function CopyBtn({ text }) {
  const [done, setDone] = useState(false);
  return (
    <button
      className="ai-copy"
      onClick={async () => { try { await navigator.clipboard.writeText(text); setDone(true); setTimeout(() => setDone(false), 1400); } catch { /* 복사 안 되면 조용히 */ } }}
    >
      <Icon name={done ? "done" : "copy"} size={12} stroke={2} />{done ? "복사됨" : "복사"}
    </button>
  );
}

function Guide({ sub, setSub }) {
  const g = GUIDES.find((x) => x.id === sub) || GUIDES[0];
  return (
    <div className="ai-page">
      <header className="ai-head">
        <div>
          <h1>활용법</h1>
          <p>요금제보다 덜 바뀌는, 오래 쓰는 요령이에요.</p>
        </div>
      </header>
      <div className="ai-chips">
        {GUIDES.map((x) => <button key={x.id} className={g.id === x.id ? "on" : ""} onClick={() => setSub(x.id)}>{x.title}</button>)}
      </div>
      <p className="ai-lead">{g.lead}</p>
      <div className="ai-tips">
        {g.items.map((it, i) => (
          <article key={it.h} className="ai-tip">
            <div className="ai-tip-n">{String(i + 1).padStart(2, "0")}</div>
            <div className="ai-tip-body">
              <h3>{it.h}</h3>
              <p>{it.p}</p>
              {it.prompt && (
                <div className="ai-prompt">
                  <span>{it.prompt}</span>
                  <CopyBtn text={it.prompt} />
                </div>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}

/* ── 바뀐 것들 ───────────────────────────── */

function News() {
  return (
    <div className="ai-page">
      <header className="ai-head">
        <div>
          <h1>바뀐 것들</h1>
          <p>요금제와 모델이 바뀔 때마다 한 줄씩 남겨요. 최신이 위예요.</p>
        </div>
      </header>
      <ol className="ai-news">
        {NEWS.map((n) => (
          <li key={n.date + n.text}>
            <time>{fmtDate(n.date)}</time>
            <div>
              <p>{n.text}</p>
              {n.source && <a className="ai-src" href={n.source} target="_blank" rel="noreferrer">{host(n.source)} <Icon name="external" size={11} stroke={2} /></a>}
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}

/* ── 전체 ───────────────────────────────── */

export default function AIApp({ payload }) {
  const [view, setView] = useState("plans");
  const [sub, setSub] = useState(GUIDES[0].id);
  useEffect(() => {
    if (payload?.view && VIEWS.some((v) => v.id === payload.view)) setView(payload.view);
    if (payload?.guide) { setView("guide"); setSub(payload.guide); }
  }, [payload]);

  const age = useMemo(() => daysSince(UPDATED), []);
  const stale = age > 30;

  return (
    <div className="ai">
      <aside className="ai-side">
        <div className="ai-brand">
          <span className="ai-orbit" aria-hidden><i /></span>
          <div>
            <div className="ai-brand-name">AI</div>
            <div className="ai-brand-sub">요금제 · 모델 · 활용법</div>
          </div>
        </div>
        <nav className="ai-nav">
          {VIEWS.map((v) => (
            <button key={v.id} className={view === v.id ? "on" : ""} onClick={() => setView(v.id)}>
              <Icon name={v.icon} size={15} stroke={1.8} />
              <span>{v.name}</span>
            </button>
          ))}
        </nav>
        <div className={"ai-fresh" + (stale ? " stale" : "")}>
          <div className="ai-fresh-row"><span className="ai-fresh-dot" />{stale ? `확인한 지 ${age}일 지났어요` : age === 0 ? "오늘 확인한 정보" : `${age}일 전 확인`}</div>
          <div className="ai-fresh-sub">마지막 확인 {fmtDate(UPDATED)}<br />각 표 아래 출처 링크에서 지금 값을 볼 수 있어요.</div>
        </div>
      </aside>
      <main className="ai-main">
        {view === "plans" && <Plans />}
        {view === "api" && <Api />}
        {view === "guide" && <Guide sub={sub} setSub={setSub} />}
        {view === "news" && <News />}
      </main>
    </div>
  );
}
