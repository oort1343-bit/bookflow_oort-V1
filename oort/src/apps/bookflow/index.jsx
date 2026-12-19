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
//   Shell.jsx        : 왼쪽 메뉴 + 만료 안내 + 잠금 화면 + 예약 링크·QR
//   Today.jsx        : ① 예약 (날짜별 목록, 달력, 상태 바꾸기, 새 예약 등록, 알림톡 기록)
//   Leads.jsx        : ② AI 상담 (대화 목록 + 말풍선 + 원장님 답장)
//   StoreSettings.jsx: ③ 매장 설정 (큰 버튼 4개: 영업시간·쉬는 날, 시술·가격, 매장 정보, 오늘 휴무)
//   Billing.jsx      : ④ 구독·결제 (카드 모의결제, 계좌이체, 결제 내역)
//   Account.jsx      : 결제 취소 · 환불 요청 · 서비스 탈퇴 (구독·결제 화면 아래)
//   NotiLog.jsx      : 알림톡 발송 기록 (예약 화면 아래)
//   Lab.jsx          : 챗봇 실험 (개발자용)
//   ui.jsx           : 화면들이 같이 쓰는 버튼·묶음·줄 모양
//   bookflow.css     : 애니메이션
//   easy/            : 쉬운 모드 화면 (위 ①~④ 를 설명 많고 펼쳐진 모양으로. 데이터는 같아요)
//   bot/             : 상담 봇 (BookFlow v5 웹사이트의 봇 코드를 옮긴 것)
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
