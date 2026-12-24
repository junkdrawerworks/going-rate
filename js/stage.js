// The studio floor every game plays on: the set up top, the announcer's line under it, the controls at the bottom.
// A game never has to clean up. When the player walks off, the stage goes dark: its waits never end and its loops stop.
import { mulberry } from './rng.js';
import { picture, draw } from './items.js';
import * as sound from './sound.js';

export const money = v => '$' + v.toLocaleString('en-US', Number.isInteger(v) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export const cents = v => '$' + v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function h(html) { const d = document.createElement('template'); d.innerHTML = html.trim(); return d.content.firstElementChild; }
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const FAST = () => globalThis.GOING_RATE_FAST || 1; // the tests run the clock faster

export const tag = (text, cls = '') => `<span class="tag ${cls}"><b>${text}</b></span>`;
export const card = (it, { price = null, cls = '', blurb = true } = {}) => `<figure class="prize ${cls}" data-id="${it.item.id}">
  <div class="plinth">${picture(it.item)}${tag(price == null ? '$ ?' : money(price), price == null ? 'blank' : '')}</div>
  <figcaption><b>${it.item.name}</b>${blurb ? `<span>${it.item.blurb}</span>` : ''}</figcaption></figure>`;
export function reveal(el, price, good) {
  const g = el.querySelector('.tag');
  g.className = `tag flip ${good == null ? '' : good ? 'good' : 'bad'}`;
  g.innerHTML = `<b>${money(price)}</b>`;
}

export class Stage {
  constructor(root, id, seed, opts = {}) {
    this.rnd = mulberry(seed); this.opts = opts; this.on = true; this.off = new AbortController(); this.back = -1e9;
    this.root = h(`<div class="stage g-${id}"><div class="set"></div><p class="say" role="status"></p><div class="ctl"></div></div>`);
    root.replaceChildren(this.root);
    [this.set, this.line, this.ctl] = this.root.children;
    this.listen(document, 'visibilitychange', () => { this.back = performance.now(); });
  }
  // Items off the shelves, at this show's prices if it's a show.
  draw(n, tiers, more) { return draw(this.rnd, n, tiers, { price: this.opts.price, ...more }); }
  close() { this.on = false; this.off.abort(); }
  say(text) { this.line.textContent = text; }
  wait(ms) { return new Promise(done => setTimeout(() => this.on && done(), ms / FAST())); }
  // Calls fn(seconds since last time, seconds so far) every frame until it returns true. A slow phone gets all the time
  // that went by, in steps no longer than a slow frame. Time away from the page doesn't count.
  loop(fn) {
    return new Promise(done => {
      let was = performance.now(), sum = 0;
      const frame = now => {
        if (!this.on) return;
        let left = Math.max(0, Math.min(.5, (now - Math.max(was, this.back)) / 1000)); was = now;
        do {
          const dt = Math.min(.05, left); left -= dt; sum += dt * FAST();
          if (fn(dt * FAST(), sum)) { done(sum); return; }
        } while (left > 1e-6 && this.on);
        requestAnimationFrame(frame);
      };
      requestAnimationFrame(frame);
    });
  }
  glide(from, to, secs, fn) {
    if (calm()) secs = Math.min(secs, .2);
    return this.loop((dt, sum) => { const k = Math.min(1, sum / secs); fn(from + (to - from) * (1 - (1 - k) ** 3)); return k >= 1; });
  }
  listen(el, type, fn, more = {}) { el.addEventListener(type, fn, { signal: this.off.signal, ...more }); }
  // A row of buttons; the answer is the value of the one pressed.
  choose(list) {
    return new Promise(done => {
      this.ctl.replaceChildren(h(`<div class="row n${list.length}">${list.map(([label, , cls = '']) => `<button type="button" class="btn ${cls}">${label}</button>`).join('')}</div>`));
      [...this.ctl.querySelectorAll('button')].forEach((b, i) => this.listen(b, 'click', () => { sound.tap(); this.ctl.replaceChildren(); done(list[i][1]); }));
    });
  }
  // What came of the game counts from the moment it's settled, whatever the player does next. Call it as soon as nothing
  // can change it, even if the screen has yet to show it.
  settle(result) { if (this.settled) return; this.settled = true; this.opts.settle?.(result); }
  // How every game ends. The button only moves the screen on.
  async finish(label, result) {
    this.settle(result);
    await this.choose([[label, 1, 'main last']]);
    return result;
  }
  // One big button that's held down. onDown and onUp are called once each.
  hold(label, onDown, onUp) {
    const b = h(`<button type="button" class="btn big hold">${label}</button>`);
    let down = false;
    const press = ev => { if (down || b.disabled) return; ev?.preventDefault(); down = true; b.classList.add('down'); onDown(); };
    const lift = () => { if (!down) return; down = false; b.classList.remove('down'); onUp(); };
    this.listen(b, 'pointerdown', ev => { try { b.setPointerCapture(ev.pointerId); } catch { /* a made-up pointer */ } press(ev); });
    for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) this.listen(b, t, lift);
    this.listen(b, 'contextmenu', ev => ev.preventDefault());
    this.listen(window, 'keydown', ev => { if (ev.key === ' ' && !ev.repeat && b.isConnected) press(ev); else if (ev.key === ' ' && b.isConnected) ev.preventDefault(); });
    this.listen(window, 'keyup', ev => { if (ev.key === ' ') lift(); });
    this.listen(window, 'blur', lift);
    this.ctl.replaceChildren(b);
    return b;
  }
  // A number pad. next() gives the next number entered.
  keypad(digits, action = 'Guess') {
    const el = h(`<div class="pad"><output class="entry" aria-label="Your price">$<span></span></output>
      <div class="keys">${[1, 2, 3, 4, 5, 6, 7, 8, 9, '⌫', 0, action].map(k => `<button type="button" class="key ${typeof k === 'number' ? '' : k === action ? 'go' : 'del'}" ${k === '⌫' ? 'aria-label="Delete"' : ''}>${k}</button>`).join('')}</div></div>`);
    const show = el.querySelector('span');
    let text = '', waiting = null;
    const put = k => {
      if (!waiting) return;
      if (k === 'go') { if (!+text) return; const v = +text, w = waiting; text = ''; waiting = null; show.textContent = ''; el.classList.add('idle'); w(v); return; }
      if (k === 'del') text = text.slice(0, -1); else if (text.length < digits && !(text === '' && k === '0')) text += k;
      sound.tick(); show.textContent = text;
    };
    el.querySelectorAll('.key').forEach(b => this.listen(b, 'click', () => put(b.classList.contains('go') ? 'go' : b.classList.contains('del') ? 'del' : b.textContent)));
    this.listen(window, 'keydown', ev => {
      if (!el.isConnected || ev.ctrlKey || ev.metaKey) return;
      if (/^\d$/.test(ev.key)) put(ev.key); else if (ev.key === 'Backspace') put('del'); else if (ev.key === 'Enter') { ev.preventDefault(); put('go'); }
    });
    this.ctl.replaceChildren(el);
    return { el, next: () => new Promise(done => { waiting = done; el.classList.remove('idle'); }), stop() { waiting = null; } };
  }
}
