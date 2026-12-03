// Tiny WebAudio sound effects, synthesised with oscillators: no audio files,
// no network, and a mute toggle. Every sound is original.
let context = null;
let muted = false;

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

function ctx() {
  if (!context) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return null;
    context = new AudioContext();
  }
  if (context.state === 'suspended') context.resume().catch(() => {});
  return context;
}

function tone(freq, at, dur, type = 'sine', vol = 0.08) {
  if (muted) return;
  const c = ctx();
  if (!c) return;
  const osc = c.createOscillator();
  const gain = c.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, c.currentTime + at);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + at + dur);
  osc.connect(gain).connect(c.destination);
  osc.start(c.currentTime + at);
  osc.stop(c.currentTime + at + dur + 0.02);
}

/** Two-note coin ding when a customer pays. */
export function soundCoin() {
  tone(880, 0, 0.09);
  tone(1318, 0.07, 0.14);
}

/** Soft click for buttons. */
export function soundClick() {
  tone(520, 0, 0.05, 'triangle', 0.05);
}

/** Cash-register cha-ching when a stall is built or upgraded. */
export function soundBuild() {
  tone(392, 0, 0.1, 'triangle', 0.07);
  tone(523, 0.09, 0.1, 'triangle', 0.07);
  tone(659, 0.18, 0.16, 'triangle', 0.07);
}

/** Low sting for a bad event. */
export function soundBad() {
  tone(220, 0, 0.18, 'sawtooth', 0.04);
  tone(174, 0.12, 0.24, 'sawtooth', 0.04);
}

/** Short jingle when a day ends in profit. */
export function soundDayEnd() {
  tone(523, 0, 0.12);
  tone(659, 0.1, 0.12);
  tone(784, 0.2, 0.2);
}
