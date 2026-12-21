# Oort OS

앱을 끼워 쓰는 데스크톱 바탕이에요 (Electron + Vite + React).
예약 관리(BookFlow) 앱을 뺀 **오르트 본체만** 들어 있어서, 다른 프로젝트의 출발점으로 쓸 수 있어요.

## 들어 있는 것

- 시작 화면, 바탕화면, 아래 툴바(독), 앱스 화면, 창 틀
- 라이트 / 다크 모드 (애플 macOS 느낌의 색, Pretendard 글꼴)
- 화면 확대·축소: Ctrl + 마우스 휠, Ctrl + = / - / 0
- 기본 앱: 메모, 체크리스트, 코드, 갤러리, 아카이브, 캡쳐, 설정
- 공통 명령 (`src/shared/commands.js`): 버튼으로 하는 일을 음성·AI 도 똑같이 부를 수 있게. 개발자 도구에서 `oort.list()` 로 목록 보기
- 포스트잇 창, 화면 캡쳐 (단축키 Ctrl + Shift + Q)

## 실행하는 방법

터미널 두 개가 필요해요.

1. 처음 한 번만: `npm install`
2. 터미널 1: `npm run dev` (켜 둔 채로)
3. 터미널 2: `npm run electron`

브라우저로만 보려면 `npm run dev` 뒤에 나오는 주소를 열면 돼요.
exe 로 만들려면 `npm run dist` (윈도우에서).

## 내 앱을 넣는 방법

`src/apps/README.md` 를 보세요. 폴더 하나 만들고 `src/apps/index.js` 에 한 줄 추가하면 끝이에요.

## 다른 프로젝트에서 쓰려면

이 `oort-os` 폴더를 통째로 복사해서 새 이름으로 바꾸면 돼요.
이름을 바꿀 곳: `package.json` 의 `name`, `productName`, `appId` / `index.html` 의 `<title>` / `electron/main.cjs` 의 `APP_TITLE`.
