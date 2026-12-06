import type { CSSProperties } from 'react';

/** Drawn scenery pieces of the special themes. They are plain SVG, tinted by the colour tokens of the theme. */

const TREE_LIGHTS = [
  { x: 40, y: 60, c: 0 },
  { x: 62, y: 70, c: 1 },
  { x: 30, y: 98, c: 3 },
  { x: 52, y: 92, c: 2 },
  { x: 72, y: 104, c: 4 },
  { x: 22, y: 128, c: 5 },
  { x: 48, y: 122, c: 1 },
  { x: 78, y: 132, c: 0 },
];

const BULBS = ['#ff3b4a', '#ffd76a', '#35e08a', '#4fc8ff', '#ff8a3d', '#c77dff'];

function ChristmasTree({ className }: { className: string }) {
  return (
    <svg className={`deco ${className}`} viewBox="0 0 100 160" aria-hidden="true">
      <rect x="43" y="138" width="14" height="20" rx="2" fill="#5a3a22" />
      <path d="M50,10 L76,52 H62 L84,92 H68 L94,138 H6 L32,92 H16 L38,52 H24 Z" fill="#1c6b3a" />
      <path d="M50,10 L38,52 H24 L16,92 H32 L6,138 H30 L50,60 Z" fill="#14522b" opacity="0.55" />
      <path
        d="M12,128 Q50,116 88,128 M22,92 Q50,82 78,92 M32,56 Q50,48 68,56"
        fill="none"
        stroke="#3aa862"
        strokeWidth="1.6"
        opacity="0.6"
      />
      {TREE_LIGHTS.map((light, i) => (
        <circle key={i} cx={light.x} cy={light.y} r="2.6" fill={BULBS[light.c]} />
      ))}
      <path d="M50,0 l3.2,7 7.6,1 -5.6,5.2 1.5,7.5 -6.7,-3.8 -6.7,3.8 1.5,-7.5 -5.6,-5.2 7.6,-1 z" fill="#ffd76a" />
    </svg>
  );
}

/** A gingerbread man: baked-brown body with a darker edge, white icing at the wrists and ankles, gumdrop buttons. */
function Gingerbread({ className }: { className: string }) {
  const limbs = 'M38,52 L9,66 M62,52 L91,66 M42,82 L35,120 M58,82 L65,120';
  return (
    <svg className={`deco ${className}`} viewBox="0 0 100 130" aria-hidden="true">
      <g fill="none" strokeLinecap="round" stroke="#6e3a14">
        <path d={limbs} strokeWidth="21" />
        <ellipse cx="50" cy="62" rx="22" ry="29" strokeWidth="5" fill="#6e3a14" />
        <circle cx="50" cy="26" r="21" strokeWidth="5" fill="#6e3a14" />
      </g>
      <g fill="none" strokeLinecap="round" stroke="#b9722f">
        <path d={limbs} strokeWidth="16" />
        <ellipse cx="50" cy="62" rx="22" ry="29" strokeWidth="1" fill="#b9722f" />
        <circle cx="50" cy="26" r="21" strokeWidth="1" fill="#b9722f" />
      </g>
      <ellipse cx="42" cy="18" rx="11" ry="6" fill="#d9944a" opacity="0.45" />
      <ellipse cx="43" cy="56" rx="9" ry="14" fill="#d9944a" opacity="0.3" />
      <g fill="none" stroke="#fff6e8" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
        <path d="M11,60 l5,-3 3,5 4,-4 M89,60 l-5,-3 -3,5 -4,-4 M31,112 l6,-2 -1,5 6,-1 M69,112 l-6,-2 1,5 -6,-1" />
        <path d="M41,32 q9,7 18,0" />
      </g>
      <g fill="#fff6e8">
        <circle cx="43" cy="22" r="2.4" />
        <circle cx="57" cy="22" r="2.4" />
      </g>
      <circle cx="50" cy="50" r="3.6" fill="#d8283c" />
      <circle cx="50" cy="62" r="3.6" fill="#35b05a" />
      <circle cx="50" cy="74" r="3.6" fill="#f2c230" />
    </svg>
  );
}

