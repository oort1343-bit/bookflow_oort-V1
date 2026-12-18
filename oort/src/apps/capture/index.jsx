// 📷 캡쳐
// 화면이 따로 없고, 누르면 바로 캡쳐가 시작돼요. (run 이 있으면 "누르면 실행" 앱이에요)
// 캡쳐 화면 자체는 src/Capture.jsx, 찍은 그림은 갤러리 앱(src/apps/gallery)에 모여요.

export default {
  id: "capture",
  name: "캡쳐",
  icon: "camera",
  color: ["#0284c7", "#0369a1"],
  dock: true,
  run: () => window.electronAPI?.startCapture(),
};
