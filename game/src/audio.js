// audio.js — tiny WebAudio synth: card snaps, suit chimes, hits, fanfare.
// No audio files, no network; created lazily on first user gesture.

let context = null;

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, start, duration, type = 'sine', gain = 0.08) {
  const ctx = ensureContext();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
  amp.gain.setValueAtTime(gain, ctx.currentTime + start);
  amp.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + start + duration);
  osc.connect(amp).connect(ctx.destination);
  osc.start(ctx.currentTime + start);
  osc.stop(ctx.currentTime + start + duration + 0.02);
}

const SUIT_PITCH = { ember: 220, tide: 330, gale: 440, stone: 165 };

export function playCardSnap(suit) {
  tone(SUIT_PITCH[suit] || 300, 0, 0.16, 'triangle', 0.1);
  tone((SUIT_PITCH[suit] || 300) * 1.5, 0.05, 0.14, 'sine', 0.06);
}

export function playHitSound(big) {
  tone(big ? 90 : 130, 0, 0.22, 'sawtooth', big ? 0.12 : 0.07);
}

export function playCounterChime() {
  [660, 880, 1320].forEach((f, i) => tone(f, i * 0.07, 0.18, 'sine', 0.07));
}

export function playTurnChime() { tone(520, 0, 0.12, 'sine', 0.05); }

export function playWinFanfare() {
  [392, 523, 659, 784, 1046].forEach((f, i) => tone(f, i * 0.13, 0.34, 'triangle', 0.09));
}

export function playLossDrone() {
  [220, 196, 165, 110].forEach((f, i) => tone(f, i * 0.22, 0.4, 'sine', 0.08));
}
