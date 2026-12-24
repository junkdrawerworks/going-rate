// Gets you round the studio: the floor, a game's card, the game, the show and the garage. Each is a #address, so Back works.
import { GAMES, from, game } from './games/index.js';
import { ITEMS, about, byId, picture } from './items.js';
import { Stage, byKey, clock, control, hurried, h, money, sr, tag, timed } from './stage.js';
import * as store from './store.js';
import * as drive from './drive.js';
import * as sound from './sound.js';
import { lineup, current, moved, begin, jot, release, taken, settle, bow, clear, newShow, slotOf, second, part, prices, compared, seat, shareText, take, had, points, standings, MOST, ROUNDS } from './show.js';
import { opened as sentShow, print, ready, same, sendText } from './send.js';
import { REGULARS, totals } from './regulars.js';

const app = document.getElementById('app');
const icon = (g, art = g.art) => `<svg viewBox="0 0 100 100" aria-hidden="true">${art}</svg>`;
const whole = v => money(Math.round(v));
const owned = () => ITEMS.filter(i => store.get().garage[i.id]).length; // how many places in the garage are filled
const fresh = () => (Math.random() * 2 ** 32) >>> 0;
// The game being played, the part of a show it is, and what draws this screen again, if another tab can change what's on it.
let stage = null, going = null, again = null, came = 0, redrawing = false; // and when it came up, and whether it's only being drawn again
drive.playing.id = () => going?.id || '';

// The pages there are. Any other address is the floor.
const NAMES = new Map([...GAMES.map(g => [g.id, g.name]), ['garage', 'The garage'], ['today', 'Today’s show'], ['show', 'Another show']]);
const here = () => location.hash.slice(1);
// Going to the floor is going back to it, so the phone's own Back leaves from there instead of walking through every page
// that's been opened. Each page keeps how many steps back the floor is, through a reload too. One that was opened by a link
// or a shortcut has no floor behind it, and gives its place up to it. So does today's show to another one.
const { down = 0, ...kept } = history.state || {}; // how far down it was, if the page has only been loaded again for a new version
let place = down, leaving = 0; // how far down the floor you were, and whether you're on the way back to it
history.scrollRestoration = 'manual'; if (down) history.replaceState(kept, '');
function step(how, up, to) { try { history[how]({ up }, '', to); } catch { location.hash = to; return; } route(); }
function go(to) {
  const up = NAMES.has(here()) ? history.state?.up : 0, home = () => step('replaceState', 0, to);
  if (to === location.hash) route();
  else if (to !== '#') { if (here() === 'today' && to === '#show') step('replaceState', up, to); else step('pushState', up == null ? up : up + 1, to); }
  else if (!up) home();
  else if (!leaving) { leaving = setTimeout(home, 1000); history.go(-up); } // in case it's not allowed to
}
const bar = (title, right = '') => `<header class="bar"><a class="back" href="#" aria-label="Back to the floor">‹</a><h1${title.length > 16 ? ' class="long"' : ''}>${title}</h1><span class="right">${right}</span></header>`;
function screen(html, cls) {
  stage?.close(); stage = null; again = null;
  app.className = redrawing ? cls : `${cls} enter`; app.replaceChildren(...h(`<div>${html}</div>`).childNodes);
  scrollTo(0, 0); came = clock(); queueMicrotask(renew);
  // By keyboard or with a screen reader you start from the screen's own heading, and hear it. (On its side, a phone's
  // closing card doesn't show one.)
  if (byKey()) focus([...app.querySelectorAll(cls === 'card' ? 'main h2, h1' : 'h1')].findLast(x => x.offsetParent));
}
function focus(el) { if (!el) return; if (/^H/.test(el.tagName)) el.tabIndex = -1; el.focus({ preventScroll: true }); }
// Draws the screen again, or another like it, with the focus on the same thing as before.
const redraw = (draws = again) => {
  const y = scrollY, on = document.activeElement, sel = on.id ? `#${on.id}` : on.matches('a') ? `a[href="${on.getAttribute('href')}"]` : on.matches('h1, h2') ? on.localName : '';
  if (!draws) return;
  redrawing = true; try { draws(); } finally { redrawing = false; }
  if (sel) focus(app.querySelector(sel)); scrollTo(0, y);
};

