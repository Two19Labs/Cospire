// The prototype v9 line icons, drawn inline: single stroke on a 24 grid.
//
// Kept inside the auth feature beside the shell that introduced them rather
// than in `src/shared/ui`, per operating manual §6.1: a human promotes shared
// primitives. A few dozen small glyphs do not justify an icon package either,
// and `package.json` is a human's call anyway.
//
// Plain SVG with no hooks, so it renders from Server and Client Components
// alike and needs no JavaScript in the browser. Size and stroke are set by the
// `svg.icon` rule in globals.css (1.25rem, 1.8 stroke), and the colour is the
// text colour of whatever it sits in.
//
// Ported from v9's `I` set. `grid`, `logout`, `question`, `queue` and
// `template` are older glyphs, kept because screens already use them.

const paths = {
  activity: <path d="M3 12h4l3 7 4-14 3 7h4" />,
  arrow: <path d="M4 12h15m-5-5 5 5-5 5" />,
  back: <path d="M21 12H3m7-7-7 7 7 7" />,
  book: <path d="M12 6c-2.5-1.7-5.5-2-9-1v14c3.5-1 6.5-.7 9 1 2.5-1.7 5.5-2 9-1V5c-3.5-1-6.5-.7-9 1Zm0 0v14" />,
  cal: (
    <>
      <rect height="15.5" rx="2.5" width="17" x="3.5" y="5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </>
  ),
  chart: <path d="M4 20V10M10 20V4M16 20v-7M22 20H2" />,
  check: <path d="m5 12 5 5 9-10" />,
  checklist: (
    <>
      <path d="M10 6h10M10 12h10M10 18h10" />
      <path d="m3.5 6 1.5 1.5L8 4.5M3.5 12l1.5 1.5L8 10.5M3.5 18l1.5 1.5L8 16.5" />
    </>
  ),
  clock: (
    <>
      <circle cx="12" cy="13" r="8" />
      <path d="M12 9v4l2.5 2.5M10 2h4" />
    </>
  ),
  compass: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m15.5 8.5-2 5-5 2 2-5Z" />
    </>
  ),
  copy: (
    <>
      <rect height="12" rx="2" width="12" x="8" y="8" />
      <path d="M16 8V4H4v12h4" />
    </>
  ),
  drag: <path d="M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01" />,
  edit: (
    <>
      <path d="M4 20h4L19 9l-4-4L4 16Z" />
      <path d="m13.5 6.5 4 4" />
    </>
  ),
  expand: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  eye: (
    <>
      <path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z" />
      <circle cx="12" cy="12" r="3" />
    </>
  ),
  file: (
    <>
      <path d="M5 3h10l4 4v14H5Z" />
      <path d="M9 12h6M9 16h4" />
    </>
  ),
  flag: <path d="M5 21V4h11l-2 4 2 4H5" />,
  grid: (
    <>
      <rect height="7" rx="1.5" width="7" x="3" y="3" />
      <rect height="7" rx="1.5" width="7" x="14" y="3" />
      <rect height="7" rx="1.5" width="7" x="3" y="14" />
      <rect height="7" rx="1.5" width="7" x="14" y="14" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.5 9a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .9-1 1.7M12 17h.01" />
    </>
  ),
  home: <path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z" />,
  inbox: (
    <>
      <path d="M3 13h5l1.5 3h5L16 13h5" />
      <path d="M5 5h14l2 8v6H3v-6Z" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3 9 5-9 5-9-5Z" />
      <path d="m3 13 9 5 9-5" />
    </>
  ),
  lock: (
    <>
      <rect height="10" rx="2" width="14" x="5" y="11" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  logout: <path d="M9 4H4v16h5m4-13 5 5-5 5M9 12h12" />,
  mic: (
    <>
      <rect height="11" rx="3" width="6" x="9" y="3" />
      <path d="M5 11a7 7 0 0 0 14 0M12 18v3" />
    </>
  ),
  minus: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M8 12h8" />
    </>
  ),
  pencil: (
    <>
      <path d="M15.5 4.5l4 4L8 20H4v-4L15.5 4.5Z" />
      <path d="m13 7 4 4" />
    </>
  ),
  play: <path d="M8 5v14l11-7Z" />,
  plus: <path d="M12 5v14M5 12h14" />,
  question: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9 9a3 3 0 1 1 5 2c-2 1-2 1-2 3m0 3v.1" />
    </>
  ),
  queue: <path d="M4 6h16M4 12h16M4 18h10" />,
  read: <path d="M4 5h16M4 10h16M4 15h10M4 20h7" />,
  report: (
    <>
      <path d="M6 3h12v18H6Z" />
      <path d="M9 8h6M9 12h6M9 16h3" />
    </>
  ),
  search: (
    <>
      <circle cx="11" cy="11" r="7" />
      <path d="m20 20-4-4" />
    </>
  ),
  sidebar: (
    <>
      <rect height="16" rx="2" width="18" x="3" y="4" />
      <path d="M9 4v16" />
    </>
  ),
  target: (
    <>
      <path d="M12 3a9 9 0 1 0 9 9" />
      <path d="M12 7a5 5 0 1 0 5 5" />
      <path d="M12 12h9" />
    </>
  ),
  template: (
    <>
      <rect height="18" rx="2" width="18" x="3" y="3" />
      <path d="M3 9h18M10 9v12" />
    </>
  ),
  test: (
    <>
      <rect height="17" rx="2" width="14" x="5" y="4" />
      <path d="M9 3h6v4H9Zm0 8h6m-6 4h4" />
    </>
  ),
  trash: <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />,
  upload: <path d="M12 16V4m-5 5 5-5 5 5M4 16v4h16v-4" />,
  users: (
    <>
      <circle cx="9" cy="8" r="3.5" />
      <path d="M3 20a6 6 0 0 1 12 0M16 4.5a3.5 3.5 0 0 1 0 7M18 14a5 5 0 0 1 3 6" />
    </>
  ),
  video: (
    <>
      <rect height="12" rx="2" width="13" x="3" y="6" />
      <path d="m16 10 5-3v10l-5-3" />
    </>
  ),
  x: <path d="M6 6l12 12M18 6 6 18" />,
  xc: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="m9 9 6 6M15 9l-6 6" />
    </>
  ),
} as const;

export type IconName = keyof typeof paths;

export function Icon({ name }: { name: IconName }) {
  return (
    <svg aria-hidden="true" className="icon" focusable="false" viewBox="0 0 24 24">
      {paths[name]}
    </svg>
  );
}
