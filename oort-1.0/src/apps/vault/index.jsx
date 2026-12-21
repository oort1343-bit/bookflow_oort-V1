import VaultApp from "./Vault.jsx";

// 🔑 비밀번호 앱 (금고)
// 사이트마다 아이디·비밀번호·메모를 적어 두고, 마스터 비밀번호 하나로 꺼내 봐요.
// 이 폴더(src/apps/vault) 안만 고치면 비밀번호 앱만 바뀌어요.
//   Vault.jsx  : 화면 (만들기, 복구 코드, 잠금, 목록, 편집, 비밀번호 만들기, 설정)
//   crypto.js  : 암호화 (Web Crypto: PBKDF2 60만 번 + AES-256-GCM)
//   storage.js : 이 PC 의 localStorage "oort-vault" 에 암호화된 채로 저장
//   vault.css  : 디자인
// 일부러 AI·음성 명령(commands.js)은 만들지 않았어요. 비밀번호를 AI 가 꺼내 갈 수 없게요.
// 아이콘 그림은 src/shared/appArt.jsx 의 vault.

export default {
  id: "vault",
  name: "비밀번호",
  icon: "lock",
  color: ["#8e8e93", "#3a3a3c"],
  dock: true,
  Component: VaultApp,
};
