import { useBookflow, currentStore } from "./data/db.js";
import Login from "./Login.jsx";
import StorePicker from "./StorePicker.jsx";
import Shell from "./Shell.jsx";

// 📅 예약 관리 앱 (BookFlow v4 를 Oort 앱으로 새로 만든 버전)
// 이 폴더(src/apps/bookflow) 안만 고치면 예약 관리 앱만 바뀌어요.
//
//   index.jsx        : 앱 정보 + 어느 화면을 보여줄지 (로그인 → 매장 고르기 → 본 화면)
//   Login.jsx        : 원장님 로그인
//   StorePicker.jsx  : 들어갈 매장 고르기
//   Shell.jsx        : 왼쪽 메뉴 + 만료 안내 + 잠금 화면
//   Today.jsx        : ① 예약 (날짜별 타임라인, 상태 바꾸기, 새 예약 등록)
//   Leads.jsx        : ② AI 상담
//   StoreSettings.jsx: ③ 매장 설정 (휴무, 시술·가격, 영업시간)
//   Billing.jsx      : ④ 구독·결제
//   ui.jsx           : 화면들이 같이 쓰는 버튼·카드 모양
//   data/            : 데이터와 규칙 (지금은 임시데이터. data/db.js 설명 참고)

function BookflowApp() {
  const state = useBookflow();
  if (!state.session.loggedIn) return <Login />;
  const store = currentStore(state);
  if (!store) return <StorePicker />;
  return <Shell key={store.id} store={store} />;
}

export default {
  id: "bookflow",
  name: "예약 관리",
  icon: "calendar",
  color: ["#2563eb", "#4f46e5"],
  dock: true,
  Component: BookflowApp,
};
