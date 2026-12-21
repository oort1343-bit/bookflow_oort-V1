# 앱 폴더 사용법

이 폴더 안의 폴더 하나가 앱 하나예요.

| 폴더 | 앱 | 하는 일 |
|---|---|---|
| `memo` | 메모 | 글 메모 |
| `checklist` | 체크리스트 | 할 일 목록 |
| `code` | 코드 | 코드 메모 |
| `gallery` | 갤러리 | 캡쳐한 그림 모아 보기 |
| `archive` | 아카이브 | 글 생각, PDF·그림·삼성노트 파일을 모아 폴더·태그·즐겨찾기로 분류하고 찾기 |
| `weather` | 날씨 | 도시별 지금 날씨, 시간별·10일 예보, 미세먼지·자외선·바람 (인터넷이 없으면 예시 날씨) |
| `vault` | 비밀번호 | 사이트별 아이디·비밀번호를 마스터 비밀번호로 잠가 보관 (이 PC 에만 암호화 저장, 복구 코드로 되찾기) |
| `ai` | AI | AI 요금제 비교, API 가격, 활용법, 바뀐 것들. 값은 `ai/data.js` 한 파일에서 고치고 확인 날짜·출처가 화면에 보여요 |
| `capture` | 캡쳐 | 누르면 바로 화면 캡쳐 시작 |
| `settings` | 설정 | 다크 모드 등 |

## 앱을 고치고 싶을 때

그 앱 폴더 안의 파일만 고치면 돼요. 다른 앱은 영향을 받지 않아요.
예: 갤러리 그림 크기를 바꾸고 싶다 → `gallery/Gallery.jsx` 만 고치기

## 새 앱을 만들고 싶을 때

1. 이 폴더에 새 폴더를 만들어요. 예: `timer`
2. 그 안에 `index.jsx` 를 만들고 아래처럼 써요.

```jsx
function TimerApp() {
  return <div style={{ padding: 28 }}>여기에 타이머 화면</div>;
}

export default {
  id: "timer",                    // 다른 앱과 겹치지 않는 영어 이름
  name: "타이머",                  // 화면에 보일 이름
  icon: "note",                   // 아이콘 이름 (src/shared/Icon.jsx 목록 참고)
  color: ["#7c3aed", "#6d28d9"],  // 아이콘 배경색 2개 (위쪽, 아래쪽)
  dock: true,                     // true 면 아래 툴바에도 보여요. false 면 앱스 화면에만
  Component: TimerApp,            // 앱 화면
};
```

3. `apps/index.js` 에 두 군데를 추가해요.

```js
import timer from "./timer/index.jsx";
export default [memo, checklist, code, gallery, capture, settings, timer];
```

## 앱이 같이 쓰는 것들 (src/shared)

- `store.js` : 메모 읽고 쓰기 (`useMemos`, `addMemo`, `updateMemo`, `deleteMemo`)
- `theme.js` : 라이트/다크 모드
- `Icon.jsx` : 작은 선 아이콘 (버튼, 목록에 쓰는 것)
- `AppIcon.jsx`, `appArt.jsx` : 독과 앱스 화면의 큰 앱 아이콘. `appArt.jsx` 에 앱 id 이름으로 그림을 넣으면 그 그림이 나오고, 없으면 `color` 두 색 + `icon` 으로 자동으로 만들어져요
- `ListLayout.jsx` : 왼쪽 목록 + 오른쪽 편집 화면 틀
- `commands.js` : 공통 명령. 앱이 할 수 있는 일을 이름 붙여 등록해 두면 버튼, 음성, AI 가 똑같이 불러요. 예는 `archive/commands.js`

색을 쓸 때는 `"#fff"` 같은 고정 색 대신 `"var(--text)"`, `"var(--win)"` 처럼 쓰면
다크 모드에서 자동으로 바뀌어요. 색 이름 목록은 `src/theme.css` 에 있어요.
글꼴은 `var(--font)`, 버튼 모양은 `className="ui-btn"` (파란 버튼은 `"ui-btn ui-btn-primary"`), 아이콘만 있는 버튼은 `"ui-icon-btn"` 을 쓰면 다른 앱과 같은 모양이 돼요.

화면 전체 확대·축소(Ctrl + 휠)는 `src/shell/zoom.js` 가 맡아요. 앱 안에서 Ctrl + 휠을 따로 쓰고 싶으면(예: 지도 확대)
그 영역 태그에 `data-own-zoom` 속성을 붙이면 돼요.

## 앱 바깥 (건드릴 일이 적은 곳)

- `src/App.jsx` : 창 틀, 아래 툴바, 앱스 화면
- `src/Sticky.jsx` : 포스트잇 창
- `src/Capture.jsx` : 캡쳐할 때 영역 고르는 화면
- `electron/main.cjs` : 창 만들기, 단축키, 파일 저장
