import WebApp from "../../shared/WebApp.jsx";

// 🎵 유튜브 뮤직
// Oort 창 안에 진짜 유튜브 뮤직 웹사이트를 띄워요. 로그인은 "persist:ytmusic" 에 따로 기억돼요.
// 화면 틀은 src/shared/WebApp.jsx, 아이콘 그림은 src/shared/appArt.jsx 의 ytmusic.

const app = {
  id: "ytmusic",
  name: "유튜브 뮤직",
  icon: "sparkle",
  color: ["#ff3b3b", "#d40000"],
  dock: true,
  keepAlive: true, // 창을 닫거나 다른 앱을 열어도 음악이 계속 나와요
};

function MusicApp() {
  return <WebApp app={app} url="https://music.youtube.com/" partition="persist:ytmusic" bounceFrom={["www.youtube.com", "youtube.com", "m.youtube.com"]} />;
}

export default { ...app, Component: MusicApp };
