import { useEffect, useRef, type CSSProperties } from "react";
import { useSettings, useT } from "./settings";
import { themeById } from "./themes";
import "./themes.css";

const PARTICLES = 34;
/** Christmas lights: swags of wire across the top, bulbs hanging from each. */
const SWAGS = 9;
const BULBS_PER_SWAG = 5;
const SWAG_SAG = 26; // how far the wire dips in the middle, in % of the swag height
const BULB_COLOURS = [
  "#ff3b4a",
  "#ffd76a",
  "#35e08a",
  "#4fc8ff",
  "#ff8a3d",
  "#c77dff",
];

/** Sunset clouds: vertical position (%), length, speed and delay. */
const CLOUDS = [
  { top: 10, width: 22, seconds: 140, delay: -30 },
  { top: 22, width: 16, seconds: 180, delay: -110 },
  { top: 32, width: 26, seconds: 160, delay: -70 },
  { top: 16, width: 12, seconds: 220, delay: -160 },
];

/** Wave rows of the beach: where they sit in the sea (%), how tall they are and how fast they roll. */
const WAVES = [
  { top: 4, height: 3, seconds: 38, opacity: 0.3 },
  { top: 14, height: 5, seconds: 30, opacity: 0.35, reverse: true },
  { top: 30, height: 8, seconds: 24, opacity: 0.4 },
  { top: 54, height: 12, seconds: 19, opacity: 0.45, reverse: true },
  { top: 78, height: 16, seconds: 15, opacity: 0.5 },
];

/** Light-cycle trails running along the Tron grid of Neon Vice: lane (%), colour, duration and delay. */
const TRAILS = [
  { left: 12, colour: "#00f0ff", seconds: 3.4, delay: 0 },
  { left: 27, colour: "#ff3fb4", seconds: 4.6, delay: -1.8 },
  { left: 41, colour: "#00f0ff", seconds: 5.2, delay: -3.1 },
  { left: 58, colour: "#ff3fb4", seconds: 3.9, delay: -0.9 },
  { left: 73, colour: "#ffe45e", seconds: 4.8, delay: -2.5 },
  { left: 88, colour: "#00f0ff", seconds: 3.6, delay: -1.2 },
];

/** Compass strip of the tactical HUD; it is repeated twice so the scroll can loop. */
const COMPASS = [
  "W",
  "285",
  "300",
  "NW",
  "330",
  "345",
  "N",
  "015",
  "030",
  "NE",
  "060",
  "075",
  "E",
  "105",
  "120",
  "SE",
  "150",
  "165",
  "S",
  "195",
  "210",
  "SW",
  "240",
  "255",
];

function ChristmasLights() {
  return (
    <div className="xmas-lights" aria-hidden="true">
      {Array.from({ length: SWAGS }, (_, s) => (
        <div className="xmas-swag" key={s}>
          <svg viewBox="0 0 100 100" preserveAspectRatio="none">
            <path d={`M0,6 Q50,${6 + 2 * SWAG_SAG} 100,6`} />
          </svg>
          {Array.from({ length: BULBS_PER_SWAG }, (_, b) => {
            const t = (b + 0.5) / BULBS_PER_SWAG;
            const index = s * BULBS_PER_SWAG + b;
            const style = {
              left: `${t * 100}%`,
              top: `${6 + 4 * SWAG_SAG * t * (1 - t)}%`,
              "--c": BULB_COLOURS[index % BULB_COLOURS.length],
              animationDelay: `${-(index % 4) * 0.45}s`,
            } as CSSProperties;
            return <i className="xmas-bulb" style={style} key={b} />;
          })}
        </div>
      ))}
    </div>
  );
}

