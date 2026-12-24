// Saving to Google Drive, so the garage, the winnings, the streak and the shows follow a person from device to device. It's off until
// somebody turns it on, and the games never wait for it: they go by what's kept here (store.js), as they do without it. What's here
// is put together with what the other devices have saved (books.js) in one small file, in a "Going Rate" folder in the person's own
// Drive. None of this shows anywhere but at the game's own address.
import { canon, clean } from './books.js';
import * as store from './store.js';

// The junkdrawer.works OAuth client, which all of its projects share. Google only takes it from this address.
const ORIGINS = ['https://going-rate.junkdrawer.works'];
const CLIENT_ID = ORIGINS.includes(location.origin) ? '897653851078-p5jrh2bto6h3bj0lc4jist3k1vsc1pj4.apps.googleusercontent.com' : '';
// With drive.file, Google lets the page see only the files that junkdrawer.works made. Ours are a folder and a file in it, found by their
// appProperties, never by name: people rename things.
const SCOPE = 'https://www.googleapis.com/auth/drive.file', API = 'https://www.googleapis.com/';
const FOLDER = { name: 'Going Rate', mimeType: 'application/vnd.google-apps.folder', appProperties: { goingrate: 'folder' } };
const FILE = { name: 'Going Rate.json', mimeType: 'application/json', appProperties: { goingrate: 'sync' } };
// TOKEN is where every junkdrawer.works project keeps a sign-in, so one at this address does for as long as it lasts.
const STATE = 'going-rate.drive', TOKEN = 'junkdrawer.google', RETRY = { retry: true };
// Three seconds after something's been won or left, but no more than every 30. Every five minutes whatever happens, and on coming back
// to the page after 30 seconds away.
const SOON = 3000, GAP = 30000, EVERY = 5 * 60000, STALE = 30 * 60000;

const get = k => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } };
const put = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or off */ } };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// `pick` is on once somebody has stopped: it may be to change accounts, so the next time it's turned on, Google asks which.
const fresh = () => ({ on: false, email: '', last: 0, pick: false });
let st = { ...fresh(), ...get(STATE) }, tok = get(TOKEN);
// off, ok, busy, tap (it needs signing in to again) or error. `note` is what went wrong, and `grave` if waiting won't put it right.
let status = 'off', note = '', grave = false, busy = null, again = false, client = null, loading = false, timer = 0, tried = 0, dirty = false;
// Goes up when saving stops, here or in another tab, and then a sync that's under way does nothing more.
let gen = 0;
// What part of a show is being played in this tab, if any (app.js says).
export const playing = { id: () => '' };

const good = t => !!(t && t.token && t.exp - 60000 > Date.now() && String(t.scope || '').includes(SCOPE));
const same = (a, b) => !!a && String(a).toLowerCase() === String(b).toLowerCase();
// A sign-in that will do: with more than a minute left, and for the account this device saves to. On a computer that's shared, the last
// one may be somebody else's. (Until this device knows whose it is, any will do.)
const usable = t => good(t) && (!st.email || same(t.email, st.email));
const live = () => usable(tok) || (usable(get(TOKEN)) && !!(tok = get(TOKEN)));
// What's on the screen that goes by all this, and how to draw it. Whatever has gone from the screen is let go of.
const shown = new Map(), draw = () => { for (const [el, fn] of [...shown]) if (el.isConnected) fn(); else shown.delete(el); }, watch = (el, fn) => { for (const x of shown.keys()) if (!x.isConnected) shown.delete(x); shown.set(el, fn); fn(); };
function set(s, n = '', g = false) { status = s; note = n; grave = g; draw(); }

