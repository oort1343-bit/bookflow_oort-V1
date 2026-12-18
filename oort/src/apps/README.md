# 앱 폴더 사용법

이 폴더 안의 폴더 하나가 앱 하나예요.

| 폴더 | 앱 | 하는 일 |
|---|---|---|
| `bookflow` | 예약 관리 | BookFlow v4 원장님 화면 (예약 · AI 상담 · 매장 설정 · 구독·결제). 지금은 임시데이터 모드 |
| `reservations` | (꺼 둠) 예전 예약 관리 | v1 방식: BookFlow 예약 ↔ Google Drive 동기화. 앱 목록에서 빠져 있어요 |
| `memo` | 메모 | 글 메모 |
| `checklist` | 체크리스트 | 할 일 목록 |
| `code` | 코드 | 코드 메모 |
| `gallery` | 갤러리 | 캡쳐한 그림 모아 보기 |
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
- `Icon.jsx` : 아이콘
- `ListLayout.jsx` : 왼쪽 목록 + 오른쪽 편집 화면 틀

색을 쓸 때는 `"#fff"` 같은 고정 색 대신 `"var(--text)"`, `"var(--win)"` 처럼 쓰면
다크 모드에서 자동으로 바뀌어요. 색 이름 목록은 `src/theme.css` 에 있어요.

## 앱 바깥 (건드릴 일이 적은 곳)

- `src/App.jsx` : 창 틀, 아래 툴바, 앱스 화면
- `src/Sticky.jsx` : 포스트잇 창
- `src/Capture.jsx` : 캡쳐할 때 영역 고르는 화면
- `electron/main.cjs` : 창 만들기, 단축키, 파일 저장
