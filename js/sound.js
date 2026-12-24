// Every sound in the studio, made on the spot with Web Audio (no files to load). It starts off.
const KEY = 'going-rate.sound';
let ctx = null;
let on = (() => { try { return localStorage.getItem(KEY) === 'on'; } catch { return false; } })();
export const enabled = () => on;
export function setEnabled(v) { on = !!v; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* not kept */ } if (on) wake()?.then(tap); else hush(); }

// While a game is being caught up to where it was left (stage.js), none of it is heard.
let muted = false;
export const mute = v => { muted = v; };
const hush = () => { ctx?.suspend().catch(() => {}); };
// Starts the engine, or starts it again after it was hushed or something else took it (a phone call leaves it neither
// running nor suspended).
function wake() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  return ctx.state === 'closed' ? null : ctx.resume().catch(() => {});
}
// The engine, if it's running. While it isn't, sounds are left out: they'd all go off at once when it came back.
function ac() {
  if (!on || muted || document.hidden) return null;
  if (ctx?.state === 'running') return ctx;
  wake(); return null;
}
globalThis.document?.addEventListener('visibilitychange', () => { if (document.hidden) hush(); else if (on && ctx) wake(); });
function burst({ dur = .05, freq = 3000, q = 1, gain = .3, type = 'bandpass', at = 0 } = {}) {
  const a = ac(); if (!a) return;
  const when = a.currentTime + at, b = a.createBuffer(1, Math.max(1, Math.floor(a.sampleRate * dur)), a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = b; f.type = type; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(gain, when); g.gain.exponentialRampToValueAtTime(.001, when + dur);
  s.connect(f).connect(g).connect(a.destination); s.start(when); s.stop(when + dur + .02);
}
function tone({ freq = 440, dur = .15, type = 'sine', gain = .15, at = 0, slide = 0 } = {}) {
  const a = ac(); if (!a) return;
  const when = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, when);
  if (slide) o.frequency.exponentialRampToValueAtTime(freq * slide, when + dur);
  g.gain.setValueAtTime(0, when); g.gain.linearRampToValueAtTime(gain, when + .01); g.gain.exponentialRampToValueAtTime(.001, when + dur);
  o.connect(g).connect(a.destination); o.start(when); o.stop(when + dur + .02);
}
export const tap = () => burst({ dur: .02, freq: 2000, q: 2, gain: .15 });
export const tick = (gain = .12, freq = 4200) => burst({ dur: .015, freq, q: 5, gain });
export const peg = (row = 4) => tone({ freq: 1750 - row * 115 + Math.random() * 250, dur: .06, type: 'triangle', gain: .05 });
export const drop = () => tone({ freq: 1250 + Math.random() * 350, dur: .06, gain: .07, slide: .55 });
// A cable letting go of a strand.
export const twang = () => { tone({ freq: 220, dur: .5, type: 'sawtooth', gain: .07, slide: .55 }); tone({ freq: 660, dur: .3, type: 'triangle', gain: .08, slide: .5 }); burst({ dur: .03, freq: 2500, q: 2, gain: .2 }); };
export const thunk = () => { tone({ freq: 140, dur: .14, type: 'triangle', gain: .25, slide: .6 }); burst({ dur: .04, freq: 900, q: 2, gain: .2 }); };
export const ding = () => { tone({ freq: 1319, dur: .5, gain: .12 }); tone({ freq: 2637, dur: .35, gain: .05 }); };
export const gavel = () => { burst({ dur: .06, freq: 1100, q: 3, gain: .5 }); burst({ dur: .06, freq: 1000, q: 3, gain: .4, at: .16 }); };
export const splash = () => burst({ dur: .5, freq: 700, q: .6, gain: .18, type: 'lowpass' });
// A little engine that coughs, and then the last of the water going up the hose.
export const pump = () => { for (let i = 0; i < 9; i++) tone({ freq: 78 + (i % 2) * 14, dur: .09, type: 'square', gain: .05, slide: .7, at: i * .13 }); burst({ dur: 1.1, freq: 420, q: 3, gain: .08, type: 'lowpass', at: .15 }); [300, 240, 330].forEach((f, i) => tone({ freq: f, dur: .09, gain: .06, slide: 1.6, at: 1.1 + i * .1 })); };
// Water getting hotter: a hiss, longer the more it got, over a note that goes the way the price does.
export const sizzle = (up, add) => { burst({ dur: .12 + add / 80, freq: 5200, q: .7, gain: .05 + add / 500 }); tone({ freq: up ? 392 : 523, dur: .14, type: 'triangle', gain: .09, slide: up ? 1.335 : .749 }); };
export const whistle = () => { tone({ freq: 1500, dur: 1.2, gain: .09, slide: 1.5 }); tone({ freq: 1520, dur: 1.2, gain: .07, slide: 1.52 }); };
// A telephone at the other end of the line: two soft rings. And one that's in use.
export const ring = () => [0, .32].forEach(at => { for (let i = 0; i < 6; i++) tone({ freq: i % 2 ? 480 : 440, dur: .06, gain: .06, at: at + i * .04 }); });
export const busy = () => [0, .28].forEach(at => tone({ freq: 310, dur: .16, type: 'triangle', gain: .07, at }));
// Paper tearing, and plastic that stretches until it doesn't, with a can getting away.
export const rip = () => { for (let i = 0; i < 9; i++) burst({ dur: .05, freq: 3400 - i * 190, q: .8, gain: .12 + i % 3 * .05, type: 'highpass', at: i * .035 }); };
export const snap = () => { [.18, .3, .4].forEach(at => burst({ dur: .05, freq: 1500, q: 4, gain: .08, at })); burst({ dur: .05, freq: 2400, q: 1, gain: .35, at: .5 }); for (let i = 0; i < 6; i++) burst({ dur: .05, freq: 500 + i % 2 * 160, q: 5, gain: .16 - i * .02, at: .8 + i * .15 }); };
export const cluck = () => { tone({ freq: 620, dur: .06, type: 'square', gain: .04, slide: .7 }); tone({ freq: 780, dur: .1, type: 'square', gain: .04, slide: .6, at: .09 }); };
export function win(big = false) {
  const run = big ? [523, 659, 784, 1047, 784, 1047, 1319, 1568] : [523, 659, 784, 1047];
  run.forEach((f, i) => { tone({ freq: f, dur: .22, type: 'triangle', gain: .12, at: i * .1 }); tone({ freq: f / 2, dur: .18, type: 'square', gain: .025, at: i * .1 }); });
}
export const lose = () => { tone({ freq: 262, dur: .28, type: 'triangle', gain: .12, slide: .94 }); tone({ freq: 208, dur: .6, type: 'triangle', gain: .12, slide: .8, at: .28 }); };
