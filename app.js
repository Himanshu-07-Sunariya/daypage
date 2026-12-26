import { SUPABASE_URL, SUPABASE_KEY } from './config.js';

/* ---------- small helpers ---------- */
const $ = (s, el = document) => el.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
class Raw { constructor(s) { this.s = s; } }
const out = (v) => (v instanceof Raw ? v.s : Array.isArray(v) ? v.map(out).join('') : v === false || v == null ? '' : esc(v));
// Everything put into the page goes through this, so text from users is always escaped.
const html = (parts, ...vals) => new Raw(parts.reduce((a, p, i) => a + p + (i < vals.length ? out(vals[i]) : ''), ''));
const put = (el, h) => { el.innerHTML = h.s; };

const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
const READY = SUPABASE_URL && SUPABASE_KEY;
const db = READY ? window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY, { auth: { flowType: 'pkce' } }) : null;

// Every read and write goes through one database function (see database.sql), which checks who is signed in.
async function api(method, url, body) {
  const u = new URL(url, 'http://x'), [, name, id, sub] = u.pathname.split('/');
  const p = { tz: TZ, ...body, ...Object.fromEntries(u.searchParams), ...(id && { id }), ...(sub && { sub }) };
  const { data, error } = await db.rpc('daypage', { action: `${method} /${name}`, p });
  if (!error) return data;
  if (/JWT/.test(error.message) || error.code === '42501') throw new Error('Your sign-in has expired. Reload the page.');
  if (error.code === 'P0001') throw new Error(error.message);
  if (/fetch|network/i.test(error.message)) throw new Error('No connection. Check your internet and try again.');
  console.error(error);
  throw new Error(error.code === 'PGRST202' ? 'The database is not set up. Run database.sql in Supabase.' : 'Something went wrong. Try again.');
}

let toastTimer;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg; t.classList.add('on');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove('on'), 4500);
}

