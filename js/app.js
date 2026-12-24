// Gets you round the studio: the floor, a game's card, the game, the show and the garage. Each is a #address, so Back works.
import { GAMES, game } from './games/index.js';
import { ITEMS, byId, picture, usual } from './items.js';
import { Stage, h, money, tag } from './stage.js';
import * as store from './store.js';
import * as sound from './sound.js';
import { lineup, newShow, advance, part, shareText } from './show.js';

const app = document.getElementById('app');
const icon = g => `<svg viewBox="0 0 100 100" aria-hidden="true">${g.art}</svg>`;
const whole = v => money(Math.round(v));
const fresh = () => (Math.random() * 2 ** 32) >>> 0;
let stage = null, show = null;

const go = to => { if (location.hash === to) route(); else location.hash = to; };
const bar = (title, right = '') => `<header class="bar"><a class="back" href="#" aria-label="Back to the floor">‹</a><h1>${title}</h1><span class="right">${right}</span></header>`;
function screen(html, cls) {
  stage?.close(); stage = null;
  app.className = cls; app.replaceChildren(...h(`<div>${html}</div>`).childNodes);
  scrollTo(0, 0);
}

// ---- the floor
function todayLine() {
  const t = store.get().today, d = store.day();
  if (t?.today !== d) return ['Today’s show', 'Five games. The same show for everyone, one go a day.', 'On the air'];
  if (t.over) return ['Today’s show', `${t.marks.join('')} You took home ${whole(t.total)}. A new one at midnight.`, 'See how it went'];
  return ['Today’s show', `You’re on part ${Math.min(5, t.at + 1)} of 5, with ${whole(t.total)} so far.`, 'Back to it'];
}
function floor() {
  const d = store.get(), own = ITEMS.filter(i => d.garage[i.id]).length, [a, b, c] = todayLine();
  const streak = d.streak > 1 && (d.lastDay === store.day() || d.lastDay === store.day(1)) ? `<em>${d.streak} days in a row</em>` : '';
  screen(`<header class="hero"><svg class="stripes" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${['#1f7f78', '#f0ac2e', '#e2622b', '#c23b2a'].map((f, i) => `<path d="M${-20} ${40 + i * 20} H${250 - i * 20} Q${330 - i * 20} ${40 + i * 20} ${330 - i * 20} ${120 + i * 1} V320" fill="none" stroke="${f}" stroke-width="20.500"/>`).join('')}</svg>
      <h1 class="logo"><span>Going</span><span>Rate</span></h1><p>Eleven games about what things cost, and a whole show made of them.</p></header>
    <main><section class="shows"><a class="ticket today" href="#today"><h2>${a} ${streak}</h2><p>${b}</p><b class="btn main">${c}</b></a>
      <a class="ticket" href="#show"><h2>Another show</h2><p>A new one every time. Play as many as you like.</p></a></section>
    <a class="haul" href="#garage"><span><b>${whole(d.haul)}</b> won so far</span><span>The garage: ${own} of ${ITEMS.length} ›</span></a>
    <h2 class="aisle">Or play one by itself</h2>
    <nav class="games" aria-label="The games">${GAMES.map(g => `<a href="#${g.id}" class="g-${g.id}" style="--hue:var(--${g.hue})"><span class="art">${icon(g)}</span><b>${g.name}</b><span class="line">${g.line}</span>${d.games[g.id] ? `<i>${g.record(d.games[g.id])}</i>` : ''}</a>`).join('')}</nav></main>
    <footer class="jd-foot"><p><button type="button" class="btn plain" id="sound">Sound: ${sound.enabled() ? 'on' : 'off'}</button></p>
      <p class="note">The brands are made up. The prices are about what things like these cost in the US in late 2026, and they move a little from one show to the next. Nothing here costs money or pays any.</p>
      <p><a href="https://junkdrawer.works/">Part of junkdrawer.works</a> <span aria-hidden="true">·</span> <a href="https://junkdrawer.works/privacy.html">Privacy</a></p></footer>`, 'floor');
  document.getElementById('sound').onclick = ev => { sound.setEnabled(!sound.enabled()); ev.target.textContent = `Sound: ${sound.enabled() ? 'on' : 'off'}`; };
}

