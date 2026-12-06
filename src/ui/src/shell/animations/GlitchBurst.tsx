import type { CSSProperties } from 'react';
import { layerClass, scatter, useFinish, useTargetBoxes, type Box, type EffectProps } from './targets';
import './glitch.css';

/** How long the code rain lasts. Kept in step with glitch.css. */
export const GLITCH_MS = 1300;

/** Width of one column of falling code, in pixels. */
const COLUMN = 18;

// Half-width katakana, digits and a few symbols: the classic look of falling "digital code".
const GLYPHS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789:=+*<>Z';

/** A repeatable string of `length` code characters for the given seed. */
export function codeGlyphs(length: number, seed: number): string {
  let text = '';
  for (let i = 0; i < length; i++) text += GLYPHS[Math.floor(scatter(seed + i * 3.7) * GLYPHS.length)];
  return text;
}

/** One falling stream of characters: a dim tail and a bright head at the bottom. */
function Stream({ left, travel, seed }: { left: number; travel: number; seed: number }) {
  const length = 8 + Math.floor(scatter(seed) * 16);
  const text = codeGlyphs(length, seed);
  const style = {
    left,
    '--travel': `${travel}px`,
    '--dur': `${0.55 + scatter(seed + 1) * 0.6}s`,
    '--delay': `${scatter(seed + 2) * 0.45}s`,
  } as CSSProperties;
  return (
    <span className="code-stream" style={style}>
      {text.slice(0, -1)}
      <b>{text.slice(-1)}</b>
    </span>
  );
}

/** One target dissolving into code: dense bright streams over it, a green tint and flickering characters. */
function Decode({ box, seed }: { box: Box; seed: number }) {
  const columns = Math.max(4, Math.floor(box.width / COLUMN));
  return (
    <div className="fx-target code-frame" style={box}>
      <span className="code-tint" />
      <div className="code-clip">
        {Array.from({ length: columns }, (_, i) => (
          <Stream
            key={i}
            left={i * COLUMN + (box.width - columns * COLUMN) / 2}
            travel={box.height + 360}
            seed={seed + i * 41}
          />
        ))}
      </div>
      <span className="code-scan" />
      <span className="code-edge" />
    </div>
  );
}

/** Green code rains down inside the targets only, which dissolve and resolve again. Purely decorative. */
export function GlitchBurst({ selectors, onDone, scope }: EffectProps) {
  const boxes = useTargetBoxes(selectors, scope);
  useFinish(onDone, GLITCH_MS);
  return (
    <div className={layerClass('code-layer', scope)} aria-hidden="true">
      {boxes.map((box, index) => (
        <Decode key={index} box={box} seed={index * 13 + 3} />
      ))}
    </div>
  );
}
