/* Indra Quant Signal Board: the Pattern 2 page (owner 23/12/2026: "a birds eye view of which symbols are about to getting a signal",
   "a repo of all trade data ... daily and weekly", "simply alarm sounds and flashing tiles are good for now").
   The rule itself runs in the watcher; this page shows it. On the watcher's own machine it reads data/p2/ live. On the site it reads the
   watcher's status file (branch p2-live, written when a market changes stage, no market prices in it) and lays the board's own live prices
   (live.js, behind their password) over the 3-minute lines, for the markets that stream carries. */
(() => {
'use strict';
const $ = id => document.getElementById(id), ok = v => typeof v === 'number' && isFinite(v);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MK = { MNQ: ['Micro Nasdaq', 0.25, 20], MES: ['Micro S&P 500', 0.25, 50], MGC: ['Micro gold', 0.1, 100], M2K: ['Micro Russell', 0.1, 50], MYM: ['Micro Dow', 1, 5], NG: ['Natural gas', 0.001, 10000], HO: ['Heating oil', 0.0001, 42000], ZL: ['Soybean oil', 0.01, 600], SIL: ['Micro silver', 0.005, 5000] };
const ORDER = Object.keys(MK);
const DEC = { MNQ: 2, MES: 2, MGC: 1, M2K: 1, MYM: 0, NG: 3, HO: 4, ZL: 2, SIL: 3 }, dec = s => DEC[s];
// the line to close beyond, as the first price the market can really trade there
const lineAt = (s, v) => { const k = MK[s][1]; return (v.side > 0 ? Math.ceil(v.trigger / k - 1e-6) : Math.floor(v.trigger / k + 1e-6)) * k; };
const px = (s, v) => ok(v) ? v.toLocaleString('en-US', { minimumFractionDigits: dec(s), maximumFractionDigits: dec(s) }) : '–';
const usd = v => (v < 0 ? '−$' : '+$') + Math.abs(Math.round(v)).toLocaleString('en-US');
const LOCAL = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && !/[?&]site\b/.test(location.search);
const STREAM = ['MNQ', 'MES', 'MYM', 'M2K', 'MGC', 'SIL', 'NG', 'HO', 'ZL'];
const mem = { get(k, d) { try { return localStorage.getItem('nsb.p2.' + k) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('nsb.p2.' + k, v); } catch (e) { /* not kept */ } } };
// times follow the top bar's NY ET / IST switch
const zone = () => { try { return localStorage.getItem('nsb.rdx.tz') === 'IST' ? 'IST' : 'ET'; } catch (e) { return 'ET'; } };
const TZ = { ET: 'America/New_York', IST: 'Asia/Kolkata' }, fc = {};
const tf = (t, o) => { const k = zone() + JSON.stringify(o); return (fc[k] || (fc[k] = new Intl.DateTimeFormat('en-GB', { timeZone: TZ[zone()], hourCycle: 'h23', ...o }))).format(new Date(t * 1000)); };
const hm = t => tf(t, { hour: '2-digit', minute: '2-digit' }), dhm = t => tf(t, { weekday: 'short', hour: '2-digit', minute: '2-digit' });

// ---- sound: made here, no files. A browser lets a page ring only after one click on it
let ac = null, soundOn = mem.get('sound', '1') === '1', ring = null;
const armed = () => ac && ac.state === 'running';
function arm() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); return ac.resume().then(sndBtn, sndBtn); } catch (e) { sndBtn(); } }
function note(f, at, len, vol, type) {
  const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + at; o.type = type || 'sine'; o.frequency.value = f;
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + len); o.connect(g).connect(ac.destination); o.start(t); o.stop(t + len + 0.05);
}
const SND = {
  ready() { note(587, 0, .35, .16); note(784, .22, .5, .16); },
  signal(side) { const a = side < 0 ? [988, 740] : [740, 988]; for (let i = 0; i < 3; i++) { note(a[0], i * .42, .19, .3, 'square'); note(a[1], i * .42 + .2, .19, .3, 'square'); } },
  win() { [523, 659, 784].forEach((f, i) => note(f, i * .13, .4, .2)); }, loss() { [392, 294].forEach((f, i) => note(f, i * .3, .6, .24, 'triangle')); },
};
function play(k, side) { if (soundOn && armed()) SND[k](side); }
const BELL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7M10 20a2 2 0 0 0 4 0"/></svg>';
function sndBtn() { const b = $('snd'), a = soundOn && armed(); b.innerHTML = BELL + (a ? 'Sound on' : soundOn ? 'Click to turn sound on' : 'Sound off'); b.setAttribute('aria-pressed', String(!!a)); b.classList.toggle('need', soundOn && !armed()); }

