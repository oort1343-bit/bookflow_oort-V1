import { useId } from "react";
import Icon from "./Icon.jsx";
import { ART } from "./appArt.jsx";
import { useTheme, useStyle } from "./theme.js";
import { FutureIcon } from "../themes/future/futureArt.jsx";

// 🍎 앱 아이콘 (애플 아이콘처럼: 둥근 사각형 안에 입체 그림 한 장 + 빛과 그림자)
// 쓰는 법: <AppIcon app={앱정보} size={52} />
//   1) src/shared/appArt.jsx 에 그 앱 id 의 그림이 있으면 그 그림을 써요. 다크 모드에서는 어두운 판으로 바뀌어요.
//      (다른 그림을 쓰고 싶으면 앱 정보에 art: "그림 이름" 을 적어요)
//   2) 없으면 앱 정보의 color: [위쪽 색, 아래쪽 색] 바탕에 icon 선 그림을 흰색으로 올려요.
// 모든 아이콘 위에 같은 빛(위쪽 반사, 아래쪽 그늘, 가장자리 하이라이트)을 한 겹 덮어서 입체감을 맞춰요.
// 바깥 그림자는 src/shell/shell.css 의 .app-icon 에 있어요.
export default function AppIcon({ app, size = 52 }) {
  const dark = useTheme() === "dark";
  const style = useStyle();
  const rawId = useId();
  const id = rawId.replace(/[^a-zA-Z0-9_-]/g, "");
  const u = (name) => `ai${id}-${name}`;
  // 미래 모드면 미래 아이콘으로 (그림은 src/themes/future/futureArt.jsx)
  if (style === "future") return <FutureIcon app={app} size={size} u={u} />;
  const draw = ART[app.art || app.id];
  const [c1, c2] = app.color || ["#8e8e93", "#636366"];

  return (
    <span className="app-icon" style={{ width: size, height: size, "--c1": c1, "--c2": c2 }}>
      {draw ? (
        <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" style={{ display: "block" }}>
          {draw(u, dark)}
        </svg>
      ) : (
        <span className="app-icon-plain">
          <Icon name={app.icon} size={Math.round(size * 0.54)} stroke={1.9} />
        </span>
      )}
      {/* 공통 빛 한 겹 */}
      <svg className="app-icon-light" viewBox="0 0 100 100" width={size} height={size} aria-hidden="true">
        <defs>
          <linearGradient id={u("lt")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity={dark ? 0.12 : 0.22} />
            <stop offset="0.45" stopColor="#fff" stopOpacity="0" />
            <stop offset="0.75" stopColor="#000" stopOpacity="0" />
            <stop offset="1" stopColor="#000" stopOpacity={dark ? 0.22 : 0.12} />
          </linearGradient>
          <linearGradient id={u("rim")} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#fff" stopOpacity={dark ? 0.35 : 0.6} />
            <stop offset="0.3" stopColor="#fff" stopOpacity="0.08" />
            <stop offset="1" stopColor="#000" stopOpacity="0.15" />
          </linearGradient>
        </defs>
        <rect width="100" height="100" fill={`url(#${u("lt")})`} />
        <rect x="0.6" y="0.6" width="98.8" height="98.8" rx="22" fill="none" stroke={`url(#${u("rim")})`} strokeWidth="1.2" />
      </svg>
    </span>
  );
}
