import { useSyncExternalStore } from "react";

// 🌙 라이트 / 다크 모드
// 고른 모드는 localStorage "theme" 에 기억돼요. 실제 색은 src/theme.css 에 있어요.

const KEY = "theme";
let theme = localStorage.getItem(KEY) === "dark" ? "dark" : "light";
const listeners = new Set();

function apply() {
  document.documentElement.dataset.theme = theme;
}
apply();

export function setTheme(next) {
  theme = next === "dark" ? "dark" : "light";
  localStorage.setItem(KEY, theme);
  apply();
  listeners.forEach((fn) => fn());
}

function subscribe(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

// 화면에서 쓰기: const theme = useTheme();  →  "light" 또는 "dark"
export function useTheme() {
  return useSyncExternalStore(subscribe, () => theme);
}
