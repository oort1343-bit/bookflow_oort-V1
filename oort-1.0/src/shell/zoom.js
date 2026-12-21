// 🔍 화면 확대 / 축소
//   Ctrl + 마우스 휠     : 부드럽게 확대·축소
//   Ctrl + =  /  Ctrl + - : 한 단계씩
//   Ctrl + 0              : 원래 크기(100%)
// 고른 크기는 localStorage "zoom" 에 기억돼요.
// Electron 에서는 화면 전체를 진짜로 확대하고(preload 의 setZoom), 브라우저에서는 CSS zoom 을 써요.
//
// 앱 안에서 Ctrl + 휠을 따로 쓰고 싶으면 (예: 지도 확대) 둘 중 하나만 하면 돼요.
//   1) 그 영역 태그에 data-own-zoom 속성 붙이기:  <div data-own-zoom> ... </div>
//   2) addEventListener("wheel", fn, { passive: false }) 안에서 e.preventDefault() 부르기

const KEY = "zoom";
const MIN = 0.5;
const MAX = 2;
const STEPS = [0.5, 0.67, 0.75, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];

let zoom = clamp(parseFloat(localStorage.getItem(KEY)) || 1);
let hud = null;
let hudTimer = 0;

function clamp(z) {
  return Math.min(MAX, Math.max(MIN, z));
}

function apply() {
  if (window.electronAPI?.setZoom) {
    window.electronAPI.setZoom(zoom);
  } else {
    document.documentElement.style.zoom = zoom === 1 ? "" : String(zoom);
  }
}

function showHud() {
  if (!document.body) return;
  if (!hud) {
    hud = document.createElement("div");
    hud.className = "zoom-hud";
    hud.setAttribute("role", "status");
    const label = document.createElement("span");
    const reset = document.createElement("button");
    reset.type = "button";
    reset.textContent = "원래대로";
    reset.addEventListener("click", () => setZoom(1));
    hud.append(label, reset);
    document.body.append(hud);
  }
  hud.classList.remove("out");
  hud.firstChild.textContent = `${Math.round(zoom * 100)}%`;
  hud.lastChild.style.display = Math.abs(zoom - 1) < 0.005 ? "none" : "";
  // 확대되면 표시도 같이 커지니까 반대로 줄여서 늘 같은 크기로 보이게
  hud.style.zoom = String(1 / zoom);
  clearTimeout(hudTimer);
  hudTimer = setTimeout(() => {
    hud?.classList.add("out");
    hudTimer = setTimeout(() => {
      hud?.remove();
      hud = null;
    }, 260);
  }, 1300);
}

export function getZoom() {
  return zoom;
}

export function setZoom(next, { quiet = false } = {}) {
  const z = clamp(Math.round(next * 100) / 100);
  if (z === zoom && !quiet) return showHud();
  zoom = z;
  localStorage.setItem(KEY, String(zoom));
  apply();
  if (!quiet) showHud();
}

function stepZoom(dir) {
  const i = STEPS.findIndex((s) => s > zoom + 0.001);
  if (dir > 0) setZoom(i === -1 ? MAX : STEPS[i]);
  else {
    const lower = [...STEPS].reverse().find((s) => s < zoom - 0.001);
    setZoom(lower ?? MIN);
  }
}

let installed = false;
export function installZoom() {
  if (installed) return;
  installed = true;
  apply();

  // 휠: 앱이 먼저 처리했으면(preventDefault) 건드리지 않아요
  window.addEventListener(
    "wheel",
    (e) => {
      if (!e.ctrlKey) return;
      if (e.defaultPrevented) return;
      if (e.target instanceof Element && e.target.closest("[data-own-zoom]")) return;
      e.preventDefault();
      // 마우스 휠 한 칸(±100)에 약 10%, 터치패드 핀치는 더 잘게
      const dy = e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY;
      setZoom(zoom * Math.exp(-dy * 0.001));
    },
    { passive: false }
  );

  window.addEventListener("keydown", (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    if (e.key === "=" || e.key === "+" || e.code === "NumpadAdd") {
      e.preventDefault();
      stepZoom(1);
    } else if (e.key === "-" || e.code === "NumpadSubtract") {
      e.preventDefault();
      stepZoom(-1);
    } else if (e.key === "0" || e.code === "Numpad0") {
      e.preventDefault();
      setZoom(1);
    }
  });
}
