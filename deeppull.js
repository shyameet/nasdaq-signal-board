/* Indra Quant Signal Board: the MACD deep pullback page (owner 29/12/2026: "similar to the pattern 2 page ... MNQ, MCL and NG, and also MGC and MYM ...
   start with today and mark out every trade"). Rule from his document "MTF MACD Deep Pullback - NQ NG CL", MACD 12/26/9.
   The rule runs in the watcher; this page shows it. On the watcher's own machine it reads data/macd/ live. On the site it reads the watcher's files
   (branch macd-live) and carries the rule on with the board's own live prices (live.js) until the next status. */
(() => {
'use strict';
const $ = id => document.getElementById(id), ok = v => typeof v === 'number' && isFinite(v);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
// target ticks = the first of every target tracked (TPS); name, tick, $ per point of the size, size, target ticks, stop ticks, decimals, fee, what the bracket is in words
const MK = { MNQ: ['Micro Nasdaq', 0.25, 20, '10 MNQ', 48, 398, 2, 22], MCL: ['Micro crude oil', 0.01, 2000, '20 MCL', 120, 100, 2, 34.4], NG: ['Natural gas', 0.001, 20000, '2 NG', 12, 100, 3, 8.44], MGC: ['Micro gold', 0.1, 100, '10 MGC', 24, 199, 1, 22], MYM: ['Micro Dow', 1, 5, '10 MYM', 48, 398, 0, 22] };
const DOC = {
  MNQ: 'Strategy document: 10 MNQ, 16 of 16 deep trades won, <b>+$3,840</b>. Tested about two weeks, no fees.',
  MCL: { 120: 'Strategy document, on 2 CL: 7 of 10 won, <b>+$10,800</b>, largest drawdown $2,760.', 12: 'Strategy document, on 2 CL: 26 of 29 won, <b>+$240</b>.', 14: 'Strategy document, on 2 CL: 25 of 28 won, <b>+$1,000</b>.' },
  NG: { 12: 'Strategy document, on 2 NG: 21 of 22 won, <b>+$3,040</b>, largest drawdown $2,160.', 14: 'Strategy document, on 2 NG: 19 of 21 won, <b>+$1,320</b>.' },
  MGC: 'Gold is not in the strategy document. The target and stop are the Nasdaq card’s dollars.', MYM: 'The Dow is not in the strategy document. The target and stop are the Nasdaq card’s dollars.' };
const TPS = { MCL: [120, 12, 14], NG: [12, 14] };
const ORDER = Object.keys(MK), dec = s => MK[s][6], STREAM = ORDER;
const px = (s, v) => ok(v) ? v.toLocaleString('en-US', { minimumFractionDigits: dec(s), maximumFractionDigits: dec(s) }) : '–';
const usd = v => (v < 0 ? '−$' : '+$') + Math.abs(Math.round(v)).toLocaleString('en-US');
const LOCAL = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && !/[?&]site\b/.test(location.search);
const mem = { get(k, d) { try { return localStorage.getItem('nsb.dp.' + k) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('nsb.dp.' + k, v); } catch (e) { /* not kept */ } } };
// the target a card shows: each one is its own book of trades, kept side by side by the watcher
const tpOf = s => { const a = TPS[s]; if (!a) return MK[s][4]; const v = +mem.get('tp.' + s, a[0]); return a.includes(v) ? v : a[0]; };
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
function title() { const f = Object.entries(flash).find(([, x]) => x.kind === 'signal'); document.title = f && (tick & 1) ? `● ${f[0]} ${f[1].side < 0 ? 'SHORT' : 'LONG'}` : 'MACD Pullback · Indra Quant Signal Board'; }
setInterval(() => { tick++; for (const [s, f] of Object.entries(flash)) if (Date.now() > f.until) delete flash[s]; title(); }, 1000);

// ---- the cards
let S = null, T = null, was = null, lastOk = 0, nearest = mem.get('near', '0') === '1';
const RANK = { signal: 0, trade: 1, crossing: 2, ready: 3, trend: 4, used: 5, wait: 6, closed: 7 };
const NAME = { signal: 'Signal', trade: 'In a trade', crossing: 'Crossing now', ready: 'Ready', trend: 'Trend on', used: 'Trade taken', wait: 'No trend', closed: 'Closed' };
const stageOf = (s, v) => flash[s] && flash[s].kind === 'signal' ? 'signal' : v.stage;
const lineAt = (s, v) => { const k = MK[s][1]; return (v.side > 0 ? Math.floor(v.trigger / k + 1e-6) + 1 : Math.ceil(v.trigger / k - 1e-6) - 1) * k; };
const list = a => a.join(', ').replace(/, ([^,]*)$/, ' and $1');
function say(s, v, st) {
  const no = !ok(v.price), up = v.side > 0;
  if (v.pos && (st === 'trade' || st === 'signal')) {
    const p = v.pos, g = (v.price - p.entry) * p.side * MK[s][2], a = Math.abs(p.stop - p.entry), b = Math.abs(p.target - p.entry), q = Math.max(0, Math.min(1, ((v.price - p.stop) * p.side) / (a + b)));
    return `<div><div class="bar"><u style="left:${(a / (a + b) * 100).toFixed(1)}%"></u>${no ? '' : `<i style="left:${(q * 100).toFixed(1)}%"></i>`}</div><div class="ends num"><span>Stop ${px(s, p.stop)}</span>${no ? '' : `<span class="${g < 0 ? 'down' : 'up'}">${usd(g)}</span>`}<span>Target ${px(s, p.target)}</span></div><p class="say" style="min-height:0;margin-top:5px">In at <b class="num">${px(s, p.entry)}</b>, ${dhm(p.t)}</p></div>`;
  }
  if (st === 'signal' && !(trial && trial.s === s)) { const d = T && T.trades.filter(x => x.sym === s && Math.abs(x.t - (flash[s] || {}).t) < 90).pop(); return d ? `<p class="say">In at <b class="num">${px(s, d.entry)}</b>, ${dhm(d.t)}. Closed: <b class="num">${usd(d.net)}</b>.</p>` : '<p class="say">Signalled, and already closed.</p>'; }
  const cl = st === 'closed' ? ` New entries from ${ok(v.opens) ? dhm(v.opens) : 'the next open'}.` : '';
  if (!v.al) { const m = Object.entries(v.checks).filter(([, y]) => !y).map(([k]) => k + 'm'); return `<p class="say">No trend: the <b>${list(m)}</b> MACD${m.length > 1 ? 's do' : ' does'} not point ${up ? 'up' : 'down'} yet.${cl}</p>`; }
  if (v.done) return `<p class="say">This ${up ? 'up' : 'down'} trend has had its one trade. It needs a new trend.${cl}</p>`;
  if (!v.saw) return `<p class="say">Trend is ${up ? 'up' : 'down'}. Waiting for the 1m MACD to pull back ${up ? 'below' : 'above'} zero.${cl}</p>`;
  const at = lineAt(s, v), far = Math.abs(at - v.price);
  if (st === 'crossing') return `<p class="say"><b>Signals if this 1-minute candle closes here.</b> It must stay at <span class="num">${px(s, at)}</span> or ${up ? 'higher' : 'lower'}.</p>`;
  return `<p class="say">Pulled back. Needs a 1-minute close at <b class="num">${px(s, at)}</b> or ${up ? 'higher' : 'lower'}${no ? '' : `, <span class="num">${px(s, far)}</span> away`}.${cl}</p>`;
}
const ptsWord = (s, n) => (n * MK[s][1]).toFixed(dec(s)).replace(/\.0+$/, '');
function head(s, v) {
  const st = stageOf(s, v), f = flash[s], sd = f && f.kind === 'signal' ? f.side : v.pos ? v.pos.side : v.side, m1 = v.tf['1'], z = ok(v.m1) ? v.m1 : m1[0] - m1[1];
  const pip = (n, y, up) => `<span class="pip${y ? ' y' : ''}" style="--c:var(--${up ? 'up' : 'down'})" title="${n}: ${y ? 'agrees' : 'does not agree yet'}"><i></i>${n}</span>`;
  const pips = Object.entries(v.checks).map(([k, y]) => pip(k + 'm', y, y ? v.side > 0 : v.tf[k][0] - v.tf[k][1] > 0)).join('') + pip('1m', !!v.saw && !!v.al, z > 0);
  return [`t ${st} ${sd > 0 ? 'long' : 'short'}${f ? ' f-' + f.kind : ''}`, `<div class="t1"><b>${s}</b><span>${MK[s][0]}</span>${ok(v.price) ? `<span class="num">${px(s, v.price)}</span>` : '<span class="nop">no live price</span>'}</div>`,
    `<div class="t2"><span class="chip">${trial && trial.s === s ? 'Test' : NAME[st]}</span>${v.al || v.pos || (f && f.kind === 'signal') ? `<span class="dir">${sd > 0 ? 'Long' : 'Short'}</span>` : ''}${f && f.kind === 'signal' ? `<button type="button" class="seen" data-seen="${s}">Seen</button>` : `<span class="pips">${pips}</span>`}</div>`, say(s, v, st)];
}
function foot(s) {
  const m = MK[s], n = tpOf(s), tp = n * m[1] * m[2], sl = m[5] * m[1] * m[2], need = (sl + m[7]) / (tp + sl) * 100, L = T ? T.trades.filter(d => d.sym === s) : [], q = sum(L);
  const pick = TPS[s] ? `<span class="seg tp" role="group" aria-label="Target">${TPS[s].map(x => `<button type="button" data-tp="${s}|${x}" aria-pressed="${x === n}">${x >= 100 ? ptsWord(s, x) + ' points' : x + ' ticks'}</button>`).join('')}</span>` : '';
  return [`${pick}<b>${m[3]}</b><span>Target <b class="num">${ptsWord(s, n)}</b> (+$${Math.round(tp).toLocaleString('en-US')})</span><span>Stop <b class="num">${ptsWord(s, m[5])}</b> (−$${Math.round(sl).toLocaleString('en-US')})</span><span>Breaks even at ${need.toFixed(0)}% wins</span>`,
    `<p>This page since ${short(T && T.trades.length ? T.trades[0].session : '2026-12-28')}: ${q.n ? `${q.won} of ${q.n} won, <b class="${q.net < 0 ? 'down' : 'up'}">${usd(q.net)}</b> after fees.` : 'no closed trades yet.'}</p><p>${typeof DOC[s] === "string" ? DOC[s] : DOC[s][n]}</p>`];
}
function headline(L) {
  const by = k => L.filter(([, v]) => v.stage === k), nm = a => list(a.map(([s, v]) => `${s} ${(v.pos ? v.pos.side : v.side) > 0 ? 'long' : 'short'}`)), sg = L.filter(([s]) => flash[s] && flash[s].kind === 'signal' && !(trial && trial.s === s)), tr = by('trade'), cr = by('crossing'), rd = by('ready'), on = by('trend');
  const h = sg.length ? `Signal: ${sg.map(([s]) => `${s} ${flash[s].side > 0 ? 'long' : 'short'}`).join(', ')}` : cr.length ? `${nm(cr)} ${cr.length > 1 ? 'are' : 'is'} crossing now` : rd.length ? `${nm(rd)} ${rd.length > 1 ? 'are' : 'is'} ready to signal` : tr.length ? `In a trade: ${nm(tr)}` : by('closed').length > 3 ? `Closed for entries until ${dhm(Math.min(...L.map(([, v]) => v.opens).filter(ok)))} ${zone()}` : 'Nothing is ready yet';
  const u = []; if ((cr.length || rd.length || sg.length) && tr.length) u.push(`In a trade: ${nm(tr)}`); if (on.length) u.push(`Trend on, waiting for a pullback: ${nm(on)}`); return [h, u.join('. ')];
}
const set = (el, h) => { if (el._h !== h) { el.innerHTML = h; el._h = h; } };
function paint() {
  if (!S || !S.mk) return; let L = ORDER.filter(s => S.mk[s]).map(s => [s, S.mk[s]]); const [h, sub] = headline(L);
  if (nearest) L = L.map((x, i) => [x, i]).sort((a, b) => RANK[stageOf(...a[0])] - RANK[stageOf(...b[0])] || a[1] - b[1]).map(x => x[0]);
  set($('hl'), esc(h)); set($('hl2'), esc(sub)); const g = $('grid');
  L.forEach(([s, v], i) => { let el = g.querySelector(`[data-s="${s}"]`);
    if (!el) { el = document.createElement('article'); el.dataset.s = s; el.innerHTML = '<div class="a"></div><div class="b2"></div><div class="c"></div><div class="br"></div><div class="cht"><div></div><span class="key">1m MACD</span></div><div class="doc"></div>'; g.append(el); makeChart(s, el.querySelector('.cht > div')); }
    const [c, a, b, w] = head(s, v), [br, doc] = foot(s); if (el.className !== c) el.className = c; const q = el.children; set(q[0], a); set(q[1], b); set(q[2], w); set(q[3], br); set(q[5], doc);
    if (g.children[i] !== el) g.insertBefore(el, g.children[i] || null); });
}

// ---- the charts: the session's 1-minute candles, the trend behind them, every trade, and the 1m MACD below
const CH = {}, DAY = {}; let view = null;            // view = a past session a trade row opened, null = the running one
const CS = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
function makeChart(s, el) {
  const c = LightweightCharts.createChart(el, { autoSize: true, layout: { background: { color: 'transparent' }, textColor: '#8d99ab', fontFamily: 'IBM Plex Sans, Segoe UI, sans-serif', fontSize: 11, attributionLogo: false }, grid: { vertLines: { color: '#18202b' }, horzLines: { color: '#18202b' } }, rightPriceScale: { borderColor: '#1c2430', scaleMargins: { top: .08, bottom: .34 } },
    timeScale: { borderColor: '#1c2430', timeVisible: true, secondsVisible: false, rightOffset: 4, minBarSpacing: .2, tickMarkFormatter: t => hm(t) }, localization: { timeFormatter: t => dhm(t), priceFormatter: undefined }, crosshair: { mode: 0 }, handleScroll: { vertTouchDrag: false } });
  const pf = { type: 'custom', minMove: MK[s][1], formatter: v => px(s, v) }, q = { lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false };
  const tr = c.addHistogramSeries({ ...q, priceScaleId: 'tr', priceFormat: { type: 'custom', formatter: () => '' } }); c.priceScale('tr').applyOptions({ scaleMargins: { top: 0, bottom: .3 }, visible: false });
  const k = c.addCandlestickSeries({ upColor: '#2bb68a', downColor: '#f0555f', wickUpColor: '#2bb68a', wickDownColor: '#f0555f', borderVisible: false, priceFormat: pf });
  const m = c.addLineSeries({ ...q, lineWidth: 2, priceScaleId: 'm', priceFormat: { type: 'custom', formatter: v => v.toFixed(1) } }); c.priceScale('m').applyOptions({ scaleMargins: { top: .74, bottom: .02 }, visible: false }); m.createPriceLine({ price: 0, color: '#66748a', lineWidth: 1, lineStyle: 2, axisLabelVisible: false });
  CH[s] = { c, k, m, tr, seg: [], key: '', last: 0, fit: null };
}
const point = (tk, start, r) => { const t = start + r[0] * 60; return [{ time: t, open: r[1] * tk, high: r[2] * tk, low: r[3] * tk, close: r[4] * tk }, { time: t, value: r[5], color: r[5] > 0 ? '#2bb68a' : '#f0555f' }, { time: t, value: r[6] ? 1 : 0, color: r[6] > 0 ? 'rgba(43,182,138,.13)' : r[6] < 0 ? 'rgba(240,85,95,.13)' : 'transparent' }]; };
function draw(s, focus) {
  const h = CH[s]; if (!h || !S) return; const d = view || S.session, D = DAY[d]; if (!D || !D.mk[s]) { if (h.fit !== d) { h.k.setData([]); h.m.setData([]); h.tr.setData([]); } return; }
  const X = D.mk[s], sel = tpOf(s), tk = MK[s][1], v = S.mk[s], pos = !view && v && v.pos && v.pos.t >= D.start ? v.pos : null, L = (T ? T.trades : []).filter(x => x.sym === s && x.session === d), ex = !view && v && v.tail ? v.tail : [], n = X.r.length, key = [d, sel, n, n && X.r[n - 1][0], L.length, pos && pos.t, ex.length, zone()].join();
  if (h.key !== key) {
    h.key = key; const P = X.r.map(r => point(tk, D.start, r)); let last = n ? X.r[n - 1][0] : -1; for (const r of ex) if (r[0] > last) { P.push(point(tk, D.start, r)); last = r[0]; }
    h.k.setData(P.map(p => p[0])); h.m.setData(P.map(p => p[1])); h.tr.setData(P.map(p => p[2])); h.last = P.length ? P[P.length - 1][0].time : 0;
    const M = []; const bar = t => { const e = Math.floor(t / 60) * 60; return e; };        // entries sit on the candle that signalled (closed at t), exits on the candle that reached the price
    for (const x of L) { M.push({ time: bar(x.t) - 60, position: x.side > 0 ? 'belowBar' : 'aboveBar', shape: x.side > 0 ? 'arrowUp' : 'arrowDown', color: x.side > 0 ? '#2bb68a' : '#f0555f', text: x.side > 0 ? 'Long' : 'Short', size: 1.6 }); M.push({ time: bar(x.t_exit), position: x.side > 0 ? 'aboveBar' : 'belowBar', shape: 'circle', color: x.net > 0 ? '#2bb68a' : '#f0555f', text: usd(x.net), size: 1 }); }
    if (pos) M.push({ time: bar(pos.t) - 60, position: pos.side > 0 ? 'belowBar' : 'aboveBar', shape: pos.side > 0 ? 'arrowUp' : 'arrowDown', color: '#f2b33d', text: `${pos.side > 0 ? 'Long' : 'Short'}, open`, size: 1.6 });
    for (const [t, sd, , kind, tp] of X.sk || []) if (kind === 'skipped' && (tp || sel) === sel) M.push({ time: bar(t) - 60, position: sd > 0 ? 'belowBar' : 'aboveBar', shape: 'square', color: '#8d99ab', size: .8 });
    h.k.setMarkers(M.sort((a, b) => a.time - b.time));
    for (const q of h.seg) h.c.removeSeries(q); h.seg = [];
    const seg = (a, b, p, col, out) => { const q = h.c.addLineSeries({ color: col, lineWidth: 1, lineStyle: 2, lastValueVisible: false, priceLineVisible: false, crosshairMarkerVisible: false, ...(out ? { autoscaleInfoProvider: () => null } : {}) }); q.setData(b > a ? [{ time: a, value: p }, { time: b, value: p }] : [{ time: a, value: p }]); h.seg.push(q); };
    for (const x of L.concat(pos ? [{ ...pos, t_exit: h.last }] : [])) { const a = bar(x.t) - 60, b = Math.max(a + 60, bar(x.t_exit)); seg(a, b, x.entry, '#e8eef6'); seg(a, b, x.target, '#2bb68a'); seg(a, b, x.stop, '#f0555f', true); }
    if (h.fit !== d) { h.fit = d; h.c.timeScale().fitContent(); h.zoom = false; requestAnimationFrame(() => requestAnimationFrame(() => { if (!h.zoom) h.c.timeScale().fitContent(); })); }
  }
  if (!view && v && v.fb && v.fb[0] >= h.last) { const b = v.fb, z = v.m1 / tk; h.k.update({ time: b[0], open: b[1], high: b[2], low: b[3], close: b[4] }); if (ok(z)) h.m.update({ time: b[0], value: z, color: z > 0 ? '#2bb68a' : '#f0555f' }); }
  if (focus) h.zoom = true;
  if (focus) h.c.timeScale().setVisibleRange({ from: Math.max(D.start, focus.t - 3600), to: focus.t_exit + 3600 });
}
const drawAll = () => { for (const s of ORDER) draw(s); };
async function loadDay(d, fresh) { if (!d || (DAY[d] && !fresh)) return DAY[d]; const j = await getJson(`day_${d}.json`); if (j && j.mk) DAY[d] = j; return DAY[d]; }
async function show(d, focus) {
  view = d && S && d !== S.session ? d : null; $('dnav').hidden = !view && !focus; $('back').textContent = view ? 'Back to today' : 'Show the whole day'; $('dwhen').textContent = view ? dayName(view) : focus ? `${focus.sym}, ${dhm(focus.t)}` : '';
  for (const h of Object.values(CH)) h.fit = null;
  try { await loadDay(view || S.session); } catch (e) { /* the old picture stays */ }
  for (const s of ORDER) { CH[s] && (CH[s].key = ''); draw(s, focus && focus.sym === s ? focus : null); }
  if (focus) $('grid').querySelector(`[data-s="${focus.sym}"]`).scrollIntoView({ block: 'center', behavior: 'smooth' });
}

// the target shown on each card, laid over what the watcher sent
const pick = (s, v) => { const x = (v.var || {})[tpOf(s)]; return x ? { ...v, pos: x.pos, stage: x.stage } : v; };
let RAW = null, R0 = null;
const sift = () => { if (R0) T = { ...R0, trades: R0.trades.filter(d => d.tp === tpOf(d.sym)) }; };
function setTp(s, n) { mem.set('tp.' + s, n); was = null; if (LOCAL && RAW) S = { ...RAW, mk: Object.fromEntries(Object.entries(RAW.mk).map(([k, v]) => [k, pick(k, v)])) }; else if (S0) lay(); sift(); if (CH[s]) CH[s].key = ''; paint(); record(); drawAll(); }

// ---- alarms: what changed since the last look (nothing rings for what was already there when the page opened)
function changes(n) {
  const cur = {}; for (const [s, v] of Object.entries(n.mk)) cur[s] = { st: v.stage, side: v.side, pos: v.pos ? v.pos.t : 0, sig: v.sig || 0 };
  if (was) for (const [s, c] of Object.entries(cur)) { const o = was[s]; if (!o) continue; const t = c.pos || c.sig;
    if (t && Math.abs(t - (o.pos || 0)) > 90 && Math.abs(t - (o.sig || 0)) > 90 && Date.now() / 1000 - t < 900) alarm('signal', s, c.pos ? n.mk[s].pos.side : c.side, 0, t);
    else if ((c.st === 'ready' || c.st === 'crossing') && !(['ready', 'crossing', 'trade'].includes(o.st) && o.side === c.side)) alarm('ready', s, c.side);
    if (!c.sig) c.sig = o.sig; if (c.pos) c.sig = c.pos; }
  was = cur;
}
const REPO = 'shyameet/nasdaq-signal-board', FAR = [n => [`https://api.github.com/repos/${REPO}/contents/${n}?ref=macd-live`, { Accept: 'application/vnd.github.raw' }], n => [`https://raw.githubusercontent.com/${REPO}/macd-live/${n}`, {}]];
async function getJson(name) {
  if (LOCAL) return (await fetch(`data/macd/${name}?t=${Date.now()}`, { cache: 'no-store' })).json();
  let err; for (const f of FAR) { const [u, headers] = f(name); try { const r = await fetch(u, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', headers }); if (r.ok) return await r.json(); err = r.status; } catch (e) { err = e; } } throw err;
}
let S0 = null, dayAt = 0;
function over(s, v1) { const v0 = pick(s, v1);      // the site: the watcher's closed candles, carried on with the live stream since then
  const m = MK[s], L = window.NsbLive ? NsbLive.bars(s) : [], none = { ...v0, price: NaN, fb: null, m1: v0.tf['1'][0] - v0.tf['1'][1] }; if (!L.length) return none;
  const last = L[L.length - 1], from = (v0.tf['1'][3] - 60) * 1000; if (L[0].t > from || last.t < from || !ok(last.c) || Math.abs(last.c / v0.price - 1) > .012) return none;   // not enough candles, or another contract month
  return DeepPull.run(v0, L, { tick: m[1], tp: tpOf(s), sl: m[5] }, Date.now());
}
const lay = () => { if (!S0) return; const mk = {}; for (const [s, v] of Object.entries(S0.mk)) mk[s] = over(s, v); const j = { ...S0, mk }; changes(j); S = j; paint(); drawAll(); };
let sess = null;
async function getState() {
  try {
    const j = await getJson('state.json'); if (!j.mk) throw 0; lastOk = Date.now();
    if (LOCAL) { for (const v of Object.values(j.mk)) { const x = v.tf['1'], c = x[4]; v.m1 = c === null ? x[0] - x[1] : x[0] + (c - x[0]) * 2 / 13 - x[1] - (c - x[1]) * 2 / 27; } RAW = j; const q = { ...j, mk: Object.fromEntries(Object.entries(j.mk).map(([k, v]) => [k, pick(k, v)])) }; changes(q); S = q; paint(); }
    else { const nw = !S0 || j.at > S0.at; if (!S0 || j.at >= S0.at) S0 = j; if (nw && (Date.now() - dayAt > 540000 || tn !== j.tn)) { dayAt = Date.now(); await loadDay(j.session, true); } lay(); if (tn !== j.tn) getTrades(); }
    if (sess !== S.session) { const first = sess === null; sess = S.session; await loadDay(sess); if (first || per !== 'all') { at = null; } record(); }
    drawAll();
  } catch (e) { /* the line in the corner says so */ }
  const c = $('conn');
  if (!LOCAL) { const old = S0 ? Date.now() / 1000 - S0.at : 1e9, shut = S0 && Object.values(S0.mk).every(v => !v.open), fine = S0 && S0.feed && old < (shut ? 5400 : 1500); c.className = 'conn ' + (fine ? 'ok' : 'bad'); c.lastElementChild.textContent = !S0 ? 'Not connected' : fine ? `Updated ${hm(S0.at)}` : `Not updating since ${hm(S0.at)}`; c.title = 'When the watcher last wrote its status; the live prices have their own dot in the top bar'; return; }
  const age = S ? Date.now() / 1000 - S.at : 1e9, good = Date.now() - lastOk < 8000 && age < 15 && S.feed; c.className = 'conn ' + (good ? 'ok' : 'bad'); c.lastElementChild.textContent = good ? 'Live' : S ? (S.feed || age > 15 ? `Not updating since ${hm(S.at)}` : 'No live prices') : 'Not connected';
}

// ---- the record
let per = mem.get('per', 'day'), at = null, tn = -1;
const dayName = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const short = d => dayName(d).replace(/^\D+/, '');
const monday = d => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() - (x.getUTCDay() + 6) % 7); return x.toISOString().slice(0, 10); }, plus = (d, n) => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() + n); return x.toISOString().slice(0, 10); };
const today = () => S && S.session ? S.session : '2026-12-28';   // the session the prices belong to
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
  $('rows').innerHTML = L.length ? L.slice().reverse().map(d => `<button type="button" class="r" data-t="${d.sym}|${d.t}" style="--k:var(--${d.net > 0 ? 'up' : 'down'})"><b>${esc(d.sym)}</b><span class="${d.side > 0 ? 'up' : 'down'}">${d.side > 0 ? 'Long' : 'Short'}</span><span class="in"><small>In</small> <span class="num">${px(d.sym, d.entry)}</span> <small>${dhm(d.t)}</small></span><span class="ex"><small>Out</small> <span class="num">${px(d.sym, d.exit)}</span> <small>${dhm(d.t_exit)}</small></span><span class="ho"><small>${{ target: 'Target', stop: 'Stop', time: 'End of day' }[d.how]}, worst −$${Math.round(d.worst).toLocaleString('en-US')}</small></span><span class="res ${d.net > 0 ? 'up' : 'down'}">${usd(d.net)}</span></button>`).join('') : `<p class="empty">No closed trades ${per === 'week' ? 'this week' : 'on this day'} yet. They appear here as soon as they close.</p>`;
  $('foot').textContent = `The rule: the 5, 7 and 9 minute MACDs (12, 26, 9) are all above zero and above their signal lines, the 1 minute MACD dips below zero and closes back above it. Shorts are the mirror. One trade per trend and one at a time per market, in at the candle's close, flat at 15:35 New York. Fees taken off, no slippage. MCL and NG show the target picked on their card; the totals count only that one. Press a trade to see it on the chart.`;
  $('foot2').textContent = 'These are simulated trades. The targets were picked on about two weeks of prices, so the document’s own results do not prove an edge. With the small targets, one stop costs as much as eight to ten wins.';
}
async function getTrades() { try { const j = await getJson('trades.json'); if (!j.trades) return; if (tn >= 0 && j.trades.length > tn) { const d = j.trades.slice().sort((a, b) => a.booked - b.booked).pop(); if (d.tp === tpOf(d.sym)) alarm('exit', d.sym, d.side, d.net); } tn = j.trades.length; R0 = j; sift(); record(); paint(); drawAll(); } catch (e) { /* next time */ } }
function csv() {
  const C = ['session', 'sym', 'target_ticks', 'side', 'in_time_utc', 'entry', 'target', 'stop', 'out_time_utc', 'exit', 'how', 'gross_usd', 'net_usd', 'best_usd', 'worst_usd', 'source'], iso = t => new Date(t * 1000).toISOString().slice(0, 19).replace('T', ' ');
  const rows = (R0 ? R0.trades : []).map(d => [d.session, d.sym, d.tp, d.side > 0 ? 'long' : 'short', iso(d.t), d.entry, d.target, d.stop, iso(d.t_exit), d.exit, d.how, d.gross, d.net, d.best, d.worst, d.src]);
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([[C, ...rows].map(r => r.join(',')).join('\r\n')], { type: 'text/csv' })); a.download = `macd_pullback_trades_${today()}.csv`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}