// ---- the floor
const gone = s => (game(s.left) ? `${game(s.left).name} went wrong, so that part’s gone.` : '');
const sofar = t => (t.left ? `${gone(t)} Part ${t.at + 1} of 5 is next,` : t.moves && !t.playing ? `You’re in the middle of ${part(t).game.name}, part ${t.at + 1} of 5,` : `You’re on part ${t.at + 1} of 5${t.playing ? ' in another tab' : ''},`) + ` with ${whole(t.total)} so far${t.beat != null ? ` and ${whole(t.beat)} to beat` : ''}.`;
const untouched = t => !t.at && !t.playing && !t.moves;
function todayLine() {
  const t = current('today'), d = store.day();
  if (untouched(t)) return ['Today’s show', 'Five games. The same show for everyone, one go a day.', 'On the air'];
  if (t.over) return [title(t), `${gone(t) || marks(t)} You took home ${whole(t.total)}. A new one ${t.today === d ? 'at midnight' : `on ${store.dayName(store.dayAfter(t.today))}`}.`, 'See how it went'];
  return [title(t), sofar(t), 'Back to it'];
}
// Another show, if there's one under way, or one that's over with its closing card still to come.
function otherLine() {
  const t = second(); if (t?.players) return roundLine(t);
  return t && (t.over ? `${gone(t) || marks(t)} You took home ${whole(t.total)}. See how it went.` : t.beat != null && untouched(t) ? `Somebody sent you this one, with ${whole(t.beat)} to beat.` : sofar(t));
}
// The switch for somebody whose hands aren't as quick as they were, and what it does, once it's on.
const unhurried = () => `Take your time: ${store.easy() ? 'on' : 'off'}`;
const eased = () => (store.easy() ? 'The auction, the tape and the pump run at half speed. The prizes, the prices and what you win are the same.' : '');
// `note` is a line for the top, when something has gone wrong.
function floor(note = '') {
  if (second()?.bowed) clear();
  const d = store.get(), other = otherLine(), own = owned(), [a, b, c] = todayLine();
  const streak = d.streak > 1 && d.lastDay >= store.dayBefore(store.day()) ? `<em>${d.streak} days in a row</em>` : '';
  screen(`<header class="hero"><svg class="stripes" viewBox="0 0 400 300" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${['#1f7f78', '#f0ac2e', '#e2622b', '#c23b2a'].map((f, i) => `<path d="M-900 ${40 + i * 20} H230 A${100 - i * 20} ${100 - i * 20} 0 0 1 ${330 - i * 20} 140 V320" fill="none" stroke="${f}" stroke-width="20.500"/>`).join('')}</svg>
      <h1 class="logo"><span>Going</span><span>Rate</span></h1><p>Eleven games about what things cost, and a whole show made of them.</p><button type="button" class="cloud" id="cloud" hidden></button></header>
    <main>${note && `<p class="warn" role="alert">${note}</p>`}<div class="behind"></div><section class="shows"><a class="ticket today" href="#today"><h2>${a} ${streak}</h2><p>${b}</p><b class="btn main">${c}</b></a>
      <div class="ticket other"><a href="#show"><h2>Another show</h2><p>${other || 'A new one every time, for one to four of you.'}</p></a>${other ? '<button type="button" class="btn plain" id="new">Start a new one</button>' : ''}</div></section>
    <a class="haul" href="#garage"><span><b>${whole(d.haul)}</b> won so far</span><span>The garage: ${own} of ${ITEMS.length} ›</span></a>
    ${store.keeps() ? '' : '<p class="warn">This browser isn’t saving anything, so your winnings go when you close the page.</p>'}<div class="aisle"><h2>Or play one by itself</h2><div class="switches"><button type="button" class="btn plain" id="sound">Sound: ${sound.enabled() ? 'on' : 'off'}</button><button type="button" class="btn plain" id="easy">${unhurried()}</button></div><p class="easy" role="status">${eased()}</p></div>
    <nav class="games" aria-label="The games">${GAMES.map(g => `<a href="#${g.id}" class="g-${g.id}" style="--hue:var(--${g.hue})"><span class="art">${icon(g)}</span><b>${g.name}</b><span class="line">${g.line}</span>${d.games[g.id] ? `<i>${g.record(d.games[g.id])}</i>` : ''}</a>`).join('')}</nav></main>
    <footer class="jd-foot"><p class="note">The brands are made up. The prices are about what things like these cost in the US in late 2026, and they move a little from one show to the next. Nothing here costs money or pays any.</p>
      <p><a href="https://junkdrawer.works/">Part of junkdrawer.works</a> <span aria-hidden="true">·</span> <a href="https://junkdrawer.works/privacy.html">Privacy</a></p></footer>`, 'floor');
  document.getElementById('sound').onclick = ev => { sound.setEnabled(!sound.enabled()); ev.target.textContent = `Sound: ${sound.enabled() ? 'on' : 'off'}`; };
  document.getElementById('easy').onclick = ev => { store.setEasy(!store.easy()); sound.tap(); ev.target.textContent = unhurried(); app.querySelector('.easy').textContent = eased(); };
  drive.cloud(document.getElementById('cloud')); drive.behind(app.querySelector('.behind'), 'Sync, and what you’ve played on your other devices is here too.');
  if (other) document.getElementById('new').onclick = () => { clear(); go('#show'); };
  again = () => floor(note);
}

// A screen that can't be drawn, or a game that can't go on: back to the floor, rather than nothing at all.
function stumble(err) {
  // A part that can't be played is given up, or the show would never get past it. One that only can't be caught up to where it
  // was left (a new version has changed the game) starts again.
  console.error(err); if (going) { const go = going; going = null; if (stage?.redoing) release(go, true); else settle(go, null); go.free(); }
  floor('Something went wrong with that one, so here’s the floor.');
}
const safely = fn => (...a) => { try { fn(...a); } catch (err) { stumble(err); } };