function Palm({ className }: { className: string }) {
  const fronds = [
    "M128,110 Q80,64 24,112",
    "M128,110 Q92,36 44,42",
    "M128,110 Q132,34 182,28",
    "M128,110 Q176,64 204,116",
    "M128,110 Q70,98 14,160",
    "M128,110 Q182,108 198,176",
  ];
  return (
    <svg className={className} viewBox="0 0 220 300" aria-hidden="true">
      <path d="M100,300 C94,230 108,170 128,110" className="trunk" />
      {fronds.map((d) => (
        <g key={d}>
          <path d={d} className="leaf-wide" />
          <path d={d} className="leaf-spine" />
        </g>
      ))}
    </svg>
  );
}

function NeonSign() {
  const t = useT();
  const [first = "", second = ""] = t("appearance.theme.neon")
    .toUpperCase()
    .split(" ");
  return (
    <div className="neon-sign" aria-hidden="true">
      <span className="neon-word tube-cyan">
        {[...first].map((c, i) => (
          <b key={i}>{c}</b>
        ))}
      </span>
      <span className="neon-word tube-pink">
        {[...second].map((c, i) => (
          <b key={i} style={{ animationDelay: `${-((i * 7) % 5)}s` }}>
            {c}
          </b>
        ))}
      </span>
      <i className="neon-underline" />
    </div>
  );
}

