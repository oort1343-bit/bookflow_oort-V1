import { useSyncExternalStore } from "react";

// 🌙 라이트 / 다크 모드 + 🎨 디자인 (오리진 / 미래)
// 두 가지를 따로 기억해요.
//   밝기: localStorage "theme"  → <html data-theme="light|dark">   색은 src/theme.css
//   디자인: localStorage "style" → <html data-style="origin|future"> 미래 모드는 src/themes/future/ 에만 있어요
// 미래 모드는 밤하늘 디자인이라 켜져 있는 동안은 항상 다크로 보여요.
// (고른 밝기는 그대로 기억해 두었다가, 미래 모드를 끄면 원래대로 돌아가요)

const KEY = "theme";
const STYLE_KEY = "style";
let theme = localStorage.getItem(KEY) === "dark" ? "dark" : "light";
let style = localStorage.getItem(STYLE_KEY) === "future" ? "future" : "origin";
const listeners = new Set();

const shown = () => (style === "future" ? "dark" : theme);

function apply() {
  const root = document.documentElement;
  root.dataset.theme = shown();
  root.dataset.style = style;
}
apply();

export function setTheme(next) {
  theme = next === "dark" ? "dark" : "light";
  localStorage.setItem(KEY, theme);
  apply();
  listeners.forEach((fn) => fn());
}

export function setStyle(next) {
  style = next === "future" ? "future" : "origin";
  localStorage.setItem(STYLE_KEY, style);
  // 디자인이 바뀌는 순간만 부드럽게 (src/themes/future/future.css 의 .style-switching)
  const root = document.documentElement;
  root.classList.add("style-switching");
  clearTimeout(setStyle.t);
  setStyle.t = setTimeout(() => root.classList.remove("style-switching"), 700);
  apply();
  listeners.forEach((fn) => fn());
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// 화면에서 쓰기: const theme = useTheme();  →  "light" 또는 "dark" (지금 화면에 보이는 밝기)
export function useTheme() {
  return useSyncExternalStore(subscribe, shown);
}

// 화면에서 쓰기: const style = useStyle();  →  "origin" 또는 "future"
export function useStyle() {
  return useSyncExternalStore(subscribe, () => style);
}
