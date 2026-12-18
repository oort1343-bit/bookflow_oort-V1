// 📚 앱 목록
// 여기 적힌 순서대로 아래 툴바와 "앱스" 화면에 나와요.
// 새 앱을 만들었으면: 1) 아래에 import 한 줄 추가  2) 목록에 이름 추가  → 끝!
// 자세한 방법은 이 폴더의 README.md 를 보세요.
import bookflow from "./bookflow/index.jsx";
import memo from "./memo/index.jsx";
import checklist from "./checklist/index.jsx";
import code from "./code/index.jsx";
import gallery from "./gallery/index.jsx";
import capture from "./capture/index.jsx";
import settings from "./settings/index.jsx";

// 📅 예약 관리(BookFlow v4)를 맨 앞(첫 번째 자리)에 둬요.
// 예전 v1 예약 관리(Google Drive 연동)는 src/apps/reservations 폴더에 그대로 남아 있어요.
// 다시 쓰려면: import reservations from "./reservations/index.jsx"; 를 추가하고 아래 목록에 넣으면 돼요.
export default [bookflow, memo, checklist, code, gallery, capture, settings];