// ---- alarms: a tile that becomes ready, a signal, a closed trade
const flash = {};   // symbol -> { kind, until, side }
let trial = null;
const ringing = () => Object.values(flash).some(f => f.kind === 'signal');
function ringLoop() { clearInterval(ring); ring = null; if (ringing()) { const go = () => { const f = Object.values(flash).find(x => x.kind === 'signal'); if (!f) { clearInterval(ring); ring = null; return; } play('signal', f.side); }; go(); ring = setInterval(go, 4000); } }
function alarm(kind, s, side, net, t) {
  if (kind === 'signal') { flash[s] = { kind, side, t, until: Infinity }; ringLoop(); }
  else if (kind === 'ready') { if (!flash[s] || flash[s].kind !== 'signal') flash[s] = { kind, side, until: Date.now() + 10000 }; play('ready'); }
  else play(net >= 0 ? 'win' : 'loss');
  title(); paint();
}
function seen(s) { delete flash[s]; if (trial && trial.s === s) trial = null; if (!ringing()) { clearInterval(ring); ring = null; } title(); paint(); }
let tick = 0;
function title() { const f = Object.entries(flash).find(([, x]) => x.kind === 'signal'); document.title = f && (tick & 1) ? `● ${f[0]} ${f[1].side < 0 ? 'SHORT' : 'LONG'}` : 'Pattern 2 · Indra Quant Signal Board'; }
setInterval(() => { tick++; for (const [s, f] of Object.entries(flash)) if (Date.now() > f.until) delete flash[s]; title(); }, 1000);

