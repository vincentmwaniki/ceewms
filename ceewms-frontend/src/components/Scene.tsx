const buildings: [number, number, number][] = [[20, 205, 60], [88, 240, 46], [150, 190, 52], [700, 215, 64], [772, 180, 56], [836, 235, 48], [894, 200, 70]];

function Person({ x, skin, shirt, pants, hair, vest, cap }: any) {
  return (
    <g transform={`translate(${x} 322)`}>
      <g className="s-bob">
        <rect x="-8" y="-28" width="6.5" height="28" rx="2" fill={pants} />
        <rect x="1.5" y="-28" width="6.5" height="28" rx="2" fill={pants} />
        <rect x="-15" y="-52" width="6" height="22" rx="3" fill={shirt} />
        <rect x="9" y="-52" width="6" height="22" rx="3" fill={shirt} />
        <rect x="-10" y="-56" width="20" height="30" rx="7" fill={shirt} />
        {vest && (<>
          <rect x="-10" y="-56" width="20" height="30" rx="7" fill="#ff9d2e" opacity=".92" />
          <rect x="-10" y="-46" width="20" height="3" fill="#fff" /><rect x="-10" y="-37" width="20" height="3" fill="#fff" />
        </>)}
        <circle cy="-66" r="10" fill={skin} />
        <circle cx="-3.5" cy="-67" r="1.2" fill="#222" /><circle cx="3.5" cy="-67" r="1.2" fill="#222" />
        <path d="M-10 -68a10 10 0 0 1 20 0c-4-5-14-5-20 0z" fill={hair} />
        {cap && (<>
          <path d="M-11 -70a11 9 0 0 1 22 0z" fill="#12395a" />
          <rect x="-4" y="-71" width="18" height="3" rx="1.5" fill="#12395a" />
        </>)}
      </g>
    </g>
  );
}

