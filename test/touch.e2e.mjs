// Real fingers and real keys, at the speed people use them:  node test/touch.e2e.mjs [part of a name]  (needs Playwright)
// Each part goes wrong without what it's named after. The ones about taps run the game's clock at half speed, so that a
// tap is still a short one on a busy machine.
import assert from 'node:assert/strict';
import { site, text } from './site.mjs';

const { base, phone, problems, close } = await site();
const pause = (p, ms) => p.waitForTimeout(ms), say = p => text(p, '.say'), num = t => Number(t.replace(/[^\d.]/g, ''));
const open = async (p, id) => { await p.goto('about:blank'); await p.goto(`${base}#${id}`); await p.click('#play'); await p.waitForFunction(() => document.querySelector('.say')?.textContent); };
const said = (p, re, ms = 6000) => p.waitForFunction(([s, f]) => new RegExp(s, f).test(document.querySelector('.say').textContent), [re.source, re.flags], { timeout: ms });
// While your paddle's up the line says who has dropped out, if anybody has.
const CLIMB = /^Going up…$|’s out at \$|(are|all) out\./;
const middle = async (p, sel) => { const b = await p.locator(sel).first().boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2]; };
// Fingers, by number: down(1, x, y), move and up. The others stay where they are.
async function hand(p, c) {
  const cdp = await c.newCDPSession(p), on = new Map(), send = type => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: [...on].map(([id, [x, y]]) => ({ id, x, y })) });
  const f = {
    down: (id, x, y) => { on.set(id, [x, y]); return send('touchStart'); }, move: (id, x, y) => { on.set(id, [x, y]); return send('touchMove'); },
    // Only the finger that lifts is named.
    up: async id => { const [x, y] = on.get(id); on.delete(id); await cdp.send('Input.dispatchTouchEvent', on.size ? { type: 'touchEnd', touchPoints: [{ id, x, y }] } : { type: 'touchEnd', touchPoints: [] }); },
    tap: async (x, y, ms = 40) => { await f.down(1, x, y); await pause(p, ms); await f.up(1); },
    double: async sel => { const [x, y] = await middle(p, sel); await f.tap(x, y); await pause(p, 60); await f.tap(x, y); },
  };
  return f;
}
const hold = async (p, f, ms) => { const [x, y] = await middle(p, '.hold'); await f.down(1, x, y); await pause(p, ms); await f.up(1); };
const dollars = async p => num(await text(p, '.wheels'));

