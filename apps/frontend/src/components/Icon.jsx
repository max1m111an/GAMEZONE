// Набор простых SVG-иконок, чтобы не тянуть отдельную библиотеку.
const PATHS = {
  chat: "M20 13v3a3 3 0 0 1-3 3H9l-5 3v-4a3 3 0 0 1-2-2.8V7a3 3 0 0 1 3-3h6M7 10h.01M11 10h.01M18 2l1.6 4.4L23 8l-3.4 1.6L18 14l-1.6-4.4L13 8l3.4-1.6z",
  expand: "M4 10V4h6M14 4h6v6M20 14v6h-6M10 20H4v-6",
  shrink: "M10 4v6H4M20 10h-6V4M14 20v-6h6M4 14h6v6",
  minimize: "M5 12h14",
  star: "M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z",
  bolt: "M13 2L4 14h7l-1 8 9-12h-7z",
  heart:
    "M12 20.5S3.5 15.3 3.5 9.2A4.7 4.7 0 0 1 12 6.4a4.7 4.7 0 0 1 8.5 2.8c0 6.1-8.5 11.3-8.5 11.3z",
  gamepad:
    "M6.5 8h11a4 4 0 0 1 3.9 4.9l-1 4.4a2.5 2.5 0 0 1-4.3 1.1L14 16h-4l-2.1 2.4a2.5 2.5 0 0 1-4.3-1.1l-1-4.4A4 4 0 0 1 6.5 8zM8 11v3M6.5 12.5h3M15.5 12h.01M17.5 13.5h.01",
  monitor: "M4 5h16v10H4zM8 19h8M12 15v4",
  vr: "M3 10a3 3 0 0 1 3-3h12a3 3 0 0 1 3 3v2a3 3 0 0 1-3 3h-3l-1.5-2h-3L9 15H6a3 3 0 0 1-3-3zM8 10.5h.01M16 10.5h.01",
  coffee: "M5 8h9v5a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4zM14 9h1.5a2 2 0 1 1 0 4H14M7 4h.01M10 3h.01M13 4h.01",
  moon: "M21 14.5A8.5 8.5 0 1 1 9.5 3a6.5 6.5 0 0 0 11.5 11.5z",
  trophy:
    "M8 4h8v5a4 4 0 0 1-8 0zM8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M9 20h6M10 17h4",
  users:
    "M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20a6.5 6.5 0 0 1 13 0M16 4.3a3.5 3.5 0 0 1 0 6.4M18 14.5a6.5 6.5 0 0 1 3.5 5.5",
  search: "M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM21 21l-4.6-4.6",
  copy: "M9 9h10v11H9zM5 15V4h10",
  eye: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z",
  eyeOff:
    "M3 3l18 18M10.6 5.1A9.8 9.8 0 0 1 12 5c6.4 0 10 7 10 7a17 17 0 0 1-3 3.8M6.6 6.6C3.8 8.4 2 12 2 12s3.6 7 10 7a9.6 9.6 0 0 0 5.4-1.6M9.9 9.9a3 3 0 0 0 4.2 4.2",
  chevron: "M6 9l6 6 6-6",
  arrowUp: "M12 19V5M5 12l7-7 7 7",
  arrowLeft: "M19 12H5M12 19l-7-7 7-7",
  arrowRight: "M5 12h14M12 5l7 7-7 7",
  check: "M4 12.5l5 5L20 6.5",
  close: "M6 6l12 12M18 6L6 18",
  info: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 16v-5M12 8h.01",
  trash: "M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3",
  clock: "M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM12 7v5l3 2",
};

function Icon({ name, size = 22, className = "", strokeWidth = 1.9, viewBox = "0 0 24 24" }) {
  return (
    <svg
      className={`icon ${className}`.trim()}
      width={size}
      height={size}
      viewBox={viewBox}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

export default Icon;