// ---- the garage
function garage() {
  const d = store.get(), own = ITEMS.filter(i => d.garage[i.id]).length;
  screen(`${bar('The garage', `${own} of ${ITEMS.length}`)}<main><p class="intro">Everything you’ve ever won, ${whole(d.haul)} of it${d.cash ? `, ${whole(d.cash)} in cash` : ''}.${d.shows ? ` Best show: ${whole(d.bestShow)}.` : ''}</p>
    <ul class="shelf">${[...ITEMS].sort((a, b) => b.base - a.base).map(i => { const n = d.garage[i.id]; return `<li class="${n ? '' : 'none'}">${picture(i)}<b>${n ? i.name : 'Not yet'}</b>${n ? `<span>About ${money(usual(i))}${n > 1 ? ` · won ${n}×` : ''}</span>` : ''}</li>`; }).join('')}</ul></main>`, 'garage');
}

// ---- a game: its card, then the game, then how it went
const rules = g => `<ol class="rules">${g.rules.map(r => `<li>${r}</li>`).join('')}</ol>`;
function titleCard(g, { over = '', action = 'Play', then, head = '' }) {
  const seen = store.get().games[g.id];
  screen(`${bar(g.name, over)}<main class="title" style="--hue:var(--${g.hue})">${head}<div class="art">${icon(g)}</div><h2>${g.name}</h2>${seen && !head ? `<p class="best">${g.record(seen)}</p>` : ''}${rules(g)}<button type="button" class="btn big main" id="play">${action}</button></main>`, 'card');
  document.getElementById('play').onclick = () => { sound.tap(); then(); };
}
function run(g, seed, right, opts) {
  screen(`${bar(g.name, right)}<main id="set"></main>`, 'playing');
  stage = new Stage(document.getElementById('set'), g.id, seed, opts);
  stage.root.style.setProperty('--hue', `var(--${g.hue})`);
  const mine = stage;
  return g.play(mine).then(r => new Promise(done => { if (mine.on) { store.record(g.id, r); done(r); } }));
}
const winnings = r => r.items?.length || r.cash ? `<ul class="won">${(r.items || []).map(({ item, price }) => `<li>${picture(item)}<b>${item.name}</b>${tag(money(price))}</li>`).join('')}${r.cash ? `<li class="cash"><b>In cash</b>${tag(money(r.cash))}</li>` : ''}</ul><p class="sum">${money(store.worth(r))}</p>` : '';
const verdict = r => (r.won ? 'You win' : store.worth(r) ? 'Not a total loss' : 'No sale');

function solo(g) {
  const play = async () => {
    const r = await run(g, fresh(), '', {});
    screen(`${bar(g.name)}<main class="result ${r.won ? 'good' : ''}" style="--hue:var(--${g.hue})">${store.worth(r) ? '' : `<div class="art">${icon(g)}</div>`}<h2>${verdict(r)}</h2><p>${r.line}</p>${winnings(r)}<div class="row n2"><a class="btn plain" href="#">The floor</a><button type="button" class="btn main" id="again">Play again</button></div></main>`, 'card');
    document.getElementById('again').onclick = play;
  };
  titleCard(g, { then: play });
}

