import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./theme.css";
import App from "./App.jsx";
import Sticky from "./Sticky.jsx";
import Capture from "./Capture.jsx";
import { installZoom } from "./shell/zoom.js";
import "./shell/shell.css";
import "./themes/future/future.css"; // 🌌 미래 모드 (data-style="future" 일 때만 적용돼요)

// 주소를 보고 어떤 화면을 띄울지 정하기
// ?sticky=번호 → 포스트잇, ?capture=1 → 캡쳐 화면, 없으면 → 메모장
const params = new URLSearchParams(window.location.search);
const stickyId = params.get("sticky");
const isCapture = params.has("capture");

// Ctrl + 휠 / Ctrl + = - 0 으로 화면 확대·축소 (캡쳐 화면은 빼고)
if (!isCapture) installZoom();

createRoot(document.getElementById("root")).render(
  <StrictMode>
    {isCapture ? <Capture /> : stickyId ? <Sticky id={stickyId} /> : <App />}
  </StrictMode>
);