// ---- the file
async function api(method, path, body, type, t = tok) {
  if (!t) throw { auth: true };
  const r = await fetch(API + path, { method, headers: { Authorization: `Bearer ${t.token}`, ...(type && { 'Content-Type': type }) }, body });
  // Turned away: that sign-in is forgotten, unless another tab has a newer one.
  if (r.status === 401) { if (get(TOKEN)?.token === t.token) put(TOKEN, null); if (tok?.token === t.token) tok = null; throw { auth: true }; }
  if (!r.ok) throw { http: r.status };
  return r.status === 204 ? null : r.json();
}
const JSONS = 'application/json';
async function find({ appProperties }, fields) {
  const [[k, v]] = Object.entries(appProperties), q = encodeURIComponent(`appProperties has { key='${k}' and value='${v}' } and trashed=false`);
  return (await api('GET', `drive/v3/files?spaces=drive&orderBy=createdTime&pageSize=10&fields=${encodeURIComponent(`files(${fields})`)}&q=${q}`))?.files || [];
}
async function download(id) {
  const raw = await api('GET', `drive/v3/files/${id}?alt=media`).catch(e => { throw e instanceof SyntaxError ? { unreadable: true } : e; }), file = clean(raw);
  if (!file) throw { unreadable: true }; if (file.newer) throw file;
  return file;
}
async function create(body) {
  const [dir] = await find(FOLDER, 'id'), { id } = dir || await api('POST', 'drive/v3/files?fields=id', JSON.stringify(FOLDER), JSONS), b = `going-rate-${Date.now().toString(36)}`;
  return api('POST', 'upload/drive/v3/files?uploadType=multipart&fields=id,version', `--${b}\r\nContent-Type: ${JSONS}; charset=UTF-8\r\n\r\n${JSON.stringify({ ...FILE, parents: [id] })}\r\n--${b}\r\nContent-Type: ${JSONS}\r\n\r\n${body}\r\n--${b}--`, `multipart/related; boundary=${b}`);
}
// Whose a sign-in is, from Google. The email that's kept with one only says whose it was meant to be.
const whose = async t => (await api('GET', `drive/v3/about?fields=${encodeURIComponent('user(emailAddress)')}`, null, null, t))?.user?.emailAddress || '';

// One sync: what's in Drive is read and put together with what's here, and each gets what it hadn't got.
async function run(tries, g) {
  try {
    if (!st.email) {
      const t = tok, email = await whose(t); if (!email) throw { http: 0 }; if (g !== gen) return;
      st.email = t.email = email; put(STATE, st); if (get(TOKEN)?.token === t.token) put(TOKEN, t);
    }
    // Two devices can each have made a file at the same moment. The later goes into the first, and then in the bin.
    const [file, ...extras] = await find(FILE, 'id,version'); let there = file ? await download(file.id) : null; const was = canon(there);
    for (const x of extras) there = store.joined(there, await download(x.id));
    // With the page out of sight, whatever was being held has been let go of, so a part in the middle goes as it is.
    const here = store.toFile(document.hidden ? playing.id() : ''), all = there ? store.joined(here, there) : here, out = JSON.stringify(all);
    if (g !== gen) return;
    if (!file) await create(out);
    else if (canon(all) !== was || extras.length) {
      const version = async () => String((await api('GET', `drive/v3/files/${file.id}?fields=version`)).version);
      if (await version() !== String(file.version)) throw RETRY; // another device has saved since
      const wrote = await api('PATCH', `upload/drive/v3/files/${file.id}?uploadType=media&fields=id,version`, out, JSONS);
      // Drive takes a write whatever it was based on. If another device wrote in the same moment, round again, so nothing's lost.
      // (If one still slips by, that device has its own and puts it back the next time.)
      if (await version() !== String(wrote.version)) throw RETRY;
    }
    for (const x of extras) await api('PATCH', `drive/v3/files/${x.id}`, JSON.stringify({ trashed: true }), JSONS);
    if (g !== gen) return;
    st.last = Date.now(); put(STATE, st);
    if (store.bring(all)) dirty = true; // something's happened here since
  } catch (e) { if (e === RETRY && tries < 4 && g === gen) return run(tries + 1, g); throw e; }
}
// One tab at a time. The others hear of it through what's saved.
const alone = fn => (navigator.locks ? navigator.locks.request('going-rate drive', { ifAvailable: true }, lock => !!lock && fn().then(() => true)) : fn().then(() => true));
function sync() {
  if (!CLIENT_ID || !st.on) return Promise.resolve();
  clearTimeout(timer); timer = 0;
  if (!live()) { set('tap'); return Promise.resolve(); }
  if (busy) { again = true; return busy; }
  const g = gen; dirty = false; tried = Date.now(); set('busy');
  busy = alone(() => run(0, g)).then(ran => { if (g === gen) { if (!ran) dirty = true; set('ok'); } }, e => {
    if (g !== gen) return;
    dirty = true;
    if (e?.auth) set('tap');
    else if (e?.unreadable) set('error', 'The file in your Drive can’t be read, so it’s been left alone. Delete it from the Going Rate folder there, and the next sync makes it again from this device.', true);
    else if (e?.newer) set('error', 'Another device has a newer version of Going Rate. Close this one, open it again, and then sync.', true);
    else set('error', e === RETRY ? 'Another device kept saving at the same time. Try again in a moment.' : 'Couldn’t reach Google Drive. Check the connection and try again.');
  }).then(() => { busy = null; if (again) { again = false; return sync(); } if (dirty && status === 'ok') changed(); });
  return busy;
}
// Something here has changed.
function changed() {
  if (!CLIENT_ID || !st.on) return;
  dirty = true;
  if (!live()) { if (status !== 'tap' && !grave) set('tap'); return; }
  if (!timer && !busy) timer = setTimeout(() => { timer = 0; sync(); }, Math.max(SOON, tried + GAP - Date.now()));
}

