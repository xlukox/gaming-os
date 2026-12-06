import { useEffect, useRef, type CSSProperties } from 'react';
import { useSettings, useT } from './settings';
import { palmShape } from './palm';
import { themeById } from './themes';
import './themes.css';

const PARTICLES = 34;
/** Christmas lights: swags of wire across the top, bulbs hanging from each. */
const SWAGS = 9;
const BULBS_PER_SWAG = 5;
const SWAG_SAG = 26; // how far the wire dips in the middle, in % of the swag height
const BULB_COLOURS = ['#ff3b4a', '#ffd76a', '#35e08a', '#4fc8ff', '#ff8a3d', '#c77dff'];

/**
 * Sunset clouds: vertical position (%), width (rem), seconds to cross the sky, delay and opacity.
 * Smaller ones are further away, so they are fainter and slower.
 */
const CLOUDS = [
  { top: 7, width: 30, seconds: 300, delay: -40, opacity: 0.85 },
  { top: 19, width: 16, seconds: 420, delay: -260, opacity: 0.55 },
  { top: 27, width: 38, seconds: 260, delay: -150, opacity: 0.9 },
  { top: 13, width: 11, seconds: 520, delay: -380, opacity: 0.4 },
  { top: 33, width: 20, seconds: 380, delay: -90, opacity: 0.6 },
];

/** Puffs of one cloud: left edge and lift from the cloud's base (% of its width), and size (% of its width). */
const PUFFS = [
  { left: 0, bottom: 0, size: 30 },
  { left: 14, bottom: 6, size: 40 },
  { left: 32, bottom: 12, size: 46 },
  { left: 52, bottom: 4, size: 38 },
  { left: 68, bottom: 0, size: 30 },
  { left: 24, bottom: 0, size: 34 },
  { left: 46, bottom: 0, size: 32 },
];

/** Flocks of birds: height (%), seconds to cross, delay, and each bird's offset in the flock (rem) and size. */
const FLOCKS = [
  {
    top: 34,
    seconds: 70,
    delay: -20,
    birds: [
      { x: 0, y: 0, size: 1.6 },
      { x: -2.1, y: 1, size: 1.45 },
      { x: -1.9, y: -0.9, size: 1.4 },
      { x: -4, y: 1.9, size: 1.3 },
      { x: -3.8, y: -1.6, size: 1.25 },
    ],
  },
  {
    top: 44,
    seconds: 105,
    delay: -75,
    birds: [
      { x: 0, y: 0, size: 0.85 },
      { x: -1.4, y: 0.5, size: 0.75 },
      { x: -2.6, y: -0.2, size: 0.7 },
    ],
  },
];

/** Wave rows of the beach: where they sit in the sea (%), how tall they are and how fast they roll. */
const WAVES = [
  { top: 4, height: 3, seconds: 38, opacity: 0.3 },
  { top: 14, height: 5, seconds: 30, opacity: 0.35, reverse: true },
  { top: 30, height: 8, seconds: 24, opacity: 0.4 },
  { top: 54, height: 12, seconds: 19, opacity: 0.45, reverse: true },
  { top: 78, height: 16, seconds: 15, opacity: 0.5 },
];

/** Light-cycle trails running along the Tron grid of Neon Vice: lane (%), colour role (see --nx/--ny/--nz in themes.css), duration and delay. */
const TRAILS = [
  { left: 12, colour: 'nx', seconds: 3.4, delay: 0 },
  { left: 27, colour: 'ny', seconds: 4.6, delay: -1.8 },
  { left: 41, colour: 'nx', seconds: 5.2, delay: -3.1 },
  { left: 58, colour: 'ny', seconds: 3.9, delay: -0.9 },
  { left: 73, colour: 'nz', seconds: 4.8, delay: -2.5 },
  { left: 88, colour: 'nx', seconds: 3.6, delay: -1.2 },
];

/** Compass strip of the tactical HUD; it is repeated twice so the scroll can loop. */
const COMPASS = [
  'W',
  '285',
  '300',
  'NW',
  '330',
  '345',
  'N',
  '015',
  '030',
  'NE',
  '060',
  '075',
  'E',
  '105',
  '120',
  'SE',
  '150',
  '165',
  'S',
  '195',
  '210',
  'SW',
  '240',
  '255',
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
              '--c': `var(--bulb-${index % BULB_COLOURS.length}, ${BULB_COLOURS[index % BULB_COLOURS.length]})`,
              animationDelay: `${-(index % 4) * 0.45}s`,
            } as CSSProperties;
            return <i className="xmas-bulb" style={style} key={b} />;
          })}
        </div>
      ))}
    </div>
  );
}

