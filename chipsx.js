/* Indra Quant Signal Board: ChipsX (owner 02/01/2027: "create this as a pattern and put up a page for it too just like we have for other patterns / name it
   ChipsX"). The rule is in rdxwave-starts.js, the same one that marks the RDX and RDX Chips - T5 charts: the first sudden move after the six chips cross every
   open line of the day, every indicator on that side of 0, the 3 Line filter, once a turn of the four signal lines. The trade is on MNQ.
   This page works everything out itself from the board's own minutes (chips: data/1m and Hyperliquid; MNQ: data/futures/1m and live.js); no watcher.
   crudex.html is the same page for crude and heating oil: window.X_PAGE there, and crudex-rule.js in the place of rdxwave-starts.js.
   Sessions before FAIR were used to make the rule: shown, marked, and left out of the totals.
   Two versions side by side in the record: the full rule, and the same without the indicators. Simulated trades; nothing here sends an order. */
(() => {
'use strict';
const $ = id => document.getElementById(id), ok = v => typeof v === 'number' && isFinite(v), MIN = 60000, CME = window.NsbCme, R = window.RdxStarts;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// 5 MNQ = $10 a point; 26.5 and 98.5 points are $250 and $1,000 after $14.50 (fees of $1.90 a micro and a tick each way)
const G = window.X_PAGE || { name: 'ChipsX', key: 'cx', sym: 'MNQ', pv: 10, cost: 14.5, tp: 26.5, sl: 98.5, size: '5 MNQ', what: 'Micro Nasdaq', dig: 2, lead: 'The chips', mid: 'the chips', are: 'are', they: 'them', cross: 'The chips must cross',
  top: ['Chips', 'NVDA AMD AVGO MU INTC TSM'], ldig: 1, part: ['XYZ100', 'the Top 5', 'the chips'], tag: ['XYZ100', 'Top 5', 'Chips'], want: ['MNQ'], csv: 'chipsx' };
const SYM = G.sym, PV = G.pv, COST = G.cost, TP = G.tp, SL = G.sl, SIZE = G.size, FIRST = '2026-12-28', FAIR = '2027-01-04', FLAT = 1295;   // FLAT: 15:35 New York, in minutes from 18:00
const VER = { full: { name: 'Full rule', list: 'setup' }, lines: { name: 'Without the indicators', list: 'lines' } };
const px = v => ok(v) ? v.toLocaleString('en-US', { minimumFractionDigits: G.dig, maximumFractionDigits: G.dig }) : '–', usd = v => (v < 0 ? '−$' : '+$') + Math.abs(Math.round(v)).toLocaleString('en-US');
const mem = { get(k, d) { try { return localStorage.getItem(`nsb.${G.key}.` + k) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem(`nsb.${G.key}.` + k, v); } catch (e) { /* not kept */ } } };
let ver = VER[mem.get('ver', 'full')] ? mem.get('ver', 'full') : 'full';
const zone = () => { try { return localStorage.getItem('nsb.rdx.tz') === 'IST' ? 'IST' : 'ET'; } catch (e) { return 'ET'; } }, TZ = { ET: 'America/New_York', IST: 'Asia/Kolkata' }, fc = {};
const tf = (t, o) => { const k = zone() + JSON.stringify(o); return (fc[k] || (fc[k] = new Intl.DateTimeFormat('en-GB', { timeZone: TZ[zone()], hourCycle: 'h23', ...o }))).format(new Date(t)); };
const hm = t => tf(t, { hour: '2-digit', minute: '2-digit' }), dhm = t => tf(t, { weekday: 'short', hour: '2-digit', minute: '2-digit' });
const list = a => a.join(', ').replace(/, ([^,]*)$/, ' and $1');

// ---- sound: made here, no files. A browser lets a page ring only after one click on it
let ac = null, soundOn = mem.get('sound', '1') === '1', ring = null, flash = null, trial = false;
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
function alarm(kind, side, net) {   // a card that gets ready, a signal, a closed trade
  clearInterval(ring); ring = null;
  if (kind === 'signal') { flash = { kind, side, until: Infinity }; const go = () => play('signal', side); go(); ring = setInterval(go, 4000); }
  else if (kind === 'ready') { if (!flash || flash.kind !== 'signal') flash = { kind, side, until: Date.now() + 10000 }; play('ready'); } else play(net >= 0 ? 'win' : 'loss');
  title(); paint();
}
function seen() { flash = null; trial = false; clearInterval(ring); ring = null; title(); paint(); }
let beat = 0;
function title() { document.title = flash && flash.kind === 'signal' && (beat & 1) ? `● ${SYM} ${flash.side < 0 ? 'SHORT' : 'LONG'}` : `${G.name} · Indra Quant Signal Board`; }
setInterval(() => { beat++; if (flash && Date.now() > flash.until) { flash = null; paint(); } title(); }, 1000);

// ---- MNQ's minutes: the saved days and the live stream
const M = new Map(), DAYS = new Map(); let miss = 0, files = [];
async function getJson(u) { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); }
async function futures() {
  const j = await getJson('data/futures/1m/index.json'), all = ((Array.isArray(j) ? j : j.dates) || []).map(String).sort(), from = new Date(CME.open(FIRST)).toISOString().slice(0, 10); files = all.filter(d => d >= from); const newest = files.slice(-2); miss = 0;
  await Promise.all(files.map(async d => { if (DAYS.has(d) && !newest.includes(d)) return; try { const f = await getJson(`data/futures/1m/${d}.json`); DAYS.set(d, 1); for (const [t, o, h, l, c] of f[SYM] || []) M.set(t * 1000, { t: t * 1000, o, h, l, c }); } catch (e) { miss++; } }));
}
const live = () => { for (const b of window.NsbLive ? NsbLive.bars(SYM) : []) if (ok(b.c)) M.set(b.t, { t: b.t, o: b.o, h: b.h, l: b.l, c: b.c }); };
const newest = () => { let t = 0; for (const k of M.keys()) if (k > t) t = k; return M.get(t) || null; };
const flatAt = k => Math.min(CME.open(k) + FLAT * MIN, R.ends(k));   // no entry from 15:35 New York, flat then; a half day's close if that is earlier

// ---- the trades of one version: in at the close of the mark's minute, one position at a time, one trade a turn
function trades(v) {
  const out = [], used = new Set(); let busy = -1, pos = null; const now = Date.now();
  for (const m of R[VER[v].list]) {
    // (no trade in the mark's minute, as heating oil at night: its last price of up to 10 minutes before)
    if (m.k < FIRST || !m.agree) continue; let b = M.get(m.t); for (let i = 1; !b && i <= 10; i++) b = M.get(m.t - i * MIN); const flat = flatAt(m.k); if (m.t + MIN >= flat || m.t <= busy || used.has(m.turn)) continue;
    used.add(m.turn); const d = { ver: v, k: m.k, side: m.side, t: m.t + MIN, ev: m.ev, turn: m.turn, entry: b ? b.c : NaN };
    if (!b) { if (now - m.t < 15 * MIN) { pos = { ...d, target: NaN, stop: NaN, best: 0, worst: 0 }; busy = Infinity; } continue; }   // signalled, MNQ's price not here yet
    d.target = b.c + m.side * TP; d.stop = b.c - m.side * SL; let hi = 0, lo = 0, done = null, last = b;
    for (let t = m.t + MIN; t < flat; t += MIN) {
      const x = M.get(t); if (!x) continue; last = x; const up = (m.side > 0 ? x.h - b.c : b.c - x.l), dn = (m.side > 0 ? b.c - x.l : x.h - b.c); hi = Math.max(hi, up); lo = Math.max(lo, dn);
      if (dn >= SL) { done = [t, d.stop, 'stop']; break; } if (up >= TP) { done = [t, d.target, 'target']; break; }   // both in one minute: the stop counts
    }
    if (!done && now >= flat) { const x = M.get(flat); done = [flat, x ? x.o : last.c, 'time']; }
    Object.assign(d, { best: Math.min(hi, TP) * PV, worst: Math.min(lo, SL) * PV });
    if (done) { d.out = done[0]; d.exit = done[1]; d.how = done[2]; d.net = (done[1] - b.c) * m.side * PV - COST; out.push(d); busy = done[0]; } else { pos = d; busy = Infinity; }
  }
  return { list: out, pos, used };
}

// ---- where the rule stands now
let T = { full: { list: [], pos: null, used: new Set() }, lines: { list: [], pos: null, used: new Set() } }, N = null;
const PART = G.part;
function stand() {
  const n = R.now; if (!n) return null; const t = Date.now(), k = CME.key(t), open = R.session(k) && t >= CME.open(k) && t < flatAt(k), L = n.lines, V = ver, tr = T[V], up = n.past > 0 || (!n.past && n.gap[1] <= n.gap[-1]), g = up ? 1 : -1;
  const three = n.three.map(x => x.day * x.cont > 0), zero = V === 'lines' || n.zero[g], turned = tr.used.has(n.turn), fresh = n.arm[g][VER[V].list], past = n.past === g, all = past && zero && three.every(Boolean) && fresh && !turned;
  const stage = tr.pos ? 'trade' : !open ? 'closed' : !past ? 'wait' : turned || !fresh ? 'used' : all ? 'ready' : 'trend';
  let o = k; if (!open) { if (!R.session(k) || t >= flatAt(k)) o = CME.next(k); while (!R.session(o)) o = CME.next(o); }
  return { n, g, stage, past, zero, three, turned, fresh, all, L, opens: CME.open(o) };
}
const NAME = { signal: 'Signal', trade: 'In a trade', ready: 'Ready', trend: 'Past the lines', used: 'Trade taken', wait: 'Between the lines', closed: 'Closed' };
const idx = v => v.toLocaleString('en-US', { minimumFractionDigits: G.ldig, maximumFractionDigits: G.ldig });
function say(s, b) {
  const p = T[ver].pos, no = !b, word = s.g > 0 ? 'long' : 'short', side = s.g > 0 ? 'above' : 'below';
  if (trial) return '<p class="say">This is how a signal looks and sounds.</p>';
  if (p) { if (!ok(p.entry)) return `<p class="say">Signalled at ${dhm(p.t)}. Waiting for the ${SYM} price.</p>`;
    const g = no ? 0 : (b.c - p.entry) * p.side * PV, q = no ? 0 : Math.max(0, Math.min(1, ((b.c - p.stop) * p.side) / (TP + SL)));
    return `<div><div class="bar"><u style="left:${(SL / (TP + SL) * 100).toFixed(1)}%"></u>${no ? '' : `<i style="left:${(q * 100).toFixed(1)}%"></i>`}</div><div class="ends num"><span>Stop ${px(p.stop)}</span>${no ? '' : `<span class="${g < 0 ? 'down' : 'up'}">${usd(g)}</span>`}<span>Target ${px(p.target)}</span></div><p class="say" style="min-height:0;margin-top:5px">In at <b class="num">${px(p.entry)}</b>, ${dhm(p.t)}</p></div>`; }
  if (s.stage === 'closed') return `<p class="say">New entries from ${dhm(s.opens)}.</p>`;
  if (s.stage === 'wait') { const V = s.L.map(l => l.v), hi = Math.max(...V), lo = Math.min(...V); return V.length ? `<p class="say">${G.lead} (<b class="num">${idx(s.n.c)}</b>) ${G.are} not past every open line. A long needs ${G.they} above <b class="num">${idx(hi)}</b>, a short below <b class="num">${idx(lo)}</b>.</p>` : '<p class="say">Waiting for the first open line.</p>'; }
  if (s.stage === 'used') return `<p class="say">${s.turned ? 'This turn has had its trade. The next one comes after the four signal lines have turned.' : `The first move after this crossing has been. ${G.cross} the lines again for a ${word}.`}</p>`;
  const m = []; if (!s.zero) m.push(`every indicator ${side} 0`); const d = PART.filter((x, i) => !s.three[i]); if (d.length) m.push(`day and continuous on the same side for ${list(d)}`);
  const j = `Last 3 minutes: <b class="num">${Math.abs(s.n.jump).toFixed(1)}</b> times the usual${Math.abs(s.n.jump) >= 0.05 ? s.n.jump > 0 ? ', up' : ', down' : ''}.`;
  return m.length ? `<p class="say">${G.lead} ${G.are} ${side} every open line. Still missing for a ${word}: ${list(m)}.</p>` : `<p class="say">Everything agrees. A ${word} comes with the first move ${s.g > 0 ? 'up' : 'down'} of 3 times the usual in 3 minutes. ${j}</p>`;
}
const sum = L => ({ n: L.length, won: L.filter(d => d.net > 0).length, net: L.reduce((a, d) => a + d.net, 0) });
const set = (el, h) => { if (el._h !== h) { el.innerHTML = h; el._h = h; } };
function paint() {
  const s = N; if (!s) return; const b = newest(), fresh = b && Date.now() - b.t < 5 * MIN ? b : null, p = T[ver].pos, sig = flash && flash.kind === 'signal', st = sig ? 'signal' : s.stage, sd = sig ? flash.side : p ? p.side : s.g, word = sd > 0 ? 'long' : 'short';
  const c = `t ${st === 'used' || st === 'trend' ? 'wait' : st} ${word}${flash ? ' f-' + flash.kind : ''}`; if ($('card').className !== c) $('card').className = c;
  const pip = (n, y, t) => `<span class="pip${y ? ' y' : ''}" style="--c:var(--${s.g > 0 ? 'up' : 'down'})" title="${t}"><i></i>${n}</span>`;
  set($('a'), `<b>${SYM}</b><span>${G.what}</span>${fresh ? `<span class="num">${px(fresh.c)}</span>` : '<span class="nop">no live price</span>'}`);
  set($('b2'), `<span class="chip">${trial ? 'Test' : NAME[st]}</span>${p || sig || s.past ? `<span class="dir">${sd > 0 ? 'Long' : 'Short'}</span>` : ''}${sig ? '<button type="button" class="seen" data-seen="1">Seen</button>' : `<span class="pips">${pip('Lines', s.past, `${G.lead} ${G.are} past every open line of the day`)}${ver === 'full' ? pip('MACD', s.zero, 'The 1, 5 and 9 minute MACD and every signal line are on that side of 0') : ''}${pip('3 Line', s.three.every(Boolean), `Day and continuous lines on the same side of 0, for ${list(G.part)}`)}${pip('Turn', !s.turned, 'This turn of the 4, 5, 7 and 9 minute signal lines has not had its trade yet')}</span>`}`);
  set($('c'), say(s, fresh)); set($('br'), `<b>${SIZE}</b><span>Target <b class="num">${TP}</b> (+$250)</span><span>Stop <b class="num">${SL}</b> (−$1,000)</span><span>Breaks even at ${Math.round((SL * PV + COST) / ((TP + SL) * PV) * 100)}% wins</span>`);
  set($('doc'), Object.entries(VER).map(([v, x]) => { const q = sum(T[v].list.filter(d => d.k >= FAIR)); return `<p><b>${x.name}</b>, from 4 Jan: ${q.n ? `${q.won} of ${q.n} won, <b class="${q.net < 0 ? 'down' : 'up'}">${usd(q.net)}</b> after costs.` : 'no closed trades yet.'}</p>`; }).join(''));
  const L = s.L.map(l => `<span><i style="background:${l.col}"></i>${esc(l.name)} <b class="num">${idx(l.v)}</b></span>`).join(''); set($('levels'), L);
  set($('c1'), `<b>${G.top[0]}</b><span>${G.top[1]}</span><span class="num">${idx(s.n.c)}</span>`);
  const four = s.n.four; set($('fours'), [4, 5, 7, 9].map((k, i) => `<span class="pip y" style="--c:var(--${four[i] > 0 ? 'up' : 'down'})" title="${k} minute signal line: ${four[i] > 0 ? 'above' : 'below'} 0"><i></i>${k}m</span>`).join(''));
  set($('three'), s.n.three.map((x, i) => `<span>${G.tag[i]} <span class="num ${x.day < 0 ? 'down' : 'up'}">${(x.day * 100).toFixed(2)}%</span> day, <span class="num ${x.cont < 0 ? 'down' : 'up'}">${(x.cont * 100).toFixed(2)}%</span> continuous</span>`).join(''));
  const h = trial ? 'A test signal' : sig ? `Signal: ${SYM} ${word}` : p ? `In a trade: ${SYM} ${word}` : s.stage === 'closed' ? `Closed for entries until ${dhm(s.opens)} ${zone()}` : s.stage === 'ready' ? `${SYM} ${word} is ready to signal` : s.stage === 'trend' ? `${G.lead} ${G.are} ${s.g > 0 ? 'above' : 'below'} every open line` : s.stage === 'used' ? 'Waiting for the next chance' : `${G.lead} ${G.are} between the open lines`;
  set($('hl'), esc(h));
}

// ---- the charts: the session's minutes, MNQ with every trade, the chips with the open lines and the four signal lines
const CH = {}; let view = null, focus = null, key = '', fit = '';
function makeChart(id, fm) {
  const c = LightweightCharts.createChart($(id), { autoSize: true, layout: { background: { color: 'transparent' }, textColor: '#8d99ab', fontFamily: 'IBM Plex Sans, Segoe UI, sans-serif', fontSize: 11, attributionLogo: false }, grid: { vertLines: { color: '#18202b' }, horzLines: { color: '#18202b' } }, rightPriceScale: { borderColor: '#1c2430', minimumWidth: 74, scaleMargins: { top: .08, bottom: .34 } },
    timeScale: { borderColor: '#1c2430', timeVisible: true, secondsVisible: false, rightOffset: 4, minBarSpacing: .2, tickMarkFormatter: t => hm(t * 1000) }, localization: { timeFormatter: t => dhm(t * 1000) }, crosshair: { mode: 0 }, handleScroll: { vertTouchDrag: false } });
  const q = { lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false }, tr = c.addHistogramSeries({ ...q, priceScaleId: 'tr', priceFormat: { type: 'custom', formatter: () => '' } }); c.priceScale('tr').applyOptions({ scaleMargins: { top: 0, bottom: .3 }, visible: false });
  const k = c.addCandlestickSeries({ upColor: '#2bb68a', downColor: '#f0555f', wickUpColor: '#2bb68a', wickDownColor: '#f0555f', borderVisible: false, priceFormat: { type: 'custom', minMove: .0001, formatter: fm } });
  const m = [1, 1, 2, 3].map(w => c.addLineSeries({ ...q, lineWidth: w, priceScaleId: 'm', priceFormat: { type: 'custom', minMove: .00001, formatter: v => v.toFixed(2) } })); c.priceScale('m').applyOptions({ scaleMargins: { top: .74, bottom: .02 }, visible: false }); m[0].createPriceLine({ price: 0, color: '#66748a', lineWidth: 1, lineStyle: 2, axisLabelVisible: false });
  return { c, k, m, tr, seg: [] };
}
let pairing = false;
function pair() {   // both charts show the same minutes
  for (const [a, b] of [[CH.n, CH.x], [CH.x, CH.n]]) a.c.timeScale().subscribeVisibleTimeRangeChange(r => { if (pairing || !r) return; pairing = true; try { b.c.timeScale().setVisibleRange(r); } catch (e) { /* nothing drawn yet */ } requestAnimationFrame(() => { pairing = false; }); });
}
const line = (h, a, b, p, col, o) => { const q = h.c.addLineSeries({ color: col, lineWidth: 1, lineStyle: 2, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false, ...o }); q.setData(b > a ? [{ time: a / 1000, value: p }, { time: b / 1000, value: p }] : [{ time: a / 1000, value: p }]); h.seg.push(q); };
const session = () => { const k = CME.key(Date.now()); let d = k; while (!R.session(d) || CME.open(d) > Date.now()) d = CME.prev(d); return d; };
function draw() {
  if (!R.now || !CH.n) return; const d = view || session(), X = R.day(d), tr = T[ver], a = CME.open(d), z = R.ends(d), L = tr.list.filter(x => x.k === d), pos = tr.pos && tr.pos.k === d ? tr.pos : null, hi = newest();
  if (!X) return; const id = [d, ver, zone(), X.rows.length, X.rows.length && X.rows[X.rows.length - 1].t, hi && Math.floor(hi.t / MIN), L.length, pos && pos.t, M.size].join();
  if (id !== key) {
    key = id; const R0 = X.rows.filter(r => r.t < z), tint = r => ({ time: r.t / 1000, value: r.past ? 1 : 0, color: r.past > 0 ? 'rgba(43,182,138,.055)' : r.past < 0 ? 'rgba(240,85,95,.055)' : 'transparent' }), K = [];
    for (let t = a; t < z; t += MIN) { const b = M.get(t); if (b) K.push({ time: t / 1000, open: b.o, high: b.h, low: b.l, close: b.c }); }
    CH.n.k.setData(K); CH.x.k.setData(R0.map(r => ({ time: r.t / 1000, open: r.o, high: r.h, low: r.l, close: r.c })));
    for (const h of [CH.n, CH.x]) { h.tr.setData(R0.map(tint)); h.m.forEach((m, i) => m.setData(R0.filter(r => ok(r.four[i])).map(r => ({ time: r.t / 1000, value: r.four[i], color: r.four[i] > 0 ? '#2bb68a' : '#f0555f' })))); for (const q of h.seg) h.c.removeSeries(q); h.seg = []; }
    const end = R0.length ? R0[R0.length - 1].t : a; for (const l of X.lines) line(CH.x, l.t, Math.max(l.t, end), l.v, l.col, { lineStyle: l.solid ? 0 : 2, lineWidth: 2 });
    const mk = [], mc = [], at = x => (x.t - MIN) / 1000, col = x => x.side > 0 ? '#2bb68a' : '#f0555f';
    for (const x of L.concat(pos ? [pos] : [])) { const o = { time: at(x), position: x.side > 0 ? 'belowBar' : 'aboveBar', shape: x.side > 0 ? 'arrowUp' : 'arrowDown', color: x.net === undefined ? '#f2b33d' : col(x), text: `${x.side > 0 ? 'Long' : 'Short'}${x.net === undefined ? ', open' : ''}`, size: 1.6 }; mk.push(o); mc.push({ ...o, text: x.ev ? 'E' : 'NE' });
      if (x.net !== undefined) mk.push({ time: x.out / 1000, position: x.side > 0 ? 'aboveBar' : 'belowBar', shape: 'circle', color: x.net > 0 ? '#2bb68a' : '#f0555f', text: usd(x.net), size: 1 });
      if (ok(x.entry)) { const e = Math.max(x.t, x.out || (hi ? hi.t : x.t)); line(CH.n, x.t - MIN, e, x.entry, '#e8eef6'); line(CH.n, x.t - MIN, e, x.target, '#2bb68a'); line(CH.n, x.t - MIN, e, x.stop, '#f0555f', { autoscaleInfoProvider: () => null }); } }
    const s = (p, q) => p.time - q.time; CH.n.k.setMarkers(mk.sort(s)); CH.x.k.setMarkers(mc.sort(s));
    const f = d + (focus ? focus.t : ''); if (fit !== f) { fit = f; pairing = true; if (focus) { const r = { from: Math.max(a, focus.t - 90 * MIN) / 1000, to: Math.min(z - MIN, (focus.out || focus.t) + 90 * MIN) / 1000 }; for (const h of [CH.n, CH.x]) h.c.timeScale().setVisibleRange(r); } else for (const h of [CH.n, CH.x]) h.c.timeScale().fitContent(); setTimeout(() => { pairing = false; }, 300); }
  }
}
function show(d, f) { view = d && d !== session() ? d : null; focus = f || null; fit = ''; key = ''; $('dnav').hidden = !view && !f; $('back').textContent = view ? 'Back to today' : 'Show the whole day'; $('dwhen').textContent = f ? `${f.side > 0 ? 'Long' : 'Short'}, ${dayName(f.k)} ${hm(f.t)}` : view ? dayName(view) : ''; draw(); if (f) $('grid').scrollIntoView({ block: 'start', behavior: 'smooth' }); }

// ---- the record
let per = mem.get('per', 'week'), at = null;
const dayName = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }), short = d => dayName(d).replace(/^\D+/, '');
const plus = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); }, monday = d => plus(d, -((new Date(d + 'T12:00:00Z').getUTCDay() + 6) % 7));
function bars(items) { const mx = Math.max(0, ...items.map(x => x.net)), mn = Math.min(0, ...items.map(x => x.net)), sp = (mx - mn) || 1, z = mx / sp * 100;
  return items.map(x => { const h = Math.abs(x.net) / sp * 100; return `<div class="b"><div class="col" style="--z:${z}%;--k:var(--${x.net < 0 ? 'down' : 'up'})">${x.n ? `<i style="top:${x.net >= 0 ? z - h : z}%;height:max(3px,${h}%)"></i>` : ''}</div><b>${x.k}</b><span class="num ${x.n ? x.net < 0 ? 'down' : 'up' : ''}">${x.n ? usd(x.net) : '–'}</span></div>`; }).join(''); }
