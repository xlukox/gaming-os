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


/** One slot-machine bell: a struck metal tone with the inharmonic overtones that make it sound like a bell. */
function bell(ctx: AudioContext, out: AudioNode, freq: number, start: number, level: number, decay: number) {
  for (const [ratio, part, ring] of [
    [1, 1, 1],
    [2.76, 0.45, 0.5],
    [5.4, 0.2, 0.25],
  ] as const) {
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = freq * ratio;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(level * part, start + 0.004);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + decay * ring);
    osc.connect(gain).connect(out);
    osc.start(start);
    osc.stop(start + decay * ring + 0.05);
  }
}

/** One coin landing in the tray: a very short, bright metallic clink. */
function coin(ctx: AudioContext, out: AudioNode, start: number, level: number) {
  const base = 2200 + Math.random() * 1800;
  for (const [ratio, part] of [
    [1, 1],
    [1.5, 0.7],
  ] as const) {
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.value = base * ratio;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = base * ratio;
    filter.Q.value = 6;
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(level * part, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.09 + Math.random() * 0.05);
    osc.connect(filter).connect(gain).connect(out);
    osc.start(start);
    osc.stop(start + 0.16);
  }
}

/** Coins pouring into the tray: `count` clinks over `seconds`, thickest at the start like a real payout. */
function coinShower(ctx: AudioContext, out: AudioNode, from: number, seconds: number, count: number, level: number) {
  for (let i = 0; i < count; i++) {
    coin(ctx, out, from + seconds * Math.pow(Math.random(), 1.6), level * (0.5 + Math.random() * 0.5));
  }
}

/** Pentatonic run of bells: the "ding-ding-ding-ding" of a slot machine paying out. */
function bellRun(ctx: AudioContext, out: AudioNode, from: number, notes: number, gap: number, level: number) {
  const scale = [784, 880, 1047, 1175, 1319, 1568, 1760, 2093];
  for (let i = 0; i < notes; i++) {
    bell(ctx, out, scale[Math.min(scale.length - 1, i)], from + i * gap, level, 0.9);
  }
}

/** The strip stopped on the winner: a quick casino payout, bells climbing and a handful of coins. */
export function playWin() {
  const a = audio();
  if (!a) return;
  const { ctx, out } = a;
  const now = ctx.currentTime;
  bellRun(ctx, out, now, 6, 0.085, 0.16);
  bell(ctx, out, 2093, now + 0.6, 0.2, 1.6);
  coinShower(ctx, out, now + 0.1, 1.1, 14, 0.07);
}

/**
 * Jackpot, for the most played game: a brass fanfare, waves of bells, a deep thump and a long
 * shower of coins. Lasts about 3.5 seconds.
 */
export function playJackpot() {
  const a = audio();
  if (!a) return;
  const { ctx, out } = a;
  const now = ctx.currentTime;

  // Deep thump as the reels slam shut.
  const thump = ctx.createOscillator();
  thump.type = 'sine';
  thump.frequency.setValueAtTime(140, now);
  thump.frequency.exponentialRampToValueAtTime(40, now + 0.3);
  const thumpGain = ctx.createGain();
  thumpGain.gain.setValueAtTime(0.5, now);
  thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.4);
  thump.connect(thumpGain).connect(out);
  thump.start(now);
  thump.stop(now + 0.45);

  // Brass fanfare: three quick rising stabs, then a long held major chord.
  const brass = (freqs: number[], start: number, length: number, level: number) => {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(900, start);
    filter.frequency.exponentialRampToValueAtTime(3200, start + 0.08);
    filter.frequency.exponentialRampToValueAtTime(1400, start + length);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(level, start + 0.04);
    gain.gain.setValueAtTime(level, start + length * 0.6);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + length);
    filter.connect(gain).connect(out);
    for (const f of freqs) {
      for (const detune of [-6, 6]) {
        const osc = ctx.createOscillator();
        osc.type = 'sawtooth';
        osc.frequency.value = f;
        osc.detune.value = detune;
        osc.connect(filter);
        osc.start(start);
        osc.stop(start + length + 0.05);
      }
    }
  };
  brass([392, 523.25, 659.25], now + 0.05, 0.22, 0.05);
  brass([440, 587.33, 698.46], now + 0.3, 0.22, 0.05);
  brass([523.25, 659.25, 783.99], now + 0.55, 0.22, 0.05);
  brass([523.25, 659.25, 783.99, 1046.5], now + 0.8, 1.9, 0.06);

  // Bells ringing over it in three waves, and the coin shower pouring down.
  bellRun(ctx, out, now + 0.1, 8, 0.07, 0.2);
  bellRun(ctx, out, now + 0.9, 8, 0.06, 0.18);
  bellRun(ctx, out, now + 1.5, 8, 0.05, 0.16);
  bell(ctx, out, 2093, now + 2.0, 0.22, 2.2);
  coinShower(ctx, out, now + 0.2, 3.2, 60, 0.09);

  // Shimmer on top, fading away.
  const shimmer = ctx.createBufferSource();
  shimmer.buffer = noiseBuffer(ctx, 2.5);
  const filter = ctx.createBiquadFilter();
  filter.type = 'highpass';
  filter.frequency.value = 6500;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0.0001, now + 0.3);
  gain.gain.exponentialRampToValueAtTime(0.1, now + 0.8);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 2.8);
  shimmer.connect(filter).connect(gain).connect(out);
  shimmer.start(now + 0.3);
  shimmer.stop(now + 2.8);
}
