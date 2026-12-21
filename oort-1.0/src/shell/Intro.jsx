import SpaceArt from "./SpaceArt.jsx";

// 켤 때 인트로를 보여 줄지 (설정 앱의 스위치). 기본은 보여 주기.
const INTRO_KEY = "oort.showIntro";
export const getShowIntro = () => localStorage.getItem(INTRO_KEY) !== "off";
export const setShowIntro = (on) => localStorage.setItem(INTRO_KEY, on ? "on" : "off");

// ✨ 인트로 화면: 검은 우주 위에 "Oort." 글자, 조금 뒤에 "시작하기" 버튼
// 설정 앱의 "시작 화면으로" 버튼을 누르면 이 화면이 다시 나와요.
// 나중에 다른 버전의 시작 화면을 만들면 이 폴더(src/shell)에 파일을 추가하면 돼요.
export default function Intro({ onStart }) {
  return (
    <div style={s.page}>
      <SpaceArt />
      <h1 className="oort-in oort-word" style={s.word}>Oort.</h1>
      <button className="oort-late" style={s.start} onClick={onStart} autoFocus>
        시작하기
      </button>
    </div>
  );
}

const s = {
  page: { position: "absolute", inset: 0, overflow: "hidden", background: "#0b0b0c", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 56 },
  word: { position: "relative", margin: 0, fontSize: 124, letterSpacing: -5, lineHeight: 1, color: "#f5f3ee" },
  start: { position: "relative", padding: "14px 40px", border: "1px solid rgba(255,255,255,0.4)", borderRadius: 999, background: "transparent", color: "#f5f3ee", fontSize: 16, fontWeight: 500, letterSpacing: 1 },
};