// ---- signing in, in Google's own window
function load() {
  if (!CLIENT_ID || client || loading) return;
  if (globalThis.google?.accounts?.oauth2) { ready(); return; }
  loading = true;
  document.head.append(Object.assign(document.createElement('script'), {
    src: 'https://accounts.google.com/gsi/client', async: true, onload: ready,
    onerror(ev) { ev.target.remove(); loading = false; if (!st.on) set('off', 'Google’s sign-in didn’t load. Check the connection.'); },
  }));
}
function ready() {
  client ||= google.accounts.oauth2.initTokenClient({ client_id: CLIENT_ID, scope: SCOPE, callback: signedIn, error_callback: e => set(st.on ? 'tap' : 'off', e?.type === 'popup_closed' ? '' : 'Google’s sign-in didn’t finish.') });
  if (note) set(status);
}
function signedIn(r) {
  if (!r || r.error || !google.accounts.oauth2.hasGrantedAllScopes(r, SCOPE)) { set(st.on ? 'tap' : 'off', 'Google Drive wasn’t allowed, so nothing was saved there. Try again, and leave the Drive box ticked.'); return; }
  const t = { token: r.access_token, exp: Date.now() + (+r.expires_in || 3600) * 1000, scope: r.scope || SCOPE, email: '' }, g = gen; set('busy');
  // Any account can be picked in Google's window, so it's asked whose this is before anything's done with it.
  whose(t).then(email => {
    if (g !== gen) return; if (!email) throw { http: 0 };
    if (st.email && !same(email, st.email)) { set('error', `You signed in as ${email}, but this device saves to ${st.email}, so nothing went to that Drive. Sign in as ${st.email}, or stop saving on this device to change accounts.`, true); return; }
    tok = { ...t, email }; put(TOKEN, tok); st.on = true; st.email = email; st.pick = false; put(STATE, st); return sync();
  }).catch(e => { if (g === gen) set(st.on ? 'error' : 'off', e?.auth ? 'Google’s sign-in didn’t finish.' : 'Couldn’t reach Google Drive. Check the connection and try again.'); });
}
// Google only opens its window for a tap, so these are for a click.
function signIn() {
  if (!client) { load(); set(status, 'Google’s sign-in is still loading. Tap again in a second.'); return; }
  const hint = st.pick ? '' : st.email || tok?.email || ''; client.requestAccessToken(hint ? { prompt: '', login_hint: hint } : { prompt: 'select_account' });
}
function now() {
  if (!st.on) tok = get(TOKEN);
  if (st.pick || !live()) { signIn(); return; }
  if (!st.on) { st.on = true; st.email = tok.email || ''; put(STATE, st); }
  sync();
}
// The sign-in stays for the other projects, and nothing's revoked: that would sign all of them out for good.
function stop() { clearTimeout(timer); timer = 0; gen++; st = { ...fresh(), pick: true }; put(STATE, st); set('off'); }

