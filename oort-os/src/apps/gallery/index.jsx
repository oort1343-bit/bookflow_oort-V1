import { useEffect } from "react";
import { addMemo } from "../../shared/store.js";
import Gallery from "./Gallery.jsx";

// 🖼 갤러리 앱
// 캡쳐한 그림이 전부 여기 모여요. 이 폴더(src/apps/gallery) 안만 고치면 갤러리만 바뀌어요.
//   index.jsx   : 앱 정보 + 캡쳐가 저장될 때 받아오는 부분
//   Gallery.jsx : 날짜별 그림 목록 화면
//   Viewer.jsx  : 그림 하나를 크게 보는 화면

// 갤러리 화면이 열려 있지 않아도 항상 켜져 있는 부분.
// 캡쳐가 저장됐다는 알림을 받아서 갤러리에 넣어요.
function Background({ openApp }) {
  useEffect(() => {
    if (!window.electronAPI?.onCaptureSaved) return;
    return window.electronAPI.onCaptureSaved((cap) => {
      const m = addMemo({ type: "image", file: cap.file });
      if (cap.action === "pin") {
        window.electronAPI.openSticky(m.id, cap); // 찍은 자리에 그대로 붙이기
      } else {
        openApp("gallery", { openId: m.id }); // 갤러리를 열고 방금 찍은 그림 보여주기
      }
    });
  }, [openApp]);
  return null;
}

export default {
  id: "gallery",
  name: "갤러리",
  icon: "image",
  color: ["#db2777", "#be185d"],
  dock: true,
  Component: Gallery,
  Background,
};
