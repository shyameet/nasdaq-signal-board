/* Indra Quant Signal Board: MCX Pattern 2 (owner 25/12/2026: "just like pattern 2 page ... a pattern 2 page for mcx products"; "for each signal ...
   simulate the ATM option ... buy the resulting put or call and track it for a 4% profit or 8% loss on a 1 lot").
   The rule runs here, in the browser (mcxp2-calc.js), on the board's saved MCX minutes, with the VPS live stream laid over them for the markets it
   carries (crude oil mini, natural gas mini). The option trades come from the lab each morning (data/mcxp2/mcxp2.json), filled on real option minutes. */
(() => {
'use strict';
const CFG = window.P2CFG || { kind: 'mcx' }, NSE = CFG.kind === 'nse';     // one script, two pages: MCX (crude, natgas) and NSE (Nifty, Reliance, HDFC Bank)
const $ = id => document.getElementById(id), ok = v => typeof v === 'number' && isFinite(v), MIN = 60000, DAY = 864e5, A = (NSE ? 3.75 : 3.5) * 3600000;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const MK = NSE ? { NIFTY: { name: 'Nifty 50', tick: 0.05, dec: 2 }, RELIANCE: { name: 'Reliance', tick: 0.05, dec: 2 }, HDFCBANK: { name: 'HDFC Bank', tick: 0.05, dec: 2 } }
  : { CRUDEOILM: { name: 'Crude oil mini', tick: 0.1, dec: 0 }, NATGASMINI: { name: 'Natural gas mini', tick: 0.1, dec: 1 },
  GOLDM: { name: 'Gold mini', tick: 1, dec: 0 }, SILVERM: { name: 'Silver mini', tick: 1, dec: 0 }, COPPER: { name: 'Copper', tick: 0.05, dec: 2 } };
const ORDER = NSE ? ['NIFTY'] : ['CRUDEOILM', 'NATGASMINI'], STREAM = ORDER.slice(), PATS = NSE ? ['3m'] : ['3m', '2m'];   // owner 25/12: India = Nifty, 3m only   // owner 25/12: "only focus on crude and natgas for now"
const rs = v => (v < 0 ? '−₹' : '+₹') + Math.abs(Math.round(v)).toLocaleString('en-IN');
const px = (s, v) => ok(v) ? v.toLocaleString('en-IN', { minimumFractionDigits: MK[s].dec, maximumFractionDigits: MK[s].dec }) : '–';
const fmt = (t, o) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hourCycle: 'h23', ...o }).format(new Date(t));
const hm = t => fmt(t, { hour: '2-digit', minute: '2-digit' }), dhm = t => fmt(t, { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const istMs = s => Date.parse(s.replace(' ', 'T') + '+05:30');
function sessionEnd(t) {
  if (NSE) return Math.floor((t - A) / DAY) * DAY + A + (6 * 60 + 15) * MIN;     // NSE: 09:15-15:30 IST (flat 15:25, see flatMin)                               // flat 5 minutes before the MCX close: 23:30 IST in US summer time, else 23:55
  const d0 = Math.floor((t - A) / DAY) * DAY + A; const ny = new Date(d0 + 12 * 3600000);
  const jan = new Date(Date.UTC(ny.getUTCFullYear(), 0, 1)), off = d => -new Date(d.toLocaleString('en-US', { timeZone: 'America/New_York' })).getTimezoneOffset();
  const summer = new Date(ny.toLocaleString('en-US', { timeZone: 'America/New_York' })).getTimezoneOffset() !== new Date(jan.toLocaleString('en-US', { timeZone: 'America/New_York' })).getTimezoneOffset();
  return d0 + (summer ? 14 * 60 + 25 : 14 * 60 + 50) * MIN;
}
let F = null, BOOK = null, RES = {}, seenSig = {}, ac = null, soundOn = localStorage.getItem((NSE ? 'nsb.nsep2.' : 'nsb.mcxp2.') + 'sound') !== '0', flash = {};
// ---- sound (made here; a browser rings only after one click on the page)
function arm() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch (e) { /* none */ } sndBtn(); }
function tone(f, at, len, vol) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = f; o.type = 'sine'; g.gain.setValueAtTime(0.0001, at); g.gain.exponentialRampToValueAtTime(vol, at + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, at + len); o.connect(g).connect(ac.destination); o.start(at); o.stop(at + len + 0.05); }
function ring() { if (!soundOn || !ac || ac.state !== 'running') return; const t = ac.currentTime; [0, .35, .7].forEach((d, i) => { tone(880, t + d, .25, .25); tone(1320, t + d + .12, .2, .18); }); }
function sndBtn() { const b = $('snd'); if (!b) return; const live = ac && ac.state === 'running'; b.textContent = !soundOn ? 'Sound off' : live ? 'Sound on' : 'Click to allow sound'; b.classList.toggle('need', soundOn && !live); b.setAttribute('aria-pressed', soundOn && live ? 'true' : 'false'); }
// ---- data
async function getJson(u) { const r = await fetch(u, { cache: 'no-cache' }); if (!r.ok) throw new Error(u + ' ' + r.status); return r.json(); }
async function loadSaved() {
  const DIR = NSE ? 'data/india/1m' : 'data/futures/1m', ix = await getJson(`${DIR}/index.json`), days = (ix.dates || ix).map(String).sort().slice(NSE ? -12 : -9);
  const files = await Promise.all(days.map(d => getJson(`${DIR}/${d}.json`).catch(() => null)));
  const daily = {}; await Promise.all(ORDER.map(async s => { try { const j = await getJson(`data/swing/${s}.json`); daily[s] = (j['1440'] || []).map(r => [r[0] * 1000, r[4]]); } catch (e) { daily[s] = []; } }));
  const rows = {}; ORDER.forEach(s => rows[s] = new Map());
  files.forEach(f => { if (f) ORDER.forEach(s => (f[s] || []).forEach(r => rows[s].set(r[0] * 1000, r))); });
  F = { rows, daily };
}
function series(s) {
  const by = new Map(F.rows[s]);
  if (STREAM.includes(s) && window.NsbLive) NsbLive.bars(s).forEach(b => { if (ok(b.c)) by.set(b.t, [b.t / 1000, b.o, b.h, b.l, b.c]); });
  const a = [...by.entries()].sort((x, y) => x[0] - y[0]);
  // the forming minute is not a closed bar: leave it out of the rule
  const now = Date.now(), m = { t: [], o: [], h: [], l: [], c: [] };
  a.forEach(([t, r]) => { if (t + MIN <= now) { m.t.push(t); m.o.push(r[1]); m.h.push(r[2]); m.l.push(r[3]); m.c.push(r[4]); } });
  return m;
}
function compute() {
  ORDER.forEach(s => {
    const m = series(s); if (m.t.length < (NSE ? 300 : 600)) { RES[s] = null; return; }
    const n = m.t.length - 1, today = Math.floor((m.t[n] - A) / DAY), out = {};
    for (const pt of PATS) {
      const r = MCXP2.compute(m, { pattern: pt, anchor: A, daily: F.daily[s], tgt: 0.0005, stp: 0.005, tick: MK[s].tick, flatMin: NSE ? 5 : 0, noNewMin: 30, sessionEnd });
      const sigs = []; for (let i = 0; i <= n; i++) if (r.sig[i] && Math.floor((m.t[i] - A) / DAY) === today) sigs.push({ t: m.t[i] + MIN, side: r.sig[i], f: m.c[i], pt });
      out[pt] = { st: r.state[n], sigs };
    }
    RES[s] = { m, st: out['3m'].st, P: out, sigs: PATS.flatMap(q => out[q].sigs).sort((a, b) => a.t - b.t), last: m.t[n] + MIN, price: m.c[n], live: STREAM.includes(s) && window.NsbLive && NsbLive.bars(s).length > 0 && Date.now() - (m.t[n] + MIN) < 5 * MIN };
  });
}
// ---- tiles
function optHint(s, side, f) {
  const p = BOOK && BOOK.products[s]; if (!p || !p.has_options || !p.strike_step) return 'no option data for this product';
  const ex = p.series ? (p.series.length > 7 ? p.series.slice(8, 10) + '/' + p.series.slice(5, 7) : p.series) : '';
  const k = Math.round(f / p.strike_step) * p.strike_step;
  return `buy the ATM ${side > 0 ? 'call' : 'put'}: ${s} ${k.toLocaleString('en-IN')} ${side > 0 ? 'CE' : 'PE'}${ex ? ' · expiry ' + ex : ''}, 10 lots, ${NSE ? 'stop −6% of the premium, then a stop 3% under its best price once it is up 6%' : 'out at +3% / −6% of the premium'}`;
}
function stage(s, pt) {
  const R = RES[s]; if (!R) return { cls: 'wait', chip: 'No data', text: 'Not enough saved minutes yet.' };
  if (!pt) { const a = stage(s, '3m'), b = NSE ? a : stage(s, '2m'), rank = c => /signal/.test(c) ? 3 : /ready/.test(c) ? 2 : /trend/.test(c) ? 1 : 0; return rank(b.cls) > rank(a.cls) ? b : a; }
  const X = R.P[pt], st = { ...X.st, f3: X.st.fx, s3: X.st.sx }, tk = MK[s].tick, gap = Math.round(Math.abs(st.f3 - st.s3) / tk), L = pt === '2m' ? '2m 8/21' : '3m 8/47', S = pt === '2m' ? '2m 21/47' : '3m 21/47';
  const need3 = pt === '2m' ? (st.bear ? X.st.s3 < 0 : X.st.s3 > 0) : true;
  const recent = X.sigs.length && R.last - X.sigs[X.sigs.length - 1].t < 15 * MIN ? X.sigs[X.sigs.length - 1] : null;
  if (recent) return { cls: 'signal ' + (recent.side > 0 ? 'long' : 'short'), chip: `${pt} ${recent.side > 0 ? 'LONG' : 'SHORT'} signal`, text: `${hm(recent.t)} IST at ${px(s, recent.f)}: ${optHint(s, recent.side, recent.f)}.` };
  if (st.bear) {
    if (!need3) return { cls: 'trend short', chip: `${pt}: short trend`, text: 'The 3m 21/47 is still blue: no 2m short until it turns yellow.' };
    if (st.s3 > 0 && st.f3 > st.s3) return { cls: 'ready short', chip: `${pt}: ready short`, text: `Every wave is bearish and the ${S} is blue. A short fires when the ${L} closes below it (${gap} ticks away).` };
    if (st.s3 > 0) return { cls: 'trend short', chip: `${pt}: short trend`, text: `The ${L} is already below the blue ${S}: the next short needs it back above first.` };
    return { cls: 'trend short', chip: `${pt}: short trend`, text: `The ${S} is yellow (below 0): no short setup until it turns blue.` };
  }
  if (st.bull) {
    if (!need3) return { cls: 'trend long', chip: `${pt}: long trend`, text: 'The 3m 21/47 is still yellow: no 2m long until it turns blue.' };
    if (st.s3 < 0 && st.f3 < st.s3) return { cls: 'ready long', chip: `${pt}: ready long`, text: `Every wave is bullish and the ${S} is yellow. A long fires when the ${L} closes above it (${gap} ticks away).` };
    if (st.s3 < 0) return { cls: 'trend long', chip: `${pt}: long trend`, text: `The ${L} is already above the yellow ${S}: the next long needs it back below first.` };
    return { cls: 'trend long', chip: `${pt}: long trend`, text: `The ${S} is blue (above 0): no long setup until it turns yellow.` };
  }
  return { cls: 'wait', chip: `${pt}: no trend`, text: 'The 3h, 1D, 7m and 9m waves do not all agree.' };
}
const dot = (lbl, v) => `<span class="w ${ok(v) ? (v > 0 ? 'pos' : 'neg') : ''}" title="${lbl} ${ok(v) ? (v > 0 ? 'above 0' : 'below 0') : 'n/a'}">${lbl}</span>`;
function tiles() {
  $('grid').innerHTML = ORDER.map(s => {
    const R = RES[s], g = stage(s), st = R && R.st, fl = flash[s] ? ' flash' : '';
    const age = R ? (R.live ? 'live' : `saved minutes to ${dhm(R.last)}`) : '';
    return `<article class="t ${g.cls}${fl}" data-s="${s}"><div class="t1"><b>${esc(MK[s].name)}</b><span>${s}</span><span class="nop">${esc(age)}</span></div>
      <div class="t2"><span class="num big">${R ? px(s, R.price) : '–'}</span></div>
      ${R ? PATS.map(pt => { const q = stage(s, pt); return `<div class="pp ${q.cls}"><span class="chip">${esc(q.chip)}</span><p class="t3">${esc(q.text)}</p></div>`; }).join('') : `<p class="t3">${esc(g.text)}</p>`}
      <div class="ws">${st ? dot('3h', st.u3h) + dot('1D', st.d1) + dot('7m', st.y7) + dot('9m', st.y9) + dot('3m 21/47', st.s3) : ''}</div>
      ${R && R.sigs.length ? `<div class="sg">${Date.now() - R.last < 20 * MIN ? 'Today' : 'Last session'}: ${R.sigs.map(x => `${hm(x.t)} ${x.pt} ${x.side > 0 ? 'long' : 'short'}`).join(' · ')}</div>` : ''}
      ${flash[s] ? `<button type="button" class="btn seen" data-seen="${s}">Seen</button>` : ''}</article>`;
  }).join('');
}
function checkAlarms() {
  ORDER.forEach(s => { const R = RES[s]; if (!R || !R.live || !R.sigs.length) return; const k = R.sigs[R.sigs.length - 1].t;
    if (seenSig[s] === undefined) { seenSig[s] = k; return; } if (k > seenSig[s]) { seenSig[s] = k; flash[s] = true; ring(); } });
}
// ---- the option record
let per = localStorage.getItem((NSE ? 'nsb.nsep2.' : 'nsb.mcxp2.') + 'per') || 'week', off = 0, pat = NSE ? 'all' : (localStorage.getItem('nsb.mcxp2.pat') || 'all');
function trades() {
  if (!BOOK) return [];
  return ORDER.flatMap(s => (BOOK.products[s] && BOOK.products[s].trades || []).map(t => ({ ...t, s }))).filter(t => t.status === 'closed' && (pat === 'all' || t.pattern === pat)).sort((a, b) => a.t < b.t ? 1 : -1);
}
function bounds() {
  const now = Date.now(); if (per === 'all') return [0, Infinity, 'All trades'];
  const d = new Date(fmt(now, { year: 'numeric', month: '2-digit', day: '2-digit' }).split('/').reverse().join('-') + 'T00:00:00+05:30').getTime();
  if (per === 'day') { const a = d - off * DAY; return [a, a + DAY, fmt(a, { weekday: 'short', day: '2-digit', month: '2-digit', year: 'numeric' })]; }
  const wd = (new Date(d + 5.5 * 3600000).getUTCDay() + 6) % 7, a = d - wd * DAY - off * 7 * DAY; return [a, a + 7 * DAY, 'Week of ' + fmt(a, { day: '2-digit', month: '2-digit', year: 'numeric' })];
}
function record() {
  const [a, b, lbl] = bounds(), T = trades().filter(t => { const x = istMs(t.t); return x >= a && x < b; });
  $('when').textContent = lbl; document.querySelectorAll('#per button').forEach(x => x.setAttribute('aria-pressed', x.dataset.p === per ? 'true' : 'false'));
  $('nav').hidden = per === 'all';
  const by = {}; T.forEach(t => { (by[t.s] = by[t.s] || []).push(t); });
  const card = (lbl, X) => { const w = X.filter(t => t.rs > 0).length, sum = X.reduce((q, t) => q + t.rs, 0); return `<div class="sc"><b>${esc(lbl)}</b><span class="num ${sum >= 0 ? 'up' : 'down'}">${X.length ? rs(sum) : '–'}</span><span class="mut">${X.length} trades · ${w} won</span></div>`; };
  $('sum').innerHTML = (ORDER.length > 1 ? card('All products', T) : '') + ORDER.filter(s => by[s]).map(s => card(MK[s].name, by[s])).join('');
  document.querySelectorAll('#pat button').forEach(x => x.setAttribute('aria-pressed', x.dataset.q === pat ? 'true' : 'false'));
  const avg = (X, k) => X.length ? X.reduce((q, t) => q + (t[k] || 0), 0) / X.length : 0;
  $('stats').innerHTML = T.length ? `Average per trade: MFE <b class="up">+${avg(T, 'mfe_pct').toFixed(1)}%</b> (₹${Math.round(avg(T, 'mfe_rs'))}) · MAE <b class="down">−${avg(T, 'mae_pct').toFixed(1)}%</b> (₹${Math.round(avg(T, 'mae_rs'))}) · held ${Math.round(avg(T, 'mins'))} min` : '';
  $('rows').innerHTML = T.length ? T.map(t => `<div class="r ${t.rs >= 0 ? 'win' : 'loss'}${NSE ? ' pick' : ''}${CHSEL && CHSEL.t === t.t ? ' on' : ''}" data-t="${esc(t.t)}" data-s="${t.s}"><span class="num">${dhm(istMs(t.t))}</span><b>${esc(MK[t.s].name)} <i class="pt">${esc(t.pattern || '3m')}</i></b><span class="${t.side === 'long' ? 'up' : 'down'}">${t.side}</span><span>${esc(t.option)}${t.strike_note && t.strike_note !== 'ATM' ? ' <i class="mut">(next strike)</i>' : ''}</span><span class="num">${t.entry} → ${t.exit}</span><span class="mut">${esc(t.why)} · ${hm(istMs(t.out))} · ${t.mins != null ? t.mins + ' min' : ''}</span><span class="num xm"><span class="up">+${(t.mfe_pct ?? 0).toFixed(1)}%</span> <span class="down">−${(t.mae_pct ?? 0).toFixed(1)}%</span></span><span class="num ${t.rs >= 0 ? 'up' : 'down'}">${rs(t.rs)}</span></div>`).join('') : '<p class="mut">No option trades in this period.</p>';
}
function csv() {
  const T = trades(), head = 'time_ist,product,side,future,future_price,option,entry,target,stop,exit_time_ist,exit,exit_reason,costs_rs,net_rs';
  const L = T.map(t => [t.t, t.pattern || '3m', t.s, t.side, t.future, t.fpx, t.option, t.entry, t.target, t.stop, t.out, t.exit, t.why, t.mins, t.mfe_pct, t.mae_pct, t.mfe_rs, t.mae_rs, t.cost, t.rs].join(','));
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([head + '\n' + L.join('\n')], { type: 'text/csv' })); a.download = NSE ? 'nse_pattern2_option_trades.csv' : 'mcx_pattern2_option_trades.csv'; a.click();
}
// ---- charts (India page, owner 25/12: "have the charts just like u have for pattern 2 and also include the relevant options chart ... with the bracket info
// along side the nifty 50 chart"): the Nifty 1m chart with the rule's waves and marks for the chosen trade's day, and that trade's option with its bracket
let CHSEL = null, CHN = null, CHO = null; const DAYS = new Map(), IST = 19800;
const sec = ms => Math.floor(ms / 1000) + IST;
function lwOpts(h, axis) {
  return { autoSize: true, layout: { background: { type: 'solid', color: 'transparent' }, textColor: '#8d99ab', fontSize: 11, attributionLogo: false },
    grid: { vertLines: { color: 'rgba(255,255,255,.04)' }, horzLines: { color: 'rgba(255,255,255,.05)' } }, crosshair: { mode: 0 },
    rightPriceScale: { borderVisible: false, minimumWidth: 78 }, timeScale: { visible: axis, timeVisible: true, secondsVisible: false, borderVisible: false, rightOffset: 4 },
    handleScale: { axisPressedMouseMove: { time: true, price: false } } };
}
function niftyCharts() {
  if (CHN) return CHN; const LW = window.LightweightCharts, ids = ['cN-main', 'cN-w1', 'cN-w2', 'cN-w3'], C = ids.map((id, i) => LW.createChart($(id), lwOpts(0, i === 3)));
  const line = (c, w) => c.addLineSeries({ lineWidth: w || 2, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false });
  CHN = { C, candles: C[0].addCandlestickSeries({ upColor: '#3FBF7F', downColor: '#E8604C', borderVisible: false, wickUpColor: '#3FBF7F', wickDownColor: '#E8604C', priceLineVisible: false }),
    h3: line(C[1]), d1: line(C[1], 3), y7: line(C[2]), y9: line(C[2], 3), f3: line(C[3]), s3: line(C[3], 3) };
  [C[1], C[2], C[3]].forEach(c => c.addLineSeries({ color: 'rgba(255,255,255,.25)', lineWidth: 1, lineStyle: 2, priceLineVisible: false, lastValueVisible: false }).setData([]));
  let busy = false; C.forEach(a => a.timeScale().subscribeVisibleLogicalRangeChange(r => { if (busy || !r) return; busy = true; C.forEach(b => { if (b !== a) b.timeScale().setVisibleLogicalRange(r); }); busy = false; }));
  return CHN;
}
let DAYJ = null;
async function drawNifty(s, day, tr) {
  if (!DAYJ) DAYJ = getJson('data/nsep2/days.json'); const J = await DAYJ, R = J.days[day];
  if (!R) { $('chnote').textContent = 'No Nifty minutes saved for this day.'; $('cN').hidden = true; return; }
  $('cN').hidden = false; $('chnote').textContent = '';
  const X = niftyCharts(), P = (r, k, up, dn) => (r[k] === null ? { time: r[0] + IST } : { time: r[0] + IST, value: r[k], color: r[k] > 0 ? up : dn });
  X.candles.setData(R.map(r => ({ time: r[0] + IST, open: r[1], high: r[2], low: r[3], close: r[4] })));
  X.h3.setData(R.map(r => P(r, 5, '#ffffff', '#9c27b0'))); X.d1.setData(R.map(r => P(r, 6, '#ffffff', '#9c27b0')));
  X.y7.setData(R.map(r => P(r, 7, '#2962ff', '#ffeb3b'))); X.y9.setData(R.map(r => P(r, 8, '#2962ff', '#ffeb3b')));
  X.f3.setData(R.map(r => P(r, 9, '#b8b8b8', '#9c27b0'))); X.s3.setData(R.map(r => P(r, 10, '#2962ff', '#ffeb3b')));
  const T = (BOOK && BOOK.products[s] ? BOOK.products[s].trades : []).filter(x => x.status === 'closed' && x.t.slice(0, 10) === day), mk = [];
  R.forEach(r => { if (r[11]) mk.push({ time: r[0] + IST, position: r[11] > 0 ? 'belowBar' : 'aboveBar', shape: r[11] > 0 ? 'arrowUp' : 'arrowDown', color: '#D4A437', text: r[11] > 0 ? 'P2 long' : 'P2 short' }); });
  T.forEach(x => { const on = tr && x.t === tr.t; mk.push({ time: sec(istMs(x.out) - MIN), position: 'inBar', shape: 'circle', color: x.rs >= 0 ? '#3FBF7F' : '#E8604C', text: (on ? '▶ ' : '') + 'out ' + rs(x.rs) }); });
  mk.sort((p, q) => p.time - q.time); X.candles.setMarkers(mk);
  X.C.forEach(c => c.timeScale().fitContent());
  $('chday').textContent = `${day.split('-').reverse().join('/')} · ${T.length} option trade${T.length === 1 ? '' : 's'} that day · gold arrows = the rule's signals (a signal while a trade is open is not taken)`;
}
function drawOption(tr) {
  const LW = window.LightweightCharts;
  if (!CHO) { const c = LW.createChart($('cO'), lwOpts(0, true)); CHO = { c, k: c.addCandlestickSeries({ upColor: '#3FBF7F', downColor: '#E8604C', borderVisible: false, wickUpColor: '#3FBF7F', wickDownColor: '#E8604C', priceLineVisible: false }),
    stop: c.addLineSeries({ lineWidth: 2, lineType: 1, priceLineVisible: false, lastValueVisible: false, crosshairMarkerVisible: false }), lines: [] }; }
  CHO.lines.forEach(l => CHO.k.removePriceLine(l)); CHO.lines = [];
  const B = (tr.ob || []).map(r => ({ time: r[0] + IST, open: r[1], high: r[2], low: r[3], close: r[4] })), t0 = sec(istMs(tr.t) - MIN), t1 = sec(istMs(tr.out) - MIN);
  CHO.k.setData(B);
  const pl = (price, color, title, style) => CHO.lines.push(CHO.k.createPriceLine({ price, color, lineWidth: 1, lineStyle: style, axisLabelVisible: true, title }));
  pl(tr.entry, '#E8E6E1', 'entry', 0); pl(tr.stop, '#E8604C', 'stop −6%', 2); if (tr.act) pl(tr.act, '#A5A29B', 'trail starts +6%', 1); pl(tr.exit, tr.rs >= 0 ? '#3FBF7F' : '#E8604C', 'exit', 0);
  // the stop as it stood each minute: −6% until the option is up 6%, then 3% under its best price (moves from the minute after the new best)
  let stp = tr.stop, peak = tr.entry, S = [];
  B.forEach(b => { if (b.time <= t0 || b.time > t1) return; S.push({ time: b.time, value: +stp.toFixed(2), color: stp > tr.stop ? '#D4A437' : '#E8604C' }); peak = Math.max(peak, b.high); if (tr.act && peak >= tr.act) stp = Math.max(stp, tr.entry * (1 + peak / tr.entry - 1 - (tr.trail || 0.03))); });
  CHO.stop.setData(S);
  CHO.k.setMarkers([{ time: t0, position: 'belowBar', shape: 'arrowUp', color: '#E8E6E1', text: `in ${tr.entry}` }, { time: t1, position: 'aboveBar', shape: 'arrowDown', color: tr.rs >= 0 ? '#3FBF7F' : '#E8604C', text: `out ${tr.exit}` }]);
  CHO.c.timeScale().fitContent();
  const best = Math.max(tr.entry, ...(tr.ob || []).filter(r => r[0] + IST > t0 && r[0] + IST <= t1).map(r => r[2]));
  $('otitle').textContent = `${tr.option.replace(/ (\d{4})-(\d\d)-(\d\d)$/, ' · expiry $3/$2')} · ${tr.side === 'long' ? 'bought on a long signal' : 'bought on a short signal'} · ${dhm(istMs(tr.t))}`;
  $('binfo').innerHTML = [['Entry', `₹${tr.entry} at ${hm(istMs(tr.t))}`], ['Stop −6%', `₹${tr.stop}`], ['Trailing starts', tr.act ? `₹${tr.act} (+6%), then 3% under the best price` : '–'],
    ['Best price', `₹${best.toFixed(2)} (+${((best / tr.entry - 1) * 100).toFixed(1)}%)`], ['Exit', `₹${tr.exit} at ${hm(istMs(tr.out))} · ${esc(tr.why)}`], ['Held', `${tr.mins} min`],
    ['MFE / MAE', `<span class="up">+${tr.mfe_pct}%</span> / <span class="down">−${tr.mae_pct}%</span>`], ['Net (10 lots, after costs)', `<b class="${tr.rs >= 0 ? 'up' : 'down'}">${rs(tr.rs)}</b>`]]
    .map(([k, v]) => `<div><span class="mut">${k}</span><span class="num">${v}</span></div>`).join('');
}
async function showTrade(s, t) {
  const tr = (BOOK.products[s].trades || []).find(x => x.t === t); if (!tr) return; CHSEL = tr;
  document.querySelectorAll('#rows [data-t]').forEach(r => r.classList.toggle('on', r.dataset.t === t));
  drawOption(tr); try { await drawNifty(s, tr.t.slice(0, 10), tr); } catch (e) { $('chnote').textContent = 'The Nifty chart could not load.'; }
}
// ---- start
async function go() {
  $('snd').onclick = () => { if (!ac || ac.state !== 'running') { arm(); } else { soundOn = !soundOn; localStorage.setItem((NSE ? 'nsb.nsep2.' : 'nsb.mcxp2.') + 'sound', soundOn ? '1' : '0'); sndBtn(); } };
  document.addEventListener('click', () => { if (soundOn && (!ac || ac.state !== 'running')) arm(); }, { once: true });
  $('grid').addEventListener('click', e => { const b = e.target.closest('[data-seen]'); if (b) { delete flash[b.dataset.seen]; tiles(); } });
  document.querySelectorAll('#per button').forEach(b => b.onclick = () => { per = b.dataset.p; off = 0; localStorage.setItem((NSE ? 'nsb.nsep2.' : 'nsb.mcxp2.') + 'per', per); record(); });
  document.querySelectorAll('#pat button').forEach(b => b.onclick = () => { pat = b.dataset.q; localStorage.setItem((NSE ? 'nsb.nsep2.' : 'nsb.mcxp2.') + 'pat', pat); record(); });
  $('prev').onclick = () => { off++; record(); }; $('next').onclick = () => { off = Math.max(0, off - 1); record(); }; $('csv').onclick = csv; sndBtn();
  try { BOOK = await getJson(NSE ? 'data/nsep2/nsep2.json' : 'data/mcxp2/mcxp2.json'); $('foot').textContent = `${NSE ? 'Option fills from real Nifty option minutes (ATM of the nearest weekly series, 10 lots of 65; stop −6% of the premium, then a stop 3% under its best price once it is up 6%, no fixed target; out by 15:25 IST; 0.15% spread a side; Dhan, STT and exchange charges). Record from January 2026: the lab\'s Nifty option minutes to 14/10, the board\'s after.' : 'Option fills from real MCX option minutes (ATM of the day\'s series, 10 lots, +3% / −6% of the premium or the session end; 0.15% spread a side; Dhan and exchange charges).'} Updated each morning: today's signals join the record tomorrow. ${NSE ? '' : 'The tiles read the front-month future; in an expiry week the day\'s options can be written on the next month, so a tile and the record can differ by a signal there.'} Built ${BOOK.built}.`; record(); } catch (e) { $('rows').textContent = 'The option record did not load.'; }
  await loadSaved(); compute(); tiles();
  if (NSE && window.LightweightCharts) { $('rows').addEventListener('click', e => { const r = e.target.closest('[data-t]'); if (r) showTrade(r.dataset.s, r.dataset.t); }); const L = trades()[0]; if (L) showTrade(L.s, L.t); }
  const nb = ORDER.filter(s => RES[s] && /ready|signal/.test(stage(s).cls)).length;
  $('hl').textContent = nb ? `${nb} market${nb > 1 ? 's' : ''} close to a signal` : (NSE ? 'No NSE market close to a signal' : 'No MCX market close to a signal');
  if (window.NsbLive) NsbLive.start('Live prices', () => STREAM, () => ({ want: STREAM }));
  setInterval(() => { compute(); checkAlarms(); tiles(); const n = ORDER.filter(s => RES[s] && /ready|signal/.test(stage(s).cls)).length; $('hl').textContent = n ? `${n} market${n > 1 ? 's' : ''} close to a signal` : (NSE ? 'No NSE market close to a signal' : 'No MCX market close to a signal'); }, 5000);
  setInterval(async () => { try { await loadSaved(); } catch (e) { /* next time */ } }, 15 * MIN);
}
go();
})();
