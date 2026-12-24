// Every sound in the studio, made on the spot with Web Audio (no files to load). It starts off.
const KEY = 'going-rate.sound';
let ctx = null;
let on = (() => { try { return localStorage.getItem(KEY) === 'on'; } catch { return false; } })();
export const enabled = () => on;
export function setEnabled(v) { on = !!v; try { localStorage.setItem(KEY, on ? 'on' : 'off'); } catch { /* not kept */ } if (on) tap(); }

function ac() {
  if (!on) return null;
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { return null; } }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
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
export const peg = () => tone({ freq: 900 + Math.random() * 900, dur: .06, type: 'triangle', gain: .05 });
export const thunk = () => { tone({ freq: 140, dur: .14, type: 'triangle', gain: .25, slide: .6 }); burst({ dur: .04, freq: 900, q: 2, gain: .2 }); };
export const ding = () => { tone({ freq: 1319, dur: .5, gain: .12 }); tone({ freq: 2637, dur: .35, gain: .05 }); };
export const gavel = () => { burst({ dur: .06, freq: 1100, q: 3, gain: .5 }); burst({ dur: .06, freq: 1000, q: 3, gain: .4, at: .16 }); };
export const splash = () => burst({ dur: .5, freq: 700, q: .6, gain: .18, type: 'lowpass' });
export const whistle = () => { tone({ freq: 1500, dur: 1.2, gain: .09, slide: 1.5 }); tone({ freq: 1520, dur: 1.2, gain: .07, slide: 1.52 }); };
export const cluck = () => { tone({ freq: 620, dur: .06, type: 'square', gain: .04, slide: .7 }); tone({ freq: 780, dur: .1, type: 'square', gain: .04, slide: .6, at: .09 }); };
export function win(big = false) {
  const run = big ? [523, 659, 784, 1047, 784, 1047, 1319, 1568] : [523, 659, 784, 1047];
  run.forEach((f, i) => { tone({ freq: f, dur: .22, type: 'triangle', gain: .12, at: i * .1 }); tone({ freq: f / 2, dur: .18, type: 'square', gain: .025, at: i * .1 }); });
}
export const lose = () => { tone({ freq: 262, dur: .28, type: 'triangle', gain: .12, slide: .94 }); tone({ freq: 208, dur: .6, type: 'triangle', gain: .12, slide: .8, at: .28 }); };