// ---- what's on the screen
function ago(t) {
  const m = Math.round((Date.now() - t) / 60000), h = Math.round(m / 60), d = Math.round(h / 24), s = n => (n === 1 ? '' : 's');
  return m < 1 ? 'just now' : m < 60 ? `${m} minute${s(m)} ago` : h < 24 ? `${h} hour${s(h)} ago` : d < 31 ? `${d} day${s(d)} ago` : `on ${new Date(t).toLocaleDateString('en-US', { month: 'long', day: 'numeric' })}`;
}
const synced = () => (st.last ? `Last synced ${ago(st.last)}.` : '');
const title = () => (status === 'busy' ? 'Syncing with Google Drive.' : status === 'tap' ? `${note || synced()} Tap to sign in to Google again and sync.` : status === 'error' ? `${note} Tap to try again.` : `Saved to Google Drive. ${synced()} Tap to sync now.`).trim();
const CLOUD = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7 18.5h10.5a4 4 0 0 0 .7-7.94A6 6 0 0 0 6.7 9.1 4.7 4.7 0 0 0 7 18.5z"/></svg><i></i>';
// The button for the floor: a cloud, with a dot that's green when all's well, amber in the middle of a sync, and red when it wants a tap.
export function cloud(b) {
  if (!CLIENT_ID) return;
  b.innerHTML = CLOUD; b.onclick = now;
  watch(b, () => { b.hidden = !st.on; b.dataset.is = status; b.title = title(); b.setAttribute('aria-label', b.title); });
}
// Where there's something to be missed by not having synced for a while: the floor, and the first card of today's show. `why` says what.
export function behind(host, why) {
  if (!CLIENT_ID) return;
  let up = false;
  watch(host, () => {
    const late = st.on && (grave || ((status === 'tap' || status === 'error') && Date.now() - st.last > STALE)), wait = up && status === 'busy';
    if (!late && !wait) { host.replaceChildren(); up = false; return; }
    const held = host.contains(document.activeElement); up = true;
    host.innerHTML = `<p>${wait ? 'Syncing with Google Drive.' : grave ? esc(note) : `${synced()} ${note ? esc(note) : why}`}</p><button type="button" class="btn" id="catch-up"${wait ? ' aria-disabled="true"' : ''}>${wait ? 'Syncing' : 'Sync now'}</button>`;
    host.lastChild.onclick = now; if (held) host.lastChild.focus({ preventScroll: true });
  });
}
// The card in the garage: turn it on, see how it's getting on, sync now or stop.
export function card(host) {
  if (!CLIENT_ID || !store.keeps()) return;
  load(); let sure = false;
  watch(host, () => {
    const on = document.activeElement, held = host.contains(on) && on.id, wrong = note ? `<p class="gone" role="alert">${esc(note)}</p>` : '';
    host.innerHTML = st.on ? `<h2>Saved to Google Drive</h2><p>Your garage, your winnings and your shows are saved to <b>${esc(st.email || 'your Google Drive')}</b>, in a folder called “Going Rate”. ${status === 'busy' ? 'Syncing now.' : status === 'tap' ? `${synced()} Google signs you out after an hour. Tap <b>Sync now</b> to sign back in. Everything’s safe here meanwhile.` : synced()}</p>${wrong}
        <div class="switches"><button type="button" class="btn" id="drive-now"${status === 'busy' ? ' aria-disabled="true"' : ''}>Sync now</button><button type="button" class="btn plain" id="drive-stop">${sure ? 'Tap again to stop' : 'Stop saving on this device'}</button></div>`
      : `<h2>The same garage on every device</h2><p>Keep your garage, your winnings, your streak and your shows in your own Google Drive, and they’re the same on every phone and computer where you turn this on. They go in a “Going Rate” folder, and junkdrawer.works can’t see anything else in your Drive. <a href="https://junkdrawer.works/privacy.html">Privacy</a></p>${wrong}
        <button type="button" class="btn main" id="drive-now"${status === 'busy' ? ' aria-disabled="true"' : ''}>${status === 'busy' ? 'One moment' : 'Save to Google Drive'}</button>`;
    host.querySelector('#drive-now').onclick = () => { if (status !== 'busy') now(); };
    const end = host.querySelector('#drive-stop'); if (end) end.onclick = () => { if (sure) { sure = false; stop(); } else { sure = true; draw(); } };
    if (held) (host.querySelector(`#${held}`) || host.querySelector('.btn')).focus({ preventScroll: true });
  });
}

if (CLIENT_ID) {
  if (st.on) { load(); status = live() ? 'ok' : 'tap'; if (live()) setTimeout(sync); }
  store.onSave(changed);
  document.addEventListener('visibilitychange', () => {
    if (!st.on || !live()) return;
    // In a moment, once what was being held has been let go of.
    if (document.hidden) { if (dirty || playing.id()) setTimeout(sync); } else if (Date.now() - st.last > GAP) sync();
  });
  addEventListener('online', () => { if (st.on && live() && (dirty || status === 'error')) sync(); });
  setInterval(() => { if (st.on && !document.hidden) { if (live()) sync(); else if (!grave) set('tap', note); } }, EVERY);
  setInterval(() => { if (st.on && !document.hidden && status !== 'busy') draw(); }, 60000); // so "2 minutes ago" stays true
  // Another tab has signed in, stopped or synced.
  addEventListener('storage', ev => {
    if (ev.key !== STATE && ev.key !== TOKEN) return;
    const was = st.on; st = { ...fresh(), ...get(STATE) }; const t = get(TOKEN);
    if (usable(t)) tok = t; else if (!t && ev.key === TOKEN && tok && (ev.oldValue || '').includes(tok.token)) tok = null;
    if (was && !st.on) gen++; if (st.on) load();
    set(st.on ? (busy ? 'busy' : live() ? 'ok' : 'tap') : 'off');
  });
}
