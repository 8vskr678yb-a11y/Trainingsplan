// Signal am Ende der Pause. Hinweis: iOS Safari unterstützt navigator.vibrate nicht,
// deshalb zusätzlich ein kurzer Ton (Web Audio) und ein visuelles Blinken.

let ctx: AudioContext | null = null;

/** Muss in einem Tap-Handler aufgerufen werden, damit iOS Audio erlaubt. */
export function unlockAudio() {
  try {
    const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!ctx) ctx = new AC();
    if (ctx.state === 'suspended') void ctx.resume();
  } catch {
    /* kein Audio */
  }
}

function beep(freq: number, at: number, dur = 0.18) {
  if (!ctx) return;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.type = 'square';
  o.frequency.value = freq;
  g.gain.setValueAtTime(0.0001, ctx.currentTime + at);
  g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + at + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + dur);
  o.connect(g).connect(ctx.destination);
  o.start(ctx.currentTime + at);
  o.stop(ctx.currentTime + at + dur + 0.02);
}

export function alarm(opts: { vibrate: boolean; sound: boolean }) {
  if (opts.vibrate && 'vibrate' in navigator) navigator.vibrate([300, 120, 300, 120, 500]);
  if (opts.sound) {
    beep(880, 0);
    beep(880, 0.3);
    beep(1320, 0.6, 0.35);
  }
}

/** Kurzer Ton (z.B. Countdown-Phasenwechsel). */
export function blip(sound: boolean, high = false) {
  if (sound) beep(high ? 1320 : 880, 0, 0.12);
  if ('vibrate' in navigator) navigator.vibrate(80);
}

export const tick = () => {
  if ('vibrate' in navigator) navigator.vibrate(15);
};
