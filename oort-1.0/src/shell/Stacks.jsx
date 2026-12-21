import { useMemos } from "../shared/store.js";
import { useArchive } from "../apps/archive/store.js";
import { Thumb } from "../apps/archive/parts.jsx";
import { capUrl } from "../copyImage.js";

// 🗂 스택: 바탕화면 오른쪽에 종류별로 쌓인 최근 것들 (macOS 스택처럼)
//   캡쳐(갤러리) · 메모 · 아카이브
// 마우스를 올리면 카드가 부채처럼 펼쳐지고, 누르면 그 앱이 열려요. 카드 하나를 누르면 그것을 바로 열어요.
// 데이터는 각 앱의 저장소를 읽기만 해요.

export default function Stacks({ dim, openApp }) {
  const memos = useMemos();
  const { items } = useArchive();
  const images = memos.filter((m) => m.type === "image").sort((a, b) => b.id - a.id);
  const notes = memos.filter((m) => m.type === "note").sort((a, b) => b.updatedAt - a.updatedAt);
  const archive = [...items].sort((a, b) => b.addedAt - a.addedAt);

  const stacks = [
    {
      id: "gallery",
      name: "캡쳐",
      count: images.length,
      cards: images.slice(0, 3).map((m) => ({ key: m.id, open: { openId: m.id }, body: <img src={capUrl(m.file)} alt="" draggable={false} /> })),
    },
    {
      id: "memo",
      name: "메모",
      count: notes.length,
      cards: notes.slice(0, 3).map((m) => ({ key: m.id, body: <span className="stack-note">{m.text.split("\n")[0] || "새 메모"}</span> })),
    },
    {
      id: "archive",
      name: "아카이브",
      count: archive.length,
      cards: archive.slice(0, 3).map((m) => ({ key: m.id, open: { openId: m.id }, body: <span className="stack-thumb"><Thumb item={m} /></span> })),
    },
  ].filter((st) => st.count > 0);

  if (!stacks.length) return null;
  return (
    <div className={`stacks${dim ? " dim" : ""}`} aria-hidden={dim}>
      {stacks.map((st) => (
        <div key={st.id} className="stack">
          <div className="stack-pile">
            {st.cards
              .slice()
              .reverse()
              .map((c, i, arr) => (
                <button
                  key={c.key}
                  className="stack-card"
                  style={{ "--i": arr.length - 1 - i }}
                  onClick={() => openApp(st.id, c.open)}
                  aria-label={`${st.name} 열기`}
                  tabIndex={i === arr.length - 1 ? 0 : -1}
                >
                  {c.body}
                </button>
              ))}
          </div>
          <span className="stack-name">{st.name}</span>
          <span className="stack-count">{st.count}개</span>
        </div>
      ))}
    </div>
  );
}
