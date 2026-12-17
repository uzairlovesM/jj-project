'use client';

import confetti from 'canvas-confetti';

type HapticType = 'tap' | 'dice' | 'capture' | 'check' | 'win';

export function triggerHaptic(type: HapticType) {
  if (typeof window === 'undefined' || typeof navigator === 'undefined') return;
  if (typeof navigator.vibrate !== 'function') return;
  try {
    if (type === 'tap') navigator.vibrate(12);
    else if (type === 'dice') navigator.vibrate([18, 28, 18]);
    else if (type === 'capture') navigator.vibrate([35, 25, 55]);
    else if (type === 'check') navigator.vibrate([45, 30, 45]);
    else navigator.vibrate([40, 30, 60, 30, 100]);
  } catch {
    // ignore unsupported vibration API
  }
}

export function fireVictoryConfetti(theme: 'gold' | 'ruby' | 'chess' = 'gold') {
  if (typeof window === 'undefined') return;
  const palettes: Record<typeof theme, string[]> = {
    gold: ['#facc15', '#fef08a', '#c084fc', '#a855f7', '#ffffff'],
    ruby: ['#ef4444', '#fca5a5', '#facc15', '#ffffff'],
    chess: ['#facc15', '#e5e7eb', '#9333ea', '#1f1033'],
  };
  const colors = palettes[theme];

  try {
    const end = Date.now() + 1400;
    const frame = () => {
      void confetti({
        particleCount: 4,
        angle: 60,
        spread: 58,
        origin: { x: 0, y: 0.72 },
        colors,
        disableForReducedMotion: true,
        zIndex: 120,
      });
      void confetti({
        particleCount: 4,
        angle: 120,
        spread: 58,
        origin: { x: 1, y: 0.72 },
        colors,
        disableForReducedMotion: true,
        zIndex: 120,
      });
      if (Date.now() < end) requestAnimationFrame(frame);
    };
    frame();
  } catch {
    // ignore canvas errors
  }
}

export function fireCaptureSparks(color = '#facc15') {
  if (typeof window === 'undefined') return;
  try {
    void confetti({
      particleCount: 24,
      spread: 70,
      startVelocity: 26,
      scalar: 0.72,
      ticks: 55,
      gravity: 1.2,
      origin: { x: 0.5, y: 0.52 },
      colors: [color, '#ffffff', '#c084fc'],
      disableForReducedMotion: true,
      zIndex: 120,
    });
  } catch {
    // ignore canvas errors
  }
}