// ---- the garage
const times = n => (n === 1 ? 'once' : n === 2 ? 'twice' : `${n} times`);
// What there is to say about a place: what's in it, or where to win what goes there.
function told(i, n) {
  if (n) return `<b>${i.name}.</b> ${i.blurb} Usually about ${money(about(i))}. Won ${times(n)}.`;
  const at = from(i).map(g => g.name), last = at.pop();
  return `Not in here yet. You can win it at ${at.length ? `${at.join(', ')}${last.includes(' or ') ? ', or ' : ' or '}` : ''}${last}.`; // Paper or Plastic has one of its own
}
// `on` is the id of the place that's being told about.
function garage(on = '') {
  const d = store.get(), own = owned();
  screen(`${bar('The garage', `${own} of ${ITEMS.length}`)}<main><p class="intro">${d.haul ? `Everything you’ve ever won, ${whole(d.haul)} of it${d.cash ? `, ${whole(d.cash)} in cash` : ''}.` : 'Nothing in here yet. Whatever you win gets parked here.'}${d.shows ? ` Best show: ${whole(d.bestShow)}.` : ''}</p><section class="drive"></section>
    <ul class="shelf">${[...ITEMS].sort((a, b) => b.base - a.base).map(i => { const n = d.garage[i.id]; return `<li><button type="button" id="p-${i.id}" class="${n ? '' : 'none'}">${picture(i)}<b>${n ? i.name : 'Not yet'}</b>${n ? `<span>About ${money(about(i))}</span>${n > 1 ? `<span>Won ${n}×</span>` : ''}` : ''}</button></li>`; }).join('')}</ul></main><p class="tell" role="status">${on ? '' : 'Tap anything for what it is, or where to win it.'}</p>`, 'garage');
  const line = app.querySelector('.tell'), pick = id => {
    for (const b of app.querySelectorAll('.shelf [aria-current]')) b.removeAttribute('aria-current');
    document.getElementById(`p-${id}`).setAttribute('aria-current', 'true'); on = id; line.innerHTML = `<span>${told(byId[id], store.get().garage[id])}</span>`;
  };
  if (on) pick(on); drive.card(app.querySelector('.drive'));
  app.querySelector('.shelf').onclick = ev => { const b = ev.target.closest('button'); if (b) { sound.tap(); pick(b.id.slice(2)); } };
  again = () => garage(on);
}

// ---- a game: its card, then the game, then how it went
const rules = g => `<ol class="rules">${g.rules.map(r => `<li>${r}</li>`).join('')}</ol>`;
function titleCard(g, { over = '', action = 'Play', then, head = '', foot = '', name = g.name, under = '' }) {
  const seen = store.get().games[g.id];
  screen(`${bar(g.name, over)}<main class="title" style="--hue:var(--${g.hue})"><div class="who">${head}<div class="art">${icon(g)}</div><h2>${name}</h2>${under || (seen && !head) ? `<p class="best">${under || g.record(seen)}</p>` : ''}</div><div class="how">${rules(g)}${g.timed && store.easy() ? '<p class="note">You’re taking your time, so this one runs at half speed.</p>' : ''}${foot}<button type="button" class="btn big main" id="play">${action}</button></div></main>`, 'card');
  document.getElementById('play').onclick = async ev => { const b = ev.currentTarget; sound.tap(); if (renewing) { b.onclick = null; stay(); await new Promise(done => setTimeout(done, 50)); if (!b.isConnected) return; } then(); };
}
// Plays a game. settle(r) is told what came of it as soon as that's known, before the last button (Stage.finish), and
// not at all if the player leaves first. In a show, opts has what was kept of it and keeps the rest.
function run(g, seed, right, opts) {
  screen(`${bar(g.name, right)}<main id="set"></main>`, 'playing');
  stage = new Stage(document.getElementById('set'), g.id, seed, opts);
  stage.root.style.setProperty('--hue', `var(--${g.hue})`);
  const mine = stage;
  return new Promise(done => { g.play(mine).then(r => { if (mine.on) done(r); }).catch(err => { if (mine.on) stumble(err); }); });
}
// What's been won, a row for each thing: more than one of something is one row, for what they come to. Prizes are
// { id, price, first }: `first` is on one the garage didn't have before. `ranked` puts the dearest first.
function rows(prizes, cash, ranked) {
  const won = new Map();
  for (const { id, price, first } of prizes) { const x = won.get(id) || { item: byId[id], n: 0, sum: 0 }; x.n++; x.first ||= first; x.sum = Math.round((x.sum + price) * 100) / 100; won.set(id, x); }
  const all = [...won.values()]; if (ranked) all.sort((a, b) => b.sum - a.sum);
  return all.map(x => `<li>${picture(x.item)}<b>${x.n > 1 ? `${x.n} × ` : ''}${x.item.name}${x.first ? ' <em>New</em>' : ''}</b>${tag(money(x.sum))}</li>`).join('') + (cash > 0 ? `<li class="cash"><b>In cash</b>${tag(money(cash))}</li>` : '');
}
// How the garage is getting on, given how many of the prizes on this card are new to it.
function filling(n) {
  const own = owned();
  return `<p><a class="to-garage" href="#garage">${own === ITEMS.length ? (n ? `That’s all ${ITEMS.length}. The garage is full.` : 'Nothing new. The garage is full.') : n ? `${n} new to the garage, ${own} of ${ITEMS.length}` : 'Nothing new for the garage this time.'}</a></p>`;
}
// What it says over the card: the game's own words for it, if it has any.
const verdict = r => r.head || (r.won ? 'You win' : store.worth(r) ? 'Not a total loss' : 'No sale');
// The card for how a game went: what happened, what it came to and the way on, which stays in sight, and then what was won.
// `first` is the ids of what's new to the garage, `over` goes over the verdict, and `foot` under the total. `sum` is the total, if it's not
// what was won.
function went(g, r, way, { first = [], over = '', foot = '', sum }) {
  const items = r.items || [], paid = items.length || r.cash, total = sum || (paid ? money(store.worth(r)) : ''), many = new Set(items.map(x => x.item.id)).size > 3;
  return `<main class="result ${r.won ? 'good' : ''}" style="--hue:var(--${g.hue})"><div class="went">${over}${store.worth(r) ? '' : `<div class="art">${icon(g, g.lost)}</div>`}<h2 aria-describedby="how sum">${verdict(r)}</h2><p id="how">${r.line}</p>${total ? `<p class="sum" id="sum">${total}</p>` : ''}${foot}<div class="on">${way}</div></div>
    ${paid ? `<ul class="won${many ? ' small' : ''}">${rows(items.map(({ item, price }) => ({ id: item.id, price, first: first.includes(item.id) })), r.cash)}</ul>` : ''}</main>`;
}

