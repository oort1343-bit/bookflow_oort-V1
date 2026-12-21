import Archive from "./Archive.jsx";
import "./commands.js";

// 🗂 아카이브 앱
// 생각, PDF, 그림, 삼성노트 파일을 모아 두고 폴더와 태그로 분류하는 앱이에요.
// 이 폴더(src/apps/archive) 안만 고치면 아카이브만 바뀌어요.
//   Archive.jsx  : 사이드바 + 썸네일 격자 (메인 화면)
//   Detail.jsx   : 하나를 크게 보는 화면 + 정보 패널
//   parts.jsx    : 썸네일, 태그 색 같은 작은 조각
//   store.js     : 목록, 폴더, 태그 저장
//   storage.js   : 원본 파일과 썸네일을 저장하는 곳 (컴퓨터 폴더 / 브라우저)
//   thumbs.js    : PDF·그림 썸네일 만들기
//   commands.js  : AI·음성이 부를 수 있는 명령 목록
//   archive.css  : 디자인

export default {
  id: "archive",
  name: "아카이브",
  icon: "archive",
  color: ["#a78bfa", "#6e3ff5"],
  dock: true,
  Component: Archive,
};
