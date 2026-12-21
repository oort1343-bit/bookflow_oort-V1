// 🖼 아이콘 모음
// 쓰는 법: <Icon name="camera" size={20} />
// 새 아이콘이 필요하면 아래 목록에 이름과 선 모양(SVG path)을 추가하면 돼요.
const PATHS = {
  note: "M7 3h7l5 5v13H7z M14 3v5h5 M10 13h6 M10 17h6",
  check: "M5 4h14a1 1 0 0 1 1 1v14a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z M8.5 12.5l2.5 2.5 4.5-5",
  code: "M8 8l-5 4 5 4 M16 8l5 4-5 4 M14 5l-4 14",
  camera: "M4 8h3l2-3h6l2 3h3v11H4z M12 17a3.5 3.5 0 1 0 0-7a3.5 3.5 0 0 0 0 7z",
  image: "M4 5h16v14H4z M4 16l5-5 4 4 2.5-2.5L20 17 M15.5 10a1 1 0 1 0 0-2a1 1 0 0 0 0 2z",
  pin: "M9 4h6l-1 6 3 3H7l3-3z M12 13v7",
  search: "M11 18a7 7 0 1 0 0-14a7 7 0 0 0 0 14z M20 20l-4-4",
  trash: "M5 7h14 M9 7V4h6v3 M7 7l1 13h8l1-13 M10 11v6 M14 11v6",
  sliders: "M4 7h10 M18 7h2 M4 17h2 M10 17h10 M16 5v4 M8 15v4",
  grid: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z",
  sun: "M12 16a4 4 0 1 0 0-8a4 4 0 0 0 0 8z M12 2v2 M12 20v2 M2 12h2 M20 12h2 M5 5l1.5 1.5 M17.5 17.5L19 19 M5 19l1.5-1.5 M17.5 6.5L19 5",
  moon: "M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z",
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  copy: "M9 9h11v11H9z M5 15V4h11",
  plus: "M12 5v14 M5 12h14",
  minus: "M5 12h14",
  square: "M6 6h12v12H6z",
  close: "M6 6l12 12 M18 6L6 18",
  calendar: "M4 6h16v14H4z M4 10h16 M8 3v4 M16 3v4 M8 14h2 M14 14h2 M8 17h2",
  chat: "M4 5h16v11H9l-5 4z M8 9h8 M8 12h5",
  card: "M3 6h18v12H3z M3 10h18 M7 15h3",
  store: "M4 10l1.5-5h13L20 10 M4 10v10h16V10 M4 10h16 M9 20v-6h6v6",
  bell: "M6 16V11a6 6 0 0 1 12 0v5l2 2H4z M10 20a2 2 0 0 0 4 0",
  logout: "M10 4H5v16h5 M14 8l4 4-4 4 M18 12H9",
  phone: "M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a1 1 0 0 1-1 1A15 15 0 0 1 4 5a1 1 0 0 1 1-1z",
  lock: "M6 11h12v9H6z M9 11V8a3 3 0 0 1 6 0v3",
  alert: "M12 4l9 16H3z M12 10v4 M12 17v.5",
  clock: "M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18z M12 7v5l3 2",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  user: "M12 12a4 4 0 1 0 0-8a4 4 0 0 0 0 8z M5 20a7 7 0 0 1 14 0",
  edit: "M4 20h4L19 9l-4-4L4 16z M13 7l4 4",
  swap: "M7 4L3 8l4 4 M3 8h14 M17 12l4 4-4 4 M21 16H7",
  done: "M5 12.5l4.5 4.5L19 7.5",
  folder: "M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z",
  tag: "M3 12V4h8l9 9-8 8z M7.5 8.5a1 1 0 1 0 0-.01",
  upload: "M12 16V4 M7 9l5-5 5 5 M4 16v4h16v-4",
  archive: "M3 4h18v4H3z M5 8v12h14V8 M10 12h4",
  pdf: "M6 3h8l5 5v13H6z M14 3v5h5 M9 14h1.5a1.5 1.5 0 0 0 0-3H9v6 M14 11v6",
  notebook: "M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6z M9 3v18 M12 8h4 M12 12h4",
  external: "M14 4h6v6 M20 4l-9 9 M18 14v6H4V6h6",
  clockBack: "M4 12a8 8 0 1 0 2.3-5.6 M4 4v4h4 M12 8v4l3 2",
  star: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z",
  list: "M9 6h11 M9 12h11 M9 18h11 M4.5 6h.01 M4.5 12h.01 M4.5 18h.01",
  sparkle: "M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6z M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z",
};

export default function Icon({ name, size = 20, stroke = 1.8 }) {
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={stroke}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      style={{ flex: "none", display: "block" }}
    >
      <path d={PATHS[name] || PATHS.note} />
    </svg>
  );
}