/** A bent candy cane: white with red stripes. */
function CandyCane({ className }: { className: string }) {
  const shape = 'M24,156 V50 C24,8 70,8 70,50';
  return (
    <svg className={`deco ${className}`} viewBox="0 0 90 160" aria-hidden="true">
      <path d={shape} fill="none" stroke="#b9bfc9" strokeWidth="20" strokeLinecap="round" />
      <path d={shape} fill="none" stroke="#fff" strokeWidth="16" strokeLinecap="round" />
      <path d={shape} fill="none" stroke="#d8283c" strokeWidth="16" strokeDasharray="9 12" strokeDashoffset="-3" />
      <path
        d="M17,150 V52 C17,16 52,12 62,32"
        fill="none"
        stroke="#fff"
        strokeWidth="2.5"
        strokeLinecap="round"
        opacity="0.5"
      />
    </svg>
  );
}

/** A snowman with shaded snow balls, a knitted hat and scarf, coal face, carrot nose and twig arms. */
function Snowman({ className }: { className: string }) {
  return (
    <svg className={`deco ${className}`} viewBox="0 0 100 160" aria-hidden="true">
      <defs>
        <radialGradient id="snow-ball" cx="0.36" cy="0.3" r="0.85">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.55" stopColor="#e4eefc" />
          <stop offset="1" stopColor="#9fb8dc" />
        </radialGradient>
        <radialGradient id="snow-ground" cx="0.5" cy="0.5" r="0.5">
          <stop offset="0" stopColor="#6f8fbf" stopOpacity="0.55" />
          <stop offset="1" stopColor="#6f8fbf" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="snow-scarf" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4d9bff" />
          <stop offset="1" stopColor="#2a62c8" />
        </linearGradient>
      </defs>
      <ellipse cx="50" cy="152" rx="46" ry="7" fill="url(#snow-ground)" />
      <g fill="none" stroke="#5b3a1e" strokeLinecap="round" strokeLinejoin="round">
        <path d="M31,72 C20,66 14,58 8,50 M17,60 L13,52 M14,56 L7,57" strokeWidth="2.6" />
        <path d="M69,72 C80,66 86,58 92,50 M83,60 L87,52 M86,56 L93,57" strokeWidth="2.6" />
      </g>
      <circle cx="50" cy="120" r="32" fill="url(#snow-ball)" />
      <circle cx="50" cy="76" r="24" fill="url(#snow-ball)" />
      <circle cx="50" cy="40" r="19" fill="url(#snow-ball)" />
      <path d="M24,104 q-4,10 2,20" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" opacity="0.6" />
      <path d="M33,26 C33,4 67,4 67,26 Z" fill="#2c5fc0" />
      <path d="M33,26 C33,12 44,6 50,6 C40,10 38,18 38,26 Z" fill="#1f478f" opacity="0.6" />
      <rect x="31" y="23" width="38" height="7" rx="3.5" fill="#f4f8ff" />
      <circle cx="50" cy="3.5" r="4.6" fill="#f4f8ff" />
      <circle cx="42.5" cy="38" r="2.4" fill="#161c28" />
      <circle cx="57.5" cy="38" r="2.4" fill="#161c28" />
      <circle cx="43.2" cy="37.2" r="0.7" fill="#fff" />
      <circle cx="58.2" cy="37.2" r="0.7" fill="#fff" />
      <path d="M50,42 L71,45.5 L50,48.5 Z" fill="#ff8a2e" />
      <path d="M50,42 L71,45.5 L50,44.6 Z" fill="#ffb066" />
      <path d="M52,43.6 l7,1.2 M52,46 l7,-0.4" stroke="#d9641a" strokeWidth="0.7" strokeLinecap="round" />
      <g fill="#161c28">
        <circle cx="40" cy="51" r="1.3" />
        <circle cx="43.5" cy="53.6" r="1.3" />
        <circle cx="48" cy="55" r="1.3" />
        <circle cx="52" cy="55" r="1.3" />
        <circle cx="56.5" cy="53.6" r="1.3" />
        <circle cx="60" cy="51" r="1.3" />
      </g>
      <path d="M30,58 C42,66 58,66 70,58 L70,67 C58,75 42,75 30,67 Z" fill="url(#snow-scarf)" />
      <path d="M30,60 C42,67 58,67 70,60" fill="none" stroke="#fff" strokeWidth="1.2" opacity="0.35" />
      <path d="M58,67 L66,67 L67,92 L57,92 Z" fill="url(#snow-scarf)" />
      <path d="M57,88 h10 M57,84 h10" stroke="#fff" strokeWidth="1.2" opacity="0.45" />
      <path d="M57,92 l1.6,6 M60,92 l0.4,6 M63,92 l-0.4,6 M66.4,92 l-1.6,6" stroke="#2a62c8" strokeWidth="1.8" strokeLinecap="round" />
      <g fill="#161c28">
        <circle cx="47" cy="86" r="2.6" />
        <circle cx="47" cy="98" r="2.6" />
        <circle cx="48" cy="110" r="2.8" />
        <circle cx="48" cy="124" r="2.8" />
      </g>
      <g fill="#fff" opacity="0.7">
        <circle cx="46.4" cy="85.2" r="0.7" />
        <circle cx="46.4" cy="97.2" r="0.7" />
      </g>
    </svg>
  );
}