// ---- the tiles
let S = null, T = null, was = null, lastOk = 0, nearest = mem.get('near', '1') === '1';
const RANK = { signal: 0, trade: 1, crossing: 2, ready: 3, one: 4, wait: 5, closed: 6 };
const NAME = { signal: 'Signal', trade: 'In a trade', crossing: 'Crossing now', ready: 'Ready', one: 'One to go', wait: 'Waiting', closed: 'Closed' };
const PIP = [['h3', '3h', '#ffffff', '#9c27b0'], ['d1', '1D', '#ffffff', '#9c27b0'], ['m7', '7m', '#2962ff', '#ffeb3b'], ['m9', '9m', '#2962ff', '#ffeb3b'], ['s', '3m', '#2962ff', '#ffeb3b']];
const CK = { h3: '3h', d1: '1D', m7: '7m', m9: '9m', line: '3m line', before: 'cross' };
const stageOf = (s, v) => flash[s] && flash[s].kind === 'signal' ? 'signal' : v.stage;
function wave(v) {
  const H = v.hist || []; if (H.length < 3) return '';
  const tk = MK[v.sym][1], P = H.concat([[v.t, v.live.f / tk, v.live.s / tk]]), n = P.length, all = P.flatMap(p => [p[1], p[2]]).concat(0); let lo = Math.min(...all), hi = Math.max(...all); const pad = (hi - lo || 1) * .08; lo -= pad; hi += pad;
  const x = i => (i / (n - 1) * 300).toFixed(1), y = q => (60 - (q - lo) / (hi - lo) * 60).toFixed(1);
  const line = (k, up, dn) => { let out = '', run = null; for (let i = 1; i < n; i++) { const c = P[i][k] > 0 ? up : dn; if (!run || run.c !== c) { if (run) out += `<path d="${run.d}" stroke="${run.c}"/>`; run = { c, d: `M${x(i - 1)} ${y(P[i - 1][k])}` }; } run.d += `L${x(i)} ${y(P[i][k])}`; } return out + (run ? `<path d="${run.d}" stroke="${run.c}"/>` : ''); };
  return `<svg class="wv" viewBox="0 0 300 60" preserveAspectRatio="none" role="img" aria-label="3-minute waves"><line class="z" x1="0" x2="300" y1="${y(0)}" y2="${y(0)}"/>${line(2, '#2962ff', '#ffeb3b')}${line(1, '#b8b8b8', '#9c27b0')}</svg>`;
}
function say(s, v, st) {
    const no = !ok(v.price);
  if (v.pos && (st === 'trade' || st === 'signal')) {
    const p = v.pos, g = (v.price - p.entry) * p.side * MK[s][2], a = Math.abs(p.stop - p.entry), b = Math.abs(p.target - p.entry), q = Math.max(0, Math.min(1, ((v.price - p.stop) * p.side) / (a + b)));
    return `<div><div class="bar"><u style="left:${(a / (a + b) * 100).toFixed(1)}%"></u>${no ? '' : `<i style="left:${(q * 100).toFixed(1)}%"></i>`}</div><div class="ends num"><span>Stop ${px(s, p.stop)}</span>${no ? '' : `<span class="${g < 0 ? 'down' : 'up'}">${usd(g)}</span>`}<span>Target ${px(s, p.target)}</span></div><p class="say" style="min-height:0;margin-top:5px">In at <b class="num">${px(s, p.entry)}</b>, ${dhm(p.t)}</p></div>`;
  }
  if (st === 'signal' && !(trial && trial.s === s)) {   // signalled, and already closed before anyone pressed Seen
    const d = T && T.trades.filter(x => x.sym === s && x.t === (flash[s] || {}).t).pop();
    return d ? `<p class="say">Signalled at <b class="num">${px(s, d.entry)}</b>, ${dhm(d.t)}. ${{ target: 'It hit the target', stop: 'It was stopped', time: 'Closed at the end of the day' }[d.how]}: <b class="num">${usd(d.net)}</b>.</p>` : '<p class="say">Signalled, and already closed.</p>';
  }
  const miss = Object.entries(v.checks).filter(([, y]) => !y).map(([k]) => k), at3 = lineAt(s, v), away = Math.abs(at3 - v.price), need = `a 3-minute close at <b class="num">${px(s, at3)}</b> or ${v.side > 0 ? 'higher' : 'lower'}`;
  if (st === 'crossing') return `<p class="say"><b>Signals if this 3-minute candle closes here.</b> It must stay at <span class="num">${px(s, at3)}</span> or ${v.side > 0 ? 'higher' : 'lower'}.</p>`;
  if (!miss.length) return `<p class="say">Needs ${need}${no ? '' : `, <span class="num">${px(s, away)}</span> away`}.${st === 'closed' ? ` Entries start again at ${ok(v.opens) ? hm(v.opens) : 'the open'}.` : ''}</p>`;
  const wt = miss.filter(k => k !== 'before' && k !== 'line').map(k => CK[k]), parts = [];
  if (wt.length) parts.push(`the <b>${wt.join(', ').replace(/, ([^,]*)$/, ' and $1')}</b> wave${wt.length > 1 ? 's' : ''} to turn ${v.side > 0 ? 'up' : 'down'}`);
  if (miss.includes('line')) parts.push(`the 3m line to turn <b>${v.side > 0 ? 'yellow' : 'blue'}</b>`);
  if (miss.includes('before') && !parts.length) parts.push('a fresh cross: the last one is already behind it');
  return `<p class="say">Waiting for ${parts.join(', and ')}.</p>`;
}
function tile(s, v) {
  const st = stageOf(s, v), f = flash[s], sd = f && f.kind === 'signal' ? f.side : v.pos ? v.pos.side : v.side, W = { ...v.w };
  const pips = PIP.map(([k, n, u, d]) => { const y = v.checks[k === 's' ? 'line' : k]; return `<span class="pip${y ? ' y' : ''}" style="--c:${W[k] > 0 ? u : d}" title="${n}: ${W[k] > 0 ? 'above' : 'below'} zero, ${y ? 'agrees' : 'does not agree yet'}"><i></i>${n}</span>`; }).join('');
  return `<article class="t ${st} ${sd > 0 ? 'long' : 'short'}${f ? ' f-' + f.kind : ''}" data-s="${s}"><div class="t1"><b>${s}</b><span>${MK[s][0]}</span>${ok(v.price) ? `<span class="num">${px(s, v.price)}</span>` : '<span class="nop">no live price</span>'}</div>
<div class="t2"><span class="chip">${trial && trial.s === s ? 'Test' : NAME[st]}</span><span class="dir">${sd > 0 ? 'Long' : 'Short'}</span>${f && f.kind === 'signal' ? `<button type="button" class="seen" data-seen="${s}">Seen</button>` : `<span class="pips">${pips}</span>`}</div>${wave(v)}${say(s, v, st)}</article>`;
}
const nextOpen = L => { const o = L.map(([, v]) => v.opens).filter(ok), t = Math.min(...o); return !o.length ? 'the next open' : t - Date.now() / 1000 < 64800 ? `${hm(t)} ${zone()}` : `${dhm(t)} ${zone()}`; };
function headline(L) {
  const by = k => L.filter(([, v]) => v.stage === k), list = a => a.map(([s, v]) => `${s} ${v.side > 0 ? 'long' : 'short'}`).join(', ').replace(/, ([^,]*)$/, ' and $1'), tr = by('trade'), cr = by('crossing'), rd = by('ready'), one = by('one');
  const sg = L.filter(([s]) => flash[s] && flash[s].kind === 'signal' && !(trial && trial.s === s));
  const h = sg.length ? `Signal: ${sg.map(([s]) => `${s} ${flash[s].side > 0 ? 'long' : 'short'}`).join(', ')}` : cr.length ? `${list(cr)} ${cr.length > 1 ? 'are' : 'is'} crossing now` : rd.length ? `${list(rd)} ${rd.length > 1 ? 'are' : 'is'} ready to signal` : tr.length ? `In a trade: ${tr.map(([s, v]) => `${s} ${v.pos.side > 0 ? 'long' : 'short'}`).join(', ')}` : by('closed').length > 6 ? `Closed for entries until ${nextOpen(L)}` : one.length ? 'Nothing is ready yet' : 'Nothing is close to a signal';
  const pre = L.filter(([, v]) => v.stage === 'closed' && v.n === 6), sub = []; if (cr.length && rd.length) sub.push(`Ready: ${list(rd)}`); if ((cr.length || rd.length) && tr.length) sub.push(`In a trade: ${tr.map(([s]) => s).join(', ')}`); if (pre.length) sub.push(`Lined up for the open: ${list(pre)}`); if (one.length) sub.push(`One to go: ${list(one)}`);
  return [h, sub.join('. ')];
}
function paint() {
  if (!S || !S.mk) return;
  let L = ORDER.filter(s => S.mk[s]).map(s => [s, S.mk[s]]); const [h, sub] = headline(L);
  if (nearest) L = L.map((x, i) => [x, i]).sort((a, b) => (RANK[stageOf(...a[0])] - RANK[stageOf(...b[0])]) || (b[0][1].n - a[0][1].n) || (a[1] - b[1])).map(x => x[0]);
  if ($('hl').textContent !== h) $('hl').textContent = h; if ($('hl2').textContent !== sub) $('hl2').textContent = sub;
  const g = $('grid'), html = L.map(([s, v]) => [s, tile(s, v)]);
  // each tile is replaced only when it changed, and a flashing one keeps its blink
  html.forEach(([s, x], i) => { let el = g.querySelector(`[data-s="${s}"]`); if (!el) { el = document.createElement('div'); el.dataset.s = s; g.append(el); }
    if (el._h !== x) { const n = document.createRange().createContextualFragment(x).firstElementChild; if (el.className === n.className && el.tagName === n.tagName) el.innerHTML = n.innerHTML; else { el.replaceWith(n); el = n; } el._h = x; }
    if (g.children[i] !== el) g.insertBefore(el, g.children[i] || null); });
}
// what changed since the last look -> alarms (nothing rings for what was already there when the page opened)
function changes(n) {
  const cur = {}; for (const [s, v] of Object.entries(n.mk)) cur[s] = { st: v.stage, side: v.side, pos: v.pos ? v.pos.t : 0 };
  if (was) for (const [s, c] of Object.entries(cur)) { const o = was[s]; if (!o) continue;
    if (c.pos && c.pos !== o.pos) alarm('signal', s, n.mk[s].pos.side, 0, c.pos);
    else if ((c.st === 'ready' || c.st === 'crossing') && !(['ready', 'crossing', 'trade'].includes(o.st) && o.side === c.side)) alarm('ready', s, c.side); }
  was = cur;
}
const REPO = 'shyameet/nasdaq-signal-board', FAR = [n => [`https://api.github.com/repos/${REPO}/contents/${n}?ref=p2-live`, { Accept: 'application/vnd.github.raw' }], n => [`https://raw.githubusercontent.com/${REPO}/p2-live/${n}`, {}]];
async function getJson(name) {
  if (LOCAL) return (await fetch(`data/p2/${name}?t=${Date.now()}`, { cache: 'no-store' })).json();
  let err; for (const f of FAR) { const [u, headers] = f(name); try { const r = await fetch(u, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', headers }); if (r.ok) return await r.json(); err = r.status; } catch (e) { err = e; } } throw err;
}
// the site: the watcher's closed 3-minute averages, carried on with the live stream's candles since then
let S0 = null;
function over(s, v0) {
  const v = { ...v0, price: NaN, away: NaN }, L = window.NsbLive && STREAM.includes(s) ? NsbLive.bars(s) : []; if (!L.length || !v0.e || !ok(v0.done)) return v;
  const from = v0.done * 1000, now = Date.now(), last = L[L.length - 1]; if (L[0].t > from || !ok(last.c) || Math.abs(last.c / v0.e[0] - 1) > .012) return v;   // not enough candles, or another contract month
  let [a, b, c] = v0.e, pxn = null, end = v0.done + 180; const H = v0.hist.slice(), tk = MK[s][1], step = (x, p, n) => x + (p - x) * 2 / (n + 1);
  const shut = () => { if (pxn !== null) { a = step(a, pxn, 8); b = step(b, pxn, 21); c = step(c, pxn, 47); H.push([end, (a - c) / tk, (b - c) / tk]); pxn = null; } };
  for (const r of L) { if (r.t < from || !ok(r.c)) continue; const e = (Math.floor(r.t / 180000) + 1) * 180; if (e !== end) { shut(); end = e; } pxn = r.c; }
  if (end * 1000 + 1200 <= now) shut();
  const p = last.c, k8 = 2 / 9, k21 = 2 / 22, sd = v0.side, f = pxn === null ? a - c : step(a, p, 8) - step(c, p, 47), q = pxn === null ? b - c : step(b, p, 21) - step(c, p, 47);
  v.checks = { ...v0.checks, line: (b - c) * sd < 0, before: (a - b) * sd <= 0 }; v.n = Object.values(v.checks).filter(Boolean).length; v.w = { ...v0.w, f: a - c, s: b - c };
  v.price = p; v.t = now / 1000; v.live = { f, s: q }; v.hist = H.slice(-48); v.trigger = (b * (1 - k21) - a * (1 - k8)) / (k8 - k21); v.away = (v.trigger - p) * sd;
  if (v0.stage !== 'trade' && v0.stage !== 'closed') v.stage = v.n === 6 ? (pxn !== null && (f - q) * sd > 0 && q * sd < 0 ? 'crossing' : 'ready') : v.n === 5 ? 'one' : 'wait';
  return v;
}
const lay = () => { if (!S0) return; const mk = {}; for (const [s, v] of Object.entries(S0.mk)) mk[s] = over(s, v); const j = { ...S0, mk }; changes(j); S = j; paint(); };
async function getState() {
  try { const j = await getJson('state.json'); if (!j.mk) throw 0; lastOk = Date.now(); if (LOCAL) { changes(j); S = j; paint(); } else { if (!S0 || j.at >= S0.at) S0 = j; lay(); if (tn !== j.tn) getTrades(); } } catch (e) { /* the line in the corner says so */ }
  if (!LOCAL) { const c = $('conn'), old = S0 ? Date.now() / 1000 - S0.at : 1e9, shut = S0 && Object.values(S0.mk).every(v => !v.open), fine = S0 && S0.feed && old < (shut ? 5400 : 1500); c.className = 'conn ' + (fine ? 'ok' : 'bad'); c.lastElementChild.textContent = !S0 ? 'Not connected' : fine ? `Waves ${hm(S0.at)}` : `Not updating since ${hm(S0.at)}`; c.title = 'When the watcher last wrote its status; the live prices have their own dot in the top bar'; return; }
  const c = $('conn'), age = S ? Date.now() / 1000 - S.at : 1e9, good = Date.now() - lastOk < 8000 && age < 15 && S.feed; c.className = 'conn ' + (good ? 'ok' : 'bad'); c.lastElementChild.textContent = good ? 'Live' : S ? (S.feed || age > 15 ? `Not updating since ${hm(S.at)}` : 'No live prices') : 'Not connected';
}

// ---- the record
let per = mem.get('per', 'day'), at = null, tn = -1;
const dayName = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const short = d => dayName(d).replace(/^\D+/, '');
const monday = d => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() - (x.getUTCDay() + 6) % 7); return x.toISOString().slice(0, 10); }, plus = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ.ET }).format(new Date(Date.now() + 7 * 3600e3));   // the CME day: from 17:00 New York it is the next one
const sum = L => ({ n: L.length, won: L.filter(d => d.net > 0).length, net: L.reduce((a, d) => a + d.net, 0) });
function bars(items) { const mx = Math.max(0, ...items.map(x => x.net)), mn = Math.min(0, ...items.map(x => x.net)), sp = (mx - mn) || 1, z = mx / sp * 100;
  return items.map(x => { const h = Math.abs(x.net) / sp * 100; return `<div class="b"><div class="col" style="--z:${z}%;--k:var(--${x.net < 0 ? 'down' : 'up'})">${x.n ? `<i style="top:${x.net >= 0 ? z - h : z}%;height:max(3px,${h}%)"></i>` : ''}</div><b>${x.k}</b><span class="num ${x.n ? x.net < 0 ? 'down' : 'up' : ''}">${x.n ? usd(x.net) : '–'}</span></div>`; }).join(''); }