const day = (d) => new Date(d + 'T12:00:00Z');
const fmt = (d, o) => new Intl.DateTimeFormat('en-GB', { timeZone: 'UTC', ...o }).format(typeof d === 'string' ? day(d) : d);
const addDays = (d, n) => { const x = day(d); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const todayNow = () => new Intl.DateTimeFormat('en-CA', { timeZone: S.me.tz }).format(new Date());
const hm = (min) => { const m = Math.floor(min); return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m` : `${m}m`; };
const hrs = (min) => (min >= 1 ? String(Math.round(min / 6) / 10) : '');
const TICK = new Raw('<svg viewBox="0 0 27 25" aria-hidden="true"><path d="M5 14l6 7L23 4"/></svg>');
const face = (u) => u.picture ? html`<img class="face" src="${u.picture}" alt="" referrerpolicy="no-referrer">` : html`<span class="face" aria-hidden="true">${u.name[0].toUpperCase()}</span>`;
const photoPath = (u, d) => `${u.uid}/${d}.jpg`;
// Photos are private, so each one needs a short-lived link before it can be shown.
const links = new Map();
async function photoLink(path) {
  const old = links.get(path);
  if (old && old.until > Date.now()) return old.url;
  const { data, error } = await db.storage.from('pages').createSignedUrl(path, 900);
  if (error) throw new Error('The photo could not be loaded.');
  links.set(path, { url: data.signedUrl, until: Date.now() + 600000 });
  return data.signedUrl;
}
function fillPhotos() {
  for (const i of document.querySelectorAll('img[data-photo]')) photoLink(i.dataset.photo).then((u) => (i.src = u), () => (i.alt = 'Photo could not be loaded'));
}

/* ---------- state ---------- */
const S = { me: null, at: 0, month: null, m: null, neet: null, subject: 'Physics', friends: null, date: null, duelId: null, duel: null, profileId: null, profile: null, reminders: null, fresh: null };
const VIEWS = { habits: 'Habits', neet: 'NEET', friends: 'Friends', profile: 'Profile' };
const view = () => { const h = location.hash.slice(1).split('/')[0]; return VIEWS[h] && (h !== 'neet' || S.me.neet) ? h : 'habits'; };

async function load() {
  const v = view();
  const jobs = [api('GET', '/me').then((m) => { S.me = m; S.at = Date.now(); })];
  if (v === 'habits') { S.m ||= S.me.today.slice(0, 7); jobs.push(api('GET', '/month?m=' + S.m).then((d) => (S.month = d))); }
  if (v === 'neet') jobs.push(api('GET', '/neet').then((d) => (S.neet = d)));
  if (v === 'friends') {
    S.date ||= S.me.today;
    jobs.push(api('GET', '/friends?date=' + S.date).then((d) => (S.friends = d)));
    if (S.duelId) jobs.push(api('GET', `/duel/${S.duelId}?date=${S.date}`).then((d) => (S.duel = d)).catch(() => { S.duelId = S.duel = null; }));
  }
  if (v === 'profile') {
    const n = Number(location.hash.split('/')[1]) || S.me.id;
    jobs.push(api('GET', '/profile/' + n).then((d) => (S.profile = d)));
    jobs.push(api('GET', '/reminders').then((d) => (S.reminders = d)));
  }
  await Promise.all(jobs);
}
let turn = 0;
async function refresh() {
  const mine = ++turn, at = location.hash;
  try {
    await load();
    if (mine !== turn) return;
    if (at !== location.hash) return refresh(); // moved to another tab while loading
    S.shown = at;
    draw();
  } catch (e) { toast(e.message); }
}
// Runs an action, then shows the saved result.
async function act(fn, done) {
  try { const r = await fn(); if (done) toast(typeof done === 'function' ? done(r) : done); } catch (e) { toast(e.message); }
  await refresh();
}

/* ---------- frame ---------- */
function draw() {
  if (S.shown !== location.hash) return; // the new tab's data is still loading
  const v = view(), app = $('#app');
  if (!$('.shell')) put(app, html`<div class="shell"><nav aria-label="Main"></nav><main></main></div>`);
  put($('nav'), html`<div class="brand">Daypage</div>${Object.entries(VIEWS).filter(([k]) => k !== 'neet' || S.me.neet).map(([k, t]) =>
    html`<a href="#${k}" ${k === v && new Raw('aria-current="page"')}>${t}${k === 'friends' && S.me.requests.length > 0 && html`<span class="dot" title="Friend requests">${S.me.requests.length}</span>`}</a>`)}`);
  const main = $('main');
  const same = main.dataset.view === v;
  const left = same ? $('.scroll', main)?.scrollLeft : null;
  const focus = same && main.contains(document.activeElement) ? document.activeElement.dataset.k : null;
  put(main, { habits: drawHabits, neet: drawNeet, friends: drawFriends, profile: drawProfile }[v]());
  main.dataset.view = v;
  const sc = $('.scroll', main);
  if (sc && left != null) sc.scrollLeft = left;
  else if (v === 'habits') toToday();
  if (focus) $(`[data-k="${CSS.escape(focus)}"]`, main)?.focus();
  S.fresh = null;
  fillPhotos();
  tickClock();
}
function toToday() {
  const sc = $('.scroll'), now = $('thead .now');
  if (sc && now) sc.scrollLeft = Math.max(0, now.offsetLeft - sc.clientWidth / 2);
}

/* ---------- habits ---------- */
const runningFor = () => (S.me.timer.startedAt ? S.me.timer.elapsed + (Date.now() - S.at) / 60000 : 0);
function tickClock() {
  if (!S.me) return;
  if (todayNow() !== S.me.today && !tickClock.busy) { // midnight passed
    tickClock.busy = true;
    if (S.m === S.me.today.slice(0, 7)) S.m = null;
    S.date = null;
    api('GET', '/me').then((m) => { S.me = m; return refresh(); }).finally(() => (tickClock.busy = false));
    return;
  }
  checkReminders();
  const c = $('#clock'); if (c) c.textContent = new Intl.DateTimeFormat('en-GB', { timeZone: S.me.tz, hour: '2-digit', minute: '2-digit', second: '2-digit' }).format(new Date());
  const t = $('#timer');
  if (t && S.me.timer.startedAt) {
    const s = Math.floor(runningFor() * 60);
    t.textContent = [s / 3600, (s % 3600) / 60, s % 60].map((n) => String(Math.floor(n)).padStart(2, '0')).join(':');
  }
}
setInterval(tickClock, 1000);

function drawHabits() {
  const { me } = S, { habits, checks, study, pages } = S.month, today = me.today, on = new Set(checks);
  const [y, mo] = S.m.split('-').map(Number), n = new Date(Date.UTC(y, mo, 0)).getUTCDate();
  const days = Array.from({ length: n }, (_, i) => `${S.m}-${String(i + 1).padStart(2, '0')}`);
  const active = (h, d) => h.created_on <= d && (!h.ended_on || h.ended_on > d);
  const cls = (d) => `${d === today ? 'now' : ''} ${day(d).getUTCDay() === 1 ? 'wk' : ''}`;
  const open = (d) => d === today || d === addDays(today, -1);
  const tot = days.map((d) => {
    const a = habits.filter((h) => active(h, d));
    const done = a.filter((h) => on.has(h.id + ':' + d)).length;
    return { d, all: a.length, done, show: d <= today && a.length > 0 };
  });
  const running = !!me.timer.startedAt;
  return html`
  <h1>${fmt(today, { weekday: 'long', day: 'numeric', month: 'long' })}</h1>
  <div class="today">
    <div>
      <div class="row between"><h2>Today's score</h2><span id="clock" class="soft"></span></div>
      <div class="big">${me.day.score}<span class="soft" style="font-size:18px;font-weight:400"> of 100</span></div>
      <p class="soft">Habits ${me.day.points.habits}/${me.rules.habits}, study ${me.day.points.study}/${me.rules.study}, page ${me.day.points.page}/${me.rules.page}</p>
    </div>
    <div>
      <div class="row between"><h2>Study time</h2><span class="soft">${hm(me.day.minutes)} today</span></div>
      <div class="big" id="timer">00:00:00</div>
      <div class="row"><button class="btn ${running ? '' : 'main'}" data-act="timer" data-k="timer">${running ? 'Stop and save' : 'Start studying'}</button>
      <button class="link" data-act="addtime" data-k="addtime">Add time by hand</button></div>
    </div>
    <div>
      <h2>Today's page</h2>
      ${me.day.page
        ? html`<div class="row"><button class="thumb-btn" data-act="photo" data-src="${photoPath(me, today)}" aria-label="Open today's page"><img class="thumb" data-photo="${photoPath(me, today)}" alt="Your page for today"></button><p>Uploaded. Your friends can see it.</p></div>`
        : html`<p>At night, write how your day went on paper and upload a photo of it.</p>`}
      <div class="row"><button class="btn" data-act="pick" data-d="${today}" data-k="pick">${me.day.page ? 'Replace photo' : 'Upload photo'}</button>
      ${me.day.page && html`<button class="link bad" data-act="unpage" data-d="${today}">Remove</button>`}</div>
    </div>
  </div>
  <section>
    <div class="row between" style="margin-bottom:10px">
      <h1>${fmt(S.m + '-01', { month: 'long', year: 'numeric' })}</h1>
      <div class="row"><button class="btn" data-act="month" data-n="-1" aria-label="Previous month">Previous</button>
      <button class="btn" data-act="month" data-n="1" aria-label="Next month" ${S.m >= today.slice(0, 7) && new Raw('disabled')}>Next</button></div>
    </div>
    <div class="scroll"><table class="sheet month">
      <thead><tr><th scope="col"><span class="name" style="display:block">My habits</span></th>${days.map((d) => html`<th scope="col" class="${cls(d)}">${fmt(d, { weekday: 'short' }).slice(0, 2)}<b>${+d.slice(8)}</b></th>`)}</tr></thead>
      <tbody>${habits.map((h) => html`<tr><th scope="row">${h.ended_on ? html`<span class="name soft" style="display:block">${h.name}</span>` : html`<button class="name" data-act="habit" data-id="${h.id}" data-name="${h.name}" title="Rename or remove">${h.name}</button>`}</th>
        ${days.map((d) => {
          const k = h.id + ':' + d, yes = on.has(k), can = active(h, d) && !h.ended_on && open(d);
          return html`<td class="${cls(d)}">${active(h, d) && html`<button class="tick ${S.fresh === k ? 'new' : ''}" data-act="check" data-id="${h.id}" data-d="${d}" data-k="${k}" aria-pressed="${yes}" aria-label="${h.name}, ${fmt(d, { day: 'numeric', month: 'long' })}" ${!can && new Raw('disabled')}><i>${yes && TICK}</i></button>`}</td>`;
        })}</tr>`)}
        <tr><th scope="row"><button class="name" style="color:var(--pen)" data-act="addhabit" data-k="addhabit">+ Add habit</button></th>${days.map((d) => html`<td class="${cls(d)}"></td>`)}</tr>
      </tbody>
      <tfoot>
        <tr><th scope="row">Progress</th>${tot.map((t) => { const p = t.show ? Math.round((100 * t.done) / t.all) : 0; return html`<td class="${cls(t.d)}"><div class="bar">${t.show && html`<span>${p}%</span><i style="height:${p * 0.42}px"></i>`}</div></td>`; })}</tr>
        <tr><th scope="row">Done</th>${tot.map((t) => html`<td class="${cls(t.d)}">${t.show && String(t.done)}</td>`)}</tr>
        <tr><th scope="row">Not done</th>${tot.map((t) => html`<td class="${cls(t.d)}">${t.show && String(t.all - t.done)}</td>`)}</tr>
        <tr><th scope="row">Study hours</th>${days.map((d) => html`<td class="${cls(d)}">${hrs(study[d] || 0)}</td>`)}</tr>
        <tr><th scope="row">Day page</th>${days.map((d) => html`<td class="${cls(d)}">${pages.includes(d) ? html`<button class="pg" data-act="photo" data-src="${photoPath(me, d)}" aria-label="Open page for ${fmt(d, { day: 'numeric', month: 'long' })}">▤</button>` : d === addDays(today, -1) && html`<button class="pg" data-act="pick" data-d="${d}" aria-label="Upload yesterday's page" title="Upload yesterday's page">+</button>`}</td>`)}</tr>
      </tfoot>
    </table></div>
    <p class="soft" style="margin-top:8px">You can tick today and yesterday. Older days are locked so results with friends stay fair.</p>
  </section>`;
}

/* ---------- NEET ---------- */
function drawNeet() {
  const { subjects, columns, chapters, cells } = S.neet, list = chapters.filter((c) => c.subject === S.subject);
  const cell = (c, i) => cells[c.id + ':' + i] || { done: false, q: 0 };
  const share = (l) => { const t = l.length * columns.length; return t ? Math.round((100 * l.reduce((a, c) => a + columns.filter((_, i) => cell(c, i).done).length, 0)) / t) : 0; };
  const totalQ = chapters.reduce((a, c) => a + columns.reduce((b, _, i) => b + cell(c, i).q, 0), 0);
  return html`
  <h1>NEET chapter sheet</h1>
  <p>${share(chapters)}% of the syllabus sheet done, ${totalQ.toLocaleString('en-IN')} questions solved. Tick a step when it's finished and write how many questions you did.</p>
  <div class="tabs" role="tablist">${subjects.map((s) => html`<button role="tab" aria-selected="${s === S.subject}" data-act="subject" data-s="${s}" data-k="s${s}">${s} ${share(chapters.filter((c) => c.subject === s))}%</button>`)}</div>
  <div class="scroll"><table class="sheet neet">
    <thead><tr><th scope="col">Chapters</th>${columns.map((c, i) => html`<th scope="col"><button data-act="column" data-i="${i}" data-name="${c}" title="Rename column">${c}</button></th>`)}</tr></thead>
    <tbody>${[11, 12].map((k) => html`<tr class="cls"><th scope="row" colspan="1">Class ${k}</th><th colspan="${columns.length}"></th></tr>
      ${list.filter((c) => c.class === k).map((c) => html`<tr><th scope="row"><div class="chap"><span class="name">${c.name}</span><button class="x" data-act="delchapter" data-id="${c.id}" data-name="${c.name}" aria-label="Remove ${c.name}" title="Remove chapter">×</button></div></th>
        ${columns.map((col, i) => { const x = cell(c, i), key = `n${c.id}:${i}`; return html`<td class="${x.done ? 'full' : ''}"><div class="cell"><button class="tick ${S.fresh === key ? 'new' : ''}" data-act="cell" data-id="${c.id}" data-i="${i}" data-k="${key}" aria-pressed="${x.done}" aria-label="${c.name}: ${col}"><i>${x.done && TICK}</i></button><input inputmode="numeric" maxlength="4" value="${x.q || ''}" placeholder="Q" data-q="${c.id}" data-i="${i}" data-k="q${key}" aria-label="Questions solved, ${c.name}: ${col}"></div></td>`; })}</tr>`)}
      <tr><th scope="row"><button class="name" style="color:var(--pen)" data-act="addchapter" data-c="${k}">+ Add chapter</button></th>${columns.map(() => html`<td></td>`)}</tr>`)}
    </tbody>
    <tfoot><tr><th scope="row">Done / questions</th>${columns.map((_, i) => html`<td>${list.filter((c) => cell(c, i).done).length}/${list.length}<br>${list.reduce((a, c) => a + cell(c, i).q, 0)} Q</td>`)}</tr></tfoot>
  </table></div>
  <p class="soft" style="margin-top:8px">Select a column heading to rename it.</p>`;
}
async function saveCell(chapter, col, patch) {
  const k = chapter + ':' + col, x = { done: false, q: 0, ...S.neet.cells[k], ...patch };
  S.neet.cells[k] = x; draw();
  try { await api('PUT', '/neet/cell', { chapter, col, ...x }); } catch (e) { toast(e.message); refresh(); }
}

/* ---------- friends ---------- */
const dateBar = (today) => html`<div class="row"><button class="btn" data-act="date" data-n="-1" aria-label="Previous day">Previous</button><strong>${S.date === today ? 'Today' : fmt(S.date, { weekday: 'short', day: 'numeric', month: 'short' })}</strong><button class="btn" data-act="date" data-n="1" aria-label="Next day" ${S.date >= today && new Raw('disabled')}>Next</button></div>`;
function drawFriends() {
  const { me } = S, { board, sent } = S.friends, R = me.rules;
  return html`
  <div class="row between"><h1>Friends</h1>${dateBar(me.today)}</div>
  ${me.requests.length > 0 && html`<ul class="list">${me.requests.map((r) => html`<li><span><b>${r.name}</b> wants to compete with you</span><span class="row"><button class="btn main" data-act="accept" data-id="${r.id}">Accept</button><button class="link" data-act="unfriend" data-id="${r.id}">Decline</button></span></li>`)}</ul>`}
  <div class="scroll" style="margin-top:16px"><table class="board">
    <thead><tr><th class="who" scope="col">Name</th><th scope="col">Habits</th><th scope="col">Study</th><th scope="col">Page</th><th scope="col">Score</th></tr></thead>
    <tbody>${board.map((b, i) => html`<tr class="${b.me ? 'me' : ''}"><td class="who"><div><span class="soft">${i + 1}</span>${face(b)}<span>${b.me ? html`<b>You</b>` : html`<button class="link" data-act="duel" data-id="${b.id}" data-k="d${b.id}">${b.name}</button>`}${b.studying && html`<br><span class="live">studying now</span>`}</span></div></td>
      <td>${b.day.done}/${b.day.total}</td><td>${hm(b.day.minutes)}</td><td>${b.day.page ? 'Yes' : 'No'}</td><td class="pts">${b.day.score}</td></tr>`)}</tbody>
  </table></div>
  <p class="soft" style="margin-top:8px">${board.length > 1 ? 'Select a friend to compare your days.' : 'Add a friend below to start competing.'} Score out of 100: habits ${R.habits}, study ${R.study} (full marks at ${R.fullStudyMinutes / 60} hours), day page ${R.page}.</p>
  ${S.duel && S.duelId && drawDuel()}
  <section class="two">
    <div><h2>Add a friend</h2><form data-form="friend" class="row" style="margin-top:10px"><label class="sr" for="code">Friend's code</label><input id="code" name="code" placeholder="Friend's code" autocomplete="off" required style="flex:1;min-width:150px"><button class="btn main">Send request</button></form>
      ${sent.length > 0 && html`<ul class="list">${sent.map((s) => html`<li><span>Waiting for ${s.name}</span><button class="link" data-act="unfriend" data-id="${s.id}">Cancel</button></li>`)}</ul>`}</div>
    <div><h2>Your code</h2><div class="row"><span class="code">${me.code}</span><button class="btn" data-act="copy">Copy code</button></div><p class="soft">Once a request is accepted, you both see each other's score, study hours and day pages.</p></div>
  </section>`;
}
function drawDuel() {
  const { me: a, friend: b, final, date, today, week } = S.duel, x = a.day.score, y = b.day.score;
  const win = x === y ? null : x > y ? 'You' : b.name, hi = Math.max(x, y), lo = Math.min(x, y);
  const line = !win ? html`${final ? 'It was a draw' : 'You are level'} at ${x}` : final
    ? html`<mark>${win} won</mark> the day, ${hi} to ${lo}` : html`<mark>${win} ${win === 'You' ? 'are' : 'is'} ahead</mark>, ${hi} to ${lo}`;
  const side = (u, mine) => html`<div class="col">
    <div class="row">${face(u)}<h2>${mine ? 'You' : u.name}</h2></div>
    ${u.day.page ? html`<button class="photo" data-act="photo" data-src="${photoPath(u, date)}" aria-label="Open ${mine ? 'your' : u.name + "'s"} page"><img data-photo="${photoPath(u, date)}" alt="${mine ? 'Your' : u.name + "'s"} written page"></button>` : html`<div class="photo"><span>No page uploaded</span></div>`}
    <table class="pts-list"><tr><td>Habits, ${u.day.done} of ${u.day.total}</td><td>${u.day.points.habits}</td></tr><tr><td>Study, ${hm(u.day.minutes)}</td><td>${u.day.points.study}</td></tr><tr><td>Day page</td><td>${u.day.points.page}</td></tr><tr><td>Score</td><td>${u.day.score}</td></tr></table></div>`;
  const past = week.filter((w) => w.date < today);
  return html`<section id="duel">
    <p class="verdict">${line}</p>
    ${!final && html`<p class="soft">${date === today ? 'The day is still running.' : 'Yesterday can still be filled in until midnight.'}</p>`}
    <div class="duel">${side(a, true)}${side(b)}</div>
    ${past.length > 0 && html`<h2 style="margin-top:22px">Last days: you ${past.filter((w) => w.me > w.friend).length}, ${b.name} ${past.filter((w) => w.me < w.friend).length}</h2>`}
    <div class="days7">${week.map((w) => html`<button data-act="goto" data-d="${w.date}" aria-pressed="${w.date === date}" class="${w.date < today && w.me > w.friend ? 'won' : ''}">${w.date === today ? 'Today' : fmt(w.date, { weekday: 'short', day: 'numeric' })}<br><b>${w.me} : ${w.friend}</b></button>`)}</div>
    <div class="row" style="margin-top:14px"><a class="link" href="#profile/${b.id}">See ${b.name}'s profile</a><button class="link bad" data-act="unfriend" data-id="${b.id}" data-name="${b.name}">Remove friend</button></div>
  </section>`;
}

/* ---------- profile ---------- */
function drawProfile() {
  const p = S.profile, s = p.stats, mine = p.id === S.me.id, total = s.total / 60;
  const top = Math.max(240, ...s.days.map((d) => d.minutes)), step = top > 480 ? 240 : 120;
  const ys = []; for (let v = step; v <= top; v += step) ys.push(v);
  const lines = ys.map((v) => `linear-gradient(#c8d2ea,#c8d2ea) 0 ${150 - (150 * v) / top}px/100% 1px no-repeat`).join(',');
  return html`
  <div class="row">${face(p)}<div><h1>${p.name}</h1>${p.goal && html`<p>${p.goal}</p>`}</div>${mine && html`<button class="btn" data-act="editme" style="margin-left:auto">Edit profile</button>`}</div>
  <section>
    <div class="hours"><div><div class="num">${total >= 100 ? Math.round(total) : Math.round(total * 10) / 10}</div><h2>hours studied</h2></div>
      <dl><div><dt>Last 7 days</dt><dd>${hm(s.week)}</dd></div><div><dt>Study streak</dt><dd>${s.streak} ${s.streak === 1 ? 'day' : 'days'}</dd></div><div><dt>Best day</dt><dd>${hm(s.best)}</dd></div></dl></div>
  </section>
  <section><h2>Study time, last 12 weeks</h2>
    <div class="chart"><div class="y">${ys.map((v) => html`<span style="bottom:${(150 * v) / top}px">${v / 60}h</span>`)}</div>
      <div class="bars" role="img" aria-label="Daily study time for the last 12 weeks" style="background:${lines}">${s.days.map((d) => html`<i style="height:${(100 * d.minutes) / top}%" title="${fmt(d.date, { day: 'numeric', month: 'short' })}: ${hm(d.minutes)}"></i>`)}</div>
      <div class="x"><span>${fmt(s.days[0].date, { day: 'numeric', month: 'short' })}</span><span>${fmt(s.days[42].date, { day: 'numeric', month: 'short' })}</span><span>${fmt(s.days.at(-1).date, { day: 'numeric', month: 'short' })}</span></div></div>
  </section>
  ${mine ? drawSettings() : html`<p style="margin-top:20px"><a class="link" href="#friends">Back to friends</a></p>`}`;
}
function drawSettings() {
  const perm = 'Notification' in window ? Notification.permission : 'none';
  return html`<section class="two">
    <div><h2>Daily reminders</h2>
      <ul class="list">${S.reminders.list.map((r) => html`<li><span><b>${r.time}</b> ${r.text}</span><span class="row" style="flex-wrap:nowrap"><a class="link" href="${calendarLink(r)}" target="_blank" rel="noopener" aria-label="Add ${r.text} to Google Calendar">Calendar</a><button class="link bad" data-act="delreminder" data-id="${r.id}" aria-label="Remove reminder ${r.text}">Remove</button></span></li>`)}</ul>
      <form data-form="reminder" class="row"><label class="sr" for="rt">Time</label><input id="rt" type="time" name="time" required><label class="sr" for="rx">Reminder</label><input id="rx" name="text" placeholder="Revise Biology" maxlength="80" required style="flex:1;min-width:140px"><button class="btn">Add</button></form>
      <p style="margin-top:12px">${perm === 'granted' ? 'Notifications are on while Daypage is open.' : perm === 'denied' ? 'Notifications are blocked. Allow them for this site in your browser settings.' : perm === 'none' ? 'Reminders show here while Daypage is open.' : html`<button class="btn main" data-act="push">Turn on notifications</button>`} To be reminded when it is closed, add the reminder to Google Calendar.</p></div>
    <div><h2>Settings</h2><label class="row" style="margin:12px 0;min-height:42px"><input type="checkbox" data-neet ${S.me.neet && new Raw('checked')}> Show the NEET chapter sheet</label>
      <p class="soft">Signed in as ${S.me.email || S.me.name}</p><button class="btn" data-act="logout" style="margin-top:10px">Sign out</button></div>
  </section>`;
}
// Opens Google Calendar with a daily event filled in, so the phone reminds you even when the site is closed.
function calendarLink(r) {
  const d = S.me.today.replace(/-/g, ''), [h, m] = r.time.split(':').map(Number), end = Math.min(1439, h * 60 + m + 15), two = (n) => String(n).padStart(2, '0');
  return 'https://calendar.google.com/calendar/render?' + new URLSearchParams({
    action: 'TEMPLATE', text: r.text, ctz: S.me.tz, recur: 'RRULE:FREQ=DAILY',
    dates: `${d}T${two(h)}${two(m)}00/${d}T${two(Math.floor(end / 60))}${two(end % 60)}00`,
  });
}
async function turnOnPush() {
  if ((await Notification.requestPermission()) !== 'granted') throw new Error('Notifications were not allowed.');
  await navigator.serviceWorker?.register('./sw.js');
}
const sent = {};
function checkReminders() {
  const now = new Intl.DateTimeFormat('en-GB', { timeZone: S.me.tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date());
  for (const r of S.reminders?.list || []) {
    if (r.time !== now || sent[r.id] === S.me.today) continue;
    sent[r.id] = S.me.today;
    toast('Reminder: ' + r.text);
    if ('Notification' in window && Notification.permission === 'granted')
      navigator.serviceWorker?.getRegistration().then((g) => g?.showNotification('Daypage', { body: r.text, icon: './icon-192.png' })).catch(() => {});
  }
}

/* ---------- dialogs and photos ---------- */
const dlg = $('#dialog');
function ask({ title, note, fields = [], ok, danger }) {
  return new Promise((resolve) => {
    dlg.className = '';
    put(dlg, html`<form method="dialog"><h2>${title}</h2>${note && html`<p>${note}</p>`}
      ${fields.map((f) => html`<label class="field">${f.label}<input name="${f.name}" type="${f.type || 'text'}" value="${f.value}" maxlength="${f.max || 80}" ${f.min && new Raw(`min="${+f.min}"`)} ${!f.optional && new Raw('required')}></label>`)}
      <div class="row between"><span class="row"><button class="btn main" value="ok">${ok}</button><button class="btn" value="" formnovalidate>Cancel</button></span>${danger && html`<button class="link bad" value="danger" formnovalidate>${danger}</button>`}</div></form>`);
    dlg.returnValue = '';
    dlg.onclose = () => resolve(dlg.returnValue ? { choice: dlg.returnValue, ...Object.fromEntries(new FormData($('form', dlg))) } : null);
    dlg.showModal();
  });
}
async function showPhoto(path) {
  let src;
  try { src = await photoLink(path); } catch (e) { return toast(e.message); }
  dlg.className = 'wide'; dlg.onclose = null;
  put(dlg, html`<img src="${src}" alt="Written day page"><form method="dialog"><button class="btn main">Close</button></form>`);
  dlg.showModal();
}
async function shrink(file) { // smaller upload, and location data in the photo is dropped
  let bmp;
  try { bmp = await createImageBitmap(file, { imageOrientation: 'from-image' }); } catch { throw new Error('This file could not be read. Choose a JPG or PNG photo.'); }
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * k)); c.height = Math.max(1, Math.round(bmp.height * k));
  const g = c.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((r) => c.toBlob(r, 'image/jpeg', 0.82));
}
function pickPhoto(date) {
  const i = document.createElement('input');
  i.type = 'file'; i.accept = 'image/*';
  i.onchange = () => i.files[0] && act(async () => { toast('Uploading…'); const path = `${S.me.uid}/${date}.jpg`;
    const { error } = await db.storage.from('pages').upload(path, await shrink(i.files[0]), { contentType: 'image/jpeg', upsert: true, cacheControl: '0' });
    if (error) throw new Error('The photo did not upload. Try again.');
    links.delete(path);
    await api('PUT', '/page/' + date);
  }, 'Page uploaded');
  i.click();
}

/* ---------- actions ---------- */
const actions = {
  async check(d) {
    const k = d.id + ':' + d.d, on = !S.month.checks.includes(k);
    S.month.checks = on ? [...S.month.checks, k] : S.month.checks.filter((c) => c !== k);
    S.fresh = on ? k : null; draw();
    try { await api('PUT', '/checks', { habit: +d.id, date: d.d, on }); S.me = await api('GET', '/me'); S.at = Date.now(); draw(); } catch (e) { toast(e.message); refresh(); }
  },
  async addhabit() { const r = await ask({ title: 'Add a habit', fields: [{ name: 'name', label: 'Habit', max: 60 }], ok: 'Add habit' }); if (r) act(() => api('POST', '/habits', r)); },
  async habit(d) {
    const r = await ask({ title: 'Edit habit', fields: [{ name: 'name', label: 'Habit', value: d.name, max: 60 }], ok: 'Save', danger: 'Remove habit' });
    if (r) act(() => (r.choice === 'danger' ? api('DELETE', '/habits/' + d.id) : api('PATCH', '/habits/' + d.id, { name: r.name })));
  },
  timer: () => act(() => api('POST', S.me.timer.startedAt ? '/timer/stop' : '/timer/start'), S.me.timer.startedAt ? 'Study time saved' : null),
  async addtime() {
    const r = await ask({ title: 'Add study time', note: 'For time you studied without the timer. Use a minus number to correct a mistake.', fields: [{ name: 'minutes', label: 'Minutes', type: 'number' }], ok: 'Add time' });
    if (r) act(() => api('POST', '/study', { date: S.me.today, minutes: +r.minutes }), 'Study time saved');
  },
  pick: (d) => pickPhoto(d.d),
  unpage: (d) => act(async () => { await api('DELETE', '/page/' + d.d); await db.storage.from('pages').remove([`${S.me.uid}/${d.d}.jpg`]); }, 'Page removed'),
  photo: (d) => showPhoto(d.src),
  async month(d) { const [y, m] = S.m.split('-').map(Number); S.m = new Date(Date.UTC(y, m - 1 + +d.n, 1)).toISOString().slice(0, 7); await refresh(); if (S.m === S.me.today.slice(0, 7)) toToday(); },
  subject(d) { S.subject = d.s; draw(); },
  cell(d) { const on = !S.neet.cells[d.id + ':' + d.i]?.done; S.fresh = on ? `n${d.id}:${d.i}` : null; saveCell(+d.id, +d.i, { done: on }); },
  async column(d) { const r = await ask({ title: 'Rename column', fields: [{ name: 'name', label: 'Column', value: d.name, max: 50 }], ok: 'Save' }); if (r) act(() => api('PUT', '/neet/column', { col: +d.i, name: r.name })); },
  async addchapter(d) { const r = await ask({ title: `Add a Class ${d.c} ${S.subject} chapter`, fields: [{ name: 'name', label: 'Chapter' }], ok: 'Add chapter' }); if (r) act(() => api('POST', '/neet/chapters', { subject: S.subject, class: +d.c, name: r.name })); },
  async delchapter(d) { const r = await ask({ title: `Remove ${d.name}?`, note: 'Its ticks and question counts are deleted too.', ok: 'Remove chapter' }); if (r) act(() => api('DELETE', '/neet/chapters/' + d.id)); },
  date(d) { S.date = addDays(S.date, +d.n); refresh(); },
  goto(d) { S.date = d.d; refresh(); },
  async duel(d) { S.duelId = +d.id; await refresh(); $('#duel')?.scrollIntoView({ block: 'start' }); },
  accept: (d) => act(() => api('POST', `/friends/${d.id}/accept`), 'You can now compete'),
  async unfriend(d) {
    if (d.name && !(await ask({ title: `Remove ${d.name}?`, note: "You will stop seeing each other's days.", ok: 'Remove friend' }))) return;
    if (S.duelId === +d.id) S.duelId = S.duel = null;
    act(() => api('DELETE', '/friends/' + d.id));
  },
  copy: () => navigator.clipboard.writeText(S.me.code).then(() => toast('Code copied'), () => toast('Select the code and copy it')),
  async editme() { const r = await ask({ title: 'Edit profile', fields: [{ name: 'name', label: 'Name', value: S.me.name, max: 40 }, { name: 'goal', label: 'Goal, for example NEET 2027', value: S.me.goal, optional: true }], ok: 'Save' }); if (r) act(() => api('PATCH', '/me', { name: r.name, goal: r.goal })); },
  delreminder: (d) => act(() => api('DELETE', '/reminders/' + d.id)),
  push: () => act(turnOnPush, 'Notifications are on'),
  async google() {
    const { error } = await db.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } });
    if (error) toast(error.message);
  },
  async logout() { await db.auth.signOut({ scope: 'local' }); location.href = location.pathname; },
};
document.addEventListener('click', (e) => { const b = e.target.closest('[data-act]'); if (b && !b.disabled) actions[b.dataset.act]({ ...b.dataset }); });
document.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.q) {
    const q = t.value.trim() === '' ? 0 : Number(t.value);
    if (!Number.isInteger(q) || q < 0) { toast('Questions must be a whole number.'); t.value = S.neet.cells[t.dataset.q + ':' + t.dataset.i]?.q || ''; return; }
    // wait a moment so Tab can move to the next box before the sheet redraws
    setTimeout(() => saveCell(+t.dataset.q, +t.dataset.i, { q }));
  }
  if ('neet' in t.dataset) act(() => api('PATCH', '/me', { neet: t.checked }));
});
const forms = {
  friend: (f) => act(() => api('POST', '/friends', f), (r) => (r.accepted ? `You and ${r.name} can now compete` : `Request sent to ${r.name}`)),
  reminder: (f) => act(() => api('POST', '/reminders', f), 'Reminder added'),
};
document.addEventListener('submit', (e) => { const n = e.target.dataset.form; if (n) { e.preventDefault(); forms[n](Object.fromEntries(new FormData(e.target))); } });
window.addEventListener('hashchange', async () => { if (S.me) { await refresh(); scrollTo(0, 0); } });