/** Soft pieces on both sides of the Christmas scene; each colour version has its own. */
export function ChristmasDecor({ variant }: { variant: string }) {
  return (
    <div className="xmas-deco" aria-hidden="true">
      {variant === 'cinnamon' ? (
        <>
          <Gingerbread className="deco-left raised" />
          <CandyCane className="deco-right raised" />
        </>
      ) : variant === 'ice' ? (
        <>
          <Snowman className="deco-left" />
          <Snowman className="deco-right small" />
        </>
      ) : (
        <>
          <ChristmasTree className="deco-left" />
          <ChristmasTree className="deco-left small" />
          <ChristmasTree className="deco-right small" />
          <ChristmasTree className="deco-right" />
        </>
      )}
    </div>
  );
}

/** One leaf of the palm, drawn pointing right from the crown; the others are turned copies of it. */
const LEAF = 'M0,0 C22,-40 90,-52 138,-6 C96,-24 44,-10 0,0 Z';
const LEAF_RIB = 'M0,0 C40,-22 90,-26 134,-8';
const FRONDS: readonly { angle: number; flip: boolean; scale: number }[] = [
  { angle: -62, flip: false, scale: 0.9 },
  { angle: -62, flip: true, scale: 0.9 },
  { angle: -22, flip: false, scale: 1.05 },
  { angle: -22, flip: true, scale: 1.05 },
  { angle: 16, flip: false, scale: 1.1 },
  { angle: 16, flip: true, scale: 1.1 },
  { angle: 52, flip: false, scale: 0.9 },
  { angle: 52, flip: true, scale: 0.9 },
];

const stop = (variable: string): CSSProperties => ({ stopColor: `var(${variable})` });

/** A beach palm: curved trunk with rings, a crown of leaves and two coconuts. Colours come from the --palm-* tokens. */
export function BeachPalm() {
  return (
    <svg className="beach-palm" viewBox="0 0 300 380" aria-hidden="true">
      <defs>
        <linearGradient id="palm-leaf" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" style={stop('--palm-leaf-b')} />
          <stop offset="1" style={stop('--palm-leaf-a')} />
        </linearGradient>
        <linearGradient id="palm-trunk" x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" style={stop('--palm-trunk-b')} />
          <stop offset="0.55" style={stop('--palm-trunk-a')} />
          <stop offset="1" style={stop('--palm-trunk-b')} />
        </linearGradient>
      </defs>
      <path d="M96,380 C112,290 140,190 176,112 L192,118 C160,200 148,290 142,380 Z" fill="url(#palm-trunk)" />
      <path
        className="palm-rings"
        d="M102,350 l44,-3 M108,318 l40,-3 M115,286 l38,-3 M123,254 l36,-3 M132,222 l34,-3 M142,190 l31,-3 M153,158 l28,-3 M164,128 l24,-3"
      />
      <g transform="translate(184,112)">
        {FRONDS.map((frond, i) => (
          <g key={i} transform={`${frond.flip ? 'scale(-1,1) ' : ''}rotate(${frond.angle}) scale(${frond.scale})`}>
            <path d={LEAF} fill="url(#palm-leaf)" />
            <path className="palm-rib" d={LEAF_RIB} />
          </g>
        ))}
        <circle className="palm-coconut dark" cx="-7" cy="9" r="7" />
        <circle className="palm-coconut" cx="7" cy="10" r="7" />
      </g>
    </svg>
  );
}
