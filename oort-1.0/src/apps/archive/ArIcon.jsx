// 🗂 아카이브 전용 아이콘
// OS 공통 아이콘(src/shared/Icon.jsx)이 바뀌어도 아카이브 모양은 그대로 있게 따로 둬요.
// 쓰는 법: <Icon name="map" size={16} />
const PATHS = {
  archive: "M3 4h18v4H3z M5 8v12h14V8 M10 12h4",
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  chevron: "M9 6l6 6-6 6",
  close: "M6 6l12 12 M18 6L6 18",
  edit: "M4 20h4L19 9l-4-4L4 16z M13 7l4 4",
  external: "M14 4h6v6 M20 4l-9 9 M18 14v6H4V6h6",
  folder: "M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v9.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 18.5z",
  grid: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z",
  list: "M9 6h11 M9 12h11 M9 18h11 M4.5 6h.01 M4.5 12h.01 M4.5 18h.01",
  plus: "M12 5v14 M5 12h14",
  minus: "M5 12h14",
  search: "M11 18a7 7 0 1 0 0-14a7 7 0 0 0 0 14z M20 20l-4-4",
  sparkle: "M12 3l1.8 5.4L19 10l-5.2 1.6L12 17l-1.8-5.4L5 10l5.2-1.6z M19 16l.7 2 2 .7-2 .7-.7 2-.7-2-2-.7 2-.7z",
  star: "M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z",
  trash: "M5 7h14 M9 7V4h6v3 M7 7l1 13h8l1-13 M10 11v6 M14 11v6",
  upload: "M12 16V4 M7 9l5-5 5 5 M4 16v4h16v-4",
  clockBack: "M4 12a8 8 0 1 0 2.3-5.6 M4 4v4h4 M12 8v4l3 2",
  pdf: "M6 3h8l5 5v13H6z M14 3v5h5 M9 14h1.5a1.5 1.5 0 0 0 0-3H9v6 M14 11v6",
  image: "M4 5h16v14H4z M4 16l5-5 4 4 2.5-2.5L20 17 M15.5 10a1 1 0 1 0 0-2a1 1 0 0 0 0 2z",
  notebook: "M6 3h12a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H6z M9 3v18 M12 8h4 M12 12h4",
  note: "M7 3h7l5 5v13H7z M14 3v5h5 M10 13h6 M10 17h6",
  page: "M6 3h9l4 4v14H6z M15 3v4h4 M9 11h7 M9 14.5h7 M9 18h4",
  tree: "M5 4v16 M5 8h5 M5 14h5 M5 20h5 M13 6h6v4h-6z M13 12h6v4h-6z M13 18h6v4h-6z",
  map: "M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2z M9 4v14 M15 6v14",
  link: "M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1 M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1",
  target: "M12 21a9 9 0 1 0 0-18a9 9 0 0 0 0 18z M12 16a4 4 0 1 0 0-8a4 4 0 0 0 0 8z M12 12h.01",
  fit: "M4 9V4h5 M20 9V4h-5 M4 15v5h5 M20 15v5h-5",
  more: "M6 12h.01 M12 12h.01 M18 12h.01",
  arrowRight: "M5 12h14 M13 6l6 6-6 6",
  check: "M5 12.5l4.5 4.5L19 7.5",
  palette: "M12 3a9 9 0 1 0 0 18c1.4 0 2-1 1.6-2.1-.5-1.3.4-2.4 1.8-2.4H18a3 3 0 0 0 3-3C21 7 17 3 12 3z M7.5 11.5h.01 M9.5 7.5h.01 M14.5 7.5h.01 M17 11h.01",
  tidy: "M4 5h16 M4 10h11 M4 15h16 M4 20h8 M18 18l2 2 2-2 M20 13v7",
  pin: "M9 3h6l-1 6 3 3H7l3-3z M12 12v9",
  sticky: "M5 4h14v10l-6 6H5z M13 20v-6h6",
  hand: "M8 12V5.5a1.5 1.5 0 0 1 3 0V11 M11 10V4.5a1.5 1.5 0 0 1 3 0V11 M14 10.5V6a1.5 1.5 0 0 1 3 0v8a7 7 0 0 1-7 7h-.5A6.5 6.5 0 0 1 4 15.8L3 13a1.5 1.5 0 0 1 2.6-1.4L8 14",
};

export default function Icon({ name, size = 20, stroke = 1.8 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth={stroke}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ flex: "none", display: "block" }}>
      <path d={PATHS[name] || PATHS.note} />
    </svg>
  );
}
