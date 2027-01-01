/** Line icons drawn in-house (no icon font or third-party CDN). Colour follows currentColor. */
const PATHS: Record<string, string> = {
  check: "M9 12l2 2 4-4M12 3a9 9 0 100 18 9 9 0 000-18z",
  chat: "M4 5h16v11H8l-4 4V5zM8 9h8M8 12h5",
  user: "M12 12a4 4 0 100-8 4 4 0 000 8zM4 21c0-4 4-6 8-6s8 2 8 6",
  source: "M6 3h9l5 5v13H6V3zM14 3v6h6M9 13h8M9 17h6",
  shield: "M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6l8-3zM9 12l2 2 4-4",
  lock: "M6 11h12v10H6V11zM8 11V8a4 4 0 118 0v3M12 15v2",
  globe: "M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  briefcase: "M4 8h16v11H4V8zM9 8V5h6v3M4 13h16",
  menu: "M4 7h16M4 12h16M4 17h16",
  pin: "M12 21s7-6.2 7-11.5A7 7 0 105 9.5C5 14.800 12 21 12 21zM12 12a2.500 2.500 0 100-5 2.500 2.500 0 000 5z",
  book: "M5 4h10a3 3 0 013 3v13H8a3 3 0 01-3-3V4zM5 17a3 3 0 013-3h10",
  news: "M4 5h13v14H6a2 2 0 01-2-2V5zM17 9h3v8a2 2 0 01-2 2M8 9h5M8 13h5",
  coins: "M12 4c4 0 7 1.300 7 3s-3 3-7 3-7-1.300-7-3 3-3 7-3zM5 7v5c0 1.700 3 3 7 3s7-1.300 7-3V7M5 12v5c0 1.700 3 3 7 3s7-1.300 7-3v-5",
  clock: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 2",
  home: "M4 11l8-7 8 7v9h-5v-6H9v6H4v-9z",
  family: "M8 11a3 3 0 100-6 3 3 0 000 6zM16.500 12a2.500 2.500 0 100-5 2.500 2.500 0 000 5zM2.500 20c0-3.500 2.500-5.500 5.500-5.500s5.500 2 5.500 5.500M15 15c3.500-.500 6.500 1.500 6.500 5",
  passport: "M6 3h12v18H6V3zM12 14a3.500 3.500 0 100-7 3.500 3.500 0 000 7zM9 17.500h6",
  refresh: "M20 11a8 8 0 00-14.500-3.500L4 9M4 4v5h5M4 13a8 8 0 0014.500 3.500L20 15M20 20v-5h-5",
  scales: "M12 4v16M7 20h10M5 7h14M5 7l-3 7h6L5 7zM19 7l-3 7h6l-3-7z",
  star: "M12 4l2.400 5 5.600.700-4.100 3.800 1.100 5.500-5-2.800L7 19l1.100-5.500L4 9.700 9.600 9 12 4z",
  help: "M12 3a9 9 0 100 18 9 9 0 000-18zM9.5 9.5a2.5 2.5 0 114 2c-1 .700-1.500 1.200-1.500 2.300M12 17v.100",
  info: "M12 3a9 9 0 100 18 9 9 0 000-18zM12 11v5M12 8v.100",
  alert: "M12 4l9 16H3L12 4zM12 10v4M12 17v.100",
  mail: "M4 6h16v12H4V6zM4 7l8 6 8-6",
  chart: "M4 20h16M7 16v-5M12 16V6M17 16v-8",
  external: "M14 4h6v6M20 4l-9 9M18 14v6H4V6h6",
  calendar: "M4 6h16v14H4V6zM4 10h16M8 3v5M16 3v5",
};
export function Icon({ name, className = "" }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
      <path d={PATHS[name] ?? PATHS.globe} />
    </svg>
  );
}