/* ---------- live updates ---------- */
// Checks for friends' changes every 15 seconds while the page is on screen.
function listen() {
  const update = () => {
    const a = document.activeElement;
    if (document.hidden || dlg.open || (a?.matches('input:not([type=checkbox])') && $('main')?.contains(a))) return; // never redraw while typing
    refresh();
  };
  setInterval(update, 15000);
  document.addEventListener('visibilitychange', update);
}

/* ---------- start ---------- */
function login(problem) {
  put($('#app'), html`<div class="login"><div class="left"><div class="brand" style="margin:0">Daypage</div>
    <h1>Tick your habits. Log your hours. Beat your friends.</h1>
    <p>Each night, write one page about your day and upload it. See who had the better day.</p>
    <div>${READY ? html`<button class="btn main" data-act="google">Sign in with Google</button>` : html`<p>Setup is not finished. Add your Supabase values to config.js.</p>`}
    ${problem && html`<p style="color:var(--bad);margin-top:10px">${problem}</p>`}<p style="margin-top:14px;font-size:15px"><a class="link" href="./privacy.html">Privacy policy</a></p></div></div>
    <div class="right" aria-hidden="true"><div><span>Woke up at 5</span><span>✓</span></div><div><span>Physics: Laws of Motion, 40 Q</span><span>✓</span></div><div><span>Biology revision</span><span>✓</span></div><div><span>No social media</span><span>✗</span></div><div class="sum"><span>Studied</span><span>7h 20m</span></div><div><span>Tomorrow: finish the DPP first.</span></div></div></div>`);
}
async function start() {
  if (!READY) return login();
  const { data } = await db.auth.getSession();
  if (!data.session) return login(new URLSearchParams(location.search).get('error_description'));
  try {
    S.me = await api('GET', '/me');
    if (S.me.tz !== TZ) { await api('PATCH', '/me', { tz: TZ }); S.me = await api('GET', '/me'); }
    S.reminders = await api('GET', '/reminders');
  } catch (e) { return login(e.message); }
  S.at = Date.now();
  await refresh();
  listen();
}
start();
