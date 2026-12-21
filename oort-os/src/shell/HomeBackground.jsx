// 🏠 홈 화면 배경
// 지금은 색 덩어리 4개가 천천히 떠다니는 그라데이션이에요.
//   - 색: src/theme.css 의 --home-bg, --blob1 ~ --blob4
//   - 움직임: src/shell/shell.css 의 .b1 ~ .b4
// 나중에 사용자가 홈 화면을 고를 수 있게 하려면 이 파일만 바꾸면 돼요.
export default function HomeBackground() {
  return (
    <div className="home-bg">
      <div className="blob b1" />
      <div className="blob b2" />
      <div className="blob b3" />
      <div className="blob b4" />
    </div>
  );
}
