/* Indra Quant Signal Board: analytics of the three pattern boards (owner 31/12/2026: "an analytics page on the board ... live insights on the 3 patterns ... basis the
   data for the days they are trading on the board": time of day, symbols, bracket optimisation, hedging encounters and risks, MAE and MFE, expected value, profit factor, Sharpe).
   live.json = every closed trade and open position of the three boards; paths.json = how far price went after each signal of a finished day (the bracket tester).
   Both come from the collector (branch an-live). Open trades move with the board's own live prices (live.js). */
(() => {
'use strict';
const $ = id => document.getElementById(id), ok = v => typeof v === 'number' && isFinite(v);
const W = { p2: 'Pattern 2', mb: 'MACD Pullback', sz: 'MACD 45/9/3' }, WK = Object.keys(W), IX = ['MNQ', 'MES', 'MYM', 'M2K'];
const NM = { MNQ: 'Nasdaq', MES: 'S&amp;P 500', MYM: 'Dow', M2K: 'Russell', MGC: 'Gold', SIL: 'Silver', NG: 'Natural gas', HO: 'Heating oil', ZL: 'Soybean oil' }, SY = Object.keys(NM);
const LOCAL = /^(127\.0\.0\.1|localhost)$/.test(location.hostname) && !/[?&]site\b/.test(location.search);
const usd = (v, s = 1) => (v < 0 ? '−$' : s && v > 0 ? '+$' : '$') + Math.abs(Math.round(v)).toLocaleString('en-US'), cl = v => v < 0 ? 'down' : v > 0 ? 'up' : 'mut', pct = v => Math.round(v * 100) + '%';
const mem = { get(k, d) { try { return localStorage.getItem('nsb.an.' + k) ?? d; } catch (e) { return d; } }, set(k, v) { try { localStorage.setItem('nsb.an.' + k, v); } catch (e) { /* not kept */ } } };
const zone = () => { try { return localStorage.getItem('nsb.rdx.tz') === 'IST' ? 'IST' : 'ET'; } catch (e) { return 'ET'; } }, TZ = { ET: 'America/New_York', IST: 'Asia/Kolkata' }, fc = {};
const tf = (t, o, z = zone()) => { const k = z + JSON.stringify(o); return (fc[k] || (fc[k] = new Intl.DateTimeFormat('en-GB', { timeZone: TZ[z], hourCycle: 'h23', ...o }))).format(new Date(t * 1000)); };
const hm = t => tf(t, { hour: '2-digit', minute: '2-digit' }), dhm = t => tf(t, { weekday: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const day = d => new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }), mon = d => { const x = new Date(d + 'T12:00:00Z'); x.setUTCDate(x.getUTCDate() - (x.getUTCDay() + 6) % 7); return x.toISOString().slice(0, 10); };
const dur = m => m < 60 ? Math.round(m) + ' min' : (m / 60).toFixed(1) + ' h', sum = (a, f) => a.reduce((s, x) => s + f(x), 0), med = a => { if (!a.length) return NaN; const s = [...a].sort((x, y) => x - y), n = s.length >> 1; return s.length % 2 ? s[n] : (s[n - 1] + s[n]) / 2; }, q90 = a => { const s = [...a].sort((x, y) => x - y); return s[Math.max(0, Math.ceil(s.length * .9) - 1)]; };
const put = (id, h) => { const e = $(id); if (e._h !== h) { e._h = h; e.innerHTML = h; } };
let D = null, P = null, T = [], fw = mem.get('w', ''), fd = mem.get('d', 'all'), bw = mem.get('bw', 'p2'), bs = '', bt = 0, bx = 0, lastOk = 0, hmore = {};
if (fw && !W[fw]) fw = ''; if (!W[bw]) bw = 'p2';

// ---- the numbers
const today = () => new Intl.DateTimeFormat('en-CA', { timeZone: TZ.ET }).format(new Date((D ? D.at * 1000 : Date.now()) + 6 * 3600e3));   // the CME day: from 18:00 New York it is the next one
const inDays = s => { if (fd === 'all') return true; const t = today(); if (fd === 'today') return s === t; const m = mon(t); if (fd === 'week') return s >= m; const l = new Date(m + 'T12:00:00Z'); l.setUTCDate(l.getUTCDate() - 7); return s >= l.toISOString().slice(0, 10) && s < m; };
const pickT = w => T.filter(x => (!w || x.w === w) && inDays(x.d));
function stats(L, w) {
  const win = L.filter(x => x.n > 0), los = L.filter(x => x.n <= 0), gw = sum(win, x => x.n), gl = -sum(los, x => x.n), net = gw - gl, n = L.length;
  let c = 0, pk = 0, dd = 0; for (const x of [...L].sort((a, b) => a.x - b.x)) { c += x.n; pk = Math.max(pk, c); dd = Math.max(dd, pk - c); }
  const days = [...new Set((w ? [w] : WK).flatMap(k => D.days[k]))].filter(inDays).sort(), dn = days.map(d => sum(L.filter(x => x.d === d), x => x.n)), m = sum(dn, x => x) / dn.length, sd = Math.sqrt(sum(dn, x => (x - m) ** 2) / (dn.length - 1));
  const aw = gw / win.length, al = gl / los.length;
  return { n, won: win.length, net, ev: net / n, pf: gl ? gw / gl : gw ? Infinity : NaN, wr: win.length / n, aw, al, need: al / (aw + al), dd, days: dn.length, dayUp: dn.filter(x => x > 0).length, sh: dn.length >= 3 && sd > 0 ? m / sd * Math.sqrt(252) : NaN, hold: med(L.map(x => (x.x - x.t) / 60)), best: Math.max(...dn), worst: Math.min(...dn) };
}
const pf = v => v === Infinity ? 'no losses' : ok(v) ? v.toFixed(2) : '–', sh = v => ok(v) ? v.toFixed(1).replace('-', '−') : '–';

// ---- the top row
function kpis() {
  const L = pickT(fw), s = stats(L, fw), k = (t, v, c, d) => `<div><span>${t}</span><strong class="${c}">${v}</strong><small>${d}</small></div>`;
  const span = D.trades.length ? `${day(T.reduce((a, x) => x.d < a ? x.d : a, '9999'))} to ${day(T.reduce((a, x) => x.d > a ? x.d : a, ''))}` : '';
  const a = stats(T, ''); $('hl').textContent = T.length ? `${usd(a.net)} on paper from ${a.n} trades, ${a.won} won` : 'No closed trades yet';
  put('hl2', `All three patterns, ${span}, after fees. Pattern 2 has been on the board since ${day(D.days.p2[0] || today())}, the two MACD patterns since ${day(D.days.mb[0] || today())}. Simulated trades, no orders.`);
  if (!L.length) { put('kpi', '<div style="grid-column:1/-1"><span>No closed trades for this choice yet.</span></div>'); return; }
  put('kpi', k('Net after fees', usd(s.net), cl(s.net), `${s.n} trades, ${s.won} won`) + k('Expected value', usd(s.ev), cl(s.ev), 'average per trade, after fees') + k('Profit factor', pf(s.pf), s.pf >= 1 ? 'up' : 'down', 'dollars won for each dollar lost')
    + k('Win rate', pct(s.wr), s.al ? (s.wr >= s.need ? 'up' : 'down') : '', s.n > s.won ? `needs ${pct(s.need)} at ${usd(s.aw, 0)} won and ${usd(s.al, 0)} lost` : 'no losing trade yet') + k('Sharpe ratio', sh(s.sh), ok(s.sh) ? cl(s.sh) : '', ok(s.sh) ? `yearly, from only ${s.days} finished days` : 'needs 3 finished days') + k('Largest drop', usd(-s.dd), s.dd ? 'down' : '', 'from a high, on closed trades'));
}

// ---- open positions, with live prices, and what they do to each other
const price = s => { const c = window.NsbLive && NsbLive.bars(s); const l = c && c[c.length - 1]; return l && Date.now() - l.t < 600000 ? l.c : NaN; };
const op = o => ({ w: o[0], s: o[1], sd: o[2], t: o[3], e: o[4], tp: o[5], sl: o[6], hi: o[7], lo: o[8], pv: D.meta[o[0]][o[1]][0] });
function openNow() {
  const O = D.open.map(op); if (!O.length) { put('open', '<p>No trade is open on any of the three boards. Nothing is hedged.</p>'); return; }
  const cl2 = [], ix = []; O.forEach((a, i) => O.slice(i + 1).forEach(b => { if (a.sd !== b.sd) { if (a.s === b.s) cl2.push([a, b]); else if (IX.includes(a.s) && IX.includes(b.s)) ix.push([a, b]); } }));
  const word = x => `${W[x.w]} ${x.sd > 0 ? 'long' : 'short'} ${x.s}`, risk = sum(O, o => Math.abs(o.e - o.sl) * o.pv);
  let h = ''; if (cl2.length) h += `<div class="al" style="--c:var(--down)"><b>Hedged right now in the same contract:</b> ${cl2.map(([a, b]) => `${word(a)} against ${word(b)}`).join('; ')}.</div>`;
  if (ix.length) h += `<div class="al" style="--c:var(--warn)"><b>Index trades against each other right now:</b> ${ix.map(([a, b]) => `${word(a)} against ${word(b)}`).join('; ')}.</div>`;
  if (!cl2.length && !ix.length && O.length > 1) h += `<div class="al" style="--c:var(--up)"><b>No opposite trades open.</b></div>`;
  h += `<div class="box">${O.map(o => { const p = price(o.s), v = (p - o.e) * o.sd * o.pv; return `<div class="rw"><div>${o.s} ${o.sd > 0 ? 'long' : 'short'}<small>${W[o.w]}, since ${hm(o.t)}</small></div><small>In at ${o.e}, target ${o.tp}, stop ${o.sl}${ok(o.hi) && ok(o.lo) ? `<br>So far ${usd(Math.min(0, (o.sd > 0 ? o.lo - o.e : o.e - o.hi) * o.pv))} at worst, ${usd(Math.max(0, (o.sd > 0 ? o.hi - o.e : o.e - o.lo) * o.pv))} at best` : ''}</small><b class="v ${ok(v) ? cl(v) : 'mut'}">${ok(v) ? usd(v) : 'no price'}</b></div>`; }).join('')}</div><p>If every open trade hit its stop: <b>${usd(-risk)}</b> before fees.</p>`;
  put('open', `<div style="display:grid;gap:10px">${h}</div>`);
}

// ---- hedging
function hedges() {
  const L = pickT('').concat(fd === 'all' || fd === 'today' || fd === 'week' ? D.open.map(op).map(o => ({ w: o.w, s: o.s, sd: o.sd, t: o.t, x: D.at, n: null, d: today() })) : []).sort((a, b) => a.t - b.t), A = [], B = [];
  L.forEach((a, i) => { for (let j = i + 1; j < L.length; j++) { const b = L[j]; if (b.t >= a.x || a.sd === b.sd) continue; if (a.s === b.s) A.push([a, b]); else if (IX.includes(a.s) && IX.includes(b.s)) B.push([a, b]); } });
  const E = []; for (const x of L) E.push([x.t, 1, x], [Math.max(x.x, x.t + 1), -1, x]); E.sort((a, b) => a[0] - b[0] || a[1] - b[1]); const on = new Set(); let mx = 0, mr = 0, both = 0, any = 0, pt = 0, isB = false, isA = false;
  const rk = x => { const m = D.meta[x.w][x.s]; return m[4] * m[1] * m[0]; };
  for (const [t, k, x] of E) { if (isB) both += t - pt; if (isA) any += t - pt; pt = t; k > 0 ? on.add(x) : on.delete(x); const q = [...on].filter(o => IX.includes(o.s)); isA = q.length > 0; isB = q.some(o => o.sd > 0) && q.some(o => o.sd < 0); mx = Math.max(mx, on.size); mr = Math.max(mr, sum([...on], rk)); }
  return { A, B, mx, mr, both, any };
}
function against() { const g = { same: [], none: [], against: [] }; const L = pickT('').filter(x => IX.includes(x.s)).sort((a, b) => a.t - b.t || (a.w < b.w ? -1 : 1)); L.forEach((x, i) => { const o = L.slice(0, i).filter(y => y.x > x.t); g[o.some(y => y.sd !== x.sd) ? 'against' : o.length ? 'same' : 'none'].push(x); }); return g; }
function hedgeBox() {
  const h = hedges(), g = against(), k = (t, v, d, c = '') => `<div><span>${t}</span><strong class="${c}">${v}</strong><small>${d}</small></div>`, net = L => L.length ? `${usd(sum(L, x => x.n))}, ${L.filter(x => x.n > 0).length} of ${L.length} won` : 'none yet';
  put('hk', k('Same contract, both ways', h.A.length, 'times two patterns were opposite', h.A.length ? 'down' : '') + k('Index pairs, both ways', h.B.length, 'pairs of opposite trades open together', h.B.length ? 'down' : '') + k('Time both ways', h.any ? pct(h.both / h.any) : '–', `${(h.both / 3600).toFixed(0)} of ${(h.any / 3600).toFixed(0)} hours with an index trade open`)
    + k('Most trades open', h.mx, 'at the same moment, all patterns') + k('Most at risk', usd(h.mr, 0), 'if all of those had hit their stops') + k('Entered against', usd(sum(g.against, x => x.n)), `${g.against.length} index trades opened against another`, cl(sum(g.against, x => x.n))));
  const row = ([a, b]) => { const m = (Math.min(a.x, b.x) - b.t) / 60, z = x => `${W[x.w]} ${x.sd > 0 ? 'long' : 'short'} ${a.s === b.s ? '' : x.s} ${x.n === null ? '(open)' : `(${usd(x.n)})`}`; return `<div class="ev"><b>${a.s === b.s ? a.s : 'Index'}</b><span>${z(a)}, then ${z(b)}</span><small>${dur(Math.max(1, m))}</small><small class="d" style="grid-column:1/-1">${dhm(b.t)}</small></div>`; };
  const list = (A, id) => A.length ? A.slice().reverse().slice(0, hmore[id] ? 400 : 6).map(row).join('') + (A.length > 6 && !hmore[id] ? `<button type="button" class="btn" data-more="${id}">Show all ${A.length}</button>` : '') : '<p>None in these days.</p>';
  put('h1', list(h.A, 'h1')); put('h2', `<p style="margin-bottom:8px">Index trades opened with another one going the same way: <b>${net(g.same)}</b>. With none open: <b>${net(g.none)}</b>. Against one: <b>${net(g.against)}</b>.</p>` + list(h.B, 'h2'));
}

// ---- the three patterns, and the line of the money
function patterns() {
  put('pat', WK.map(w => { const L = pickT(w), s = stats(L, w), r = (a, b, c = '') => `<dt>${a}</dt><dd class="${c}">${b}</dd>`; return `<div class="box pc" style="--c:var(--${w})"><h3>${W[w]}</h3>` + (L.length ? `<div class="big ${cl(s.net)}">${usd(s.net)}</div><dl>${r('Trades won', `${s.won} of ${s.n}`)}${r('Expected value a trade', usd(s.ev), cl(s.ev))}${r('Profit factor', pf(s.pf))}${r('Sharpe ratio', sh(s.sh))}${r('Average win', usd(s.aw))}${r('Average loss', s.n > s.won ? usd(-s.al) : '–')}${r('Win rate needed', s.n > s.won ? pct(s.need) : '–')}${r('Win rate', pct(s.wr))}${r('Largest drop', usd(-s.dd))}${r('Middle time in a trade', dur(s.hold))}${r('Finished days up', `${s.dayUp} of ${s.days}`)}</dl>` : '<p>No closed trades in these days.</p>') + '</div>'; }).join(''));
  const S = [['', 'All three', '#e8eef6'], ...WK.map(w => [w, W[w], `var(--${w})`])], L = pickT('').sort((a, b) => a.x - b.x), svg = $('eq'), w = svg.clientWidth || 320, h = 260, l = 62, b = 24, r = 8;
  put('eqk', S.map(([, n, c]) => `<span><i style="background:${c}"></i>${n}</span>`).join('')); if (!L.length) { put('eq', ''); return; }
  const C = {}; for (const [k] of S) { let c = 0; C[k] = L.map(x => c += !k || x.w === k ? x.n : 0); } const all = Object.values(C).flat().concat(0), lo = Math.min(...all), hi = Math.max(...all), y = v => 10 + (hi - v) / (hi - lo || 1) * (h - b - 10), X = i => l + (i + 1) / L.length * (w - l - r);
  const st = [500, 1000, 2000, 2500, 5000, 10000, 20000, 50000].find(s => (hi - lo) / s <= 6) || 1e5; let o = ''; for (let v = Math.ceil(lo / st) * st; v <= hi; v += st) o += `<line x1="${l}" x2="${w - r}" y1="${y(v)}" y2="${y(v)}" stroke="${v ? '#1c2430' : '#3a475a'}"/><text x="${l - 8}" y="${y(v) + 4}" text-anchor="end">${usd(v, 0)}</text>`;
  let last = -99; L.forEach((x, i) => { if ((!i || L[i - 1].d !== x.d) && X(i) - last > 52) { last = X(i); o += `<text x="${X(i)}" y="${h - 4}">${day(x.d)}</text>`; } });
  for (const [k, , c] of S.slice().reverse()) o += `<path d="M${l} ${y(0)}${C[k].map((v, i) => `L${X(i).toFixed(1)} ${y(v).toFixed(1)}`).join('')}" fill="none" stroke="${c}" stroke-width="2" stroke-linejoin="round"/>`;
  put('eq', o + `<rect x="${l}" y="0" width="${w - l}" height="${h}" fill="transparent"/>`); svg._tip = e => { const i = Math.max(0, Math.min(L.length - 1, Math.round((e.clientX - svg.getBoundingClientRect().left - l) / (w - l - r) * L.length) - 1)), x = L[i]; return `<b>${dhm(x.x)}</b><br>${W[x.w]} ${x.s}: ${usd(x.n)}<br>${S.map(([k, n]) => `${n} ${usd(C[k][i])}`).join('<br>')}`; };
}

// ---- when
function rows(id, G) { const mx = Math.max(1, ...G.map(g => Math.abs(sum(g[1], x => x.n)))); put(id, G.map(([n, L]) => { const v = sum(L, x => x.n); return `<div class="rw"><div>${n}<small>${L.length ? `${L.filter(x => x.n > 0).length} of ${L.length} won, ${usd(v / L.length)} a trade` : 'no trades'}</small></div><div class="bb"><i style="${v < 0 ? 'right' : 'left'}:50%;width:${Math.abs(v) / mx * 50}%;background:var(--${v < 0 ? 'down' : 'up'})"></i></div><b class="v ${cl(v)}">${L.length ? usd(v) : '–'}</b></div>`; }).join('')); }
const hourET = t => +tf(t, { hour: '2-digit' }, 'ET'), slot = x => Math.floor(((hourET(x.t) + 6) % 24) / 2);      // two-hour windows from the 18:00 New York open
const slotName = (k, z) => { const d = new Date((D.at - D.at % 86400 + 12 * 3600) * 1000), off = Math.round((d - new Date(d.toLocaleString('en-US', { timeZone: TZ.ET }))) / 6e4) - Math.round((d - new Date(d.toLocaleString('en-US', { timeZone: TZ.IST }))) / 6e4), f = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, a = 1080 + k * 120 + (z === 'IST' ? off : 0), e = k === 10 ? 95 : 120; return `${f(a % 1440)} to ${f((a + e) % 1440)}`; };
function when() {
  const L = pickT(fw), z = zone(), o = z === 'IST' ? 'ET' : 'IST'; put('tzp', `When the trade was entered, in two-hour windows from the market's open. ${z === 'IST' ? 'India time, New York time beside it.' : 'New York time, India time beside it.'} The switch is in the top bar.`);
  rows('tod', [...Array(11).keys()].map(k => [`${slotName(k, z)} <span class="mut" style="font-size:12.5px">${o === 'ET' ? 'NY' : 'IST'} ${slotName(k, o).replace(' to ', '–')}</span>`, L.filter(x => slot(x) === k)]));
  rows('wd', ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'].map((n, i) => [n, L.filter(x => new Date(x.d + 'T12:00:00Z').getUTCDay() === i + 1)]));
  rows('ho', [['Up to 5 minutes', 0, 5], ['5 to 30 minutes', 5, 30], ['30 minutes to 2 hours', 30, 120], ['More than 2 hours', 120, 1e9]].map(([n, a, b]) => [n, L.filter(x => { const m = (x.x - x.t) / 60; return (a ? m > a : m >= 0) && m <= b; })]));
}
function markets() {
  const L = pickT(fw), R = SY.map(s => [s, L.filter(x => x.s === s)]).filter(r => r[1].length).map(([s, q]) => [s, q, stats(q, fw)]).sort((a, b) => b[2].net - a[2].net);
  put('sym', `<tr><th>Market</th><th>Net</th><th>Won</th><th>Expected value</th><th>Profit factor</th><th>Middle MAE</th><th>Middle MFE</th><th>Time in trade</th>${fw ? '' : WK.map(w => `<th>${W[w].replace('MACD ', '')}</th>`).join('')}</tr>` + R.map(([s, q, t]) => `<tr><td><b>${s}</b> <span class="mut">${NM[s]}</span></td><td class="${cl(t.net)}">${usd(t.net)}</td><td>${t.won} of ${t.n}</td><td class="${cl(t.ev)}">${usd(t.ev)}</td><td>${pf(t.pf)}</td><td>${usd(-med(q.map(x => x.a)))}</td><td>${usd(med(q.map(x => x.b)))}</td><td>${dur(t.hold)}</td>${fw ? '' : WK.map(w => { const z = q.filter(x => x.w === w); return `<td class="${z.length ? cl(sum(z, x => x.n)) : 'mut'}">${z.length ? usd(sum(z, x => x.n)) : D.meta[w][s] ? '$0' : 'not traded'}</td>`; }).join('')}</tr>`).join(''));
}

// ---- MAE and MFE
function maemfe() {
  const L = pickT(fw), svg = $('mm'); svg.setAttribute('height', innerWidth < 1000 ? 340 : 520); const w = svg.clientWidth || 320, h = innerWidth < 1000 ? 340 : 520, l = 58, b = 38, win = L.filter(x => x.n > 0), los = L.filter(x => x.n <= 0); if (!L.length) { put('mm', ''); put('mfacts', '<p>No trades in these days.</p>'); put('stops', ''); return; }
  const mx = Math.max(500, ...L.map(x => x.a)), my = Math.max(250, ...L.map(x => Math.min(x.b, 600))), X = v => l + Math.min(v, mx) / mx * (w - l - 12), Y = v => 10 + (1 - Math.min(v, my) / my) * (h - b - 10); let o = '';
  for (const v of [0, 500, 1000, 1500, 2000]) if (v <= mx) o += `<line x1="${X(v)}" x2="${X(v)}" y1="10" y2="${h - b}" stroke="#1c2430"/><text x="${X(v)}" y="${h - b + 17}" text-anchor="middle">${usd(v, 0)}</text>`;
  for (let v = 0; v <= my; v += my > 400 ? 200 : 100) o += `<line x1="${l}" x2="${w - 12}" y1="${Y(v)}" y2="${Y(v)}" stroke="#1c2430"/><text x="${l - 8}" y="${Y(v) + 4}" text-anchor="end">${usd(v, 0)}</text>`;
  o += `<text x="${w - 12}" y="${h - 4}" text-anchor="end">furthest against (MAE) →</text>`;
  L.forEach((x, i) => { const cx = X(x.a), cy = Y(x.b); o += x.n > 0 ? `<circle cx="${cx}" cy="${cy}" r="4.5" fill="var(--up)" fill-opacity=".75" stroke="#0e131a"/>` : `<path d="M${cx} ${cy - 6}l6 6l-6 6l-6-6z" fill="var(--down)" stroke="#0e131a"/>`; o += `<circle data-i="${i}" cx="${cx}" cy="${cy}" r="11" fill="transparent"/>`; }); put('mm', o);
  svg._tip = e => { const c = e.target.closest('[data-i]'), x = c && L[+c.dataset.i]; return x ? `<b>${W[x.w]}, ${x.s} ${x.sd > 0 ? 'long' : 'short'}</b><br>${dhm(x.t)}, ${dur((x.x - x.t) / 60)}<br>Result ${usd(x.n)}<br>Against ${usd(-x.a)}, for ${usd(x.b)}` : ''; };
  const wa = win.map(x => x.a), nearly = los.filter(x => x.b >= 100).length;
  put('mfacts', `<h3>What it shows</h3><ul class="in" style="gap:4px">` + [win.length ? `Half the winners never went more than <b>${usd(med(wa), 0)}</b> against you, and 9 in 10 stayed within <b>${usd(q90(wa), 0)}</b>.` : '', win.length ? `The worst dip that still became a winner was <b>${usd(Math.max(...wa), 0)}</b>.` : '', los.length ? `Losers were <b>${usd(med(los.map(x => x.b)), 0)}</b> up at their best in the middle case. <b>${nearly} of ${los.length}</b> had been at least $100 up first.` : 'No losing trade in these days.'].filter(Boolean).map(t => `<li style="background:none;padding:4px 0;border:0">${t}</li>`).join('') + '</ul>');
  // a tighter stop, from each trade's own MAE: one that went that far would have been stopped there
  const base = sum(L, x => x.n), R = [250, 500, 750, 1000, 1500].map(S => { const cut = L.filter(x => x.a >= S), v = sum(L, x => x.a >= S ? -S - x.f : x.n); return [S, v, cut.filter(x => x.n > 0).length, cut.filter(x => x.n <= 0).length]; }), mm = Math.max(1, ...R.map(r => Math.abs(r[1] - base)));
  put('stops', R.map(([S, v, a, c]) => `<div class="rw"><div>Stop at ${usd(S, 0)}<small>${a} winner${a === 1 ? '' : 's'} lost, ${c} loser${c === 1 ? '' : 's'} cut short</small></div><div class="bb"><i style="${v < base ? 'right' : 'left'}:50%;width:${Math.abs(v - base) / mm * 50}%;background:var(--${v < base ? 'down' : 'up'})"></i></div><b class="v ${cl(v - base)}">${usd(v - base)}</b></div>`).join('') + `<p style="font-size:13.5px;margin-top:8px">Difference from the ${usd(base)} booked with today's stops, on the same trades.</p>`);
}

// ---- the bracket tester
const GT = [50, 100, 150, 200, 250, 300, 400, 500, 750, 1000, 1500, 2000], GS = [150, 250, 400, 500, 750, 1000, 1250, 1500, 2000, 2500];
const tick = (w, s, v) => { const m = D.meta[w][s]; return Math.max(1, Math.ceil(v / (m[0] * m[1]) - 1e-9)); };
function sim(S, w, tp, sl) {       // tp, sl in dollars before fees; null = the board's own bracket of each market
  const free = {}, out = []; for (const x of S) { const [, s, , d, t, , st, end] = x, m = D.meta[w][s], f = free[s]; if (f && f[0] === d && t < f[1]) continue;
    const A = tp === null ? m[3] : tick(w, s, tp), B = sl === null ? m[4] : tick(w, s, sl); let g = end, k = 1e6; for (let i = 0; i < st.length; i += 3) { if (st[i + 2] >= B) { g = -B; k = st[i]; break; } if (st[i + 1] >= A) { g = A; k = st[i]; break; } }
    free[s] = [d, t + k * 60 + 60]; out.push({ d, s, t, x: t + Math.min(k, 1400) * 60, n: g * m[1] * m[0] - m[2] }); } return out; }
const sigs = () => P.sig.filter(x => x[0] === bw && (!bs || x[1] === bs) && inDays(x[3]));
const quick = L => { const w = sum(L, x => Math.max(0, x.n)), l = -sum(L, x => Math.min(0, x.n)); let c = 0, p = 0, dd = 0; for (const x of [...L].sort((a, b) => a.x - b.x)) { c += x.n; p = Math.max(p, c); dd = Math.max(dd, p - c); } return { n: L.length, won: L.filter(x => x.n > 0).length, net: w - l, pf: l ? w / l : w ? Infinity : NaN, dd }; };
const shade = (v, m) => { const k = Math.min(1, Math.abs(v) / m) ** .7, a = [30, 38, 50], b = v < 0 ? [176, 48, 58] : [20, 132, 98]; return `rgb(${a.map((x, i) => Math.round(x + (b[i] - x) * k))})`; };
let G = null, gk = '';          // the steadiest area looks at whole neighbourhoods only: a corner has too few squares around it
function grid() {
  const S = sigs(), k = [bw, bs, fd, P.at, today()].join(); if (k === gk) return G; gk = k; const M = GS.map(s => GT.map(t => sim(S, bw, t, s))), N = M.map(r => r.map(L => sum(L, x => x.n))), days = [...new Set(S.map(x => x[3]))].sort();
  const DD = M.map(r => r.map(L => quick(L).dd)), avg = (A, i, j) => { let c = 0; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) c += A[i + a][j + b]; return c / 9; }, near = N.map((r, i) => r.map((v, j) => i && j && i < N.length - 1 && j < r.length - 1 ? avg(N, i, j) : NaN)), score = (i, j) => near[i][j] / Math.max(100, avg(DD, i, j));
  let b = [0, 0], z = [1, 1]; N.forEach((r, i) => r.forEach((v, j) => { if (v > N[b[0]][b[1]]) b = [i, j]; if (ok(near[i][j]) && score(i, j) > score(...z)) z = [i, j]; })); return G = { S, M, N, near, best: b, safe: z, days }; }
function bracket() {
  if (!P || !P.sig) { put('bkp', 'The price paths are not loaded yet.'); return; }
  const ms = Object.keys(D.meta[bw]); if (bs && !ms.includes(bs)) bs = ''; put('bs', '<option value="">All its markets</option>' + ms.map(s => `<option value="${s}"${s === bs ? ' selected' : ''}>${s} ${NM[s]}</option>`).join(''));
  for (const b of $('bw').children) b.setAttribute('aria-pressed', String(b.dataset.w === bw));
  const g = grid(), m0 = D.meta[bw][bs || 'MNQ'], T0 = m0[3] * m0[1] * m0[0], S0 = m0[4] * m0[1] * m0[0]; if (!bt) { bt = Math.round(T0); bx = Math.round(S0); } if (document.activeElement !== $('bt')) $('bt').value = bt; if (document.activeElement !== $('bx')) $('bx').value = bx;
  const pd = (P.days[bw] || []).filter(inDays); put('bkp', `Every signal of ${W[bw]} on its finished days on the board (${pd.length ? `${pd.length}: ${day(pd[0])}${pd.length > 1 ? ' to ' + day(pd[pd.length - 1]) : ''}` : 'none yet'}), run again with another target and stop. Signals that were skipped because a trade was open are taken when the new bracket is out in time.`);
  if (!g.S.length) { put('cmp', ''); put('hm', ''); put('bsay', 'No finished day in this choice yet. A day is added after it closes.'); return; }
  const b0 = sim(g.S, bw, null, null), b1 = sim(g.S, bw, bt, bx), q0 = quick(b0), q1 = quick(b1), better = L => `better on ${g.days.filter(d => sum(L.filter(x => x.d === d), x => x.n) > sum(b0.filter(x => x.d === d), x => x.n) + .5).length} of ${g.days.length} days`;
  const c = (t, q, e) => `<div><span>${t}</span><strong class="${cl(q.net)}">${usd(q.net)}</strong><span>${q.won} of ${q.n} won, ${usd(q.net / q.n)} a trade</span><span>Profit factor ${pf(q.pf)}, largest drop ${usd(-q.dd)}</span>${e}</div>`, dol = (i, j) => `${usd(GT[j], 0)} target, ${usd(GS[i], 0)} stop`, [si, sj] = g.safe, [bi, bj] = g.best;
  put('cmp', c("Today's bracket", q0, '<span>as on the board</span>') + c(`Yours: ${usd(bt, 0)} target, ${usd(bx, 0)} stop`, q1, `<span>${better(b1)}</span>`) + c(`Steadiest area: ${dol(si, sj)}`, quick(g.M[si][sj]), `<span>${better(g.M[si][sj])}, the nine squares here average ${usd(g.near[si][sj])}</span>`));
  put('bsay', `The single best square is ${dol(bi, bj)} at <b>${usd(g.N[bi][bj])}</b>, but one square can be luck. The steadiest area earns the most for its largest drop, averaged with the squares around it. ${g.days.length < 20 ? `With only <b>${g.days.length} day${g.days.length === 1 ? '' : 's'}</b> of data, treat both as something to watch, not a setting to change.` : ''}`);
  const mx = Math.max(1, ...g.N.flat().map(Math.abs)), ni = GS.reduce((a, v, i) => Math.abs(v - S0) < Math.abs(GS[a] - S0) ? i : a, 0), nj = GT.reduce((a, v, i) => Math.abs(v - T0) < Math.abs(GT[a] - T0) ? i : a, 0), k = v => Math.abs(v) >= 9950 ? Math.round(v / 1000) + 'k' : Math.abs(v) >= 1000 ? (v / 1000).toFixed(1) + 'k' : String(Math.round(v));
  put('hm', `<tr><th>Stop</th>${GT.map(t => `<th>${usd(t, 0)}</th>`).join('')}</tr>` + g.N.map((r, i) => `<tr><th>${usd(GS[i], 0)}</th>${r.map((v, j) => `<td><button type="button" data-g="${i},${j}" class="${i === ni && j === nj ? 'now' : ''}" aria-pressed="${GT[j] === bt && GS[i] === bx}" aria-label="Target ${GT[j]}, stop ${GS[i]}: ${usd(v)}" style="background:${shade(v, mx)}">${v < 0 ? '−' : '+'}${k(Math.abs(v))}</button></td>`).join('')}</tr>`).join('') + `<tr><th></th><th colspan="${GT.length}">Target</th></tr>`);
}

// ---- what stands out, in words
function insights() {
  const L = pickT(fw), o = []; if (L.length < 5) { put('ins', '<li>Too few trades in this choice to say anything yet.</li>'); return; }
  const add = (c, t) => o.push(`<li style="--c:var(--${c})">${t}</li>`), grp = f => { const g = {}; for (const x of L) (g[f(x)] ??= []).push(x); return Object.entries(g).map(([k, q]) => [k, q, sum(q, x => x.n)]).sort((a, b) => b[2] - a[2]); }, w = q => `${q.filter(x => x.n > 0).length} of ${q.length} won`;
  const s = stats(L, fw); if (s.n > s.won) add(s.wr >= s.need ? 'up' : 'down', `<b>One loss costs about ${(s.al / s.aw).toFixed(1)} wins.</b> It needs ${pct(s.need)} winners to break even and has ${pct(s.wr)}.`);
  const m = grp(x => x.s); if (m.length > 1) { const a = m[0], z = m[m.length - 1]; add('accent', `<b>${NM[a[0]]} is the best market</b> at ${usd(a[2])} (${w(a[1])}). ${z[2] < 0 ? `${NM[z[0]]} is the worst at ${usd(z[2])} (${w(z[1])}).` : 'No market is losing.'}`); }
  const t = grp(slot).filter(g => g[1].length >= 5); if (t.length > 1) { const a = t[0], z = t[t.length - 1]; add('accent', `<b>Best time to enter: ${slotName(+a[0], zone())}</b> ${zone() === 'IST' ? 'India time' : 'New York time'}, ${usd(a[2])} (${w(a[1])}). Weakest: ${slotName(+z[0], zone())}, ${usd(z[2])} (${w(z[1])}).`); }
  const lo = L.filter(x => x.x - x.t > 7200), qk = L.filter(x => x.x - x.t <= 1800); if (lo.length > 2 && qk.length > 2) add(sum(lo, x => x.n) < 0 ? 'warn' : 'up', `<b>Trades done within 30 minutes made ${usd(sum(qk, x => x.n))}</b> (${w(qk)}). Those open for more than 2 hours made ${usd(sum(lo, x => x.n))} (${w(lo)}).`);
  if (!fw) { const g = against(), h = hedges(); if (g.against.length > 2) add(sum(g.against, x => x.n) < 0 ? 'down' : 'up', `<b>Index trades opened against another open one made ${usd(sum(g.against, x => x.n))}</b> (${w(g.against)}). Going the same way: ${usd(sum(g.same, x => x.n))}${g.same.length ? ` (${w(g.same)})` : ''}.`); if (h.A.length) add('down', `<b>The patterns were opposite in the same contract ${h.A.length} time${h.A.length === 1 ? '' : 's'}.</b> One account couldn't have held both.`); }
  if (s.days < 20) add('line-strong', `This is ${s.days} finished day${s.days === 1 ? '' : 's'}. A single full stop is about $2,000, so any line here can still flip.`); put('ins', o.join(''));
}

// ---- drawing and loading
function all() { if (!D) return; for (const [id, v] of [['fw', fw], ['fd', fd]]) for (const b of $(id).children) b.setAttribute('aria-pressed', String(b.dataset.v === v)); kpis(); openNow(); insights(); patterns(); when(); markets(); maemfe(); bracket(); hedgeBox();
  put('how', `Trades come from the three boards as they book them: in at the signal candle's close, out at target or stop, flat at 15:35 New York, fees taken off, no slippage. <b>Expected value</b> is the net result divided by the trades. <b>Profit factor</b> is all dollars won divided by all dollars lost. <b>Sharpe ratio</b> is the average daily result divided by how much it swings, scaled to a year of 252 days; it uses finished days only and is very rough with this few. <b>MAE and MFE</b> are before fees, for the size on the board. The bracket tester reads one-minute candles and counts the stop first when a minute touches both. Its version of today's bracket matches the board on ${P ? P.ok : '–'} of ${P ? P.ok + P.bad : '–'} finished trades.`); conn(); }
function conn() { const c = $('conn'), now = Date.now() / 1000, age = D ? now - D.at : 1e9, off = D ? WK.filter(w => !D.src[w][1] || D.at - D.src[w][0] > 60) : [], fine = D && age < (LOCAL ? 30 : 2400) && !off.length; c.className = 'conn ' + (fine ? 'ok' : 'bad'); c.lastElementChild.textContent = !D ? 'Not connected' : fine ? (LOCAL ? 'Live' : `Updated ${hm(D.at)}`) : off.length && age < 2400 ? `${off.map(w => W[w]).join(' and ')} not updating` : `Not updating since ${hm(D.at)}`; }
const REPO = 'shyameet/nasdaq-signal-board', FAR = [n => [`https://api.github.com/repos/${REPO}/contents/${n}?ref=an-live`, { Accept: 'application/vnd.github.raw' }], n => [`https://raw.githubusercontent.com/${REPO}/an-live/${n}`, {}]];
async function getJson(name) {
  if (LOCAL) return (await fetch(`data/an/${name}?t=${Date.now()}`, { cache: 'no-store' })).json();
  let err; for (const f of FAR) { const [u, headers] = f(name); try { const r = await fetch(u, { cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', headers }); if (r.ok) return await r.json(); err = r.status; } catch (e) { err = e; } } throw err;
}
let sig = '';
async function load() {
  try { const j = await getJson('live.json'); if (!j.trades || (D && j.at < D.at)) return; D = j; lastOk = Date.now(); T = j.trades.map(r => ({ w: r[0], s: r[1], sd: r[2], d: r[3], t: r[4], x: r[5], e: r[6], o: r[7], h: r[8], n: r[9], b: r[10], a: r[11], l: r[12], f: j.meta[r[0]][r[1]][2] }));
    if (j.pid && (!P || P.at !== j.pid)) { try { const p = await getJson('paths.json'); if (p.sig) { P = p; gk = ''; sig = ''; } } catch (e) { /* next time */ } }
    const k = JSON.stringify([j.trades.length, j.open, j.pid, today()]); if (k !== sig) { sig = k; all(); } } catch (e) { /* the line in the corner says so */ } conn();
}
const btn = (id, L, v) => { $(id).innerHTML = L.map(([k, t]) => `<button type="button" data-v="${k}" data-w="${k}" aria-pressed="${k === v}">${t}</button>`).join(''); };
btn('fw', [['', 'All three'], ...Object.entries(W)], fw); btn('fd', [['all', 'All days'], ['last', 'Last week'], ['week', 'This week'], ['today', 'Today']], fd); btn('bw', Object.entries(W), bw);
document.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const p = b.parentElement.id;
  if (b.closest('.nclk')) { setTimeout(all, 0); return; } if (!D) return;
  if (p === 'fw') { fw = b.dataset.v; mem.set('w', fw); if (fw) { bw = fw; bt = 0; } all(); } else if (p === 'fd') { fd = b.dataset.v; mem.set('d', fd); all(); } else if (p === 'bw') { bw = b.dataset.w; mem.set('bw', bw); bt = 0; bracket(); }
  else if (b.dataset.g) { const [i, j] = b.dataset.g.split(',').map(Number); bt = GT[j]; bx = GS[i]; bracket(); const q = $('hm').querySelector(`[data-g="${i},${j}"]`); q && q.focus({ preventScroll: true }); } else if (b.dataset.more) { hmore[b.dataset.more] = 1; hedgeBox(); } });
$('bs').addEventListener('change', e => { bs = e.target.value; bt = 0; bracket(); }); for (const id of ['bt', 'bx']) $(id).addEventListener('input', e => { const v = +e.target.value; if (v >= 10 && v <= 5000) { if (id === 'bt') bt = v; else bx = v; bracket(); } });
const tip = $('tip'), hide = () => { tip.style.display = 'none'; }; for (const id of ['eq', 'mm']) { const s = $(id); for (const v of ['pointermove', 'pointerdown']) s.addEventListener(v, e => { const h = s._tip && s._tip(e); if (!h) return hide(); tip.innerHTML = h; tip.style.display = 'block'; tip.style.left = Math.max(8, Math.min(innerWidth - tip.offsetWidth - 8, e.clientX + 14)) + 'px'; tip.style.top = (e.clientY + tip.offsetHeight + 20 > innerHeight ? e.clientY - tip.offsetHeight - 12 : e.clientY + 14) + 'px'; }); s.addEventListener('pointerleave', hide); } document.addEventListener('scroll', hide, { passive: true });
let lw = innerWidth; addEventListener('resize', () => { if (innerWidth !== lw) { lw = innerWidth; all(); } });
{ const a = document.querySelector('.tabs a[aria-current]'), n = a && a.parentElement; if (n && n.scrollWidth > n.clientWidth) n.scrollLeft = a.offsetLeft - n.offsetLeft - 60; }
if (LOCAL) { load(); setInterval(load, 3000); }
else { let next = 0; const go = () => { if (document.hidden || Date.now() < next) return; next = Date.now() + 120000; load(); }; go(); setInterval(go, 1000); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() > next - 90000) { next = 0; go(); } }); }   // GitHub answers 60 questions an hour for one address
if (window.NsbLive) { NsbLive.start('Live prices', () => D ? [...new Set(D.open.map(o => o[1]))].concat('MNQ') : ['MNQ'], () => ({ want: SY })); setInterval(() => { if (D) { openNow(); conn(); } }, 500); }
window.NsbAnalytics = { sim, stats, get D() { return D; }, get P() { return P; }, get T() { return T; } };
})();
