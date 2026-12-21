import { useEffect, useRef, useState } from "react";
import Icon from "./Icon.jsx";
import AppIcon from "./AppIcon.jsx";

// 🌐 웹사이트를 앱처럼 띄우는 화면 (인스타그램, 유튜브 뮤직)
// Oort 프로그램(일렉트론) 안에서는 <webview> 라는 작은 브라우저로 진짜 사이트를 띄워요.
//   - partition "persist:이름" : 로그인이 사이트마다 따로, 껐다 켜도 기억돼요
//   - 열 수 있는 사이트 목록은 electron/main.cjs 의 WEB_SITES 에 있어요
// 브라우저(npm run dev 주소)로 볼 때는 <webview> 가 없어서 안내만 보여줘요.
// 앱 정보에 keepAlive: true 를 적으면 다른 앱을 열어도 뒤에서 계속 켜져 있어요 (음악이 안 끊겨요).
// bounceFrom: 사이트가 다른 주소(예: 유튜브 뮤직 → 유튜브 첫 화면)로 보내 버리면 원래 주소로 되돌릴 주소 목록
export default function WebApp({ app, url, partition, bounceFrom = [] }) {
  const ref = useRef(null);
  const [nav, setNav] = useState({ back: false, fwd: false, loading: true, title: "" });
  const inElectron = !!window.electronAPI;

  useEffect(() => {
    const wv = ref.current;
    if (!wv) return;
    const update = () =>
      setNav((n) => ({ ...n, back: wv.canGoBack(), fwd: wv.canGoForward() }));
    const onStart = () => setNav((n) => ({ ...n, loading: true }));
    const onStop = () => {
      setNav((n) => ({ ...n, loading: false }));
      update();
    };
    const onTitle = (e) => setNav((n) => ({ ...n, title: e.title }));
    let bounces = 0;
    const onNavigate = (e) => {
      update();
      try {
        const u = new URL(e.url);
        if (bounces < 3 && bounceFrom.includes(u.host) && (u.pathname === "/" || u.pathname === "")) {
          bounces += 1;
          wv.loadURL(url);
        }
      } catch {
        /* 주소가 이상하면 그냥 둬요 */
      }
    };
    wv.addEventListener("did-start-loading", onStart);
    wv.addEventListener("did-stop-loading", onStop);
    wv.addEventListener("did-navigate", onNavigate);
    wv.addEventListener("did-navigate-in-page", update);
    wv.addEventListener("page-title-updated", onTitle);
    return () => {
      wv.removeEventListener("did-start-loading", onStart);
      wv.removeEventListener("did-stop-loading", onStop);
      wv.removeEventListener("did-navigate", onNavigate);
      wv.removeEventListener("did-navigate-in-page", update);
      wv.removeEventListener("page-title-updated", onTitle);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  if (!inElectron) {
    return (
      <div style={s.fallback}>
        <AppIcon app={app} size={88} />
        <h2 style={s.fbTitle}>{app.name}</h2>
        <p style={s.fbText}>Oort 프로그램(npm run electron)으로 열면 이 창 안에 {app.name}이 바로 떠요.</p>
        <a className="ui-btn" href={url} target="_blank" rel="noreferrer">새 탭에서 열기</a>
      </div>
    );
  }

  const wv = () => ref.current;
  return (
    <div style={s.page}>
      <div style={s.bar}>
        <button className="ui-icon-btn" onClick={() => wv()?.goBack()} disabled={!nav.back} aria-label="뒤로" style={{ opacity: nav.back ? 1 : 0.35 }}>
          <Icon name="back" size={17} />
        </button>
        <button className="ui-icon-btn" onClick={() => wv()?.goForward()} disabled={!nav.fwd} aria-label="앞으로" style={{ opacity: nav.fwd ? 1 : 0.35 }}>
          <Icon name="next" size={17} />
        </button>
        <button className="ui-icon-btn" onClick={() => (nav.loading ? wv()?.stop() : wv()?.reload())} aria-label={nav.loading ? "멈추기" : "새로고침"}>
          <Icon name={nav.loading ? "close" : "clockBack"} size={16} />
        </button>
        <span style={s.title}>{nav.title || app.name}</span>
        <button className="ui-icon-btn" onClick={() => wv()?.loadURL(url)} aria-label="처음 화면" title="처음 화면">
          <Icon name="home" size={16} />
        </button>
      </div>
      <div style={s.loadLine}>{nav.loading && <span className="web-loading" />}</div>
      <webview ref={ref} src={url} partition={partition} allowpopups="true" style={s.view} />
    </div>
  );
}

const s = {
  page: { flex: 1, minHeight: 0, display: "flex", flexDirection: "column", background: "var(--win)" },
  bar: { flex: "none", height: 36, display: "flex", alignItems: "center", gap: 2, padding: "0 8px", borderBottom: "0.5px solid var(--line)" },
  title: { flex: 1, minWidth: 0, textAlign: "center", fontSize: 12.5, color: "var(--sub)", overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" },
  loadLine: { position: "relative", flex: "none", height: 2, overflow: "hidden" },
  view: { flex: 1, minHeight: 0, width: "100%", border: "none", background: "#fff" },
  fallback: { flex: 1, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, padding: 32, textAlign: "center", background: "var(--group)" },
  fbTitle: { margin: "8px 0 0", fontSize: 22, fontWeight: 700, letterSpacing: "-0.02em" },
  fbText: { margin: "0 0 8px", maxWidth: 340, fontSize: 13.5, lineHeight: 1.55, color: "var(--sub)" },
};
