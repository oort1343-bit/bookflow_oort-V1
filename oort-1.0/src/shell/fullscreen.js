import { useSyncExternalStore } from "react";

// 🖥 오르트 전체 화면 (윈도우 아래 작업 표시줄까지 가리기)
// 켜고 끄기: F11, 설정 > 화면 > "전체 화면으로 쓰기". 고른 상태는 기억해서 다음에 켤 때도 그대로예요.
// 실제 창 바꾸기는 electron/main.cjs 의 "set-fullscreen" 이 해요. 브라우저로 볼 때는 브라우저 전체 화면을 써요.

const KEY = "oort.fullscreen";
let on = false; // 지금 전체 화면인지
const listeners = new Set();
const emit = () => listeners.forEach((fn) => fn());

const api = () => window.electronAPI;

function apply(next) {
  if (api()?.setFullScreen) api().setFullScreen(next);
  else if (next) document.documentElement.requestFullscreen?.().catch(() => {});
  else if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
}

export function setFullScreen(next) {
  localStorage.setItem(KEY, next ? "on" : "off");
  apply(next);
}
export const toggleFullScreen = () => setFullScreen(!on);

// 실제 창 상태가 바뀌면 (메뉴 막대의 최대화 버튼으로 빠져나온 경우 포함) 따라가기
function setOn(next) {
  if (on === next) return;
  on = next;
  if (!next) localStorage.setItem(KEY, "off");
  emit();
}
if (api()?.onFullScreen) api().onFullScreen(setOn);
else document.addEventListener("fullscreenchange", () => setOn(!!document.fullscreenElement));

// 켤 때: 지난번에 전체 화면이었으면 다시 전체 화면으로 (브라우저는 사용자 동작 없이 못 해서 일렉트론에서만)
if (localStorage.getItem(KEY) === "on" && api()?.setFullScreen) api().setFullScreen(true);

// 바뀔 때마다 불러 주기 (그만 듣기 함수를 돌려줘요)
export function onFullScreenChange(fn) {
  const cb = () => fn(on);
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useFullScreen() {
  return useSyncExternalStore(
    (fn) => {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    () => on
  );
}