function record() {
  if (!T) return; const all = T.trades || [], days = [...new Set(all.map(d => d.session).concat(today()))].sort(), keys = per === 'week' ? [...new Set(days.map(monday))] : days;
  if (at === null || !keys.includes(at)) at = keys[keys.length - 1];
  for (const b of $('per').children) b.setAttribute('aria-pressed', String(b.dataset.p === per));
  const i = keys.indexOf(at); $('nav').hidden = per === 'all'; $('prev').disabled = i <= 0; $('next').disabled = i >= keys.length - 1;
  $('when').textContent = per === 'week' ? `${short(at)} to ${short(plus(at, 4))}` : at === today() ? 'Today, ' + short(at) : dayName(at);
  const L = all.filter(d => per === 'all' || (per === 'week' ? monday(d.session) === at : d.session === at)), q = sum(L), open = S && S.mk ? Object.values(S.mk).filter(v => v.pos).length : 0;
  const by = per === 'week' ? [0, 1, 2, 3, 4].map(n => ({ k: dayName(plus(at, n)).slice(0, 3), ...sum(L.filter(d => d.session === plus(at, n))) })) : ORDER.map(s => ({ k: s, ...sum(L.filter(d => d.sym === s)) }));
  $('sum').innerHTML = `<div class="net"><p>Net after fees</p><strong class="${q.n ? q.net < 0 ? 'down' : 'up' : 'mut'}">${q.n ? usd(q.net) : '$0'}</strong><p>${q.n ? `${q.n} trade${q.n > 1 ? 's' : ''}: ${q.won} won, ${q.n - q.won} lost` : 'No trades closed'}${open && per !== 'all' && i === keys.length - 1 ? `, ${open} open` : ''}</p></div><div class="by${per === 'week' ? ' w' : ''}">${bars(by)}</div>`;
  $('rows').innerHTML = L.length ? L.slice().reverse().map(d => `<div class="r" style="--k:var(--${d.net > 0 ? 'up' : 'down'})"><b>${esc(d.sym)}</b><span class="${d.side > 0 ? 'up' : 'down'}">${d.side > 0 ? 'Long' : 'Short'}</span><span class="in"><small>In</small> <span class="num">${px(d.sym, d.entry)}</span> <small>${dhm(d.t)}</small></span><span class="ex"><small>Out</small> <span class="num">${px(d.sym, d.exit)}</span> <small>${dhm(d.t_exit)}</small></span><span class="ho"><small>${{ target: 'Target', stop: 'Stop', time: 'End of day' }[d.how]}, worst −$${Math.round(d.worst).toLocaleString('en-US')}</small></span><span class="res ${d.net > 0 ? 'up' : 'down'}">${usd(d.net)}</span></div>`).join('') : `<p class="empty">No closed trades ${per === 'week' ? 'this week' : 'on this day'} yet. They appear here as soon as they close.</p>`;
  $('foot').textContent = `One mini each (10 micros; SIL 5): target $200, stop $1,900, in at the signal candle's close, fees taken off, no slippage. One trade at a time per market, flat at 15:35 New York (ZL 14:15). The record starts ${dayName(all.length ? all[0].session : today())}.`;
}
async function getTrades() { try { const j = await getJson('trades.json'); if (!j.trades) return; if (tn >= 0 && j.trades.length > tn) { const d = j.trades.slice().sort((a, b) => a.booked - b.booked).pop(); alarm('exit', d.sym, d.side, d.net); } tn = j.trades.length; T = j; record(); } catch (e) { /* next time */ } }
function csv() {
  const C = ['session', 'sym', 'side', 'in_time_utc', 'entry', 'target', 'stop', 'out_time_utc', 'exit', 'how', 'gross_usd', 'net_usd', 'best_usd', 'worst_usd', 'source'], iso = t => new Date(t * 1000).toISOString().slice(0, 19).replace('T', ' ');
  const rows = (T ? T.trades : []).map(d => [d.session, d.sym, d.side > 0 ? 'long' : 'short', iso(d.t), d.entry, d.target, d.stop, iso(d.t_exit), d.exit, d.how, d.gross, d.net, d.best, d.worst, d.src]);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([[C, ...rows].map(r => r.join(',')).join('\r\n')], { type: 'text/csv' })); a.download = `pattern2_trades_${today()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---- controls
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.seen) seen(b.dataset.seen);
  else if (b.id === 'snd') { if (soundOn && armed()) { soundOn = false; mem.set('sound', '0'); sndBtn(); } else { soundOn = true; mem.set('sound', '1'); const p = arm(); if (p) p.then(() => play('ready')); } }
  else if (b.dataset.try) { const p = arm() || Promise.resolve(); soundOn = true; p.then(() => { sndBtn(); if (b.dataset.try === 'exit') { play('win'); setTimeout(() => play('loss'), 1300); return; } const f = $('grid').querySelector('.t'); if (!f) return; const s = f.dataset.s, v = S.mk[s]; if (b.dataset.try === 'signal') { trial = { s }; setTimeout(() => { if (trial && trial.s === s) seen(s); }, 15000); } alarm(b.dataset.try, s, v.side); f.scrollIntoView({ block: 'center', behavior: 'smooth' }); }); }
  else if (b.dataset.p) { per = b.dataset.p; mem.set('per', per); at = null; record(); }
  else if (b.id === 'prev' || b.id === 'next') { const all = T.trades.map(d => d.session).concat(today()), keys = [...new Set(per === 'week' ? all.map(monday) : all)].sort(), i = keys.indexOf(at) + (b.id === 'next' ? 1 : -1); if (keys[i]) { at = keys[i]; record(); } }
  else if (b.id === 'order') { nearest = !nearest; mem.set('near', nearest ? '1' : '0'); b.setAttribute('aria-pressed', String(nearest)); paint(); }
  else if (b.id === 'csv') csv();
  else if (b.closest('.nclk')) setTimeout(() => { paint(); record(); }, 0);
});
document.addEventListener('pointerdown', () => { if (soundOn && !armed()) arm(); }, { once: true });
{ const a = document.querySelector('.tabs a[aria-current]'), n = a && a.parentElement; if (n && n.scrollWidth > n.clientWidth) n.scrollLeft = a.offsetLeft - n.offsetLeft - 60; }
$('order').setAttribute('aria-pressed', String(nearest)); sndBtn(); if (soundOn) arm();
if (LOCAL) { const loop = async () => { await getState(); setTimeout(loop, 350); }; loop(); getTrades(); setInterval(getTrades, 3000); }
else {   // GitHub answers 60 questions an hour for one address: one every 80 seconds while the page is on screen
  let next = 0; const go = () => { if (document.hidden || Date.now() < next) return; next = Date.now() + 80000; getState(); };
  go(); setInterval(go, 1000); setInterval(lay, 400); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() > next - 60000) { next = 0; go(); } });
  NsbLive.start('Live prices', () => STREAM, () => ({ want: STREAM }));
}
})();