// ---- controls
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.seen) seen(b.dataset.seen);
  else if (b.dataset.t) { const [s, t] = b.dataset.t.split('|'), d = T.trades.find(x => x.sym === s && x.t === +t); if (d) show(d.session, d); }
  else if (b.dataset.tp) { const [s, n] = b.dataset.tp.split('|'); setTp(s, +n); }
  else if (b.id === 'back') show(null);
  else if (b.id === 'snd') { if (soundOn && armed()) { soundOn = false; mem.set('sound', '0'); sndBtn(); } else { soundOn = true; mem.set('sound', '1'); const p = arm(); if (p) p.then(() => play('ready')); } }
  else if (b.dataset.try) { const p = arm() || Promise.resolve(); soundOn = true; p.then(() => { sndBtn(); if (b.dataset.try === 'exit') { play('win'); setTimeout(() => play('loss'), 1300); return; } const f = $('grid').querySelector('[data-s]'); if (!f) return; const s = f.dataset.s, v = S.mk[s]; if (b.dataset.try === 'signal') { trial = { s }; setTimeout(() => { if (trial && trial.s === s) seen(s); }, 15000); } alarm(b.dataset.try, s, v.side); f.scrollIntoView({ block: 'center', behavior: 'smooth' }); }); }
  else if (b.dataset.p) { per = b.dataset.p; mem.set('per', per); at = null; record(); }
  else if (b.id === 'prev' || b.id === 'next') { const all = T.trades.map(d => d.session).concat(today()), keys = [...new Set(per === 'week' ? all.map(monday) : all)].sort(), i = keys.indexOf(at) + (b.id === 'next' ? 1 : -1); if (keys[i]) { at = keys[i]; record(); } }
  else if (b.id === 'order') { nearest = !nearest; mem.set('near', nearest ? '1' : '0'); b.setAttribute('aria-pressed', String(nearest)); paint(); }
  else if (b.id === 'csv') csv();
  else if (b.closest('.nclk')) setTimeout(() => { paint(); record(); for (const s of ORDER) if (CH[s]) CH[s].key = ''; drawAll(); }, 0);
});
document.addEventListener('pointerdown', () => { if (soundOn && !armed()) arm(); }, { once: true });
{ const a = document.querySelector('.tabs a[aria-current]'), n = a && a.parentElement; if (n && n.scrollWidth > n.clientWidth) n.scrollLeft = a.offsetLeft - n.offsetLeft - 60; }
$('order').setAttribute('aria-pressed', String(nearest)); sndBtn(); if (soundOn) arm();
if (LOCAL) { const loop = async () => { await getState(); setTimeout(loop, 350); }; loop(); getTrades(); setInterval(getTrades, 3000); setInterval(async () => { if (S) { try { await loadDay(S.session, true); } catch (e) { return; } drawAll(); } }, 10000); }
else {   // GitHub answers 60 questions an hour for one address: status every 150 seconds while the page is on screen, the candles every ten minutes
  let next = 0; const go = () => { if (document.hidden || Date.now() < next) return; next = Date.now() + 150000; getState(); };
  go(); setInterval(go, 1000); setInterval(lay, 400); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() > next - 120000) { next = 0; go(); } });
  NsbLive.start('Live prices', () => STREAM, () => ({ want: STREAM }));
}
})();
