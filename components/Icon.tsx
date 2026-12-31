const PATHS = {
  download: "M12 4v11M7 11l5 5 5-5M5 20h14",
  file: "M7 3h7l5 5v13H7zM14 3v5h5M13 11v6M10.5 15l2.5 2.5 2.5-2.5",
  expand: "M14 5h5v5M19 5l-6 6M10 19H5v-5M5 19l6-6",
  close: "M6 6l12 12M18 6L6 18",
  search: "M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 1 0 0-13zM15.300 15.300L20 20",
  back: "M15 5l-7 7 7 7",
  next: "M9 5l7 7-7 7",
  check: "M5 12.5l4.5 4.5L19 7.5",
  eye: "M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12zM12 9.2a2.8 2.8 0 1 0 0 5.6 2.8 2.8 0 1 0 0-5.6z",
  eyeOff: "M4 4l16 16M9.5 6a9 9 0 0 1 2.5-.5C18 5.5 21.5 12 21.5 12a17 17 0 0 1-3 3.7M6 8a17 17 0 0 0-3.500 4S6 18.500 12 18.500a9 9 0 0 0 3.500-.7",
  arrow: "M5 12h14M13 6l6 6-6 6",
  play: "M8 5.500l11 6.500-11 6.500z",
  up: "M12 19V5M6 11l6-6 6 6",
  down: "M12 5v14M6 13l6 6 6-6",
  plus: "M12 5v14M5 12h14",
  minus: "M5 12h14",
  photo: "M4 4h16v16H4zM4 16l5-5 4 4 2-2 5 5M15.500 7.500a1.500 1.500 0 1 0 0 3 1.500 1.500 0 1 0 0-3z",
  redo: "M4 5v5h5M4.500 10a8 8 0 1 1-.5 4",
  person: "M12 4.500a3.800 3.800 0 1 0 0 7.600 3.800 3.800 0 1 0 0-7.600zM4.500 20c.9-3.700 3.700-5.500 7.500-5.500s6.600 1.800 7.500 5.500",
};
export default function Icon({ name, size = 20 }: { name: keyof typeof PATHS; size?: number }) {
  return (
    <svg className="icon" aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={PATHS[name]} /></svg>
  );
}
