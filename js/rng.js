// Dice that can be rolled again: the same seed gives the same show, on every phone.
export function hashSeed(s) {
  let h = 2166136261;
  for (const ch of String(s)) h = Math.imul(h ^ ch.codePointAt(0), 16777619);
  return h >>> 0;
}
export function mulberry(a) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
export const pick = (rnd, a) => a[Math.floor(rnd() * a.length)];
export function shuffle(rnd, a) {
  a = [...a];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// Browsers work out Math.exp, log, cos and ** each in their own way, and the last digit of the answer can differ. Once in a
// long while that's a dollar on somebody's bid. So whatever the dice decide goes by these instead. They're only adding,
// multiplying, dividing and square roots, which come out the same everywhere.
export function exp(x) {
  const k = Math.round(x / Math.LN2), r = x - k * Math.LN2; let sum = 1;
  for (let n = 18; n; n--) sum = 1 + sum * r / n;
  for (let i = Math.abs(k); i; i--) sum *= k < 0 ? .5 : 2;
  return sum;
}
export function ln(x) {
  let k = 0; for (; x > 1.5; k++) x /= 2; for (; x < .75; k--) x *= 2;
  const s = (x - 1) / (x + 1); let sum = 0;
  for (let n = 23; n > 0; n -= 2) sum = sum * s * s + 1 / n;
  return k * Math.LN2 + 2 * s * sum;
}
// The cosine of so much of a turn, from 0 to 1.
export function cosine(turn) {
  const t = turn > .5 ? 1 - turn : turn, back = t > .25, a = 2 * Math.PI * (back ? .5 - t : t); let sum = 1;
  for (let n = 22; n; n -= 2) sum = 1 - sum * a * a / (n * (n - 1));
  return back ? -sum : sum;
}
// A bell curve, for the rivals' guesses.
export const normal = rnd => Math.sqrt(-2 * ln(1 - rnd())) * cosine(rnd());