function keys() { const days = []; for (let d = FIRST; d <= session(); d = CME.next(d)) if (R.session(d)) days.push(d); return per === 'week' ? [...new Set(days.map(monday))] : days; }
function record() {
  const all = T[ver].list, K = keys(); if (at === null || !K.includes(at)) at = K[K.length - 1]; const i = K.indexOf(at);
  for (const b of $('per').children) b.setAttribute('aria-pressed', String(b.dataset.p === per)); for (const b of $('ver').children) b.setAttribute('aria-pressed', String(b.dataset.v === ver));
  $('nav').hidden = per === 'all'; $('prev').disabled = i <= 0; $('next').disabled = i >= K.length - 1; $('when').textContent = per === 'week' ? `${short(at)} to ${short(plus(at, 4))}` : at === session() ? 'Latest, ' + short(at) : dayName(at);
  const inn = (d, x) => per === 'all' ? d.k >= FAIR : (per === 'week' ? monday(d.k) === at : d.k === at), L = all.filter(d => inn(d)), q = sum(L), week = per === 'day' ? monday(at) : per === 'week' ? at : null;
  const by = week ? [0, 1, 2, 3, 4].map(n => ({ k: dayName(plus(week, n)).slice(0, 3), ...sum(all.filter(d => d.k === plus(week, n))) })) : ['Long', 'Short'].map((k, n) => ({ k, ...sum(L.filter(d => d.side === (n ? -1 : 1))) }));
  set($('sum'), `<div class="net"><p>${VER[ver].name}, net after costs${L.length && L.every(d => d.k < FAIR) ? '. Days used to make the rule' : ''}</p><strong class="${q.n ? q.net < 0 ? 'down' : 'up' : 'mut'}">${q.n ? usd(q.net) : '$0'}</strong><p>${q.n ? `${q.n} trade${q.n > 1 ? 's' : ''}: ${q.won} won, ${q.n - q.won} lost` : 'No trades closed'}${T[ver].pos && i === K.length - 1 ? ', 1 open' : ''}</p></div><div class="by w">${bars(by)}</div>`);
  set($('rows'), L.length ? L.slice().reverse().map(d => `<button type="button" class="r" data-t="${d.t}" style="--k:var(--${d.net > 0 ? 'up' : 'down'})"><b>${d.ev ? `E <small>${esc(d.ev)}</small>` : 'NE'}</b><span class="${d.side > 0 ? 'up' : 'down'}">${d.side > 0 ? 'Long' : 'Short'}</span><span class="in"><small>In</small> <span class="num">${px(d.entry)}</span> <small>${dhm(d.t)}</small></span><span class="ex"><small>Out</small> <span class="num">${px(d.exit)}</span> <small>${dhm(d.out)}</small></span><span class="ho"><small>${d.k < FAIR ? 'Used day. ' : ''}${{ target: 'Target', stop: 'Stop', time: 'End of day' }[d.how]}, worst −$${Math.round(d.worst).toLocaleString('en-US')}</small></span><span class="res ${d.net > 0 ? 'up' : 'down'}">${usd(d.net)}</span></button>`).join('') : `<p class="empty">No closed trades ${per === 'week' ? 'this week' : per === 'day' ? 'on this day' : 'yet'}. They appear here as soon as they close.</p>`);
}
function csv() {
  const iso = t => new Date(t).toISOString().slice(0, 19).replace('T', ' '), C = ['version', 'session', 'used_to_make_the_rule', 'side', 'event', 'in_time_utc', 'entry', 'target', 'stop', 'out_time_utc', 'exit', 'how', 'net_usd', 'best_usd', 'worst_usd'];
  const rows = Object.keys(VER).flatMap(v => T[v].list.map(d => [VER[v].name, d.k, d.k < FAIR ? 'yes' : 'no', d.side > 0 ? 'long' : 'short', d.ev || 'NE', iso(d.t), d.entry, d.target, d.stop, iso(d.out), d.exit, d.how, d.net, d.best, d.worst]));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([[C, ...rows].map(r => r.join(',')).join('\r\n')], { type: 'text/csv' })); a.download = `${G.csv}_trades_${session()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---- what changed since the last look (nothing rings for what was there when the page opened)
let was = null;
function work(quiet) {
  live(); if (!R.now) return; for (const v of Object.keys(VER)) T[v] = trades(v); N = stand(); const tr = T[ver], cur = { ver, pos: tr.pos ? tr.pos.t : 0, last: tr.list.length ? tr.list[tr.list.length - 1].t : 0, n: tr.list.length, st: N.stage, g: N.g };
  if (was && was.ver === ver && !quiet) { const t = cur.pos || cur.last, d = tr.pos || tr.list[tr.list.length - 1];
    if (t && t > Math.max(was.pos, was.last) && Date.now() - t < 15 * MIN) alarm('signal', d.side); else if (cur.n > was.n && Date.now() - tr.list[cur.n - 1].out < 15 * MIN) alarm('exit', 0, tr.list[cur.n - 1].net); else if (cur.st === 'ready' && !(was.st === 'ready' && was.g === cur.g)) alarm('ready', cur.g); }
  was = cur; paint(); record(); draw(); conn();
}
function conn() { const c = $('conn'), t = R.now ? R.now.t + MIN : 0, old = Date.now() - t, shut = t && G.fut && N && N.stage === 'closed' && !T[ver].pos, fine = t && (shut || old < 4 * MIN); c.className = 'conn ' + (fine ? 'ok' : 'bad'); c.lastElementChild.textContent = !t ? `Loading ${G.mid}` : miss ? 'A saved day has not loaded' : shut ? `Market closed, last price ${dhm(t)}` : fine ? `${G.top[0]} at ${hm(t)}` : `${G.top[0]} not updating since ${hm(t)}`; c.title = `The newest closed minute of ${G.mid}; the ${SYM} price has its own dot in the top bar`; }

document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.seen) seen();
  else if (b.dataset.t) { const d = T[ver].list.find(x => x.t === +b.dataset.t); if (d) show(d.k, d); }
  else if (b.dataset.v) { ver = b.dataset.v; mem.set('ver', ver); was = null; key = ''; focus = null; seen(); work(true); }
  else if (b.id === 'back') show(null);
  else if (b.id === 'snd') { if (soundOn && armed()) { soundOn = false; mem.set('sound', '0'); sndBtn(); } else { soundOn = true; mem.set('sound', '1'); const p = arm(); if (p) p.then(() => play('ready')); } }
  else if (b.dataset.try) { const p = arm() || Promise.resolve(); soundOn = true; p.then(() => { sndBtn(); if (b.dataset.try === 'exit') { play('win'); setTimeout(() => play('loss'), 1300); return; } if (b.dataset.try === 'signal') { trial = true; setTimeout(() => { if (trial) seen(); }, 15000); } alarm(b.dataset.try, N ? N.g : 1); $('card').scrollIntoView({ block: 'center', behavior: 'smooth' }); }); }
  else if (b.dataset.p) { per = b.dataset.p; mem.set('per', per); at = null; record(); }
  else if (b.id === 'prev' || b.id === 'next') { const K = keys(), i = K.indexOf(at) + (b.id === 'next' ? 1 : -1); if (K[i]) { at = K[i]; record(); if (per === 'day') show(at); } }
  else if (b.id === 'csv') csv();
  else if (b.closest('.nclk')) setTimeout(() => { key = ''; paint(); record(); draw(); }, 0);
});
document.addEventListener('pointerdown', () => { if (soundOn && !armed()) arm(); }, { once: true });
{ const a = document.querySelector('.tabs a[aria-current]'), n = a && a.parentElement; if (n && n.scrollWidth > n.clientWidth) n.scrollLeft = a.offsetLeft - n.offsetLeft - 60; }
sndBtn(); if (soundOn) arm(); CH.n = makeChart('chn', px); CH.x = makeChart('chx', idx); pair();
{ let n = 0; for (let d = FIRST; d <= CME.key(Date.now()); d = CME.next(d)) if (R.session(d)) n++; R.need = Math.max(17, n + 13); }   // ten sessions for the usual and the averages' start, before the first one shown
R.on = () => work(); const one = futures().catch(() => { miss = 1; });
one.then(() => R.start()).catch(e => console.error(e)); setInterval(() => futures().then(() => work()).catch(() => {}), 10 * MIN); setInterval(() => { if (miss) futures().then(() => work()).catch(() => {}); }, 20000);
if (window.NsbLive) { let t0 = 0; NsbLive.on((kind, s) => { if (s && s !== SYM || Date.now() - t0 < 400) return; t0 = Date.now(); work(); }); NsbLive.start('Live prices', () => G.want, () => ({ want: G.want })); }
window.ChipsX = { get T() { return T; }, get N() { return N; }, trades, M, show, work };
})();
