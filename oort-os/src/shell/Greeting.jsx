import { useState, useEffect } from "react";

// 👋 홈 화면 가운데에 둥둥 떠 있는 인사말
// 아래 목록에 문장을 추가하거나 바꾸면 돼요. 몇 초마다 다음 문장으로 바뀌어요.
const MESSAGES = [
  "어서오세요.",
  "오늘도 반가워요.",
  "무엇을 기록해 볼까요?",
  "잠깐 숨 돌리고 가요.",
  "좋은 생각이 떠오르면 메모해 두세요.",
];
const CHANGE_EVERY = 5; // 몇 초마다 바뀔지

// 시간에 맞는 첫인사
function timeGreeting() {
  const h = new Date().getHours();
  if (h < 6) return "늦은 밤이에요.";
  if (h < 12) return "좋은 아침이에요.";
  if (h < 18) return "좋은 오후예요.";
  return "좋은 저녁이에요.";
}

export default function Greeting() {
  const [list] = useState(() => [MESSAGES[0], timeGreeting(), ...MESSAGES.slice(1)]);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    const timer = setInterval(() => setIndex((i) => (i + 1) % list.length), CHANGE_EVERY * 1000);
    return () => clearInterval(timer);
  }, [list.length]);

  return (
    <div style={s.wrap} aria-live="polite">
      <div className="bob">
        <p key={index} className="greet-in" style={s.text}>{list[index]}</p>
      </div>
    </div>
  );
}

const s = {
  wrap: { position: "absolute", left: 0, right: 0, top: "38%", transform: "translateY(-50%)", display: "flex", justifyContent: "center", padding: "0 40px", pointerEvents: "none" },
  text: { margin: 0, textAlign: "center", fontSize: 46, fontWeight: 700, letterSpacing: -1.5, lineHeight: 1.25, color: "var(--text)", opacity: 0.85, fontFamily: "-apple-system, 'SF Pro Display', 'Inter', 'Pretendard', 'Malgun Gothic', sans-serif" },
};
