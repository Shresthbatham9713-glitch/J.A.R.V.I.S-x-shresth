// Lightweight Web Audio API Synthesizer for JARVIS X ARCADE
// Zero external sound assets; honors user Sound ON/OFF setting strictly.

let sharedCtx: AudioContext | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctx) return null;
  if (!sharedCtx) {
    sharedCtx = new Ctx();
  }
  if (sharedCtx.state === 'suspended') {
    sharedCtx.resume().catch(() => {});
  }
  return sharedCtx;
}

function playTone(
  enabled: boolean,
  freqStart: number,
  freqEnd: number,
  durationSec: number,
  type: OscillatorType = 'sine',
  gainPeak = 0.12
): void {
  if (!enabled) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    if (freqEnd !== freqStart) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + durationSec);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(gainPeak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + durationSec + 0.015);
  } catch {
    // Non-fatal if browser audio policy blocks before gesture
  }
}

export const arcadeSfx = {
  flap: (on: boolean) => playTone(on, 280, 520, 0.09, 'triangle', 0.1),
  score: (on: boolean) => {
    playTone(on, 587, 880, 0.11, 'sine', 0.11);
  },
  pop: (on: boolean) => playTone(on, 420, 960, 0.08, 'sine', 0.11),
  move: (on: boolean) => playTone(on, 240, 290, 0.045, 'square', 0.04),
  rotate: (on: boolean) => playTone(on, 360, 510, 0.06, 'triangle', 0.06),
  lineClear: (on: boolean) => {
    playTone(on, 523, 784, 0.14, 'triangle', 0.12);
    setTimeout(() => playTone(on, 784, 1046, 0.16, 'sine', 0.11), 85);
  },
  match: (on: boolean) => {
    playTone(on, 520, 740, 0.1, 'sine', 0.1);
    setTimeout(() => playTone(on, 740, 980, 0.12, 'sine', 0.1), 75);
  },
  miss: (on: boolean) => playTone(on, 210, 110, 0.16, 'sawtooth', 0.08),
  tick: (on: boolean) => playTone(on, 660, 660, 0.06, 'sine', 0.08),
  start: (on: boolean) => {
    playTone(on, 440, 660, 0.1, 'triangle', 0.1);
    setTimeout(() => playTone(on, 660, 880, 0.15, 'triangle', 0.11), 90);
  },
  win: (on: boolean) => {
    playTone(on, 523, 659, 0.12, 'triangle', 0.11);
    setTimeout(() => playTone(on, 659, 784, 0.12, 'triangle', 0.11), 100);
    setTimeout(() => playTone(on, 784, 1046, 0.22, 'sine', 0.13), 200);
  },
  gameOver: (on: boolean) => {
    playTone(on, 330, 220, 0.18, 'sawtooth', 0.09);
    setTimeout(() => playTone(on, 220, 120, 0.28, 'sawtooth', 0.09), 150);
  },
};