function solo(g) {
  const play = async () => {
    let first; const r = await run(g, fresh(), '', { settle: r => { first = store.record(g.id, r); } });
    screen(bar(g.name) + went(g, r, '<div class="row n2"><a class="btn plain" href="#">The floor</a><button type="button" class="btn main" id="again">Play again</button></div>', { first, foot: first.length ? filling(first.length) : '' }), 'card');
    document.getElementById('again').onclick = play;
  };
  titleCard(g, { then: play });
}

// ---- the show
// Today's by name, or by its date once that has gone by.
const title = s => (!s.today ? 'The show' : s.today === store.day() ? 'Today’s show' : `${store.dayName(s.today)}’s show`);
// How a part went, for somebody listening. A color means the same thing in every game, and each game picks its own by that.
const WENT = { '🟩': 'as good as it gets', '🟨': 'won something', '🟥': 'won nothing', '⬛': 'didn’t finish' };
const partly = (s, x, i) => sr(`Part ${i + 1}, ${game(x.id).name}${i < s.at ? `: ${WENT[s.marks[i]]}` : i === s.at ? ': next' : ''}`);
// The mark itself: a tick, a dash, a cross or an empty ring, so it doesn't take telling green from red. What's shared as
// text has the squares.
const MARKS = { '🟩': ['#4d7a1f', '#fff', 'M5.5 10.5l3 3 6-7'], '🟨': ['#f0ac2e', '#2b1710', 'M5.5 10h9'], '🟥': ['#c23b2a', '#fff', 'M6.5 6.5l7 7M13.5 6.5l-7 7'], '⬛': ['none', '#2b1710', ''] };
const mark = m => { const [fill, ink, d] = MARKS[m] || MARKS['⬛']; return `<svg class="mark" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8.5" fill="${fill}" stroke="#2b1710" stroke-width="${d ? 1 : 2.5}"/><path d="${d}" fill="none" stroke="${ink}" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`; };
// All of a show's, for a line on the floor.
const marks = s => `<span role="img" aria-label="${s.marks.map((m, i) => `Part ${i + 1} ${WENT[m]}`).join(', ')}.">${s.marks.map(mark).join('')}</span>`;
// What they mean, under a whole show's. (Somebody listening has just been told, part by part.)
const legend = `<p class="legend" aria-hidden="true">${['🟩', '🟨', '🟥'].map(m => `<span>${mark(m)}${WENT[m][0].toUpperCase()}${WENT[m].slice(1)}</span>`).join(' ')}</p>`;
const strip = s => `<ol class="strip" aria-label="Part ${Math.min(5, s.at + 1)} of 5">${lineup(s.seed).map((x, i) => `<li class="${i < s.at ? 'done' : i === s.at ? 'now' : ''}">${i < s.at ? mark(s.marks[i]) : icon(game(x.id))}${partly(s, x, i)}</li>`).join('')}</ol>`;
// While a part is being played its tab holds a lock, which the browser drops when the tab goes, however it goes. So
// another tab can tell a part that's still being played from one that's been left.
const lock = go => `going-rate ${go}`;
function hold(go) {
  let free; const held = new Promise(done => { free = done; });
  navigator.locks?.request(lock(go), () => held).catch(() => {});
  return free;
}
// Waits for whichever tab is playing part of a show to let go of it. If the part isn't settled by then, it's there to go on with.
const watched = new Set();
function watch(slot) {
  const s = store.get()[slot], go = s?.playing;
  if (!go || go === going?.id || watched.has(go)) return null;
  watched.add(go);
  return navigator.locks?.request(lock(go), () => { watched.delete(go); if (release({ slot, seed: s.seed, id: go })) redraw(); }).catch(() => {});
}
const look = () => Promise.all(['today', 'other', 'round'].map(watch));
// Leaving in the middle of a part keeps it as it is.
function walkOut() { if (going) { const go = going; stage?.leave(); going = null; release(go); go.free(); } }
// Another tab has gone on with the part this one was playing, so this one stops.
function yieldIt() { if (going && taken(going)) { const go = going; going = null; stage.close(); go.free(); onward(go.slot, go.show); } }