const parts = {
  async 'a double tap in Pecking Order leaves the second go'(p, c) {
    const f = await hand(p, c); await open(p, 'pecking-order'); await f.double('.ctl button');
    if (/sitting on|whole coop|All five/.test(await say(p))) return; // dealt in order, one time in 120
    await pause(p, 600);
    assert.match(await say(p), /Swap some, and have one more go/); const b = p.locator('.ctl button');
    assert.equal(await b.textContent(), 'Move a hen first'); assert.ok(await b.isDisabled());
    // A swap turns it on, and swapping back turns it off.
    const swap = async () => { await p.locator('.perches button').nth(0).tap(); await p.locator('.perches button').nth(1).tap(); };
    // Each hen has the number of the perch she was on, and it goes with her. A swap's said aloud, and so is one that's picked.
    const chips = () => p.locator('.perches .tag').allTextContents().then(a => a.join()), names = () => p.locator('.perches b').evaluateAll(a => a.filter(b => b.parentElement.matches('button')).map(b => b.textContent)), was = await names();
    assert.equal(await chips(), '1st go: 1,1st go: 2,1st go: 3,1st go: 4,1st go: 5'); assert.match(await say(p), /^(None|1|2|3) of them (was|were) on the right perch\./);
    await p.locator('.perches button').nth(0).tap(); assert.equal(await say(p), 'Now tap the one she trades with.'); assert.equal(await p.locator('.perches [aria-pressed=true]').count(), 1); await p.locator('.perches button').nth(1).tap(); assert.match(await say(p), /Swap some, and have one more go/);
    assert.equal(await chips(), '1st go: 2,1st go: 1,1st go: 3,1st go: 4,1st go: 5'); assert.equal(await p.locator('.moved').count(), 2); assert.equal(await p.locator('.stage > .sr').textContent(), `1st: ${was[1]}. 2nd: ${was[0]}.`); assert.equal(await p.locator('.perches [aria-pressed=true]').count(), 0); await swap(); assert.equal(await p.locator('.moved').count(), 0);
    await swap(); assert.equal(await b.textContent(), 'Final order'); assert.ok(await b.isEnabled());
    await swap(); assert.ok(await b.isDisabled()); await swap(); await b.tap(); await said(p, /^\d of 5\.|is yours/, 20000);
  },
  async 'a price turns over without a jerk, and the name beside it stays put'(p) {
    await open(p, 'measure-up'); const at = () => p.locator('.disc .tag').evaluate(t => { const b = t.getBoundingClientRect(); return [b.left, b.top, b.width, b.height]; });
    const flat = await p.evaluate(async () => { const { reveal } = await import('/js/stage.js'); reveal(document.querySelector('.bench'), 1234, true); const a = document.querySelector('.disc .tag').getAnimations()[0]; a.pause(); a.currentTime = 399.9; return true; });
    assert.ok(flat); const turning = await at(); await p.evaluate(() => document.querySelector('.disc .tag').getAnimations()[0].finish()); const still = await at();
    turning.forEach((v, i) => assert.ok(Math.abs(v - still[i]) < 1, `it jumps from ${turning} to ${still}`));
    await open(p, 'pecking-order'); const names = () => p.locator('.perches b').evaluateAll(a => Object.fromEntries(a.filter(b => b.parentElement.matches('button')).map(b => [b.textContent, [b.offsetWidth, b.offsetHeight]]))), was = await names();
    await p.tap('.ctl button'); await p.waitForSelector('.ctl button'); await pause(p, 700);
    if (!await p.locator('.last').count()) { await p.locator('.perches button').nth(0).tap(); await p.locator('.perches button').nth(1).tap(); await p.tap('.ctl button'); }
    await p.waitForSelector('.last', { timeout: 15000 }); assert.deepEqual(await names(), was);
  },
  async 'a double tap in Measure Up leaves the last lock'(p, c) {
    const f = await hand(p, c);
    for (;;) { await open(p, 'measure-up'); await p.tap('.ctl button'); await said(p, /measures up|One more lock/); if (/One more/.test(await say(p))) break; }
    await pause(p, 800); await f.double('.ctl button'); await pause(p, 800);
    assert.equal(await text(p, '.ctl button'), 'Lock'); await p.tap('.ctl button'); await said(p, /^Locked at/);
  },
  async 'a double tap in Gumdrop leaves the first ball in your hand'(p, c) {
    const f = await hand(p, c); await open(p, 'gumdrop');
    for (let i = 0; i < 4; i++) { await p.locator('.pickme').first().tap(); await pause(p, 750); if (i < 3) await p.tap('.ctl button'); }
    await f.double('.ctl button'); await pause(p, 800);
    assert.equal(await p.locator('.balls circle').count(), 0); assert.match(await say(p), /Slide along the glass|Last one/);
    await p.tap('.ctl button'); await p.waitForSelector('.balls circle', { state: 'attached' });
    // The next one is aimed by the finger that's been on the glass since before it was ready. Another changes nothing.
    const box = await p.locator('.machine').boundingBox(), y = box.y + box.height / 2, aim = async () => num(await p.locator('.aim').getAttribute('transform'));
    await f.down(1, box.x + 60, y); await p.waitForFunction(() => document.querySelector('.last') || document.querySelector('.ctl button'), null, { timeout: 15000 });
    if (await p.locator('.last').count()) return; // there was only the one
    await f.move(1, box.x + 70, y); await f.move(1, box.x + 90, y); const at = await aim(); assert.ok(at < 100, `it's still at ${at}`);
    await f.down(2, box.x + box.width - 60, y); await pause(p, 60); assert.equal(await aim(), at); await f.up(2); await pause(p, 60);
    assert.equal(await p.locator('.balls circle').count(), 0, 'the second finger dropped it'); await f.up(1); await p.waitForSelector('.balls circle', { state: 'attached' });
  },
  async 'a tap isn’t a bid, and a double tap on Next lot isn’t one either'(p, c) {
    const f = await hand(p, c); await open(p, 'paddle-up'); const opens = await text(p, '.ask');
    await hold(p, f, 60); await pause(p, 300);
    assert.equal(await say(p), 'Keep holding. Letting go is your bid.'); assert.equal(await text(p, '.ask'), opens);
    assert.equal(await p.locator('.paddles .up').count(), 1); assert.equal(await p.locator('.paddles .down').count(), 0); assert.equal(await p.locator('.paddles i').allTextContents().then(a => a.join('')), '');
    await hold(p, f, 700); await p.waitForSelector('.ctl .main'); assert.match(await say(p), /^(Sold|Over|\w+ was closer)/); await pause(p, 800);
    await f.double('.ctl .main'); await pause(p, 500);
    assert.equal(await text(p, '.lot-n'), 'Lot 2 of 3'); assert.match(await say(p), /^Bidding opens/); assert.equal(await p.locator('.paddles .down').count(), 0);
    // Next lot and straight into a hold still gets the paddle up.
    await hold(p, f, 700); await p.waitForSelector('.ctl .main'); await pause(p, 800); const [x, y] = await middle(p, '.ctl .main');
    await f.tap(x, y); await pause(p, 60); await f.down(1, x, y); await pause(p, 1400); assert.match(await say(p), CLIMB); await f.up(1); await said(p, /^You’re out at/, 500);
  },
  async 'a tap on the pump costs nothing, and a short second squeeze counts'(p, c) {
    const f = await hand(p, c); await open(p, 'fill-er-up'); await hold(p, f, 60); await pause(p, 300);
    assert.equal(await say(p), 'Hold it down to pump.'); assert.equal(await dollars(p), 0);
    await hold(p, f, 1600); await p.waitForSelector('.ctl .plain'); const was = await dollars(p); assert.ok(was > .5, `${was} in 0.8 s`); await pause(p, 800);
    await hold(p, f, 90); await p.waitForSelector('.last'); assert.ok(await dollars(p) > was);
  },
  async 'the same thumb in the same place pumps twice'(p, c) {
    const f = await hand(p, c), at = () => p.locator('.hold').boundingBox();
    for (const [width, height] of [[390, 844], [375, 553], [844, 390]]) {
      await p.setViewportSize({ width, height }); await open(p, 'fill-er-up'); const box = await at(), x = box.x + 40, y = box.y + box.height / 2, wheels = await p.locator('.wheels').boundingBox();
      await f.down(1, x, y); await pause(p, 500); await f.up(1); await p.waitForSelector('.ctl .plain'); const was = await dollars(p);
      assert.deepEqual(await at(), box, 'the button moved'); assert.deepEqual(await p.locator('.wheels').boundingBox(), wheels, 'the wheels moved');
      // Holding the other one isn't leaving it there. A tap is.
      if (width === 375) { const [a, b] = await middle(p, '.ctl .plain'); await pause(p, 400); await f.down(1, a, b); await pause(p, 500); await f.up(1); await pause(p, 60); assert.match(await say(p), /^A tap leaves it there/); await f.tap(a, b); await p.waitForSelector('.last'); assert.equal(await dollars(p), was); continue; }
      await pause(p, 100); await f.down(1, x, y); await pause(p, 700); await f.up(1); await p.waitForSelector('.last'); assert.ok(await dollars(p) > was, `it stopped at ${was}, at ${width} x ${height}`);
    }
  },
  async 'the drip counts up, and then you hear how it went'(p, c) {
    const f = await hand(p, c);
    for (const calm of [false, true]) {
      await p.emulateMedia({ reducedMotion: calm ? 'reduce' : 'no-preference' }); await open(p, 'fill-er-up');
      await p.evaluate(() => { const seen = globalThis.seen = []; (function look() { seen.push([document.querySelector('.say').textContent, Number(document.querySelector('.wheels').textContent.slice(1))]); if (document.querySelector('.wheels')) requestAnimationFrame(look); })(); });
      await hold(p, f, 1900); await p.waitForSelector('.ctl .plain'); const seen = await p.evaluate(() => globalThis.seen), drip = seen.filter(x => x[0] === 'Drip…').map(x => x[1]), end = drip.at(-1), all = [...new Set(drip)];
      assert.deepEqual(drip, [...drip].sort((a, b) => a - b)); if (calm) assert.equal(all.length, 1); else assert.ok(all.length > 3 && all.at(-1) - all.at(-2) < .025, `${all}`);
      for (const [line, v] of seen.slice(seen.findLastIndex(x => x[0] === 'Drip…') + 1)) { assert.equal(v, end); assert.match(line, /to go/); }
    }
  },
  async 'a pump that pays nothing in a show is still a truck'(p, c) {
    const f = await hand(p, c); await p.goto(`${base}#garage`);
    await p.evaluate(async () => { const { newShow } = await import('/js/show.js'); localStorage.setItem('going-rate.v1', JSON.stringify({ other: { ...newShow(5), at: 3, marks: ['🟥', '🟥', '🟥'] } })); });
    await p.goto(`${base}#show`); await p.click('#play'); await hold(p, f, 700); await p.waitForSelector('.ctl .plain'); assert.match(await say(p), /to go\. That’s a pickup as it stands\.$/);
    await pause(p, 400); await p.tap('.ctl .plain'); await p.waitForSelector('.last'); await pause(p, 400); await p.tap('.last'); await p.waitForSelector('#next');
    assert.equal(await text(p, 'main h2'), 'A pickup'); assert.match(await text(p, '.result'), /Stopped \$[\d.]+ short\. That’s your truck for the last part\./);
  },
  async 'a double tap on a card doesn’t press the next one'(p, c) {
    // On a phone this size the button that goes on to the next part is where that part's Play comes up.
    await p.setViewportSize({ width: 360, height: 640 }); const f = await hand(p, c);
    await p.goto(`${base}#garage`); const show = await p.evaluate(async () => { const { lineup, newShow } = await import('/js/show.js'); let s = 0; while (lineup(s)[1].id !== 'measure-up') s++; return newShow(s); });
    await p.evaluate(show => localStorage.setItem('going-rate.v1', JSON.stringify({ other: show })), show); await p.goto(`${base}#show`); await p.click('#play'); await pause(p, 800); // or the first hold is the second half of a double tap itself
    for (let i = 0; i < 3; i++) { await hold(p, f, 700); await p.waitForSelector(i < 2 ? '.ctl .main' : '.last'); await pause(p, 800); if (i < 2) { await p.tap('.ctl .main'); await pause(p, 800); } }
    await f.double('.last'); await pause(p, 300); assert.ok(await p.locator('#next').count(), 'the result went by unseen');
    const [x, y] = await middle(p, '#next'); await f.tap(x, y); await pause(p, 60); await f.tap(x, y); await pause(p, 300);
    assert.equal(await p.locator('.stage').count(), 0, 'the next part started by itself'); const play = await p.locator('#play').boundingBox(); assert.ok(y > play.y && y < play.y + play.height, 'Play isn’t where the button was, so this shows nothing');
    await pause(p, 500); await f.tap(x, y); await p.waitForSelector('.stage');
  },
  async 'a second finger doesn’t end a hold'(p, c) {
    const f = await hand(p, c); await open(p, 'paddle-up'); const [x, y] = await middle(p, '.hold');
    await f.down(1, x, y); await pause(p, 400); await f.down(2, x + 80, y); await pause(p, 60); await f.up(2); await pause(p, 200);
    assert.match(await say(p), CLIMB); const at = num(await text(p, '.ask')); await pause(p, 500); assert.ok(num(await text(p, '.ask')) > at);
    // Nor does sliding off. The finger that pressed does.
    await f.move(1, x, 200); await pause(p, 200); assert.match(await say(p), CLIMB); await f.up(1); await said(p, /^You’re out at/, 500);
  },
  async 'what counts is when you let go, however slow the phone'(p) {
    // The same hold, drawn at 60 frames a second and at 22, on a clock that's moved on by hand. `late` is how long the phone
    // takes to say the finger's up: by then it may have drawn past it.
    const held = async (id, ms, every, late) => {
      await open(p, id); await pause(p, 50);
      return p.evaluate(async ([ms, every, late]) => {
        let t = performance.now(), at = null; const due = [], b = document.querySelector('.hold'), point = type => b.dispatchEvent(new PointerEvent(type, { pointerId: 1, bubbles: true, cancelable: true }));
        performance.now = () => t; Object.defineProperty(Event.prototype, 'timeStamp', { get: () => at ?? t }); window.requestAnimationFrame = f => due.push(f);
        const breath = () => new Promise(done => { const c = new MessageChannel(); c.port1.onmessage = done; c.port2.postMessage(0); });
        const start = t; point('pointerdown'); await breath();
        for (let n = 1; start + n * every < start + ms + late; n++) { t = start + n * every; for (const f of due.splice(0)) f(t); await breath(); }
        t = start + ms + late; at = start + ms; point('pointerup'); at = null; t += every; for (const f of due.splice(0)) f(t); await breath();
        return Number(document.querySelector('.wheels, .ask').textContent.replace(/[^\d.]/g, ''));
      }, [ms, every, late]);
    };
    await p.addInitScript(() => { let a = 7; Math.random = () => { a = a + 1831565813 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; });
    for (const [id, ms, near] of [['fill-er-up', 3100, .021], ['paddle-up', 900, 1]]) {
      const all = []; for (const [every, late] of [[1000 / 60, 0], [45, 0], [45, 40], [1000 / 60, 30]]) all.push(await held(id, ms, every, late));
      assert.ok(all[0] > 10 && Math.max(...all) - Math.min(...all) <= near, `${id}: ${all}`);
    }
  },
  async 'taking your time, the auction, the tape and the pump run at half speed, and nothing else does'(p) {
    // The same deal each time, on a clock that's moved on by hand: what's on the screen after `ms`.
    await p.addInitScript(() => { let a = 7; Math.random = () => { a = a + 1831565813 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; });
    const after = async (id, sel, ms, easy) => {
      await p.goto(`${base}#garage`); await p.evaluate(v => localStorage.setItem('going-rate.easy', v), easy ? 'on' : 'off'); await p.goto('about:blank'); await p.goto(`${base}#${id}`); await p.waitForSelector('#play');
      return p.evaluate(async ([sel, ms]) => {
        let t = performance.now(); const due = [], q = s => document.querySelector(s); performance.now = () => t; Object.defineProperty(Event.prototype, 'timeStamp', { get: () => t }); window.requestAnimationFrame = f => due.push(f);
        const breath = () => new Promise(done => { const c = new MessageChannel(); c.port1.onmessage = done; c.port2.postMessage(0); });
        const note = /half speed/.test(q('main').textContent); q('#play').click(); await breath(); t += 1000; for (const f of due.splice(0)) f(t); await breath(); const cost = q('.disc') ? q('.disc').parentElement.parentElement.dataset.id : '';
        q('.hold')?.dispatchEvent(new PointerEvent('pointerdown', { pointerId: 1, bubbles: true, cancelable: true })); await breath();
        for (const end = t + ms; t < end;) { t += 20; for (const f of due.splice(0)) f(t); await breath(); }
        return { note, cost, at: q(sel).textContent };
      }, [sel, ms]);
    };
    for (const [id, sel] of [['paddle-up', '.ask'], ['measure-up', '.reading'], ['fill-er-up', '.wheels']]) {
      // (The tape's already running, by half a second, which is the longest a frame counts for.)
      const run = id === 'measure-up' ? 500 : 0, was = await after(id, sel, 1400, false), slow = await after(id, sel, 2800 + run, true), same = await after(id, sel, 1400, true);
      assert.equal(slow.at, was.at, id); assert.notEqual(same.at, was.at); assert.deepEqual([was.note, slow.note], [false, true]); assert.equal(slow.cost, was.cost, 'it’s another deal');
    }
    // The switch is beside Sound, off to start with, and says what it does.
    await p.evaluate(() => localStorage.clear()); await p.goto('about:blank'); await p.goto(base); const label = () => text(p, '#easy'); assert.equal(await label(), 'Take your time: off'); assert.equal(await text(p, '.aisle [role=status]'), '');
    await p.click('#easy'); assert.equal(await label(), 'Take your time: on'); assert.match(await text(p, '.aisle [role=status]'), /^The auction, the tape and the pump run at half speed\./); await p.reload(); assert.equal(await label(), 'Take your time: on');
  },
  async 'a phone that stops to think doesn’t make a bid of a touch, or a lock of a double one'(p, c) {
    // Each is done again if this machine made the finger itself too slow, by the times the browser put on it, or took so long
    // to say so (half a second) that the app goes by when it was told.
    const f = await hand(p, c), busy = ms => p.evaluate(ms => { for (const end = performance.now() + ms; performance.now() < end;); }, ms), gap = () => p.evaluate(() => { const [a, b] = globalThis.at.slice(-2); return b.late > 450 ? 1e9 : b.at - a.at; });
    await p.addInitScript(() => { globalThis.at = []; for (const t of ['pointerdown', 'pointerup']) addEventListener(t, ev => globalThis.at.push({ at: ev.timeStamp, late: performance.now() - ev.timeStamp }), true); });
    await open(p, 'paddle-up'); const [x, y] = await middle(p, '.hold');
    for (let quick = 0; quick < 3;) {
      await f.down(1, x, y); const stuck = busy(300); await pause(p, 60); await f.up(1); await stuck; await pause(p, 60);
      if (await gap() > 180) { await open(p, 'paddle-up'); continue; }
      quick++; assert.equal(await say(p), 'Keep holding. Letting go is your bid.');
    }
    for (;;) {
      await open(p, 'measure-up'); await p.tap('.ctl button'); await said(p, /measures up|One more lock/); if (!/One more/.test(await say(p))) continue;
      await pause(p, 800); const [a, b] = await middle(p, '.ctl button'); await f.tap(a, b, 20);
      const stuck = busy(380); await f.down(1, a, b); await stuck; const soon = await gap() < 330; await f.up(1); await pause(p, 60); if (!soon) continue;
      assert.equal(await text(p, '.ctl button'), 'Lock', 'the second half of a double tap locked it'); return;
    }
  },
  async 'the tape locks where it was when you pressed, however slow the phone'(p) {
    // As above: a press `ms` after the tape sets off, that the phone gets to `late` ms after that.
    await p.addInitScript(() => { let a = 7; Math.random = () => { a = a + 1831565813 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; });
    const locks = async (ms, every, late, type) => {
      await p.goto('about:blank'); await p.goto(`${base}#measure-up`); await p.waitForSelector('#play');
      return p.evaluate(async ([ms, every, late, type]) => {
        let t = performance.now(), at = null; const due = [], q = s => document.querySelector(s), frame = async () => { for (const f of due.splice(0)) f(t); await breath(); };
        performance.now = () => t; Object.defineProperty(Event.prototype, 'timeStamp', { get: () => at ?? t }); window.requestAnimationFrame = f => due.push(f);
        const breath = () => new Promise(done => { const c = new MessageChannel(); c.port1.onmessage = done; c.port2.postMessage(0); });
        q('#play').click(); await breath(); const start = t;
        for (let n = 1; start + n * every < start + ms + late; n++) { t = start + n * every; await frame(); }
        t = start + ms + late; at = start + ms;
        if (type === ' ') window.dispatchEvent(new KeyboardEvent('keydown', { key: ' ', cancelable: true })); else q('.ctl button').dispatchEvent(new (type === 'click' ? MouseEvent : PointerEvent)(type, { bubbles: true, cancelable: true }));
        at = null; t += every; await frame(); const said = q('.reading').textContent; if (q('.say').textContent !== `Locked at ${said}.`) return `${said}, but it said ${q('.say').textContent}`;
        return said;
      }, [ms, every, late, type]);
    };
    // The third is on its way back down.
    for (const [ms, type] of [[1907, 'pointerdown'], [2333, ' '], [5021, 'click']]) {
      const all = []; for (const [every, late] of [[1000 / 60, 0], [50, 0], [100, 0], [1000 / 60, 40], [50, 120], [100, 90]]) all.push(await locks(ms, every, late, type));
      assert.equal(new Set(all).size, 1, `${type} at ${ms} ms: ${all}`);
    }
    // It doesn't reach back for ever.
    assert.equal(await locks(1500, 50, 400, 'pointerdown'), await locks(1750, 50, 0, 'pointerdown'));
  },
  async 'the auction and the pump by clicks alone'(p) {
    // What a screen reader, a switch or a voice sends: a click, and nothing before it.
    const click = sel => p.locator(sel).first().evaluate(b => b.click()), label = () => text(p, '.hold');
    await p.goto(`${base}#paddle-up`); await click('#play'); await said(p, /^Bidding opens/); const opens = num(await text(p, '.ask'));
    await click('.hold'); await pause(p, 700); assert.match(await say(p), CLIMB); assert.equal(await label(), 'Let go'); assert.ok(num(await text(p, '.ask')) > opens);
    await click('.hold'); await p.waitForSelector('.ctl .main'); assert.match(await say(p), /^(Sold|Over|\w+ was closer)/); await click('.ctl .main'); await said(p, /^Bidding opens/);
    // A finger can end what a click began.
    await p.locator('.hold').evaluate(b => b.click()); await pause(p, 500); assert.equal(await label(), 'Let go'); await p.mouse.move(...await middle(p, '.hold')); await p.mouse.down(); await pause(p, 100); assert.match(await say(p), CLIMB); await p.mouse.up(); await said(p, /^You’re out at/, 500);
    await p.goto(`${base}#fill-er-up`); await click('#play'); await said(p, /^Stop at/); await click('.hold'); await pause(p, 700); assert.equal(await label(), 'Stop'); await click('.hold'); await p.waitForSelector('.ctl .plain'); const was = await dollars(p); assert.ok(was > .4);
    await click('.hold'); await pause(p, 500); await click('.hold'); await p.waitForSelector('.last'); assert.ok(await dollars(p) > was); await click('.last'); await p.waitForSelector('#again');
  },
  async 'going away ends a hold'(p, c) {
    const f = await hand(p, c); await open(p, 'paddle-up'); await f.down(1, ...await middle(p, '.hold')); await pause(p, 400);
    await p.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
    await said(p, /^You’re out at/, 500);
  },
  async 'letting go after a spill doesn’t hang up the hose'(p, c) {
    const f = await hand(p, c); await open(p, 'fill-er-up'); const [x, y] = await middle(p, '.hold');
    await f.down(1, x, y); await p.waitForSelector('.last', { timeout: 15000 }); await pause(p, 100); await f.up(1); await pause(p, 400);
    assert.match(await say(p), /^\S+( cents?)? over\./); await p.tap('.last'); await p.waitForSelector('#again');
  },
  async 'four quick digits are those four, and none are taken while the lamps light'(p, c) {
    const f = await hand(p, c);
    for (let i = 0; ; i++) {
      await open(p, 'wrong-number'); const d = (await say(p)).match(/\d/g); assert.match(await say(p), /Tap them on the dial/);
      if (i % 2) d.reverse(); const at = {}; for (const k of d) at[k] = await middle(p, `.spot[data-d="${k}"]`);
      for (const k of d) { await f.tap(...at[k]); await f.tap(...at[k], 20); await pause(p, 150); } // and each of them twice
      const cells = n => p.locator('.calls li').nth(n).locator('span').allTextContents().then(a => a.join(''));
      await p.waitForSelector('.calls .good, .calls .bad', { timeout: 9000 }); assert.equal(await cells(0), d.join('')); assert.equal(await p.locator('.ctl button').count(), 0);
      // (On a busy machine they can come after the lamps, and then they're digits. It's another call then.)
      await p.evaluate(() => { globalThis.late = false; addEventListener('pointerdown', () => { globalThis.late ||= !!document.querySelector('.calls .live'); }, true); });
      for (const k of d.slice(0, 2)) await f.tap(...at[k], 20); const late = await p.evaluate(() => globalThis.late);
      await said(p, /One more call|got through/); if (late || /through/.test(await say(p))) continue;
      await pause(p, 900); assert.equal(await cells(1), '', 'a digit from between the calls'); assert.equal(await p.locator('.num.used').count(), 0);
      // Hanging up part-way costs nothing, and the dial's as it was.
      const line = await say(p); await f.tap(...at[d[0]]); await f.tap(...at[d[1]]); await p.waitForFunction(() => document.querySelectorAll('.calls .live .in').length === 1);
      assert.equal(await p.locator('.num.used').count(), 2); const box = await p.locator('.dial').boundingBox();
      await p.tap('text=Hang up and start over'); await pause(p, 900); assert.equal(await cells(1), ''); assert.equal(await say(p), line); assert.equal(await p.locator('.num.used').count(), 0); assert.equal(await p.locator('.ctl button').count(), 0);
      assert.deepEqual(await p.locator('.dial').boundingBox(), box, 'the dial moved');
      for (const k of [3, 2, 1, 0]) await f.tap(...at[d[k]]); await p.waitForSelector('.last', { timeout: 9000 }); assert.equal(await cells(1), [...d].reverse().join('')); return;
    }
  },
  async 'a press from before the lamps went out isn’t a digit of the next call'(p) {
    for (let i = 0; ; i++) {
      await open(p, 'wrong-number'); const d = (await say(p)).match(/\d/g); if (i % 2) d.reverse(); for (const k of d) await p.keyboard.press(k);
      await said(p, /^Ringing…$/, 9000); await p.mouse.move(...await middle(p, `.spot[data-d="${d[0]}"]`)); await p.mouse.down(); assert.equal(await p.locator('.calls .live').count(), 0);
      await said(p, /One more call|got through/); if (/through/.test(await say(p))) { await p.mouse.up(); continue; }
      await p.mouse.up(); await pause(p, 300); assert.equal(await p.locator('.num.used').count(), 0);
      await p.mouse.down(); await p.mouse.up(); await pause(p, 100); assert.equal(await p.locator('.num.used').count(), 1); return;
    }
  },
  async 'after a call you’re told which places were right'(p) {
    await open(p, 'wrong-number'); const d = (await say(p)).match(/\d/g); for (const k of d) await p.keyboard.press(k); await said(p, /^Ringing…$/, 9000); await said(p, /One more call|got through/);
    const lit = await p.locator('.calls li').first().locator('span').evaluateAll(a => a.map(x => [x.classList.contains('good'), x.getAttribute('aria-label'), x.textContent])), at = lit.flatMap(([ok], i) => (ok ? [['1st', '2nd', '3rd', '4th'][i]] : []));
    assert.deepEqual(lit.map(x => x[1]), lit.map(([ok, , t]) => `${t}, ${ok ? 'right' : 'wrong'} place`)); if (at.length < 4) assert.equal(await say(p), `${at.length ? `The ${at.join(' and ')} ${at.length > 1 ? 'are' : 'is'} right.` : 'None in the right place.'} One more call.`);
  },
  async 'the dial turns under a finger, too'(p, c) {
    const f = await hand(p, c), cells = () => p.locator('.calls li').first().locator('span').allTextContents().then(a => a.join('')), wheel = async () => num(((await p.locator('.wheel').getAttribute('transform')) || 'rotate(0').split(' ')[0]);
    for (;;) {
      await open(p, 'wrong-number'); const [a, b, c, d] = (await say(p)).match(/\d/g), first = await say(p), box = await p.locator('.dial').boundingBox(), mx = box.x + box.width / 2, my = box.y + box.height / 2, r = box.width * .34;
      const far = k => 60 + 30 * (k - 1), at = (k, on = 0) => { const v = (120 - far(k) + on) * Math.PI / 180; return [mx + r * Math.sin(v), my - r * Math.cos(v)]; };
      // From digit k, `share` of the way to the stop, stopping there for `then`.
      const drag = async (k, share, then) => { const n = Math.max(3, Math.ceil(far(k) * Math.abs(share) / 20)); await f.down(1, ...at(k)); for (let i = 1; i <= n; i++) await f.move(1, ...at(k, far(k) * share * i / n)); await then?.(); await f.up(1); };
      // Part of the way isn't a digit, and nor is the wrong way. The wheel goes back, and the line says why.
      await drag(a, .5, async () => { await pause(p, 60); const v = await wheel(); assert.ok(Math.abs(v - far(a) / 2) < 6, `the wheel's at ${v}`); }); await pause(p, 500);
      assert.equal(await cells(), ''); assert.equal(await wheel(), 0); assert.equal(await say(p), 'Take it all the way round to the stop.'); assert.equal(await p.locator('.num.used').count(), 0);
      await drag(b, -.4); await pause(p, 400); assert.equal(await cells(), ''); assert.match(await say(p), /the other way/);
      // All the way is one digit, whatever a second finger does, and the line's back. A little short will do, and so will a tap that slips.
      await drag(a, 1, async () => { const [x, y] = at(b); await f.down(2, x, y); await f.up(2); }); await p.waitForFunction(() => document.querySelectorAll('.calls .in').length === 1); await pause(p, 300); assert.equal(await cells(), a); assert.equal(await say(p), first);
      await drag(b, 1 - 15 / far(b)); await p.waitForFunction(() => document.querySelectorAll('.calls .in').length === 2); assert.equal(await cells(), a + b);
      await f.tap(...at(c)); await f.down(1, ...at(d)); await f.move(1, ...at(d, 7)); await f.up(1);
      await p.waitForSelector('.calls .good, .calls .bad', { timeout: 9000 }); assert.equal(await cells(), a + b + c + d);
      await said(p, /One more call|got through/); if (/through/.test(await say(p))) continue;
      // With a mouse, let go of anywhere, and it isn't also a click. One that wanders off a digit leaves nothing behind.
      const line = await say(p), second = () => p.locator('.calls li').nth(1).locator('span').allTextContents().then(a => a.join('')); await pause(p, 400);
      await p.mouse.move(...at(a)); await p.mouse.down(); await p.mouse.move(mx + r * 1.7, my - r * 1.7); await p.mouse.move(mx, my); await p.mouse.up(); await pause(p, 400);
      await p.mouse.move(...at(a)); await p.mouse.down(); for (let i = 1; i <= 6; i++) await p.mouse.move(...at(a, far(a) * i / 12)); await p.mouse.up(); await pause(p, 600); assert.equal(await second(), ''); assert.equal(await wheel(), 0);
      await p.mouse.move(...at(b)); await p.mouse.down(); for (let i = 1; i <= 12; i++) await p.mouse.move(...at(b, far(b) * i / 11)); await p.mouse.up(); await p.waitForFunction(() => document.querySelectorAll('.calls .live .in').length === 1); await pause(p, 300); assert.equal(await second(), b); assert.equal(await say(p), line); return;
    }
  },
  async 'the kettle only gets hotter for a wrong price, however long that takes'(p) {
    await p.clock.install(); await open(p, 'boiling-point'); const deg = () => text(p, '.deg'), more = async v => { await p.keyboard.type(v); await p.keyboard.press('Enter'); await said(p, /hotter\./); };
    assert.equal(await deg(), '68°'); await p.clock.runFor(300000); assert.equal(await deg(), '68°');
    await more('80'); const hot = await deg(); assert.match(hot, /^(78|98|108)°$/); assert.equal(await p.locator('.heats .lit').count(), 1);
    await p.clock.runFor(300000); assert.equal(await deg(), hot); assert.equal(await p.locator('.whistling').count(), 0); assert.ok(await p.locator('.pad:not(.idle)').count());
  },
  async 'when there’s one price left it could be, the kettle says so'(p) {
    await open(p, 'boiling-point'); let lo = 80, hi = 999;
    for (;;) { // down to one, by going round it
      const line = await say(p), m = line.match(/Between \$(\d+) and \$(\d+)/), one = line.match(/It has to be \$(\d+)\.$/); if (one) { await p.keyboard.type(one[1]); await p.keyboard.press('Enter'); await said(p, /exactly/, 1000); return; }
      assert.doesNotMatch(line, /Between \$(\d+) and \$\1\./); if (/exactly|whistl/.test(line)) { await open(p, 'boiling-point'); [lo, hi] = [80, 999]; continue; }
      if (m) [lo, hi] = [+m[1], +m[2]]; await p.keyboard.type(String(hi - lo > 1 ? (lo + hi) >> 1 : lo)); await p.keyboard.press('Enter'); await p.waitForFunction(was => document.querySelector('.say').textContent !== was, line, { timeout: 3000 });
    }
  },
  // The hook runs the length of the tape in 4.2 seconds. `along` is how much of that it has done.
  async 'the hook keeps the same time on a slow phone'(p) {
    await open(p, 'measure-up');
    // A frame every 100 ms, on a clock that's moved on by hand, once the game has asked it for its next one.
    const secs = await p.evaluate(async () => {
      let t = performance.now(); const real = setTimeout, due = []; performance.now = () => t; window.requestAnimationFrame = f => due.push(f); while (!due.length) await new Promise(done => real(done, 20));
      const hook = document.querySelector('.hook'), run = 312 - hook.firstElementChild.getAttribute('width'), along = () => (parseFloat(hook.getAttribute('transform').slice(10)) - 14) / run * 4.2, frame = async () => { t += 100; for (const f of due.splice(0)) f(t); await new Promise(done => real(done, 0)); };
      await frame(); const from = along(); for (let n = 0; n < 20; n++) await frame(); return along() - from;
    });
    assert.ok(Math.abs(secs - 2) < .05, `it went ${secs} s’ worth in 2`);
  },
  async 'time away from the page doesn’t count'(p) {
    await open(p, 'measure-up'); await p.waitForSelector('.reading:not(:empty)');
    const [before, after] = await p.evaluate(async () => {
      const now = performance.now.bind(performance), raf = requestAnimationFrame.bind(window); let skip = 0;
      performance.now = () => now() + skip; window.requestAnimationFrame = f => raf(t => f(t + skip));
      const hook = document.querySelector('.hook'), run = 312 - hook.firstElementChild.getAttribute('width'), at = () => (parseFloat(hook.getAttribute('transform').slice(10)) - 14) / run * 4.2, frames = async n => { while (n--) await new Promise(raf); };
      await frames(3); const before = at(); skip = 400; document.dispatchEvent(new Event('visibilitychange')); await frames(3); return [before, at()];
    });
    assert.ok(after - before < .3, `it jumped ${after - before} s`);
  },
  async 'the set doesn’t zoom, select or pull to reload, and what’s for copying still selects'(p) {
    const styles = sel => p.evaluate(sel => { const s = getComputedStyle(document.querySelector(sel)), up = e => { const a = []; for (; e; e = e.parentElement) a.push(getComputedStyle(e).touchAction); return a; }; return [getComputedStyle(document.documentElement).overscrollBehaviorY, s.userSelect, up(document.querySelector(sel)).filter(x => x !== 'auto').at(-1) || 'auto', s.touchAction]; }, sel);
    await p.goto(base); assert.deepEqual(await styles('.hero'), ['auto', 'auto', 'auto', 'auto']);
    await open(p, 'wrong-number'); assert.deepEqual((await styles('.spot')).slice(0, 3), ['none', 'none', 'manipulation']);
    await open(p, 'paddle-up'); assert.deepEqual(await styles('.hold'), ['none', 'none', 'manipulation', 'none']);
    await open(p, 'gumdrop'); assert.deepEqual((await styles('.pickme')).slice(0, 3), ['none', 'none', 'manipulation']);
  },
  async 'Going Up and High Water by keyboard alone'(p) {
    const key = k => p.keyboard.press(k), focus = () => p.evaluate(() => document.activeElement.textContent);
    await p.goto(`${base}#going-up`); while (await focus() !== 'Play') await key('Tab'); await key('Enter');
    for (;;) { // The buttons have the focus as they come up. Tab once for the other.
      await p.waitForSelector('.ctl button', { timeout: 8000 }); const on = await focus(); if (await p.locator('.last').count()) { assert.equal(on, await text(p, '.last')); break; }
      assert.equal(on, '▼ Less'); await pause(p, 360); if (Math.random() < .5) await key('Tab'); await key('Enter'); await p.waitForSelector('.ctl button', { state: 'detached' });
    }
    await pause(p, 360); await key('Enter'); await p.waitForSelector('#again');
    await p.goto(`${base}#high-water`); while (await focus() !== 'Play') await key('Tab'); await key('Enter'); await p.waitForSelector('.pad');
    // Enter on a key reached by Tab types it, and Enter on Back leaves.
    while (await focus() !== '4') await key('Tab'); await key('Enter'); assert.equal(await text(p, '.entry'), '$4'); await key('0'); assert.equal(await text(p, '.entry'), '$40');
    await key('Tab'); await key('Shift+Tab'); while (await focus() !== '‹') await key('Shift+Tab'); await key('Enter'); await p.waitForSelector('.hero');
    await p.goto(`${base}#high-water`); await p.click('#play'); await p.click('.key >> nth=3'); await p.click('.key >> nth=10'); await key('Enter'); // clicked, so Enter guesses
    await said(p, /You said \$40|pump’s running/);
    await p.waitForSelector('.ctl button:not(.key)', { timeout: 8000 }); await pause(p, 360); assert.match(await focus(), /Next thing|Fetch a towel/); await key('Enter');
    while (!await p.locator('.last, #again').count()) { if (await p.locator('.pad').count()) { await p.keyboard.type('38'); await key('Enter'); } else if (await p.locator('.ctl button').count()) { await pause(p, 360); await key('Enter'); } await pause(p, 100); }
    await pause(p, 360); if (await p.locator('.last').count()) await key('Enter'); await p.waitForSelector('#again');
  },
  async 'by keyboard, each screen starts from its heading'(p) {
    const key = k => p.keyboard.press(k), on = () => p.evaluate(() => { const e = document.activeElement; return [e.tagName, e.textContent]; });
    await p.goto(base); assert.equal((await on())[0], 'BODY', 'the first page took the focus');
    await p.focus('.g-high-water'); await p.keyboard.down('Enter'); await p.waitForSelector('#play'); const drawn = await p.locator('.title .art').innerHTML(); await pause(p, 100); assert.deepEqual(await on(), ['H2', 'High Water']);
    assert.equal(await p.evaluate(() => getComputedStyle(document.activeElement).outlineStyle), 'none');
    // A key that's still held presses nothing here, even on the button.
    await p.focus('#play'); for (let i = 0; i < 3; i++) await p.keyboard.down('Enter'); await pause(p, 100); assert.ok(await p.locator('#play').count(), 'Play went by itself'); await p.keyboard.up('Enter');
    await key('Enter'); await p.waitForSelector('.pad'); assert.deepEqual(await on(), ['H1', 'High Water']);
    await p.keyboard.type('99'); await key('Enter'); await p.waitForSelector('.last', { timeout: 15000 }); await pause(p, 1600); await key('Enter'); await p.waitForSelector('#again');
    const said = () => p.evaluate(() => { const e = document.activeElement; return [e.tagName, e.textContent, ...(e.getAttribute('aria-describedby') || '').split(' ').map(i => document.getElementById(i)?.textContent)]; });
    const [tag, head, line] = await said(); assert.deepEqual([tag, head], ['H2', 'One wet cat']); assert.notEqual(await p.locator('.result .art').innerHTML(), drawn, 'the cat on the card is still dry'); assert.match(line, /^The water got to \d+ inches: \$\d+ off\.$/);
    // Drawn again, as when another tab saves something, it's left where it was.
    await p.goto(`${base}#garage`); await p.goto(base); await p.focus('.g-gumdrop'); await key('Shift'); await p.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await pause(p, 60); assert.match((await on())[1], /^Gumdrop/);
    // After a screen reader's press too, with the total. After a mouse's, nothing moves.
    await p.goto('about:blank'); await p.goto(`${base}#gumdrop`); const press = sel => p.locator(sel).first().evaluate(b => b.click()); await press('#play');
    for (;;) { await p.waitForSelector('.pickme:not([disabled]), .ctl button', { timeout: 15000 }); if (await p.locator('.last').count()) break; await press('.pickme:not([disabled]), .ctl button'); await pause(p, 30); }
    await press('.last'); await p.waitForSelector('#again'); assert.match((await said()).join('|'), /^H2\|(Sweet|Small change)\|\d gumballs? paid \$[\d,]+\.( \$\d+ short\.)?\|\$[\d,.]+$/);
    await p.click('.back'); await p.waitForSelector('.hero'); assert.equal((await on())[0], 'BODY'); await p.click('.g-gumdrop'); await p.waitForSelector('#play'); assert.equal((await on())[0], 'BODY');
  },
  async 'with less motion asked for, nothing drifts after a wet cat or a hen swap'(p) {
    await p.emulateMedia({ reducedMotion: 'reduce' });
    const still = async (sel, what) => { await pause(p, 400); const at = () => p.evaluate(sel => [document.getAnimations().filter(a => a.playState === 'running').length, ...[...document.querySelectorAll(sel)].map(x => { const b = x.getBoundingClientRect(); return `${b.left} ${b.top}`; })], sel), was = await at(); assert.equal(was[0], 0, what); assert.ok(was.length > 1); for (let i = 0; i < 3; i++) { await pause(p, 200); assert.deepEqual(await at(), was, what); } };
    await open(p, 'high-water'); await p.keyboard.type('99'); await p.keyboard.press('Enter'); await said(p, /one wet cat/i, 8000); await still('.perch, .water', 'the cat drifts');
    await open(p, 'pecking-order'); await p.locator('.perches button').nth(0).tap(); await p.locator('.perches button').nth(3).tap(); assert.equal(await p.evaluate(() => document.getAnimations().filter(a => a.effect.target.matches('li')).length), 0, 'the hens slide'); await still('.perches li', 'the hens slide');
  },
  async 'the first line goes in after the place it goes in'(p) {
    await p.goto(`${base}#high-water`); await p.evaluate(() => { const seen = globalThis.seen = []; new MutationObserver(() => { const s = document.querySelector('.say'); if (s) seen.push(s.textContent); }).observe(document.getElementById('app'), { childList: true, subtree: true }); });
    await p.click('#play'); await said(p, /What does it cost/); assert.equal(await p.evaluate(() => globalThis.seen[0]), ''); assert.equal(await p.locator('.say').getAttribute('role'), 'status');
  },
  async 'everything to press has a name, and the pictures have words'(p, c) {
    const cdp = await c.newCDPSession(p), tree = async () => (await cdp.send('Accessibility.getFullAXTree')).nodes.filter(n => !n.ignored).map(n => [n.role?.value, n.name?.value || '', n.properties?.find(x => x.name === 'focusable')?.value.value]);
    const names = async where => { const a = (await tree()).filter(n => n[0] === 'button' || n[0] === 'link'); assert.ok(a.length, where); assert.deepEqual(a.filter(n => !n[1].trim()), [], `no name, in ${where}`); return a.map(n => n[1]); };
    const words = async () => (await tree()).map(n => n[1]).join(' | ');
    await p.goto(base); await names('the floor'); const ids = await p.locator('.games a').evaluateAll(a => a.map(x => x.hash.slice(1)));
    for (const id of ids) { await p.goto('about:blank'); await p.goto(`${base}#${id}`); await p.waitForSelector('#play'); await names(`${id}'s card`); await p.click('#play'); await said(p, /\w/); if (id !== 'fill-er-up') assert.doesNotMatch(await words(), /\$ ?\?/, `a tag in ${id}`); await names(id); }
    await open(p, 'gumdrop'); assert.match(await words(), /5 of 5 gumballs/); const two = (await names('gumdrop')).slice(1), shown = await p.locator('.pickme').evaluateAll(a => a.map(x => [x.querySelector('figcaption b').textContent, x.querySelector('figcaption span').textContent]));
    assert.deepEqual(two, shown.map(([a, b]) => `${a}. ${b}`)); await p.locator('.pickme').first().click(); await p.waitForSelector('.ctl button');
    const told = (await tree()).filter(n => n[0] === 'button').map(n => n[1]).slice(0, 2), prices = await p.locator('.pickme .tag').allTextContents(); assert.deepEqual(told, shown.map(([a, b], i) => `${a}. ${b} ${prices[i]}`));
    await open(p, 'paddle-up'); assert.match(await words(), /no price yet/); assert.equal((await p.locator('.paddles .sr').allTextContents()).join(), 'not in yet,in');
    await p.locator('.hold').hover(); await p.mouse.down(); await pause(p, 400); assert.match((await p.locator('.paddles .sr').allTextContents()).join(), /^in,/); await p.mouse.up(); await said(p, /Going once/); assert.equal((await p.locator('.paddles .sr').allTextContents()).join(), 'out,out');
    await open(p, 'going-up'); const here = () => p.locator('.shaft [aria-current]').allTextContents(); assert.deepEqual(await here(), ['LLobby']); for (let i = 0; i < 12 && await p.locator('.ctl .n2').count(); i++) { await p.click('.ctl button'); await said(p, /Going up|One more and it goes|goes the cable/); if (/Going up/.test(await say(p))) { assert.match((await here())[0], /^1Notions/); break; } await p.waitForSelector('.ctl button', { timeout: 9000 }); await pause(p, 400); }
    await p.goto(`${base}#garage`); await names('the garage');
    await p.evaluate(async () => { const { newShow } = await import('/js/show.js'); localStorage.setItem('going-rate.v1', JSON.stringify({ other: { ...newShow(5), at: 3, marks: ['🟩', '🟨', '⬛'] } })); }); await p.goto(`${base}#show`); await names('a show');
    const strip = await p.locator('.strip .sr').allTextContents(); assert.match(strip.join(' | '), /^Part 1, Paddle Up: as good as it gets \| Part 2, .+: won something \| Part 3, .+: didn’t finish \| Part 4, Fill ’Er Up: next \| Part 5, Moving Day$/);
  },
  async 'right and wrong are a shape as well as a color'(p) {
    await p.goto(`${base}#garage`); await p.evaluate(async () => { const { newShow } = await import('/js/show.js'); localStorage.setItem('going-rate.v1', JSON.stringify({ other: { ...newShow(5), at: 4, marks: ['🟩', '🟨', '🟥', '⬛'] } })); }); await p.goto(`${base}#show`); await p.waitForSelector('.strip');
    assert.equal(new Set(await p.locator('.strip .mark path').evaluateAll(a => a.map(x => x.getAttribute('d')))).size, 4);
    // At the end of a show there's a line under them that says what they mean, with the same shapes.
    await p.goto(`${base}#garage`); await p.evaluate(async () => { const { newShow } = await import('/js/show.js'); localStorage.setItem('going-rate.v1', JSON.stringify({ other: { ...newShow(5), at: 5, marks: ['🟩', '🟨', '🟥', '⬛', '🟩'], over: true, filed: true } })); }); await p.goto(`${base}#show`); await p.waitForSelector('.curtain');
    const shapes = sel => p.locator(sel).evaluateAll(a => a.map(x => x.getAttribute('d'))); assert.deepEqual(await shapes('.legend path'), (await shapes('.strip .mark path')).slice(0, 3)); assert.deepEqual(await p.locator('.legend span').allTextContents(), ['As good as it gets', 'Won something', 'Won nothing']);
    await open(p, 'wrong-number');
    const [a, b, c, d] = await p.evaluate(() => { const [x, y] = document.querySelectorAll('.calls span'), tag = document.querySelector('.tag'), shape = (e, at) => getComputedStyle(e, at).backgroundImage; x.classList.add('good'); y.classList.add('bad'); tag.className = 'tag good'; const good = shape(tag, '::before'); tag.className = 'tag bad'; return [shape(x, '::after'), shape(y, '::after'), good, shape(tag, '::before')]; });
    assert.match(a, /svg/); assert.match(b, /svg/); assert.notEqual(a, b); assert.equal(c, a); assert.equal(d, b);
  },
  async 'small print has the contrast to be read'(p) {
    // 4.5 to 1, against what's behind it: the nearest solid color, or the floor of the set at its darkest.
    const least = async (where, sel) => {
      const all = await p.locator(sel).evaluateAll(a => { const g = Object.assign(document.createElement('canvas'), { width: 1, height: 1 }).getContext('2d', { willReadFrequently: true });
        const rgb = v => { g.clearRect(0, 0, 1, 1); g.fillStyle = v; g.fillRect(0, 0, 1, 1); return [...g.getImageData(0, 0, 1, 1).data]; }, light = c => c.slice(0, 3).map(v => (v /= 255) <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4).reduce((n, v, i) => n + v * [.2126, .7152, .0722][i], 0);
        return a.map(e => { let b = e; while (b && rgb(getComputedStyle(b).backgroundColor)[3] < 255 && !b.matches('.stage')) b = b.parentElement; let back = b && getComputedStyle(b).backgroundColor; if (b?.matches('.stage')) { const x = document.body.appendChild(document.createElement('i')); x.style.background = `color-mix(in srgb, ${getComputedStyle(b).getPropertyValue('--hue')} 30%, #f3dcb0)`; back = getComputedStyle(x).backgroundColor; x.remove(); }
          const [x, y] = [rgb(getComputedStyle(e).color), rgb(back)].map(light); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }); });
      assert.ok(all.length && Math.min(...all) >= 4.5, `${where}, ${sel}: ${all.map(v => v.toFixed(2))}`);
    };
    await p.goto(base); await p.waitForSelector('.hero'); for (const sel of ['.ticket.today h2', '.ticket.today p', '.games i, .games .line', '.haul b']) if (await p.locator(sel).count()) await least('the floor', sel);
    await p.goto(`${base}#garage`); await least('the garage', '.shelf .none b');
    for (const id of ['paddle-up', 'boiling-point', 'measure-up', 'gumdrop', 'high-water', 'going-up', 'wrong-number']) { await open(p, id); await least(id, '.tag.blank'); await least(id, '.prize figcaption span'); }
    await open(p, 'pecking-order'); await least('the coop', '.coop .end'); await least('the coop', '.perches b');
    await open(p, 'boiling-point'); for (const d of ['100', '990']) { await p.keyboard.type(d); await p.keyboard.press('Enter'); await said(p, /than/); } await least('the kettle', '.tries b'); await least('the kettle', '.heats span'); await least('the kettle', '.ends span');
    await open(p, 'paddle-up'); await p.evaluate(() => { const [a, b] = document.querySelectorAll('.paddles li'); a.className = 'took'; b.className = 'over'; for (const x of [a, b]) x.querySelector('i').textContent = '$9'; }); await least('the auction', '.paddles .took i, .paddles .over i');
    // Going over doesn't shrink a paddle.
    assert.equal(new Set(await p.locator('.paddles svg').evaluateAll(a => a.map(x => Math.round(x.getBoundingClientRect().width)))).size, 1);
  },
  async 'a number sent just too late doesn’t press the button that ends the game'(p) {
    await open(p, 'high-water'); await p.keyboard.type('99'); await p.keyboard.press('Enter'); await p.waitForSelector('.last', { timeout: 8000 }); await pause(p, 400);
    await p.keyboard.type('45'); await p.keyboard.press('Enter'); await pause(p, 200); assert.ok(await p.locator('.last').count(), 'the end went by unseen');
    // Its ring shows on the dark panel, and the next Enter is meant.
    assert.equal(await p.evaluate(() => getComputedStyle(document.activeElement).outlineColor), 'rgb(255, 246, 226)');
    await pause(p, 400); await p.keyboard.press('Enter'); await p.waitForSelector('#again');
  },
  async 'keys on the buttons that are held'(p) {
    await open(p, 'fill-er-up'); assert.match(await say(p), /or hold Space/); await p.focus('.hold');
    await p.keyboard.down('Enter'); await pause(p, 700); await p.keyboard.up('Enter'); await p.waitForSelector('.ctl .plain'); const was = await dollars(p); assert.ok(was > .4);
    await pause(p, 400); await p.focus('.ctl .plain'); await p.keyboard.down(' '); await pause(p, 300); assert.equal(await dollars(p), was, 'Space pumped from Leave it there'); await p.keyboard.up(' '); await p.waitForSelector('.last');
    // Space held past the spill, repeating as a real one does, doesn't press what comes up next.
    await open(p, 'fill-er-up'); await p.keyboard.down(' '); while (!await p.locator('.last').count()) { await p.keyboard.down(' '); await pause(p, 40); }
    for (let i = 0; i < 5; i++) { await p.keyboard.down(' '); await pause(p, 40); } await p.keyboard.up(' '); await pause(p, 200); assert.match(await say(p), /^\S+( cents?)? over\./); assert.ok(await p.locator('.last').count());
  },
  async 'two thumbs type every digit, once'(p, c) {
    const f = await hand(p, c), at = {}, entry = () => text(p, '.entry'); await open(p, 'boiling-point');
    for (const [k, n] of [['4', 3], ['2', 1], ['9', 8], ['del', 9], ['go', 11]]) at[k] = await middle(p, `.key >> nth=${n}`);
    // The second thumb comes down before the first is up.
    await f.down(1, ...at[4]); await pause(p, 40); await f.down(2, ...at[2]); await pause(p, 30); await f.up(1); await pause(p, 30); await f.up(2); await pause(p, 30); await f.tap(...at[9]);
    assert.equal(await entry(), '$429');
    // One that slides inside its key is a digit too, a long press is one digit, and a key pressed twice is two.
    await f.tap(...at.del); await f.tap(...at.del); assert.equal(await entry(), '$4'); const [x, y] = at[9];
    await f.down(1, x - 12, y); await f.move(1, x, y); await f.move(1, x + 12, y); await f.up(1); await f.down(1, ...at[2]); await pause(p, 700); await f.up(1); await pause(p, 60); assert.equal(await entry(), '$492');
    for (let i = 0; i < 3; i++) await f.tap(...at.del); for (let i = 0; i < 3; i++) await f.tap(...at[9], 25); assert.equal(await entry(), '$999');
    // The guess goes as the finger comes down, and without one: a screen reader's press, or a mouse.
    await f.down(1, ...at.go); await said(p, /Lower than \$999/, 500); await f.up(1); await pause(p, 60); assert.equal(await entry(), '$');
    await p.locator('.key').nth(4).evaluate(b => b.click()); assert.equal(await entry(), '$5'); await p.mouse.click(...at[2]); assert.equal(await entry(), '$52');
    await p.mouse.click(...at[4], { button: 'right' }); assert.equal(await entry(), '$52');
  },
  async 'a tap that sends the last guess isn’t for the button after it'(p, c) {
    const f = await hand(p, c); await open(p, 'high-water'); const at = {}; for (const [k, n] of [['9', 8], ['go', 11]]) at[k] = await middle(p, `.key >> nth=${n}`);
    await f.tap(...at[9]); await f.tap(...at[9]); await f.down(1, ...at.go); await p.waitForSelector('.last', { timeout: 15000 }); const [x, y] = await middle(p, '.last'); await f.move(1, x, y); await pause(p, 60); await f.up(1); await pause(p, 300);
    assert.ok(await p.locator('.last').count(), 'the end went by unseen');
  },
  async 'quick, meant presses all count'(p, c) {
    const f = await hand(p, c); await open(p, 'high-water'); const at = {}; for (const [k, n] of [['4', 3], ['0', 10], ['go', 11]]) at[k] = await middle(p, `.key >> nth=${n}`);
    for (const k of ['4', '4', 'go']) { await f.tap(...at[k], 25); await pause(p, 35); } await said(p, /You said \$44|pump’s running/, 500);
    // Four quick swaps, each as soon as the hens have settled.
    await open(p, 'pecking-order'); const rows = []; for (let i = 0; i < 5; i++) rows.push(await middle(p, `.perches li >> nth=${i} >> button`));
    const now = () => p.locator('.perches li').evaluateAll(a => a.map(x => x.querySelector('.pic').outerHTML)), was = await now();
    for (const [a, b] of [[0, 4], [4, 1], [2, 3], [3, 0]]) { await f.tap(...rows[a], 25); await pause(p, 35); await f.tap(...rows[b], 25); await pause(p, 280); }
    const want = [...was]; for (const [a, b] of [[0, 4], [4, 1], [2, 3], [3, 0]]) [want[a], want[b]] = [want[b], want[a]];
    assert.deepEqual(await now(), want);
  },
  async 'sound stops when it’s off or out of sight, and comes back'(p) {
    await p.addInitScript(() => {
      const A = AudioContext; globalThis.made = [];
      globalThis.AudioContext = class extends A { constructor() { super(); this.starts = this.resumes = 0; globalThis.made.push(this); } createBufferSource() { this.starts++; return super.createBufferSource(); } createOscillator() { this.starts++; return super.createOscillator(); } resume() { this.resumes++; return super.resume(); } get state() { return globalThis.fake || super.state; } };
    });
    const state = s => p.waitForFunction(s => globalThis.made[0]?.state === s, s, { timeout: 5000 }), hide = v => p.evaluate(v => { Object.defineProperty(document, 'hidden', { get: () => v, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }, v);
    await p.goto(base); await p.click('#sound'); await state('running'); await p.waitForFunction(() => globalThis.made[0].starts === 1);
    await p.click('#sound'); await state('suspended'); await p.click('#sound'); await state('running');
    await p.click('.g-measure-up'); await p.click('#play'); await hide(true); await state('suspended');
    const starts = () => p.evaluate(() => globalThis.made[0].starts), n = await starts(); await pause(p, 400); assert.equal(await starts(), n); await hide(false); await state('running');
    // As an iPhone leaves it after a call.
    await p.evaluate(() => { globalThis.fake = 'interrupted'; globalThis.made[0].resumes = 0; }); const m = await starts(); await pause(p, 400);
    assert.ok(await p.evaluate(() => globalThis.made[0].resumes) > 0); assert.equal(await starts(), m); assert.equal(await p.evaluate(() => globalThis.made.length), 1);
  },
};
// A game that's been played three times comes up without its card, and isn't played by the second half of that tap either.
for (const two of [['gumdrop', 'measure-up'], ['pecking-order', 'fill-er-up'], ['moving-day', 'going-up'], ['high-water', 'boiling-point'], ['paper-or-plastic', 'wrong-number']]) parts[`a double tap on the way to ${two.join(' or ')} doesn’t play it`] = async (p, c) => {
  await p.setViewportSize({ width: 360, height: 640 }); const f = await hand(p, c); await p.goto(`${base}#garage`);
  for (const next of two) {
    const other = await p.evaluate(async next => { const { lineup, newShow } = await import('/js/show.js'), { game } = await import('/js/games/index.js'); for (let s = 0; s < 2000; s++) { const at = lineup(s).findIndex(x => x.id === next) - 1; if (at >= 0) { const g = game(lineup(s)[at].id), was = g.play; g.play = async s => { g.play = was; return s.finish('Wrap it up', { head: 'So', won: false, items: [], cash: 0, mark: '🟥', line: 'So.' }); }; return { ...newShow(s), at, marks: Array(at).fill('🟥') }; } } }, next);
    await p.evaluate(([other, next]) => { localStorage.setItem('going-rate.v1', JSON.stringify({ games: { [next]: { plays: 3, wins: 1, best: null } }, other })); location.hash = '#garage'; }, [other, next]); await p.waitForSelector('.shelf'); await p.evaluate(() => { location.hash = '#show'; });
    await p.waitForSelector('#play'); await pause(p, 800); await p.tap('#play'); await p.waitForSelector('.last'); await pause(p, 800); await p.tap('.last'); await p.waitForSelector('#next'); await pause(p, 800);
    const [x, y] = await middle(p, '#next'); await f.tap(x, y); await pause(p, 60); await f.tap(x, y); await p.waitForSelector('.stage'); await pause(p, 700);
    assert.deepEqual(await p.evaluate(() => { const { at, moves, draft } = JSON.parse(localStorage.getItem('going-rate.v1')).other; return { at, moves, draft }; }), { at: other.at + 1, moves: [], draft: null }, `${next} was played by the second tap`); assert.equal(await p.locator('.entry span:not(:empty)').count(), 0, `${next}: the second tap typed something`);
  }
};
const only = process.argv[2];
try {
  const turns = Object.entries(parts).filter(([name]) => !only || name.includes(only));
  const lane = async () => {
    for (let turn; (turn = turns.shift());) {
      const [name, fn] = turn, t0 = Date.now();
      try { await phone(fn, { fast: / tap/.test(name) ? .5 : 1, hasTouch: !/key/.test(name) }); } catch (err) { err.message = `${name}: ${err.message}`; if (!process.env.ALL) throw err; console.log('FAILED', err.message.slice(0, 200).replace(/\n/g, ' ')); }
      if (process.env.TIMES) console.log(`${Date.now() - t0} ms  ${name}`);
    }
  };
  await Promise.all([lane(), lane(), lane(), lane(), lane(), lane()]);
  assert.deepEqual(problems, [], 'problems while pressing');
} finally { await close(); }
console.log('all good');
