/**
 * Sounds of the game picker, made on the fly with the browser's sound synthesiser: no sound files to ship.
 * Everything stays quiet if the system has no audio output.
 */

let context: AudioContext | null = null;
let master: GainNode | null = null;

const MUTE_KEY = 'gamingos.picker.muted';

export function isMuted(): boolean {
  try {
    return localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setMuted(muted: boolean) {
  try {
    localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // Without storage the choice simply lasts until the app closes.
  }
}

/** Must first be called from a click: browsers only allow sound after the user has done something. */
function audio(): { ctx: AudioContext; out: GainNode } | null {
  if (isMuted()) return null;
  try {
    if (!context) {
      context = new AudioContext();
      master = context.createGain();
      master.gain.value = 0.55;
      // A gentle limiter so overlapping clicks never crackle.
      const limiter = context.createDynamicsCompressor();
      limiter.threshold.value = -12;
      limiter.ratio.value = 8;
      master.connect(limiter).connect(context.destination);
    }
    if (context.state === 'suspended') void context.resume();
    return { ctx: context, out: master! };
  } catch {
    return null;
  }
}

/** Wakes the sound system up; call it from the click that opens the picker. */
export function primeSound() {
  audio();
}

function noiseBuffer(ctx: AudioContext, seconds: number): AudioBuffer {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * seconds), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buffer;
}

/** A soft rising whoosh as the strip starts moving. */
export function playStart() {
  const a = audio();
  if (!a) return;
  const { ctx, out } = a;
  const now = ctx.currentTime;
  const source = ctx.createBufferSource();
  source.buffer = noiseBuffer(ctx, 1.2);
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.Q.value = 1.2;
  filter.frequency.setValueAtTime(300, now);
  filter.frequency.exponentialRampToValueAtTime(2600, now + 0.5);
  filter.frequency.exponentialRampToValueAtTime(900, now + 1.1);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.35, now + 0.18);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
  source.connect(filter).connect(gain).connect(out);
  source.start(now);
  source.stop(now + 1.2);
}

/**
 * One click as a cover passes the marker. `speed` (0 to 1) makes fast clicks lighter and higher,
 * slow ones fuller, the way a real ratchet sounds.
 */
export function playTick(speed: number) {
  const a = audio();
  if (!a) return;
  const { ctx, out } = a;
  const now = ctx.currentTime;
  const s = Math.min(1, Math.max(0, speed));
  const osc = ctx.createOscillator();
  osc.type = 'triangle';
  const pitch = 1500 + s * 900 + Math.random() * 80;
  osc.frequency.setValueAtTime(pitch, now);
  osc.frequency.exponentialRampToValueAtTime(pitch * 0.55, now + 0.04);
  const gain = ctx.createGain();
  const level = 0.22 - s * 0.1;
  gain.gain.setValueAtTime(level, now);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
  // A short snap of noise on top gives the click its edge.
  const snap = ctx.createBufferSource();
  snap.buffer = noiseBuffer(ctx, 0.02);
  const snapFilter = ctx.createBiquadFilter();
  snapFilter.type = 'highpass';
  snapFilter.frequency.value = 3000;
  const snapGain = ctx.createGain();
  snapGain.gain.setValueAtTime(level * 0.6, now);
  snapGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.02);
  osc.connect(gain).connect(out);
  snap.connect(snapFilter).connect(snapGain).connect(out);
  osc.start(now);
  osc.stop(now + 0.06);
  snap.start(now);
  snap.stop(now + 0.02);
}

/** A bright rising chord with a shimmer when the strip stops on the winner. */
export function playWin() {
  const a = audio();
  if (!a) return;
  const { ctx, out } = a;
  const now = ctx.currentTime;
  // C major arpeggio up to the octave, then held as a chord.
  [523.25, 659.25, 783.99, 1046.5].forEach((freq, i) => {
    const start = now + i * 0.07;
    for (const [type, detune, level] of [
      ['sine', 0, 0.18],
      ['triangle', 7, 0.06],
    ] as const) {
      const osc = ctx.createOscillator();
      osc.type = type;
      osc.frequency.value = freq;
      osc.detune.value = detune;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.0001, start);
      gain.gain.exponentialRampToValueAtTime(level, start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 1.4);
      osc.connect(gain).connect(out);
      osc.start(start);
      osc.stop(start + 1.5);
    }
  });
  // Shimmer: high, airy noise fading away.
  const shimmer = ctx.createBufferSource();
  shimmer.buffer = noiseBuffer(ctx, 1.2);
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 6000;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now + 0.2);
  gain.gain.exponentialRampToValueAtTime(0.12, now + 0.3);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 1.3);
  shimmer.connect(filter).connect(gain).connect(out);
  shimmer.start(now + 0.2);
  shimmer.stop(now + 1.4);
}