const PALM_SMOOTH = palmShape(false);
const PALM_SAW = palmShape(true);

/** A palm tree drawn as neon tubes: leaf outlines with a midrib, and a trunk of two parallel lines. */
function Palm({ className, serrated }: { className: string; serrated?: boolean }) {
  const shape = serrated ? PALM_SAW : PALM_SMOOTH;
  return (
    <svg className={className} viewBox="0 0 240 320" aria-hidden="true">
      {shape.trunk.map((d) => (
        <path d={d} className="trunk" key={d} />
      ))}
      {shape.fronds.map((frond, i) => (
        <g key={i} className="frond" style={{ animationDelay: `${-i * 0.7}s` }}>
          <path d={frond.outline} className="outline" />
          <path d={frond.rib} className="rib" />
        </g>
      ))}
    </svg>
  );
}

function NeonSign() {
  const t = useT();
  const [first = '', second = ''] = t('appearance.theme.neon').toUpperCase().split(' ');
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
                '--c': `rgb(var(--${trail.colour}-rgb))`,
                animationDuration: `${trail.seconds}s`,
                animationDelay: `${trail.delay}s`,
              } as CSSProperties
            }
          />
        ))}
      </div>
      <Palm className="neon-palm left" />
      <Palm className="neon-palm right" serrated />
    </>
  );
}

function BeachScene() {
  const wavePath = 'M0,12 Q25,0 50,12 T100,12 T150,12 T200,12 T250,12 T300,12 T350,12 T400,12';
  return (
    <>
      {CLOUDS.map((cloud, i) => (
        <div
          className="sun-cloud"
          key={i}
          style={{
            top: `${cloud.top}%`,
            width: `${cloud.width}rem`,
            height: `${cloud.width * 0.12}rem`,
            opacity: cloud.opacity,
            animationDuration: `${cloud.seconds}s`,
            animationDelay: `${cloud.delay}s`,
          }}
        >
          <div className="sun-cloud-body" style={{ scale: i % 2 ? '-1 1' : undefined }}>
            {PUFFS.map((puff, j) => (
              <i key={j} style={{ left: `${puff.left}%`, bottom: `${puff.bottom * 3}%`, width: `${puff.size}%` }} />
            ))}
          </div>
        </div>
      ))}
      {FLOCKS.map((flock, i) => (
        <div
          className="beach-flock"
          key={i}
          style={{ top: `${flock.top}%`, animationDuration: `${flock.seconds}s`, animationDelay: `${flock.delay}s` }}
        >
          {flock.birds.map((bird, j) => (
            <svg
              className="beach-bird"
              key={j}
              viewBox="0 0 24 10"
              style={{
                left: `${bird.x}rem`,
                top: `${bird.y}rem`,
                width: `${bird.size}rem`,
                animationDelay: `${-(j * 0.23 + i * 0.4)}s`,
                animationDuration: `${0.42 + ((j * 7) % 4) * 0.04}s`,
              }}
            >
              <path d="M1,6 Q6,1 12,6 Q18,1 23,6" />
            </svg>
          ))}
        </div>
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
              animationDirection: wave.reverse ? 'reverse' : 'normal',
            }}
          >
            <path d={wavePath} />
          </svg>
        ))}
      </div>
      <div className="beach-sand" />
    </>
  );
}

function TacticalScan() {
  return <i className="tac-scan" />;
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
      if (element) element.style.transform = `translateX(${-current * (element.scrollWidth / 2)}px)`;
      frame = requestAnimationFrame(tick);
    };
    window.addEventListener('mousemove', onMove);
    frame = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener('mousemove', onMove);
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

function TacticalHud() {
  return (
    <div className="theme-hud" aria-hidden="true">
      <span className="hud-corner" data-pos="tl" />
      <span className="hud-corner" data-pos="tr" />
      <span className="hud-corner" data-pos="bl" />
      <span className="hud-corner" data-pos="br" />
      <Compass />
    </div>
  );
}

/** Scenery of the special themes: a still scene behind the interface and, for some themes, pieces falling or a layer on top. */
export function ThemeBackdrop() {
  const { theme } = useSettings();
  const fx = themeById(theme).fx;
  if (!fx) return null;
  const falling = fx === 'snow' || fx === 'petals';

  return (
    <>
      <div className="theme-scene" data-fx={fx} aria-hidden="true">
        {fx === 'sunset' && <BeachScene />}
        {fx === 'neon' && <NeonScene />}
        {fx === 'tactical' && (
          <>
            <TacticalScan />
          </>
        )}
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
      {fx === 'snow' && <ChristmasLights />}
      {fx === 'neon' && <NeonSign />}
      {fx === 'tactical' && <TacticalHud />}
    </>
  );
}