// `just` is for a show whose last part has just ended.
const onward = (slot, s, just) => draw(current(slot, s), just);
const draw = safely((s, just) => {
  const slot = slotOf(s);
  if (s.over) { if (s.players) podium(s, just); else curtain(s, just); return; }
  // The prices may have changed since it was sent, if it's been waiting.
  if (s.beat != null && untouched(s) && !same(s)) { clear(s); shut(CLOSED); return; }
  // With the phone going round, it's the scores once everybody's been, and otherwise the card for whoever's go it is.
  if (!s.players) nextPart(s); else if (s.at && !(s.at % s.players) && !s.moves && !s.playing) scores(s); else passTo(s);
  again = () => { const t = current(slot, s); if (moved(s, t)) draw(t); };
});
// ---- a show somebody sent (send.js)
const CLOSED = 'That show has closed. The prices here have changed since it was sent, so you can’t play the same one.';
// With no signal the page is the copy that's kept here, which may be from before the show was sent.
const UNSURE = 'That show doesn’t match the copy of the game that’s kept here, and you’re offline, so there’s no looking for a newer one. Open the link again when you’re back online.';
const shut = note => { history.replaceState(history.state, '', '#'); document.title = 'Going Rate'; floor(note); scrollTo(0, 0); };
// There's only the one place for another show, so one that's under way is asked about before the one that was sent takes it.
function arrive(to) {
  const sent = sentShow(to); if (!sent) { shut('That link has a piece missing, so there’s no telling which show it was. Ask for it again.'); return; }
  if (sent.print !== print(sent.seed)) {
    // Unless it's the page that's old: one that's been open a while gets the new version first, and then looks again.
    if (since(opened) > 6e4 && store.keeps() && navigator.onLine) location.reload(); else shut(navigator.onLine ? CLOSED : UNSURE);
    return;
  }
  const t = second(), start = () => { take(sent); step('replaceState', history.state?.up, '#show'); };
  document.title = 'Another show · Going Rate';
  if (!t || t.bowed || t.seed === sent.seed) { start(); return; }
  screen(`${bar('Another show')}<main class="result asking"><h2 aria-describedby="how">You’ve one on already</h2><p id="how">Somebody sent you a show, with ${whole(sent.beat)} to beat. You can have one of these on at a time.</p>
    <p><b>Yours:</b> ${otherLine()}</p><p class="note">Play the new one and yours is gone${t.players ? '' : ', apart from what you’ve won'}. Or go on with yours, and open the link again when you’re done.</p>
    <div class="row"><button type="button" class="btn main" id="theirs">Play the one I was sent</button><button type="button" class="btn plain" id="mine">Go on with mine</button></div></main>`, 'card');
  document.getElementById('theirs').onclick = () => { sound.tap(); start(); };
  document.getElementById('mine').onclick = () => { sound.tap(); step('replaceState', history.state?.up, '#show'); };
  again = () => arrive(to);
}

const KNOWN = 3;
// The card for the part that's next, or that they're in the middle of, here or in another tab.
function nextPart(s) {
  const { game: g } = part(s), notes = [];
  if (s.playing) notes.push('You’re in the middle of this one in another tab. Go on from here and it carries on from the same place.');
  else if (s.moves) notes.push('You’re in the middle of this one, and it’s as you left it.');
  else if (!s.at) notes.push(s.today ? 'One go a day. Leave whenever you like, even in the middle of a game, and it’s kept until midnight.' : 'Leave whenever you like, even in the middle of a game, and it’s kept.');
  if (s.beat != null && untouched(s)) notes.unshift(`Somebody sent you this show. They came home with ${whole(s.beat)}, and it’s the same games, prizes and prices for you.${had(store.get(), s.seed) ? ' You’ve played it before, so what you had from it then doesn’t go in the garage twice.' : ''}`);
  if (!s.today && untouched(s)) ready(s.seed); // for playPart
  if (g.showRule) notes.push(g.showRule); if (g.leaving) notes.push(g.leaving);
  titleCard(g, {
    over: whole(s.total), action: s.playing ? 'Go on from here' : s.moves ? 'Go on' : s.at ? 'Play' : 'Start the show', head: strip(s) + (s.left ? `<p class="gone">${gone(s)}</p>` : ''),
    foot: (asks(s) ? picker(1) : '') + (s.today && untouched(s) ? '<div class="behind"></div>' : '') + notes.map(x => `<p class="note">${x}</p>`).join(''), then: () => playPart(s),
  });
  if (asks(s)) repick(s);
  const late = app.querySelector('.behind'); if (late) drive.behind(late, 'If you’ve played this one on another device, sync first.');
}
async function playPart(s) {
  const { game: g, seed, who, price = prices(s.seed) } = part(s), slot = slotOf(s), now = current(slot, s);
  // Another tab has taken the show further. (If it's only that a new day's show is up, that's the one that starts.)
  if (s.at || s.moves || now.at || now.playing) { if (moved(s, now)) { draw(now); return; } } else s = now;
  if (!s.today && !s.players && untouched(s)) s.print ??= print(s.seed);
  const id = fresh().toString(36), free = hold(id), go = going = { ...begin(s, id), show: s, free };
  let after = null;
  const r = await run(g, seed, s.players ? named(who) : whole(s.total), { show: true, price, grade: g.id === 'moving-day' ? s.grade : undefined, moves: go.moves, draft: go.draft, keep: (moves, draft) => jot(go, moves, draft), settle: r => { going = null; after = settle(go, r); go.free(); } });
  if (!after) { onward(slot, s); return; }
  if (after.players) { passOn(g, r, after); return; }
  if (after.over) { if (after.today) neighbors(after); else if (after.print) ready(after.seed); } // they've time to play it while this one's read
  screen(bar(title(s), whole(after.total)) + went(g, r, `<button type="button" class="btn big main" id="next">${after.over ? 'Take a bow' : `On to ${part(after).game.name}`}</button>`, { first: r.items?.length ? after.prizes.slice(-r.items.length).filter(x => x.first).map(x => x.id) : [], over: strip(after) }), 'card');
  // A game they've played three times starts without its card. One they're coming back to always has it (nextPart).
  document.getElementById('next').onclick = () => {
    const t = current(slot, after);
    if (after.over || moved(after, t) || !(store.get().games[part(t).game.id]?.plays >= KNOWN)) onward(slot, after, after.over); else { sound.tap(); playPart(t); }
  };
}

