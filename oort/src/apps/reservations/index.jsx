import { useEffect } from "react";
import Reservations from "./Reservations.jsx";
import { loadConfig, sync, POLL_MS, hasBridge } from "./store.js";

// 📅 예약 관리 앱 (BookFlow 웹사이트 ↔ Google Drive 연동)
// 이 폴더(src/apps/reservations) 안만 고치면 예약 관리 앱만 바뀌어요.
//   index.jsx        : 앱 정보 + 15초 자동 동기화
//   Reservations.jsx : 날짜별 예약 타임라인, 상태 변경, 새 예약 등록, 구독 잠금 화면
//   SetupForm.jsx    : 매장 코드 / 드라이브 폴더 / 서비스 계정 설정 (설정 앱에서도 써요)
//   store.js         : 화면에서 쓰는 예약 데이터 (실제 드라이브 통신은 electron/bookflow.cjs)

// 예약 관리 화면이 닫혀 있어도 15초마다 드라이브와 동기화해요.
function Background() {
  useEffect(() => {
    if (!hasBridge()) return;
    loadConfig().then((c) => c?.configured && sync());
    const t = setInterval(() => sync(), POLL_MS);
    return () => clearInterval(t);
  }, []);
  return null;
}

export default {
  id: "reservations",
  name: "예약 관리",
  icon: "calendar",
  color: ["#2563eb", "#4f46e5"],
  dock: true,
  Component: Reservations,
  Background,
};
