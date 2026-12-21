import WebApp from "../../shared/WebApp.jsx";

// 📸 인스타그램
// Oort 창 안에 진짜 인스타그램 웹사이트를 띄워요. 로그인은 "persist:instagram" 에 따로 기억돼요.
// 화면 틀은 src/shared/WebApp.jsx, 아이콘 그림은 src/shared/appArt.jsx 의 instagram.

const app = {
  id: "instagram",
  name: "인스타그램",
  icon: "camera",
  color: ["#f58529", "#dd2a7b"],
  dock: true,
  keepAlive: true, // 다른 앱을 열어도 뒤에서 켜 둬요 (DM, 스크롤 위치 유지)
};

function InstagramApp() {
  return <WebApp app={app} url="https://www.instagram.com/" partition="persist:instagram" />;
}

export default { ...app, Component: InstagramApp };
