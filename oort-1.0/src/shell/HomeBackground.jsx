import { useEffect } from "react";
import { useTheme } from "../shared/theme.js";
import { WALLPAPERS, useWallpaper, phaseOfHour, useMinute } from "./wallpapers.jsx";

// 🏠 홈 화면 배경
// 고른 배경화면(src/shell/wallpapers.jsx)을 그려요. 설정 앱이나 메뉴 막대의 제어 센터에서 바꿀 수 있어요.
//   "색 번짐" 은 예전처럼 색 덩어리 4개가 천천히 떠다녀요 (색: theme.css 의 --blob1~4)
//   나머지는 그림 배경이고, 라이트/다크 또는 지금 시각에 따라 새벽·낮·해질녘·밤이 바뀌어요.

// 지금 보여줄 때(phase) 정하기
export function usePhase() {
  const theme = useTheme();
  const wp = useWallpaper();
  const now = useMinute();
  return wp.time === "clock" ? phaseOfHour(now.getHours()) : theme === "dark" ? "night" : "day";
}

export default function HomeBackground() {
  const wp = useWallpaper();
  const phase = usePhase();
  const paper = WALLPAPERS.find((w) => w.id === wp.id) || WALLPAPERS[0];

  // 배경이 어두운 때(해질녘·밤)는 바탕화면 글자를 밝게 (shell.css 의 data-home-tone)
  const tone = paper.blobs ? "" : phase === "night" || phase === "dusk" ? "dark" : "light";
  useEffect(() => {
    if (tone) document.documentElement.dataset.homeTone = tone;
    else delete document.documentElement.dataset.homeTone;
  }, [tone]);

  if (paper.blobs) {
    return (
      <div className="home-bg">
        <div className="blob b1" />
        <div className="blob b2" />
        <div className="blob b3" />
        <div className="blob b4" />
      </div>
    );
  }
  return (
    <div className="home-bg home-paper" data-phase={phase}>
      <svg key={`${paper.id}-${phase}`} className="paper-in" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
        {paper.draw(phase, "bg")}
      </svg>
    </div>
  );
}