// ---- passing the phone: a show for two to four of them, three rounds of a game each (goes in show.js)
// How many there are is asked on another show's first card, while there's nothing to lose by changing it.
const asks = s => !s.today && s.beat == null && untouched(s);
const picker = n => `<div class="players" role="group" aria-labelledby="many"><p id="many">Who’s playing?</p><div>${Array.from({ length: MOST }, (_, i) => `<button type="button" id="n${i + 1}" aria-pressed="${i + 1 === n}"${i ? ` aria-label="${i + 1} of us"` : ''}>${i ? i + 1 : 'Just me'}</button>`).join('')}</div></div>`;
function repick(s) {
  app.querySelector('.players').onclick = ev => {
    const n = +ev.target.closest('button')?.id.slice(1); if (!n || n === (s.players || 1)) return;
    // Unless it's been started in another tab since.
    sound.tap(); const t = current('other', s); if (moved(s, t)) { draw(t); return; }
    redraw(() => draw(newShow(fresh(), '', n)));
  };
}
const named = who => `Player ${who + 1}`, pts = n => `${n || 'No'} point${n === 1 ? '' : 's'}`;
const together = who => (who.length > 1 ? `Players ${who.map(x => x + 1).join(', ').replace(/, (?=\d$)/, ' and ')}` : named(who[0]));
const best = s => standings(s).filter((x, _, [top]) => x.points === top.points).map(x => x.who).sort();
const winner = s => { const top = best(s); return !standings(s)[0].points ? 'Nobody got a point' : top.length === s.players ? 'Dead even' : top.length > 1 ? `${together(top)} share it` : `${named(top[0])} wins`; };
// For the floor.
function roundLine(t) {
  if (t.over) return `${gone(t)} ${winner(t)}. See how it went.`;
  const { round, who, game: g } = part(t);
  return `${gone(t)} Round ${round + 1} of ${ROUNDS}. ${named(who)} ${t.moves ? `is in the middle of ${g.name}${t.playing ? ' in another tab' : ''}` : 'is next'}.`;
}
// How the round with go i in it is going: a mark for everybody who's been, and a number for whoever hasn't.
function ring(s, i) {
  const from = i - i % s.players;
  return `<ol class="strip${s.at ? ' begun' : ''}" aria-label="Round ${from / s.players + 1} of ${ROUNDS}">${Array.from({ length: s.players }, (_, who) => { const k = from + who, m = s.marks[k]; return `<li class="${m ? 'done' : k === s.at ? 'now' : ''}">${m ? mark(m) : `<b aria-hidden="true">${who + 1}</b>`}${sr(`${named(who)}${m ? `: ${WENT[m]}` : k === s.at ? ': next' : ''}`)}</li>`; }).join('')}</ol>`;
}
// The card for whoever's go it is.
function passTo(s) {
  const { game: g, round, who: next } = part(s), first = untouched(s), notes = [];
  if (s.playing) notes.push(`${named(next)} is in the middle of this one in another tab. Go on from here and it carries on from the same place.`);
  else if (s.moves) notes.push(`${named(next)} is in the middle of this one, and it’s as you left it.`);
  if (first) notes.push('Three rounds. In each you all play the same game, with different prizes. Green is 2 points and yellow is 1.', 'Nothing goes in the garage or your records. Leave whenever you like, and it’s kept.');
  if (!first && g.leaving) notes.push(g.leaving);
  titleCard(g, {
    name: first ? 'Player 1 goes first' : s.moves ? `Back to ${named(next)}` : `Pass it to ${named(next)}`, under: `Round ${round + 1} of ${ROUNDS}: ${g.name}`, action: s.playing ? 'Go on from here' : s.moves ? 'Go on' : `I’m ${named(next)}`,
    head: ring(s, s.at) + (s.left ? `<p class="gone">${gone(s)}</p>` : ''), foot: (first ? picker(s.players) : '') + notes.map(x => `<p class="note">${x}</p>`).join(''), then: () => playPart(s),
  });
  if (first) repick(s);
}
// How a go went. What was won is up there to be seen, but it's the points that count.
function passOn(g, r, s) {
  const i = s.at - 1;
  screen(bar(g.name, named(i % s.players)) + went(g, r, `<button type="button" class="btn big main" id="next">${s.over ? 'Who won?' : s.at % s.players ? 'Pass it on' : 'The scores'}</button>`, { over: ring(s, i), sum: pts(points(r.mark)) }), 'card');
  document.getElementById('next').onclick = () => onward('other', s, s.over);
}
const tally = s => `<ol class="board scores">${standings(s).map(x => `<li><b>${named(x.who)}</b><span class="marks">${x.marks.map((m, i) => mark(m) + sr(`Round ${i + 1}: ${WENT[m]}.`)).join('')}</span><span>${pts(x.points).replace('No', 0)}</span></li>`).join('')}</ol>
  <p class="legend" aria-hidden="true">${['🟩', '🟨', '🟥'].map(m => `<span>${mark(m)}${pts(points(m))}</span>`).join(' ')}</p>${s.left ? `<p class="gone">${gone(s)}</p>` : ''}`;
