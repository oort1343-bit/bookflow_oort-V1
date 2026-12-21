import Icon from "./Icon.jsx";

// 🍎 앱 아이콘 (애플 아이콘처럼: 둥근 사각형, 위가 밝은 그라데이션, 윗부분 광택, 얇은 테두리)
// 쓰는 법: <AppIcon app={앱정보} size={52} />
//   앱 정보의 color: [위쪽 색, 아래쪽 색]
//   tile: "light" 이면 하얀 바탕에 색 있는 그림 (애플 메모, 미리알림 느낌)
// 모양과 광택은 src/shell/shell.css 의 .app-icon 에 있어요.
export default function AppIcon({ app, size = 52 }) {
  const light = app.tile === "light";
  return (
    <span
      className={`app-icon${light ? " app-icon-light" : ""}`}
      style={{ width: size, height: size, "--c1": app.color[0], "--c2": app.color[1] }}
    >
      <Icon name={app.icon} size={Math.round(size * 0.52)} stroke={light ? 2.1 : 1.9} />
    </span>
  );
}
