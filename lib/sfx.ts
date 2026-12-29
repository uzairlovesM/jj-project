'use client';

const MUTE_KEY = 'nexora:sfx:muted';

let sharedCtx: AudioContext | null = null;

function getCtx(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  try {
    const AudioCtor =
      window.AudioContext || (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtor) return null;
    if (!sharedCtx) sharedCtx = new AudioCtor();
    if (sharedCtx.state === 'suspended') void sharedCtx.resume();
    return sharedCtx;
  } catch {
    return null;
  }
}

export function isSfxMuted(): boolean {
  if (typeof window === 'undefined') return true;
  try {
    return window.localStorage.getItem(MUTE_KEY) === '1';
  } catch {
    return false;
  }
}

export function setSfxMuted(muted: boolean) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(MUTE_KEY, muted ? '1' : '0');
  } catch {
    // ignore storage errors
  }
}

function tone(freq: number, duration: number, type: OscillatorType = 'sine', volume = 0.04, delay = 0) {
  if (isSfxMuted()) return;
  const ctx = getCtx();
  if (!ctx) return;
  const now = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + duration + 0.02);
}

export const sfx = {
  tap() {
    tone(520, 0.06, 'triangle', 0.03);
  },
  send() {
    tone(420, 0.09, 'sine', 0.035, 0);
    tone(660, 0.11, 'sine', 0.03, 0.04);
  },
  pop() {
    tone(580, 0.07, 'sine', 0.045);
    tone(880, 0.09, 'triangle', 0.035, 0.03);
  },
  win() {
    tone(523.25, 0.14, 'triangle', 0.045, 0);
    tone(659.25, 0.14, 'triangle', 0.045, 0.09);
    tone(783.99, 0.24, 'triangle', 0.05, 0.18);
  },
  error() {
    tone(190, 0.14, 'sawtooth', 0.025, 0);
    tone(150, 0.18, 'sawtooth', 0.02, 0.08);
  },
};