function scores(s) {
  const { round, game: g } = part(s), [a, b] = standings(s), top = best(s);
  screen(`${bar('The scores')}<main class="result podium"><h2 aria-describedby="how">After round ${round}</h2><p id="how">${!a.points ? 'Nobody’s on the board yet.' : top.length > 1 ? `${together(top)} are level.` : `${named(a.who)} is ahead by ${a.points - b.points}.`}</p>${tally(s)}
    <div class="on"><button type="button" class="btn big main" id="next">Round ${round + 1}: ${g.name}</button></div></main>`, 'card');
  document.getElementById('next').onclick = () => { sound.tap(); const t = current('other', s); if (moved(s, t)) draw(t); else passTo(s); };
}
function podium(s, just) {
  const [top] = standings(s), n = best(s).length;
  screen(`${bar('The show')}<main class="result podium ${top.points ? 'good' : ''}"><h2 aria-describedby="how">${winner(s)}</h2><p id="how">${!top.points ? 'The prices win this one.' : `${pts(top.points)} out of ${2 * ROUNDS}${n > 1 ? ' each' : ''}.`}</p>${tally(s)}
    <div class="on"><div class="row n2"><button type="button" class="btn main" id="more">Play again</button><a class="btn plain" href="#">The floor</a></div></div></main>`, 'card');
  if (just && top.points) sound.win(true);
  bow(s); document.getElementById('more').onclick = () => { clear(s); draw(current('other', newShow(fresh(), '', s.players))); };
}
// When the next one is, on the closing card of a day's show.
function tomorrow(s, d) {
  const day = store.day(), next = s.today === day ? 'at midnight' : s.today > day ? `on ${store.dayName(store.dayAfter(s.today))}` : '';
  if (!next) return 'There’s a new one up already.';
  return d.streak > 1 && d.lastDay === s.today ? `${d.streak} days in a row. The next one’s ${next}.` : `There’s a new one ${next}.`;
}
// The regulars' totals for a day's show, once they're worked out. A show keeps them after that.
const seats = new Map();
function neighbors(s) {
  if (!seats.has(s.seed)) seats.set(s.seed, (s.regulars ? Promise.resolve(s.regulars) : totals(s.seed).then(all => seat(s, all))).catch(err => { console.error(err); }));
  return seats.get(s.seed).then(all => (s.regulars = all)); // on whichever copy of the show is asking: the closing card has one of its own
}
// Everybody's, dearest first. If it's a tie, you're over them.
function board(s) {
  const all = [{ name: 'You', total: s.total, you: true }, ...REGULARS.map(({ name }, i) => ({ name, total: s.regulars[i] }))].sort((a, b) => Math.round(b.total) - Math.round(a.total));
  return `<h3>${compared(s).told}</h3><p class="note">They play today’s show too. Marge knows her prices, Walt’s about average, and Gus hasn’t been to a shop in years.</p><ol class="board">${all.map(x => `<li${x.you ? ' class="you"' : ''}><b>${x.name}</b><span>${whole(x.total)}</span></li>`).join('')}</ol>`;
}
const SHORT = 'Not this time';
// How a show that was sent came out beside the total it was sent with, in the dollars that are shown.
function beside(s, top) {
  const by = Math.round(s.total) - s.beat;
  if (!same(s)) return ['That’s the show', `The prices changed after it was sent, so it can’t be put beside their ${whole(s.beat)}.`];
  return [by > 0 ? 'You beat it' : by ? SHORT : 'Dead even', `They had ${whole(s.beat)}. ${by > 0 ? `You beat it by ${whole(by)}.` : by ? `You came up ${whole(-by)} short.` : 'So did you, to the dollar.'}${top ? ' It’s your best show yet.' : ''}`];
}
// Hands somebody the words: the phone's own way of sending things, or a copy to paste.
async function hand(text) {
  const told = document.querySelector('.told');
  try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text }); return; } } catch (err) { if (err.name === 'AbortError') return; }
  try { await navigator.clipboard.writeText(text); told.textContent = 'Copied. Paste it to somebody.'; }
  catch { told.innerHTML = '<textarea readonly rows="5" aria-label="Your show, to copy"></textarea>'; told.firstChild.value = text; told.firstChild.select(); told.scrollIntoView({ block: 'nearest' }); }
}
function curtain(s, just) {
  const d = store.get(), prizes = s.prizes.filter(x => byId[x.id]); // one may have gone from the shelves since
  // What isn't prizes was cash. The parts' own cards have said so one by one.
  const cash = Math.round((s.total - s.prizes.reduce((a, x) => a + x.price, 0)) * 100) / 100, first = d.shows < 2, top = !first && !s.again && s.total && s.total >= d.bestShow, sends = !s.today && !s.again && same(s);
  const list = rows(prizes, cash, true), best = `Your best is ${whole(d.bestShow)}.`;
  const [head, line] = s.beat != null ? beside(s, top) : !s.total ? ['So that was the show', first ? 'Your first show. It only goes up from here.' : `You came with nothing and you kept all of it.${d.bestShow ? ` ${best}` : ''}`]
    : top ? ['What a show', 'Your best show yet.'] : ['That’s the show', first ? 'Your first show. That’s the one to beat.' : best];
  const good = s.total && head !== SHORT;
  screen(`${bar(title(s))}<main class="result curtain ${good ? 'good' : ''}"><h2 aria-describedby="sum how">${head}</h2><ol class="strip marks">${lineup(s.seed).map((x, i) => `<li>${icon(game(x.id))}${mark(s.marks[i])}${partly(s, x, i)}</li>`).join('')}</ol>${legend}${s.left ? `<p class="gone">${gone(s)}</p>` : ''}<p class="sum" id="sum">${whole(s.total)}</p><p id="how">${line}${s.today ? ` ${tomorrow(s, d)}` : ''}</p>
    <div class="row n2">${s.today ? '<button type="button" class="btn main" id="share">Share it</button><a class="btn plain" href="#show">Another show</a>' : `${sends ? '<button type="button" class="btn main" id="send">Send this show</button>' : ''}<button type="button" class="btn ${sends ? 'plain' : 'main'}" id="more">Another show</button>`}<a class="btn plain" href="#">The floor</a></div>${sends || s.again ? `<p class="note">${sends ? 'Whoever opens the link plays the same show, with your total to beat.' : 'You’d played this one before, so what you had from it then hasn’t gone in the garage twice.'}</p>` : ''}<p class="told" role="status"></p>${s.today ? `<section class="regulars">${s.regulars ? board(s) : ''}</section>` : ''}
    ${list && `<h3>What you took home</h3>${filling(new Set(prizes.filter(x => x.first).map(x => x.id)).size)}<ul class="won small">${list}</ul>`}</main>`, 'card');
  if (just && good) sound.win(top);
  bow(s); const seated = app.querySelector('.regulars:empty'); if (seated) neighbors(s).then(all => { if (all) seated.innerHTML = board(s); });
  const more = document.getElementById('more'), share = document.getElementById('share');
  if (more) more.onclick = () => { clear(s); onward('other'); };
  if (share) share.onclick = async () => { if (!s.regulars) await neighbors(s); hand(shareText(s)); };
  if (sends) document.getElementById('send').onclick = () => hand(sendText(s));
}