// ---- the show
const strip = s => `<ol class="strip" aria-label="Part ${Math.min(5, s.at + 1)} of 5">${lineup(s.seed).map((x, i) => `<li class="${i < s.at ? 'done' : i === s.at ? 'now' : ''}">${i < s.at ? s.marks[i] : icon(game(x.id))}</li>`).join('')}</ol>`;
const keep = s => { if (s.today) store.update(d => { d.today = s; }); };
function startToday() {
  const d = store.get(), day = store.day();
  if (d.today?.today !== day) return newShow(`day ${day}`, day);
  // Walked out in the middle of a game: that part's gone, and the show goes on.
  if (d.today.playing) { advance(d.today, null, 0); finish(d.today); keep(d.today); }
  return d.today;
}
function finish(s) {
  if (!s.over || s.filed) return;
  s.filed = true;
  store.update(d => {
    d.shows++; d.bestShow = Math.max(d.bestShow, s.total);
    if (s.today) { d.streak = d.lastDay === store.day(1) ? d.streak + 1 : 1; d.lastDay = s.today; }
  });
}
function nextPart(s) {
  if (s.over) { curtain(s); return; }
  const { game: g, seed } = part(s);
  titleCard(g, {
    over: whole(s.total), action: s.at ? 'Next up' : 'Start the show', head: strip(s),
    then: async () => {
      s.playing = true; keep(s);
      const r = await run(g, seed, whole(s.total), { show: true, grade: g.id === 'moving-day' ? s.grade : undefined });
      advance(s, r, store.worth(r)); finish(s); keep(s);
      screen(`${bar(s.today ? 'Today’s show' : 'The show', whole(s.total))}<main class="result ${r.won ? 'good' : ''}" style="--hue:var(--${g.hue})">${strip(s)}${store.worth(r) ? '' : `<div class="art">${icon(g)}</div>`}<h2>${verdict(r)}</h2><p>${r.line}</p>${winnings(r)}<button type="button" class="btn big main" id="next">${s.over ? 'Take a bow' : `On to ${part(s).game.name}`}</button></main>`, 'card');
      document.getElementById('next').onclick = () => nextPart(s);
    },
  });
}
function curtain(s) {
  const d = store.get();
  screen(`${bar(s.today ? 'Today’s show' : 'The show')}<main class="result curtain good"><h2>That’s the show</h2><p class="marks">${s.marks.join(' ')}</p><p class="sum">${whole(s.total)}</p><p>${s.total && s.total >= d.bestShow ? 'Your best show yet.' : `Your best is ${whole(d.bestShow)}.`}${s.today && d.streak > 1 ? ` ${d.streak} days in a row.` : ''}</p>
    ${s.prizes.length ? `<ul class="won small">${s.prizes.map(x => `<li>${picture(byId[x.id])}<b>${byId[x.id].name}</b>${tag(money(x.price))}</li>`).join('')}</ul>` : ''}
    <div class="row n2">${s.today ? '<button type="button" class="btn main" id="share">Share it</button>' : '<button type="button" class="btn main" id="more">Another show</button>'}<a class="btn plain" href="#">The floor</a></div><p class="told" role="status"></p></main>`, 'card');
  sound.win(true);
  const more = document.getElementById('more'), share = document.getElementById('share');
  if (more) more.onclick = () => { show = newShow(fresh()); nextPart(show); };
  if (share) share.onclick = async () => {
    const text = shareText(s), told = document.querySelector('.told');
    try { if (navigator.share && matchMedia('(pointer: coarse)').matches) { await navigator.share({ text }); return; } } catch (err) { if (err.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(text); told.textContent = 'Copied. Paste it to somebody.'; }
    catch { told.innerHTML = '<textarea readonly rows="3"></textarea>'; told.firstChild.value = text; told.firstChild.select(); }
  };
}

function route() {
  const to = location.hash.slice(1);
  if (to === 'garage') garage();
  else if (to === 'today') nextPart(startToday());
  else if (to === 'show') { if (!show || show.over || show.playing) show = newShow(fresh()); nextPart(show); }
  else if (game(to)) solo(game(to));
  else floor();
  document.title = game(to) ? `${game(to).name} · Going Rate` : 'Going Rate';
}
addEventListener('hashchange', route);
// Past midnight with the floor showing: a new show is up.
document.addEventListener('visibilitychange', () => { if (!document.hidden && app.className === 'floor') route(); });
document.addEventListener('click', ev => { const a = ev.target.closest('a[href^="#"]'); if (a) { ev.preventDefault(); go(a.getAttribute('href')); } });
route();
if ('serviceWorker' in navigator && /^http/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
