/** Drawing of a palm tree for the theme scenery, worked out once from a few numbers. ViewBox 0 0 240 320. */

interface Point {
  x: number;
  y: number;
}

export interface PalmShape {
  /** The two edges of the trunk, drawn as two parallel tubes. */
  trunk: string[];
  /** One leaf each: its closed outline and the midrib down its middle. */
  fronds: { outline: string; rib: string }[];
}

const BASE: Point = { x: 104, y: 317 };
const CROWN: Point = { x: 126, y: 96 };

/** Point and direction at `t` along a cubic curve. */
function cubic(p0: Point, p1: Point, p2: Point, p3: Point, t: number): { p: Point; d: Point } {
  const u = 1 - t;
  const p = {
    x: u * u * u * p0.x + 3 * u * u * t * p1.x + 3 * u * t * t * p2.x + t * t * t * p3.x,
    y: u * u * u * p0.y + 3 * u * u * t * p1.y + 3 * u * t * t * p2.y + t * t * t * p3.y,
  };
  const d = {
    x: 3 * u * u * (p1.x - p0.x) + 6 * u * t * (p2.x - p1.x) + 3 * t * t * (p3.x - p2.x),
    y: 3 * u * u * (p1.y - p0.y) + 6 * u * t * (p2.y - p1.y) + 3 * t * t * (p3.y - p2.y),
  };
  return { p, d };
}

/** Point and direction at `t` along a quadratic curve. */
function quad(p0: Point, p1: Point, p2: Point, t: number): { p: Point; d: Point } {
  const u = 1 - t;
  return {
    p: { x: u * u * p0.x + 2 * u * t * p1.x + t * t * p2.x, y: u * u * p0.y + 2 * u * t * p1.y + t * t * p2.y },
    d: { x: 2 * u * (p1.x - p0.x) + 2 * t * (p2.x - p1.x), y: 2 * u * (p1.y - p0.y) + 2 * t * (p2.y - p1.y) },
  };
}

function unit(v: Point): Point {
  const length = Math.hypot(v.x, v.y) || 1;
  return { x: v.x / length, y: v.y / length };
}

const f = (n: number) => n.toFixed(1);

const poly = (points: Point[]) => points.map((p, i) => `${i ? 'L' : 'M'}${f(p.x)},${f(p.y)}`).join('');

/** Half the width of a leaf at `t` (0 = stem, 1 = tip): pointed at both ends, fullest a little before the middle. */
const halfWidth = (t: number, max: number) =>
  max * Math.pow(Math.sin(Math.PI * Math.min(1, t * 1.05)), 0.7) * (1 - 0.25 * t);

/** Leaves of the crown: direction (degrees, 0 = right, -90 = up), length and how much the tip hangs down. */
const FRONDS = [
  { angle: -160, length: 104, droop: 46 },
  { angle: -128, length: 100, droop: 26 },
  { angle: -98, length: 76, droop: 12 },
  { angle: -62, length: 96, droop: 22 },
  { angle: -24, length: 100, droop: 44 },
  { angle: 8, length: 98, droop: 62 },
  { angle: 168, length: 96, droop: 64 },
  { angle: 140, length: 70, droop: 52 },
  { angle: 44, length: 66, droop: 48 },
];

/** `serrated` gives every leaf a saw-toothed edge instead of a smooth one. */
export function palmShape(serrated = false): PalmShape {
  const c1 = { x: 90, y: 240 };
  const c2 = { x: 104, y: 160 };
  const steps = 20;
  const left: Point[] = [];
  const right: Point[] = [];
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    const { p, d } = cubic(BASE, c1, c2, CROWN, t);
    const n = unit({ x: -d.y, y: d.x });
    const half = 4.5 - 1.5 * t;
    left.push({ x: p.x - n.x * half, y: p.y - n.y * half });
    right.push({ x: p.x + n.x * half, y: p.y + n.y * half });
  }
  const trunk = [poly(left), poly(right)];

  const fronds = FRONDS.map(({ angle, length, droop }) => {
    const a = (angle * Math.PI) / 180;
    const tip = { x: CROWN.x + Math.cos(a) * length, y: CROWN.y + Math.sin(a) * length + droop };
    // The stem rises first and then arches over, so the control point sits above the straight line.
    const control = {
      x: CROWN.x + Math.cos(a) * length * 0.55,
      y: CROWN.y + Math.sin(a) * length * 0.55 - 18,
    };
    const max = length * (serrated ? 0.2 : 0.17);
    const count = serrated ? 18 : 16;
    const upper: Point[] = [];
    const lower: Point[] = [];
    for (let i = 1; i < count; i++) {
      const t = i / count;
      const { p, d } = quad(CROWN, control, tip, t);
      const n = unit({ x: -d.y, y: d.x });
      // Saw teeth: every other point sits closer to the midrib.
      const w = halfWidth(t, max) * (serrated && i % 2 === 0 ? 0.55 : 1);
      upper.push({ x: p.x + n.x * w, y: p.y + n.y * w });
      lower.push({ x: p.x - n.x * w, y: p.y - n.y * w });
    }
    const outline = `${poly([CROWN, ...upper, tip, ...lower.reverse()])}Z`;
    const rib: Point[] = [];
    for (let i = 0; i <= 12; i++) rib.push(quad(CROWN, control, tip, (i / 12) * 0.93).p);
    return { outline, rib: poly(rib) };
  });

  return { trunk, fronds };
}