// ---- a new version
// An app that's left open, or woken on a home screen after days, isn't loaded again, so it has to ask: when it's come back
// to, and once an hour at most. The worker (sw.js) fetches the whole of a new one and takes over from the old, and the page
// goes on as it was. The next time the floor or the first card of a game or a show comes up, it's loaded again, to have it.
const since = t => Math.abs(Date.now() - t), opened = Date.now(), RENEWED = 'going-rate.renewed';
let worker = null, asked = opened, stale = false, renewing = false;
const ask = () => { if (worker && since(asked) >= 36e5) { asked = Date.now(); worker.update().catch(() => {}); } };
function renew() {
  if (!stale || renewing || going || stage || !store.keeps() || !navigator.onLine) return;
  // Nothing's lost from here: not in the middle of a show, on how a game went, or with something to say about what went wrong. Nor
  // once they've said there's more than one of them, which isn't kept until they start.
  if (!(app.matches('.floor') ? !app.querySelector('[role=alert]') : app.querySelector('#play') && !app.querySelector('.strip .done, .strip.begun, #n1[aria-pressed=false]'))) return;
  // Not twice in ten minutes, whatever the server says: it can't go round and round.
  try { if (since(+sessionStorage.getItem(RENEWED)) < 6e5) return; sessionStorage.setItem(RENEWED, Date.now()); history.replaceState({ ...history.state, down: app.matches('.floor') ? scrollY : place }, ''); } catch { return; }
  renewing = true; location.reload();
}
// Somebody who's faster than that carries on with what they've got. (A page that's just about to go still goes: a game waits a
// moment to see before it starts.)
function stay() { if (renewing) { renewing = false; stop(); } }
function tend(sw) {
  let had = sw.controller; // the first worker there is isn't a new version, and nor is one found as the page was opened, which has it already
  sw.addEventListener('controllerchange', () => { if (had && since(opened) > 6e4) stale = true; had = true; });
  sw.register('sw.js').then(r => { worker = r; }).catch(() => {});
}

const route = safely(() => {
  clearTimeout(leaving); leaving = 0; stay(); walkOut(); look();
  // The floor is where you left it, but after a show has closed it starts from the top, where the shows are.
  if (app.matches('.floor')) place = scrollY; else if (app.querySelector('.curtain, .podium')) place = 0;
  const to = here();
  if (/^show-/i.test(to)) { arrive(to); return; }
  if (to === 'garage') garage();
  else if (to === 'today') onward('today');
  else if (to === 'show') onward('other');
  else if (game(to)) solo(game(to));
  else { floor(); scrollTo(0, place); }
  const at = here(); document.title = NAMES.has(at) ? `${NAMES.get(at)} · Going Rate` : 'Going Rate'; // it may have ended up on the floor
});
addEventListener('hashchange', route);
// Back after a while: past midnight a new show is up, on the floor and on the first card of today's.
const back = () => { if (!document.hidden) { ask(); yieldIt(); look(); redraw(); } };
document.addEventListener('visibilitychange', back);
addEventListener('pageshow', ev => { if (ev.persisted) back(); });
// A key held down doesn't press a button over and over. (A game looks after its own.)
app.addEventListener('keydown', ev => { if (ev.repeat && (ev.key === 'Enter' || ev.key === ' ') && control(ev) && !stage) ev.preventDefault(); }, true);
// The second half of a double tap doesn't press what's on the screen that came up with the first. (Keys have a detail of 0.)
app.addEventListener('click', ev => { if (ev.detail && hurried(came, timed(ev))) { ev.preventDefault(); ev.stopPropagation(); } }, true);
document.addEventListener('click', ev => { const a = ev.target.closest('a[href^="#"]'); if (a) { ev.preventDefault(); go(a.getAttribute('href')); } });
// A move in another tab changes nothing that's on the screen here.
const UNSEEN = new Set(['log', 'on', 'draft', 'when', 'from']), gist = () => JSON.stringify(store.get(), (k, v) => (k === 'moves' && v ? [] : UNSEEN.has(k) ? null : v)); let was = gist();
store.onChange(() => { const now = gist(); yieldIt(); if (now === was) return; was = now; look(); redraw(); });
// A part left by a tab that's gone is there to go on with before anything's drawn. If another tab still has it, that's not waited for.
Promise.race([look(), new Promise(done => setTimeout(done, 200))]).then(route, route);
try { if ('serviceWorker' in navigator && /^http/.test(location.protocol)) tend(navigator.serviceWorker); } catch { /* a frame that isn't allowed one can't even ask */ }
