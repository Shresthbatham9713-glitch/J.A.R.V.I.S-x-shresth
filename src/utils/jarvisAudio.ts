// Precision Web Audio API Engine for J.A.R.V.I.S-x-shresth
// Handles Deep Robotic Male Neural TTS playback (0.88x rate + subtle metallic resonance)
// and original cinematic Red Protocol activation & lockout soundscapes.

let sharedAudioCtx: AudioContext | null = null;
let activeSourceNode: AudioBufferSourceNode | null = null;
let activeStopCallback: (() => void) | null = null;

function getAudioContext(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
  if (!AudioCtx) return null;
  if (!sharedAudioCtx) {
    sharedAudioCtx = new AudioCtx();
  }
  if (sharedAudioCtx.state === 'suspended') {
    sharedAudioCtx.resume().catch(() => {});
  }
  return sharedAudioCtx;
}

export function stopActiveNeuralAudio(): void {
  if (activeSourceNode) {
    try {
      activeSourceNode.onended = null;
      activeSourceNode.stop();
      activeSourceNode.disconnect();
    } catch {
      // ignore if already stopped
    }
    activeSourceNode = null;
  }
  if (activeStopCallback) {
    const cb = activeStopCallback;
    activeStopCallback = null;
    cb();
  }
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

export interface NeuralPlaybackOptions {
  rate: number; // default 0.88x
  volume: number; // 0.1 - 1.0
  metallicResonance: boolean;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (err: unknown) => void;
}

/**
 * Plays server-generated Gemini 3.8 Neural Male TTS WAV audio through a
 * calibrated deep baritone + subtle futuristic metallic resonance Web Audio chain.
 */
export async function playNeuralTtsWav(
  base64Wav: string,
  options: NeuralPlaybackOptions
): Promise<void> {
  stopActiveNeuralAudio();

  const ctx = getAudioContext();
  if (!ctx) {
    throw new Error('Web Audio API unavailable');
  }
  if (ctx.state === 'suspended') {
    await ctx.resume();
  }

  const arrayBuffer = base64ToArrayBuffer(base64Wav);
  const audioBuffer = await ctx.decodeAudioData(arrayBuffer);

  const source = ctx.createBufferSource();
  source.buffer = audioBuffer;

  // Measured, calm, authoritative cadence (0.88x default)
  // Slight rate reduction also subtly deepens vocal timbre cleanly without pitch distortion
  const clampedRate = Math.max(0.75, Math.min(1.25, options.rate || 0.88));
  source.playbackRate.value = clampedRate;

  // 1. Deep Baritone Warmth EQ (low shelf @ 145Hz +3.2dB)
  const bassShelf = ctx.createBiquadFilter();
  bassShelf.type = 'lowshelf';
  bassShelf.frequency.value = 145;
  bassShelf.gain.value = 3.2;

  // 2. Crisp Consonant Intelligibility EQ (peaking @ 2600Hz +1.8dB)
  const clarityPeak = ctx.createBiquadFilter();
  clarityPeak.type = 'peaking';
  clarityPeak.frequency.value = 2600;
  clarityPeak.Q.value = 1.1;
  clarityPeak.gain.value = 1.8;

  // Master output gain
  const masterGain = ctx.createGain();
  masterGain.gain.value = Math.max(0.1, Math.min(1.0, options.volume || 1.0));

  // Connect dry clean vocal core
  source.connect(bassShelf);
  bassShelf.connect(clarityPeak);
  clarityPeak.connect(masterGain);

  // 3. Subtle Futuristic Metallic Resonance (ultra-short 8.5ms comb reflection at 12% wet mix)
  // Gives an authentic, refined Iron Man JARVIS acoustic signature without distortion!
  if (options.metallicResonance) {
    const delayNode = ctx.createDelay(0.05);
    delayNode.delayTime.value = 0.0085; // 8.5ms metallic cavity resonance

    const metallicBandpass = ctx.createBiquadFilter();
    metallicBandpass.type = 'bandpass';
    metallicBandpass.frequency.value = 1350;
    metallicBandpass.Q.value = 2.2;

    const feedbackGain = ctx.createGain();
    feedbackGain.gain.value = 0.22; // gentle, non-ringing decay

    const wetGain = ctx.createGain();
    wetGain.gain.value = 0.13; // subtle futuristic sheen, zero distortion

    clarityPeak.connect(delayNode);
    delayNode.connect(metallicBandpass);
    metallicBandpass.connect(feedbackGain);
    feedbackGain.connect(delayNode);
    metallicBandpass.connect(wetGain);
    wetGain.connect(masterGain);
  }

  masterGain.connect(ctx.destination);

  activeSourceNode = source;
  activeStopCallback = () => {
    options.onEnd?.();
  };

  source.onended = () => {
    if (activeSourceNode === source) {
      activeSourceNode = null;
      activeStopCallback = null;
      options.onEnd?.();
    }
  };

  options.onStart?.();
  source.start(0);
}

/**
 * Original cinematic soundscape played when RED PROTOCOL is activated.
 * Synthesized cleanly via Web Audio API: deep sub-bass ignition sweep + crimson harmonic lock chord.
 */
export function playRedProtocolActivationSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const master = ctx.createGain();
    master.gain.setValueAtTime(0.001, now);
    master.gain.exponentialRampToValueAtTime(0.28, now + 0.12);
    master.gain.exponentialRampToValueAtTime(0.18, now + 0.85);
    master.gain.exponentialRampToValueAtTime(0.0008, now + 1.65);
    master.connect(ctx.destination);

    // Sub-bass power surge
    const subOsc = ctx.createOscillator();
    subOsc.type = 'sawtooth';
    subOsc.frequency.setValueAtTime(52, now);
    subOsc.frequency.exponentialRampToValueAtTime(110, now + 0.45);
    subOsc.frequency.exponentialRampToValueAtTime(65, now + 1.5);

    const subFilter = ctx.createBiquadFilter();
    subFilter.type = 'lowpass';
    subFilter.frequency.setValueAtTime(220, now);
    subFilter.frequency.exponentialRampToValueAtTime(980, now + 0.45);
    subFilter.frequency.exponentialRampToValueAtTime(260, now + 1.5);

    subOsc.connect(subFilter);
    subFilter.connect(master);
    subOsc.start(now);
    subOsc.stop(now + 1.65);

    // Tactical harmonic lock-in pings (D minor cinematic triad)
    const freqs = [293.66, 440.0, 587.33];
    freqs.forEach((f, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      const startT = now + 0.22 + idx * 0.09;
      osc.frequency.setValueAtTime(f, startT);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, startT);
      g.gain.exponentialRampToValueAtTime(0.14, startT + 0.04);
      g.gain.exponentialRampToValueAtTime(0.0008, startT + 0.85);

      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(startT);
      osc.stop(startT + 0.9);
    });
  } catch {
    // ignore audio autoplay issues
  }
}

/**
 * Short warning tone when an incorrect PIN triggers the 5-minute lockout.
 */
export function playAccessDeniedSound(): void {
  const ctx = getAudioContext();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    [0, 0.2].forEach((offset) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(195 - offset * 120, now + offset);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 600;

      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0.001, now + offset);
      gain.gain.exponentialRampToValueAtTime(0.18, now + offset + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.17);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + offset);
      osc.stop(now + offset + 0.18);
    });
  } catch {
    // ignore
  }
}