function NeonScene() {
  return (
    <>
      <div className="neon-floor">
        {TRAILS.map((trail, i) => (
          <i
            key={i}
            style={
              {
                left: `${trail.left}%`,
                "--c": trail.colour,
                animationDuration: `${trail.seconds}s`,
                animationDelay: `${trail.delay}s`,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <Palm className="neon-palm left" />
      <Palm className="neon-palm right" />
    </>
  );
}

function BeachScene() {
  const wavePath =
    "M0,12 Q25,0 50,12 T100,12 T150,12 T200,12 T250,12 T300,12 T350,12 T400,12";
  return (
    <>
      {CLOUDS.map((cloud, i) => (
        <i
          className="sun-cloud"
          key={i}
          style={{
            top: `${cloud.top}%`,
            width: `${cloud.width}rem`,
            animationDuration: `${cloud.seconds}s`,
            animationDelay: `${cloud.delay}s`,
          }}
        />
      ))}
      {[0, 1, 2].map((i) => (
        <svg
          className="beach-bird"
          key={i}
          viewBox="0 0 24 10"
          style={{
            top: `${14 + i * 7}%`,
            animationDelay: `${-i * 9}s`,
            animationDuration: `${46 + i * 8}s`,
          }}
        >
          <path d="M1,8 Q6,0 12,6 Q18,0 23,8" />
        </svg>
      ))}
      <div className="beach-sea">
        <div className="beach-glint">
          {Array.from({ length: 14 }, (_, i) => (
            <i
              key={i}
              style={{
                width: `${3 + i * 1.5}rem`,
                top: `${4 + i * 6.5}%`,
                animationDelay: `${-(i * 0.37) % 3}s`,
              }}
            />
          ))}
        </div>
        {WAVES.map((wave, i) => (
          <svg
            key={i}
            className="beach-wave"
            viewBox="0 0 400 24"
            preserveAspectRatio="none"
            style={{
              top: `${wave.top}%`,
              height: `${wave.height}%`,
              opacity: wave.opacity,
              animationDuration: `${wave.seconds}s`,
              animationDirection: wave.reverse ? "reverse" : "normal",
            }}
          >
            <path d={wavePath} />
          </svg>
        ))}
      </div>
      <div className="beach-sand">
        <i className="beach-foam" />
        <i className="beach-foam late" />
      </div>
      <Palm className="beach-palm" />
    </>
  );
}

function Rifle() {
  return (
    <svg className="tac-rifle" viewBox="0 0 400 140" aria-hidden="true">
      <defs>
        <linearGradient id="tac-metal" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#3a4426" />
          <stop offset="1" stopColor="#0f130a" />
        </linearGradient>
      </defs>
      <g className="body">
        <polygon points="8,54 72,50 80,92 44,104 14,90" />
        <rect x="72" y="54" width="40" height="16" />
        <path d="M108,44 H216 V68 H108 Z" />
        <path d="M112,68 H208 L202,86 H118 Z" />
        <rect x="216" y="46" width="84" height="22" rx="2" />
        <rect x="300" y="50" width="82" height="14" rx="5" />
        <rect x="378" y="48" width="14" height="18" rx="2" />
        <rect x="288" y="32" width="4" height="14" />
        <polygon points="250,68 272,68 264,100 246,100" />
        <polygon points="150,86 172,86 164,126 142,122" />
        <path d="M186,86 H212 L228,136 H198 Z" />
        <path d="M172,86 Q180,104 194,86" className="guard" />
      </g>
      <g className="detail">
        <rect x="140" y="20" width="38" height="18" rx="3" />
        <rect x="148" y="38" width="22" height="6" />
        <line x1="112" y1="40" x2="212" y2="40" className="rail" />
        <line x1="222" y1="57" x2="294" y2="57" className="vents" />
        <line x1="88" y1="62" x2="104" y2="62" />
      </g>
      <circle cx="146" cy="29" r="3" className="dot" />
      <line x1="392" y1="57" x2="400" y2="57" className="muzzle" />
    </svg>
  );
}

/** Reticle of the tactical theme: rotating tick rings, mil-dot crosshair and a lock-on box. */
function Reticle() {
  return (
    <svg className="tac-reticle" viewBox="-100 -100 200 200" aria-hidden="true">
      <g className="spin">
        {Array.from({ length: 72 }, (_, i) => (
          <line
            key={i}
            x1="0"
            y1="-96"
            x2="0"
            y2={i % 6 === 0 ? -88 : -92}
            transform={`rotate(${i * 5})`}
          />
        ))}
      </g>
      <g className="spin-back">
        <circle r="80" className="dash" />
        {[45, 135, 225, 315].map((a) => (
          <path
            key={a}
            d="M-26,-70 A75,75 0 0 1 26,-70"
            className="arc"
            transform={`rotate(${a})`}
          />
        ))}
      </g>
      <g className="cross">
        <path
          d="M0,-96 V-58 M0,58 V96 M-96,0 H-58 M58,0 H96"
          className="post"
        />
        <path
          d="M0,-58 V-14 M0,14 V58 M-58,0 H-14 M14,0 H58"
          className="hair"
        />
        {[20, 30, 40, 50].map((d) => (
          <path
            key={d}
            d={`M${d},-3 V3 M${-d},-3 V3 M-3,${d} H3 M-3,${-d} H3`}
            className="hair"
          />
        ))}
        <circle r="8" className="hair" />
        <circle r="1.6" className="core" />
      </g>
      <g className="lock">
        <path d="M-16,-8 V-16 H-8 M8,-16 H16 V-8 M16,8 V16 H8 M-8,16 H-16 V8" />
      </g>
      <path
        className="hit"
        d="M-10,-10 L-4,-4 M10,-10 L4,-4 M-10,10 L-4,4 M10,10 L4,4"
      />
      <g className="digits">
        <text x="0" y="-98">
          0
        </text>
        <text x="98" y="1.5">
          9
        </text>
        <text x="0" y="104">
          18
        </text>
        <text x="-98" y="1.5">
          27
        </text>
      </g>
    </svg>
  );
}

function TargetTags() {
  const tags = [
    { left: "63%", top: "30%", label: "212 m", delay: "0s" },
    { left: "20%", top: "60%", label: "87 m", delay: "-1.4s" },
    { left: "78%", top: "66%", label: "341 m", delay: "-2.6s" },
  ];
  return (
    <>
      {tags.map((tag) => (
        <span
          className="tac-tag"
          key={tag.label}
          style={{ left: tag.left, top: tag.top, animationDelay: tag.delay }}
        >
          <em>{tag.label}</em>
        </span>
      ))}
      <i className="tac-scan" />
    </>
  );
}

/** Top compass strip: it slides with the mouse, so the heading follows where the player points. */
function Compass() {
  const track = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let target = 0.5;
    let current = 0.5;
    let frame = 0;
    const onMove = (event: MouseEvent) => {
      target = event.clientX / Math.max(window.innerWidth, 1);
    };
    const tick = () => {
      current += (target - current) * 0.08;
      const element = track.current;
      if (element)
        element.style.transform = `translateX(${-current * (element.scrollWidth / 2)}px)`;
      frame = requestAnimationFrame(tick);
    };
    window.addEventListener("mousemove", onMove);
    frame = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="hud-compass">
      <div className="hud-compass-track" ref={track}>
        {[...COMPASS, ...COMPASS].map((mark, i) => (
          <span key={i} data-cardinal={mark.length <= 2}>
            {mark}
          </span>
        ))}
      </div>
      <i className="hud-compass-marker" />
    </div>
  );
}

/** The reticle follows the mouse with a little lag, like a weapon sight. */
function Crosshair() {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let tx = window.innerWidth / 2;
    let ty = window.innerHeight / 2;
    let x = tx;
    let y = ty;
    let frame = 0;
    const onMove = (event: MouseEvent) => {
      tx = event.clientX;
      ty = event.clientY;
      box.current?.setAttribute("data-live", "true");
    };
    const tick = () => {
      x += (tx - x) * 0.16;
      y += (ty - y) * 0.16;
      if (box.current)
        box.current.style.transform = `translate(${x}px, ${y}px)`;
      frame = requestAnimationFrame(tick);
    };
    window.addEventListener("mousemove", onMove);
    frame = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(frame);
    };
  }, []);
  return (
    <div className="hud-reticle" ref={box}>
      <Reticle />
    </div>
  );
}

function TacticalHud() {
  return (
    <div className="theme-hud" aria-hidden="true">
      <span className="hud-corner" data-pos="tl" />
      <span className="hud-corner" data-pos="tr" />
      <span className="hud-corner" data-pos="bl" />
      <span className="hud-corner" data-pos="br" />
      <Compass />
      <Crosshair />

      <div className="hud-side">
        <div className="hud-radar">
          <i className="hud-radar-sweep" />
          <i className="hud-blip" style={{ left: "62%", top: "30%" }} />
          <i
            className="hud-blip"
            style={{ left: "28%", top: "58%", animationDelay: "-1.3s" }}
          />
          <i
            className="hud-blip"
            style={{ left: "70%", top: "70%", animationDelay: "-2.1s" }}
          />
        </div>

        <div className="hud-weapon">
          <Rifle />
          <div className="hud-ammo">
            <span className="hud-rounds">
              {Array.from({ length: 10 }, (_, i) => (
                <i key={i} />
              ))}
            </span>
            <strong>30</strong>
            <span>/ 120</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/** Scenery of the special themes: a still scene behind the interface and, for some themes, pieces falling or a layer on top. */
export function ThemeBackdrop() {
  const { theme } = useSettings();
  const fx = themeById(theme).fx;
  if (!fx) return null;
  const falling = fx === "snow" || fx === "petals";

  return (
    <>
      <div className="theme-scene" data-fx={fx} aria-hidden="true">
        {fx === "sunset" && <BeachScene />}
        {fx === "neon" && <NeonScene />}
        {fx === "tactical" && <TargetTags />}
      </div>
      {falling && (
        <div className="theme-particles" data-fx={fx} aria-hidden="true">
          {Array.from({ length: PARTICLES }, (_, i) => (
            <span
              key={i}
              style={{
                left: `${(i * 29 + (i % 3) * 7) % 100}%`,
                animationDelay: `${-((i * 37) % 120) / 10}s`,
                animationDuration: `${9 + ((i * 7) % 9)}s`,
                width: `${0.35 + ((i * 13) % 6) / 10}rem`,
                height: `${0.35 + ((i * 13) % 6) / 10}rem`,
                opacity: 0.35 + ((i * 11) % 6) / 10,
              }}
            />
          ))}
        </div>
      )}
      {fx === "snow" && <ChristmasLights />}
      {fx === "neon" && <NeonSign />}
      {fx === "tactical" && <TacticalHud />}
    </>
  );
}
