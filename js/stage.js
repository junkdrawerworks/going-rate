// The studio floor every game plays on: the set up top, the announcer's line under it, the controls at the bottom.
// A game never has to clean up. When the player walks off, the stage goes dark: its waits never end and its loops stop.
// Whatever the player settles goes through move(), which keeps it. Given what was kept (moves and draft) and the same dice,
// the same game is played again up to there, all at once and in silence, and then it's the player's turn. What came of the
// last move is shown again, in case they never saw it.
import { mulberry } from './rng.js';
import { picture, draw } from './items.js';
import * as sound from './sound.js';
import { easy } from './store.js';

export const money = v => '$' + v.toLocaleString('en-US', Number.isInteger(v) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const cents = v => '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
// A game's record, when there's nothing better to say.
export const wins = g => `Won ${g.wins} of ${g.plays}`;
// The way it's said: '19 cents', not '$0.19'.
export const aloud = v => { const c = Math.round(v * 100); return c < 100 ? `${c} cent${c === 1 ? '' : 's'}` : money(c / 100); };
export const nth = i => ['1st', '2nd', '3rd', '4th', '5th'][i];
export function h(html) { const d = document.createElement('template'); d.innerHTML = html.trim(); return d.content.firstElementChild; }
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
// What a game says about a button that's held, the first time: there's a keyboard where there's a mouse.
export const holdTo = what => (matchMedia('(pointer: fine)').matches ? `Hold the button to ${what}, or hold Space.` : `Hold to ${what}.`);
const FAST = () => globalThis.GOING_RATE_FAST || 1; // the tests run the clock faster

// The last thing pressed anywhere, by finger, mouse or key. `again` is a press in the same place as the one before it,
// or the same with Enter or Space, which is what the second half of a double tap looks like. `at` is when it was made, not
// when the page got to it, and `was` when the one before was. `number` is when a digit was typed, if that was the last key,
// and `sent` is an Enter that came straight after one.
let last = { x: -99, y: -99, key: false, go: false, on: null, again: false, at: -1e9, was: -1e9, number: -1e9, sent: false };
const goes = ev => ev.key === 'Enter' || ev.key === ' ';
globalThis.addEventListener?.('pointerdown', ev => { last = { ...last, was: last.at, at: timed(ev), x: ev.clientX, y: ev.clientY, key: false, go: false, on: ev.target, again: !last.key && Math.hypot(ev.clientX - last.x, ev.clientY - last.y) < 24 }; }, true);
globalThis.addEventListener?.('keydown', ev => { if (!ev.repeat) last = { ...last, was: last.at, at: timed(ev), key: true, go: goes(ev), on: ev.target, again: last.key && last.go && goes(ev), number: /^\d$/.test(ev.key) ? timed(ev) : -1e9, sent: ev.key === 'Enter' && timed(ev) - last.number < 1500 }; }, true);
// A click with no finger behind it is as good as a key: a screen reader's, say.
globalThis.addEventListener?.('click', ev => { if (!ev.detail && !last.key) last = { ...last, key: true, go: false, on: ev.target, again: false }; }, true);
// Whether the last press was one of those. Then the focus follows what comes up. After a finger or a mouse it's left alone.
export const byKey = () => last.key;
const EASY = .5; // how fast a clock the player's up against runs, once they've asked to take their time
const NEW = 350, SHORT = 200, LONG = 350; // ms: how long a control is new for, the shortest hold that was meant, and the longest tap
export const clock = () => performance.now() * FAST();
// When a finger or a key went down or came up, on the clock the frames go by. A phone that's busy says so late. (After a
// sleep the two clocks can part, and then it's now.)
export const when = (ev, now = performance.now()) => { const t = ev.timeStamp; return t <= now && t > now - 500 ? t : now; };
// The same on clock(), which the tests run faster.
export const timed = ev => when(ev) * FAST();
// The press going on now is the second half of a double tap, on something that only came up (at `up`) with the first half.
// A quick press anywhere else counts, and so does the second of two on something that was there for the first.
export const hurried = (up, now = clock()) => last.again && last.was <= up && now - up < NEW;

// Words for somebody who's listening instead of looking.
export const sr = text => `<span class="sr">${text}</span>`;
export const tag = (text, cls = '') => `<span class="tag ${cls}" ${cls === 'blank' ? 'role="img" aria-label="no price yet"><b aria-hidden="true">' : '><b>'}${text}</b></span>`;
export const card = (it, { price = null, cls = '', blurb = true } = {}) => `<figure class="prize ${cls}" data-id="${it.item.id}">
  <div class="plinth"><div class="disc">${picture(it.item)}${tag(price == null ? '$ ?' : money(price), price == null ? 'blank' : '')}</div></div>
  <figcaption><b>${it.item.name}</b>${blurb ? `<span>${it.item.blurb}</span>` : ''}</figcaption></figure>`;
export function reveal(el, price, good) {
  const g = el.querySelector('.tag');
  g.className = `tag flip ${good == null ? '' : good ? 'good' : 'bad'}`;
  g.removeAttribute('role'); g.removeAttribute('aria-label'); g.innerHTML = `<b>${money(price)}</b>`;
}

// The button or link a key was pressed on.
export const control = ev => ev.target.closest?.('button, a, [role=button]') || null;

// How each thing that can be said a few ways was said last time, by the first of them.
const before = new Map();

export class Stage {
  constructor(root, id, seed, opts = {}) {
    this.rnd = mulberry(seed); this.opts = opts; this.on = true; this.off = new AbortController(); this.up = this.back = this.marked = -1e9;
    this.moves = [...(opts.moves || [])]; this.draft = opts.draft ?? null; this.step = 0; this.redoing = this.moves.length > 0; sound.mute(this.redoing);
    // What a game multiplies the seconds by when there's no stopping to think: a price that climbs, a hook, a pump. It's the same for as long
    // as the game's up. What's kept of a move never goes by it, so a part can be left at one pace and gone on with at the other.
    this.pace = easy() ? EASY : 1;
    this.root = h(`<div class="stage g-${id}"><div class="set"></div><p class="say" role="status"></p><p class="sr" role="status"></p><div class="ctl"></div></div>`);
    root.replaceChildren(this.root);
    [this.set, this.line, this.aside, this.ctl] = this.root.children;
    // The first line goes in a frame after the announcer does, or a screen reader has nothing to notice the change in.
    this.fresh = true; requestAnimationFrame(() => requestAnimationFrame(() => { if (this.fresh && this.on) { this.fresh = false; this.say(this.text); } }));
    this.listen(document, 'visibilitychange', () => { this.back = performance.now(); });
    // A key held down isn't pressed again by the next control to come up, and nor is one pressed twice in a hurry. (A
    // button that's held looks after itself.) An Enter that was sending a number isn't for a button that took the pad's
    // place while it was being typed.
    this.listen(window, 'keydown', ev => {
      const on = control(ev), ours = this.ctl.contains(on);
      if (!goes(ev) || (on && !ours) || (this.ctl.querySelector('.hold') && (!on || on.matches('.hold')))) return;
      if (ev.repeat ? ours : this.early(ev) || (last.sent && ours && !on.matches('.key'))) { ev.preventDefault(); ev.stopImmediatePropagation(); }
    }, { capture: true });
  }
  // Items off the shelves, at this show's prices if it's a show.
  draw(n, tiers, more) { return draw(this.rnd, n, tiers, { price: this.opts.price, ...more }); }
  close() { this.on = false; this.off.abort(); sound.mute(false); }
  // The player's off. What's being held is let go of, so it counts for what it had got to.
  leave() { this.letGo?.(); this.keep(); this.close(); }
  // Something only the player can settle: ask() waits for it, and what it gives is kept before anything comes of it, so
  // leaving never buys another go. It has to be plain JSON. ok() says whether one that was kept makes sense here: a new
  // version may have changed the game, and then the player's asked from there on.
  async move(ask, ok = () => true) {
    if (this.redoing) {
      const v = this.moves[this.step];
      if (ok(v)) { if (++this.step === this.moves.length) this.live(); return v; }
      this.moves.length = this.step; this.draft = null; this.live();
    }
    const v = await ask();
    if (!this.on) return new Promise(() => {});
    this.moves.length = this.step; this.moves[this.step++] = v; this.draft = null; this.keep();
    return v;
  }
  // What it comes to if it's cut off now: a paddle that's up, a pump that's running. With nothing, that's not a move after all.
  // It's saved now and then as it goes, and at once with `now`.
  mark(v, now = v === undefined) {
    this.moves.length = this.step; if (v !== undefined) this.moves[this.step] = v;
    if (now || performance.now() - this.marked > 250) { this.marked = performance.now(); this.keep(); }
  }
  // Something the player's part-way through and can still change: hens half sorted, a truck half loaded.
  sketch(draft) { this.draft = draft; this.keep(); }
  keep() { if (this.on && !this.settled && !this.redoing) this.opts.keep?.(this.moves, this.draft); }
  live() { this.redoing = false; sound.mute(false); }
  say(text) { this.text = text; if (this.fresh) return; this.line.textContent = text; this.aside.textContent = ''; }
  // One of a few ways to say the same thing, and never the way it was said last time. It's not the show's dice that pick, or
  // the rest of the show wouldn't be the same for everyone.
  one(ways) {
    const rest = ways.filter(w => w !== before.get(ways[0])), way = rest[Math.floor(Math.random() * rest.length)];
    before.set(ways[0], way); return way;
  }
  // In very big type the page is longer than the screen. What's about to happen is at the top of it.
  fromTop() { if (!this.redoing) scrollTo(0, 0); }
  // For somebody who's listening: what everybody else can see for themselves. The announcer's line stays as it is.
  tell(text) { if (!this.redoing) this.aside.textContent = text; }
  wait(ms) { return this.redoing ? Promise.resolve() : new Promise(done => setTimeout(() => this.on && done(), ms / FAST())); }
  clock() { return clock(); }
  // When something was pressed or let go of, on that clock.
  at(ev) { const now = performance.now(); return this.clock() - (now - when(ev, now)) * FAST(); }
  // Calls fn(seconds since last time, seconds so far) every frame until it returns true. A slow phone gets all the time
  // that went by, in steps no longer than a slow frame. Time away from the page doesn't count. until() is when it was all
  // over, once it is: the last step goes no further than that, and goes back if a frame has already been past it. hurry() has
  // that step now, without waiting for the next frame: there may not be one.
  loop(fn, until) {
    if (this.redoing) { let sum = 0; while (!fn(.05, sum += .05)) if (sum > 600) throw new Error('it never ends'); return Promise.resolve(sum); }
    return new Promise(finished => {
      let was = performance.now(), sum = 0, next = 0, ended = false;
      const done = v => { ended = true; finished(v); }, end = until || (() => Infinity);
      if (until) this.hurry = () => { if (until() === Infinity) return; cancelAnimationFrame(next); frame(performance.now()); };
      const frame = now => {
        if (!this.on || ended) return;
        const at = end(), over = at < Infinity;
        let left = Math.max(over ? -Math.min(.5, sum / FAST()) : 0, Math.min(.5, ((over ? at : now) - (at < this.back ? was : Math.max(was, this.back))) / 1000)); was = now;
        do {
          const dt = Math.min(.05, left); left -= dt; sum += dt * FAST();
          if (fn(dt * FAST(), sum)) { done(sum); return; }
        } while (left > 1e-6 && this.on);
        if (over) done(sum); else next = requestAnimationFrame(frame);
      };
      next = requestAnimationFrame(frame);
    });
  }
  glide(from, to, secs, fn, ease = k => 1 - (1 - k) ** 3) {
    if (calm()) secs = Math.min(secs, .2);
    return this.loop((dt, sum) => { const k = Math.min(1, sum / secs); fn(from + (to - from) * ease(k)); return k >= 1; });
  }
  listen(el, type, fn, more = {}) { el.addEventListener(type, fn, { signal: this.off.signal, ...more }); }
  // Puts up a control or a row of them. After a key, the focus goes to the main one, or the first.
  show(el) {
    this.ctl.replaceChildren(el); this.up = this.clock();
    this.focus(el.matches('button') ? el : el.querySelector('.main, .hold') || el.querySelector('button'));
  }
  focus(el) { if (last.key) el?.focus({ preventScroll: true }); }
  // The press going on now is the second half of a double tap, on a control that only came up with the first half.
  early(ev) { return hurried(this.up, this.at(ev)); }
  // Calls fn when button b is pressed. Letting go over it of something pressed elsewhere isn't pressing it. With `long`, nor
  // is holding it down: that calls long instead.
  press(b, fn, long) {
    let meant = false, since = 0;
    this.listen(b, 'pointerdown', ev => { meant = !this.early(ev); since = this.at(ev); });
    if (long) this.listen(b, 'pointerup', ev => { if (meant && this.at(ev) - since > LONG) { meant = false; long(); } });
    this.listen(b, 'click', ev => { if (!ev.detail || (meant && b.contains(last.on))) fn(ev); }); // detail is 0 from a key
  }
  // A row of buttons; the answer is the value of the one pressed. (ask: by its place in the row, and it's not a move.)
  async choose(list) { return list[await this.move(() => this.ask(list), v => v in list)][1]; }
  ask(list) {
    return new Promise(done => {
      this.show(h(`<div class="row n${list.length}">${list.map(([label, , cls = '']) => `<button type="button" class="btn ${cls}">${label}</button>`).join('')}</div>`));
      [...this.ctl.querySelectorAll('button')].forEach((b, i) => this.press(b, () => { sound.tap(); this.ctl.replaceChildren(); done(i); }));
    });
  }
  // What came of the game counts from the moment it's settled, whatever the player does next. Call it as soon as nothing
  // can change it, even if the screen has yet to show it.
  settle(result) { if (this.settled || !this.on) return; this.live(); this.settled = true; this.opts.settle?.(result); }
  // How every game ends. The button only moves the screen on.
  async finish(label, result) {
    this.settle(result);
    await this.ask([[label, 1, 'main last']]);
    return result;
  }
  // One big button that's held down, by one finger or key at a time. onDown and onUp are called once each, onUp with the
  // moment it was let go, for loop: what counts is what the screen had got to then, not by the next frame. How long it was
  // held goes by the finger too, however late the page heard of it. A press too short to be meant calls slip instead of onUp,
  // if there is one. `above` is what goes over it: another button, or a word.
  // For somebody who can't hold, a click with no finger or key behind it (a screen reader's, a switch's, a voice's) presses,
  // and the next one lets go. The button says `down` in between.
  hold(label, onDown, onUp, { slip, above, down } = {}) {
    const b = h(`<button type="button" class="btn big hold">${label}</button>`);
    let by = null, since = null; // what's holding it: a pointer's id, a key or a click. And since when, once that counts.
    const press = (who, ev) => {
      ev.preventDefault(); if (by?.who === 'click') { by.who = who; return; } if (by != null) return;
      const mine = by = { who }, start = at => { if (by === mine && b.isConnected) { since = at; onDown(); } };
      b.classList.add('down');
      // On a button that's only just come up, it counts once the button's been there long enough, if it's still held.
      if (this.early(ev)) this.wait(NEW - (this.clock() - this.up)).then(() => start(this.clock())); else start(this.at(ev));
    };
    const lift = (ev, who) => {
      if (by == null || (who != null && by.who !== who)) return;
      const held = since == null ? null : this.at(ev) - since; by = since = null; b.classList.remove('down'); b.textContent = label;
      if (held != null) { (slip && held < SHORT ? slip : onUp)(when(ev)); this.hurry?.(); }
    };
    this.letGo = () => lift({ timeStamp: performance.now() });
    this.listen(b, 'pointerdown', ev => { if (ev.button > 0 || (by != null && by.who !== 'click')) return; try { b.setPointerCapture(ev.pointerId); } catch { /* a made-up pointer */ } press(ev.pointerId, ev); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) this.listen(b, t, ev => lift(ev, ev.pointerId));
    this.listen(b, 'contextmenu', ev => ev.preventDefault());
    this.listen(b, 'click', ev => { if (ev.detail) return; if (by?.who === 'click') lift(ev); else if (by == null && !this.early(ev)) { press('click', ev); b.textContent = down; } });
    // Space holds it from anywhere but another button or link, and Enter when it has the focus.
    this.listen(window, 'keydown', ev => { const on = control(ev); if (b.isConnected && (on === b ? goes(ev) : !on && ev.key === ' ')) { if (ev.repeat) ev.preventDefault(); else press(ev.key, ev); } });
    this.listen(window, 'keyup', ev => { if (goes(ev) && control(ev) === b) ev.preventDefault(); lift(ev, ev.key); }); // or some browsers click it then
    for (const t of ['blur', 'pagehide']) this.listen(window, t, ev => lift(ev));
    this.listen(document, 'visibilitychange', ev => { if (document.hidden) lift(ev); });
    if (above) { const box = h('<div class="over"></div>'); box.append(above, b); this.show(box); } else this.show(b);
    return b;
  }
  // A number pad. next() gives the next number entered, which is a move. In between it's dimmed and stays where it is, until something else
  // is put up in its place.
  keypad(digits, action = 'Guess') {
    const el = h(`<div class="pad"><output class="entry" aria-label="Your price">$<span></span></output>
      <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, action].map(k => `<button type="button" class="key ${k === 0 ? 'nil' : typeof k === 'number' ? '' : k === action ? 'go' : 'del'}" ${k === '⌫' ? 'aria-label="Delete"' : ''}>${k}</button>`).join('')}</div></div>`);
    const show = el.querySelector('span');
    const keys = el.querySelectorAll('.key'), idle = on => { el.classList.toggle('idle', on); keys.forEach(b => b.setAttribute('aria-disabled', on)); };
    let text = '', waiting = null, tabbed = false; // tabbed: a key of the pad has the focus, and it got there by keyboard
    const put = k => {
      if (!waiting) return;
      if (k === 'go') { if (!+text) return; const v = +text, w = waiting; text = ''; waiting = null; show.textContent = ''; idle(true); w(v); return; }
      if (k === 'del') text = text.slice(0, -1); else if (text.length < digits && !(text === '' && k === '0')) text += k;
      sound.tick(); show.textContent = text;
    };
    // A key counts as the finger comes down, so two thumbs can overlap: a browser sends no click then, nor for a thumb that
    // slides. The click that does come after a press is that press again. One by itself is from a key or a screen reader.
    keys.forEach(b => {
      const k = b.classList.contains('go') ? 'go' : b.classList.contains('del') ? 'del' : b.textContent, up = () => b.classList.remove('down'); let pressed = false;
      this.listen(b, 'pointerdown', ev => { if (ev.button > 0) return; pressed = true; if (this.early(ev)) return; if (waiting) b.classList.add('down'); put(k); });
      for (const t of ['pointerup', 'pointercancel', 'pointerleave']) this.listen(b, t, up);
      this.listen(b, 'click', ev => { if (!ev.detail || !pressed) put(k); pressed = false; });
    });
    this.listen(el, 'focusin', () => { tabbed = last.key; });
    this.listen(window, 'keydown', ev => {
      if (!el.isConnected || ev.ctrlKey || ev.metaKey) return;
      const on = control(ev);
      if (/^\d$/.test(ev.key)) put(ev.key); else if (ev.key === 'Backspace') put('del'); else if (ev.key === 'Enter' && (!on || (el.contains(on) && !tabbed))) { ev.preventDefault(); put('go'); }
    });
    idle(true); this.ctl.replaceChildren(el); this.up = this.clock();
    return { el, next: () => this.move(() => new Promise(done => { waiting = done; idle(false); }), v => Number.isInteger(v) && v > 0 && v < 10 ** digits), stop() { waiting = null; text = show.textContent = ''; idle(true); } };
  }
}
