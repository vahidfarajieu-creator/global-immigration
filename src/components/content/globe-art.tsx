/**
 * Hero artwork: a globe with gold flight routes from Tehran to the main destinations. Pure SVG, no images, so it
 * is sharp on phones and loads instantly on Iranian networks. Decorative: hidden from screen readers.
 */
const W = 520;
const C = W / 2;
const R = 200;
// Approximate positions on the globe face (x, y) for Tehran and destinations.
const TEHRAN = { x: 318, y: 214 };
const DEST = [
  { x: 118, y: 150, k: "CA" }, { x: 96, y: 220, k: "US" }, { x: 226, y: 150, k: "GB" }, { x: 252, y: 178, k: "DE" },
  { x: 406, y: 352, k: "AU" }, { x: 372, y: 250, k: "AE" }, { x: 440, y: 200, k: "JP" },
];

function arc(a: { x: number; y: number }, b: { x: number; y: number }) {
  const mx = (a.x + b.x) / 2;
  const my = (a.y + b.y) / 2 - Math.hypot(b.x - a.x, b.y - a.y) * 0.35;
  return `M${a.x} ${a.y} Q${mx.toFixed(1)} ${my.toFixed(1)} ${b.x} ${b.y}`;
}

export function GlobeArt({ className = "" }: { className?: string }) {
  const meridians = [-60, -30, 0, 30, 60].map((d) => Math.cos((d * Math.PI) / 180) * R);
  const parallels = [-60, -30, 0, 30, 60].map((d) => ({ y: C + Math.sin((d * Math.PI) / 180) * R, rx: Math.cos((d * Math.PI) / 180) * R }));
  return (
    <svg viewBox={`0 0 ${W} ${W}`} className={className} aria-hidden="true" focusable="false">
      <defs>
        <radialGradient id="gg" cx="38%" cy="32%" r="75%">
          <stop offset="0" stopColor="#2a62b3" />
          <stop offset="0.6" stopColor="#12407f" />
          <stop offset="1" stopColor="#0a2750" />
        </radialGradient>
        <radialGradient id="glow" cx="50%" cy="50%" r="50%">
          <stop offset="0.7" stopColor="#c6a45c" stopOpacity="0.18" />
          <stop offset="1" stopColor="#c6a45c" stopOpacity="0" />
        </radialGradient>
        <clipPath id="gc"><circle cx={C} cy={C} r={R} /></clipPath>
      </defs>
      <circle cx={C} cy={C} r={R + 48} fill="url(#glow)" />
      <circle cx={C} cy={C} r={R} fill="url(#gg)" />
      <g clipPath="url(#gc)" fill="none" stroke="#e3cd98" strokeOpacity="0.22" strokeWidth="1">
        {meridians.map((rx, i) => <ellipse key={`m${i}`} cx={C} cy={C} rx={Math.abs(rx)} ry={R} />)}
        {parallels.map((p, i) => <ellipse key={`p${i}`} cx={C} cy={p.y} rx={p.rx} ry={p.rx * 0.08} />)}
        {/* simplified continents */}
        <g fill="#e3cd98" fillOpacity="0.16" stroke="none">
          <path d="M70 120c30-30 90-40 120-20s10 50-20 70-40 60-60 70-60-20-60-50 0-50 20-70z" />
          <path d="M120 290c20-10 50 0 55 30s-10 70-30 90-40 0-40-30 0-80 15-90z" />
          <path d="M215 120c30-15 80-10 110 10s60 10 100 30 40 60 0 70-60-10-90 0-60 50-90 40-30-50-40-80 0-60 10-70z" />
          <path d="M250 230c25-5 50 10 55 40s-5 80-30 95-35-20-40-50-10-80 15-85z" />
          <path d="M370 320c25-10 60-5 70 15s-10 40-40 40-45-15-45-30 5-20 15-25z" />
        </g>
      </g>
      <circle cx={C} cy={C} r={R} fill="none" stroke="#c6a45c" strokeOpacity="0.55" strokeWidth="1.5" />
      <g fill="none" stroke="#c6a45c" strokeWidth="2" strokeLinecap="round">
        {DEST.map((d) => <path key={d.k} d={arc(TEHRAN, d)} className="route-dash" />)}
      </g>
      {DEST.map((d) => (
        <g key={`d${d.k}`}>
          <circle cx={d.x} cy={d.y} r="5" fill="#e3cd98" />
          <text x={d.x} y={d.y - 10} textAnchor="middle" fontSize="12" fontFamily="Inter, sans-serif" fill="#f4f6fa" fillOpacity="0.85">{d.k}</text>
        </g>
      ))}
      <circle cx={TEHRAN.x} cy={TEHRAN.y} r="14" fill="#c6a45c" fillOpacity="0.25" />
      <circle cx={TEHRAN.x} cy={TEHRAN.y} r="7" fill="#c6a45c" stroke="#fff" strokeWidth="2" />
      <ellipse cx={C} cy={C + R + 34} rx={R * 0.7} ry="10" fill="#000" fillOpacity="0.18" />
    </svg>
  );
}

/** Small brand mark for the header: a gold ring globe. */
export function BrandMark({ className = "" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" className={className} aria-hidden="true" focusable="false">
      <circle cx="16" cy="16" r="13" fill="none" stroke="#c6a45c" strokeWidth="2" />
      <ellipse cx="16" cy="16" rx="6" ry="13" fill="none" stroke="#c6a45c" strokeWidth="1.5" />
      <path d="M3.5 12h25M3.5 20h25" stroke="#c6a45c" strokeWidth="1.5" />
      <path d="M6 24 Q16 4 27 9" fill="none" stroke="#e3cd98" strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}