export default function Scene() {
  return (
    <svg className="scene" viewBox="0 0 1000 400" preserveAspectRatio="xMidYMax slice" aria-hidden="true">
      <defs>
        <linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#0d4a6b" /><stop offset=".6" stopColor="#2a8f86" /><stop offset="1" stopColor="#a8e0c2" />
        </linearGradient>
        <radialGradient id="glow"><stop offset="0" stopColor="#fff3b0" /><stop offset="1" stopColor="#fff3b0" stopOpacity="0" /></radialGradient>
        <pattern id="win" width="14" height="16" patternUnits="userSpaceOnUse"><rect x="4" y="4" width="6" height="8" rx="1" fill="#ffe9a8" opacity=".75" /></pattern>
      </defs>

      <rect width="1000" height="400" fill="url(#sky)" />
      <circle className="s-sun" cx="840" cy="95" r="120" fill="url(#glow)" />
      <circle cx="840" cy="95" r="38" fill="#ffe08a" />
      <g className="s-cloud" style={{ animationDelay: "-10s" }} fill="#fff" opacity=".85"><ellipse cx="0" cy="70" rx="46" ry="14" /><ellipse cx="30" cy="62" rx="30" ry="14" /><ellipse cx="-30" cy="64" rx="24" ry="11" /></g>
      <g className="s-cloud" style={{ animationDelay: "-48s" }} fill="#fff" opacity=".7"><ellipse cx="0" cy="125" rx="38" ry="11" /><ellipse cx="24" cy="118" rx="24" ry="11" /></g>
      <g className="s-bird" fill="none" stroke="#fff" strokeWidth="1.8"><path d="M0 60q6-8 12 0q6-8 12 0" /></g>
      <g className="s-bird" style={{ animationDelay: "-9s" }} fill="none" stroke="#fff" strokeWidth="1.8"><path d="M0 90q6-8 12 0q6-8 12 0" /></g>

      <path d="M0 300 Q150 230 320 280 T640 270 T1000 285 V332 H0Z" fill="#2c8c6a" opacity=".7" />
      {buildings.map(([x, y, w]) => (
        <g key={x}><rect x={x} y={y} width={w} height={332 - y} fill="#14505a" /><rect x={x} y={y} width={w} height={332 - y} fill="url(#win)" /></g>
      ))}

      <rect y="300" width="1000" height="32" fill="#d9d3c1" />
      <rect y="330" width="1000" height="3" fill="#b9b29c" />
      <rect y="333" width="1000" height="67" fill="#3b4047" />
      <line x1="0" y1="368" x2="1000" y2="368" stroke="#e8e1c0" strokeWidth="3" strokeDasharray="26 22" />

      {[180, 740, 830].map((x) => (
        <g key={x} transform={`translate(${x} 312)`}>
          <rect x="-4" y="-34" width="8" height="34" fill="#5a3b24" />
          <circle className="s-tree" cy="-50" r="26" />
          <g className="s-bloom"><circle cx="-14" cy="-3" r="3" fill="#ff7aa8" /><circle cx="12" cy="-1" r="3" fill="#ffd23f" /><circle cx="0" cy="-5" r="3" fill="#fff" /></g>
        </g>
      ))}

      <rect className="s-haze" width="1000" height="332" fill="#8d8f86" />

      <g className="s-litter">
        <polygon points="288,322 296,314 304,318 300,324" fill="#f1ede0" />
        <rect x="312" y="313" width="7" height="10" rx="1.5" fill="#e0742d" />
        <rect x="326" y="314" width="5" height="9" rx="2" fill="#4aa3d9" />
        <ellipse cx="344" cy="320" rx="7" ry="4" fill="#cfcfcf" />
      </g>

      <polygon points="542,298 578,298 573,322 547,322" fill="#1f8a52" />
      <text x="560" y="317" textAnchor="middle" fontSize="13" fill="#fff">♻</text>
      <rect className="s-lid" x="540" y="292" width="40" height="7" rx="2" fill="#17683f" />

      <Person x={430} skin="#e0ac84" shirt="#1d5d8a" pants="#1b2a3c" hair="#222" vest cap />
      <rect x="434" y="272" width="12" height="16" rx="2" fill="#1b1f24" /><rect x="436" y="274" width="8" height="12" fill="#7fd1f0" />
      <g className="s-ticket">
        <rect x="440" y="222" width="42" height="30" rx="3" fill="#fff" /><rect x="440" y="222" width="42" height="7" rx="3" fill="#14452f" />
        <rect x="445" y="234" width="12" height="12" fill="#222" /><rect x="447" y="236" width="3" height="3" fill="#fff" /><rect x="452" y="241" width="3" height="3" fill="#fff" />
        <rect x="461" y="234" width="16" height="2.5" fill="#999" /><rect x="461" y="239" width="12" height="2.5" fill="#999" />
        <circle cx="478" cy="248" r="5" fill="#2fb36a" /><path d="M475.5 248l2 2 3.5-4" stroke="#fff" strokeWidth="1.5" fill="none" />
      </g>

      <g className="s-walker">
        <Person x={300} skin="#8a5a3a" shirt="#c44a3a" pants="#2d3a4f" hair="#111" />
        <rect className="s-carried" x="311" y="283" width="9" height="9" rx="2" fill="#f1ede0" />
      </g>

      <g className="s-lorry">
        <rect x="0" y="318" width="112" height="48" rx="5" fill="#f4f1e6" />
        <rect x="0" y="352" width="112" height="14" fill="#1f8a52" />
        <text x="56" y="342" textAnchor="middle" fontSize="13" fontWeight="700" fill="#14452f" fontFamily="system-ui">COUNTY CLEAN</text>
        <path d="M112 332h30l18 18v16h-48z" fill="#f2b632" />
        <path d="M120 337h18l11 11h-29z" fill="#bfe3f5" />
        <circle cx="26" cy="368" r="12" fill="#222" /><circle cx="26" cy="368" r="5" fill="#888" />
        <circle cx="128" cy="368" r="12" fill="#222" /><circle cx="128" cy="368" r="5" fill="#888" />
      </g>
    </svg>
  );
}
