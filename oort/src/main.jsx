import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./theme.css";
import App from "./App.jsx";
import Sticky from "./Sticky.jsx";
import Capture from "./Capture.jsx";

// 주소를 보고 어떤 화면을 띄울지 정하기
// ?sticky=번호 → 포스트잇, ?capture=1 → 캡쳐 화면, 없으면 → 메모장
const params = new URLSearchParams(window.location.search);
const stickyId = params.get("sticky");
const isCapture = params.has("capture");

createRoot(document.getElementById("root")).render(
  <StrictMode>
    {isCapture ? <Capture /> : stickyId ? <Sticky id={stickyId} /> : <App />}
  </StrictMode>
);
