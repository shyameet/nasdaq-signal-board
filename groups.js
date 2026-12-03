/* Indra Quant Signal Board: the Groups engine (owner 02/12/2026, chat "RDX DeepSeek": "detailed analytics ... list of supporters /
   neutrals / laggards ... show real time how a group of stocks are moving compared to the index ... analytical to see if it is
   a value add for a trade"; design notes/MNQ_GROUPS_PAGE_DESIGN_2026-12-02.md in rdx-quant-lab, owner "Approved").

   Pure functions, no page code. Needs cme.js (NsbCme) and convergence.js (NsbConv.macd). The gap, breadth, events and
   outcomes follow review_daily.py's reading line for line, so a night scored here and there gives the same numbers.

   NsbGroups.night(input) -> one Globex night (18:00 -> 09:29 ET), minute by minute so far:
     input = { A: ms of the 18:00 ET open, n: minutes of the night so far (<= 930), mnq: [{ t, o, h, l, c }] sorted, with the
               previous session for the MACDs' warm-up, grid0: ms of the perps' first minute, perps: { tk: Float64Array of
               closes, one per minute from grid0 }, groups: { S: [tk], N: [...], L: [...] }, beta: { S, N, L } }
   Each name's "open" is its close of the minute before 18:00 ET (as on the Convergence page); MNQ's is its 18:00 bar's open.
   Mine, shown on the page as settings: gap past +-0.10% (re-armed inside +-0.05%), breadth at 80% / 20% (re-armed back
   through 60% / 40%), MNQ's move after 15 and 30 minutes against a random minute of the same night.
*/
(() => {
'use strict';
const MIN = 60000, GLOBEX_MIN = 930, TFS = [1, 5, 7, 9];
const SESSION_MIN = 1380;   // 18:00 -> 17:00 ET, the whole CME day (owner 02/12/2026: "Run all day"); the review's reading stays Globex-only
const T = { gapOn: 0.10, gapOff: 0.05, brOn: [0.80, 0.20], brOff: [0.60, 0.40], horizons: [15, 30] };
const KINDS = ['gap_up', 'gap_dn', 'br80', 'br20'];
const sgn = v => (v > 0 ? 1 : v < 0 ? -1 : 0);

function night(input) {
  const { A, n, grid0, perps, groups, beta } = input;
  const t = new Float64Array(n); for (let i = 0; i < n; i++) t[i] = A + i * MIN;
  // MNQ: each minute's close on the night's grid (a minute without a bar keeps the last close), % from its Globex open
  const rows = input.mnq, m = new Float64Array(n).fill(NaN); let ref = NaN, k = 0, last = NaN;
  while (k < rows.length && rows[k].t < A) k++;
  if (k < rows.length && rows[k].t < A + n * MIN) ref = rows[k].o;
  for (let i = 0; i < n; i++) { while (k < rows.length && rows[k].t <= t[i]) { last = rows[k].c; k++; } m[i] = last; }
  const mpct = Float64Array.from(m, v => (v / ref - 1) * 100);
  // MNQ's MACD signs (12, 26; 1/5/7/9m, read live) at each night minute
  const mt = Float64Array.from(rows, r => r.t), mc = Float64Array.from(rows, r => r.c), msig = {};
  const at = new Int32Array(n); { let q = 0; for (let i = 0; i < n; i++) { while (q + 1 < rows.length && rows[q + 1].t <= t[i]) q++; at[i] = rows.length && rows[q].t <= t[i] ? q : -1; } }
  for (const tf of TFS) { const v = rows.length ? NsbConv.macd(mt, mc, tf) : []; msig[tf] = Int8Array.from(at, q => (q >= 0 ? sgn(v[q]) : 0)); }
  // the perps: minute p of the grid for night minute i; pa = the minute before the open (each name's own open)
  const pa = Math.round((A - MIN - grid0) / MIN), P = i => pa + 1 + i;
  const gn = Math.max(0, ...Object.values(perps).map(a => a.length));
  const gt = new Float64Array(gn); for (let j = 0; j < gn; j++) gt[j] = grid0 + j * MIN;
  const names = {};
  for (const tk of Object.keys(perps)) {
    const s = perps[tk], an = s[pa], pct = new Float64Array(n).fill(NaN), lg = Float64Array.from(s, v => (v > 0 ? Math.log(v) : NaN));
    for (let i = 0; i < n; i++) { const v = s[P(i)]; pct[i] = v > 0 && an > 0 ? (v / an - 1) * 100 : NaN; }
    const sig = {};
    for (const tf of TFS) { const mv = NsbConv.macd(gt, lg, tf); sig[tf] = new Int8Array(n); for (let i = 0; i < n; i++) sig[tf][i] = sgn(mv[P(i)]); }
    names[tk] = { pct, sig, open: an };
  }
  // each group: its equal-weight composite (1-minute log returns averaged over the names with both closes), % from the opens
  const comp = {}, adj = {};
  for (const g of ['S', 'N', 'L']) {
    const list = (groups[g] || []).filter(tk => perps[tk]), out = new Float64Array(n).fill(NaN); let lvl = 0;
    for (let i = 0; i < n; i++) {
      const p = P(i); let s = 0, c = 0;
      for (const tk of list) { const a = perps[tk][p - 1], b = perps[tk][p]; if (a > 0 && b > 0) { s += Math.log(b) - Math.log(a); c++; } }
      if (c) lvl += s / c; out[i] = list.length ? (Math.exp(lvl) - 1) * 100 : NaN;
    }
    comp[g] = out; adj[g] = Float64Array.from(out, v => v / beta[g]);
  }
  // the gap (supporters in MNQ terms minus MNQ) and breadth (the share of supporters above their own open)
  const gap = Float64Array.from(adj.S, (v, i) => v - mpct[i]);
  const br = new Float64Array(n).fill(NaN), brSide = new Float64Array(n).fill(NaN);
  for (let i = 0; i < n; i++) {
    let up = 0, on = 0, val = 0; const d = sgn(mpct[i]);
    for (const tk of groups.S || []) { const x = names[tk]; if (!x) continue; const v = perps[tk][P(i)]; if (!(v > 0) || !(x.open > 0)) continue; val++; if (v > x.open) up++; if (d && sgn(v - x.open) === d) on++; }
    if (val) { br[i] = up / val; if (d) brSide[i] = on / val; }
  }
  const events = findEvents(gap, br);
  const rows2 = outcomes(m, events);
  return { n, t, m, ref, mpct, msig, names, comp, adj, gap, br, brSide, events, outcomes: rows2, summary: summarise(rows2),
           pending: events.filter(e => e.i + Math.max(...T.horizons) >= n).length };
}

function findEvents(gap, br) {   // review_daily.find_events
  const out = [], arm = { gap_up: false, gap_dn: false, br80: false, br20: false };
  for (let i = 0; i < gap.length; i++) {
    const g = gap[i], b = br[i];
    if (g === g) {
      if (g < T.gapOff) arm.gap_up = true;
      if (g > -T.gapOff) arm.gap_dn = true;
      if (arm.gap_up && g > T.gapOn) { out.push({ i, kind: 'gap_up', d: 1 }); arm.gap_up = false; }
      if (arm.gap_dn && g < -T.gapOn) { out.push({ i, kind: 'gap_dn', d: -1 }); arm.gap_dn = false; }
    }
    if (b === b) {
      if (b < T.brOff[0]) arm.br80 = true;
      if (b > T.brOff[1]) arm.br20 = true;
      if (arm.br80 && b >= T.brOn[0]) { out.push({ i, kind: 'br80', d: 1 }); arm.br80 = false; }
      if (arm.br20 && b <= T.brOn[1]) { out.push({ i, kind: 'br20', d: -1 }); arm.br20 = false; }
    }
  }
  return out;
}
function nanmean(a) { let s = 0, c = 0; for (const v of a) if (v === v) { s += v; c++; } return c ? s / c : NaN; }
function outcomes(m, ev) {   // review_daily.outcomes
  const n = m.length, H = T.horizons, base = {}, rows = [];
  for (const h of H) { const d = []; for (let i = 0; i + h < n; i++) d.push(m[i + h] - m[i]); base[h] = nanmean(d); }
  for (const e of ev) {
    if (e.i + Math.max(...H) >= n) continue;
    const r = { kind: e.kind, i: e.i, d: e.d };
    for (const h of H) { r['p' + h] = e.d * (m[e.i + h] - m[e.i]); r['b' + h] = e.d * base[h]; }
    rows.push(r);
  }
  return rows;
}
const rnd = (v, k) => Math.round(v * 10 ** k) / 10 ** k;
function summarise(rows) {   // review_daily.summarise
  const out = {};
  for (const k of KINDS) {
    const r = rows.filter(x => x.kind === k);
    if (!r.length) { out[k] = { n: 0 }; continue; }
    const mean = f => r.reduce((s, x) => s + f(x), 0) / r.length;
    out[k] = { n: r.length, p15: rnd(mean(x => x.p15), 1), p30: rnd(mean(x => x.p30), 1), b15: rnd(mean(x => x.b15), 1), b30: rnd(mean(x => x.b30), 1),
               hit30: rnd(mean(x => (x.p30 > 0 ? 1 : 0)), 2) };
  }
  return out;
}

// ---- each group's cumulative volume delta (CVD) from the CME open (owner 02/12/2026: "would it be possible for us to calculate
// cumulative volume delta for the groups"; "i want to know when each group flips from net sellers to net buyers across a 0 line";
// design notes/MNQ_GROUPS_CVD_RECORDER_DESIGN_2026-12-03.md, owner "Approve as recommended"). The minutes are the VPS
// recorder's (Backtest/live/hl_flow.py: every Hyperliquid trade by side). Each name's minute delta (buy $ - sell $) is put on
// its own scale - divided by its normal $ a minute (vol: its mean over the 10 days before) - and a group's delta is the plain
// mean over its names (equal weight, as its composite; a name that didn't trade adds 0). CVD = the running sum from the open,
// in minutes of normal volume: 0 = buyers and sellers even since the open, above = net buyers, below = net sellers.
// A flip = the line crossing 0 (yours, nothing added), counted at closed minutes only: the forming minute moves the line, never
// a mark.
// Three scales (owner 02/12/2026 approved the pane with "% of own volume" first: on the first recorded hour one QCOM block -
// $272k net against its normal ~$1.2k a minute - counted 230 "minutes" and carried the neutrals' +19 on its own):
//   'share' (default) each name's buy $ - sell $ so far as a % of all it traded so far (-100% all selling .. +100% all buying),
//           averaged over the group's names that have traded since the open (one with no volume yet is left out): every
//           name counts the same and none more than ±100%
//   'vol'   each name's delta ÷ its normal $ a minute, summed from the open: minutes of normal volume (the first design)
//   'usd'   the plain $ sum of the group's deltas (the biggest perps decide it)
//   input = { n: minutes from the open (the forming one included), closed: closed minutes (<= n), scale: 'vol' | 'share' | 'usd',
//             flow: { coin: { bu: [$ a minute], su: [...] } }, vol: { coin: $ a minute }, groups: { S: [coin], N: [...], L: [...] } }
//   -> { S: { line, usd, names }, N, L, flips: [{ i, g, d: +1 up through 0 | -1 down }] }
function cvd(input) {
  const { n, flow, vol, groups } = input, scale = input.scale || 'share', closed = Math.min(n, input.closed == null ? n : input.closed), out = { flips: [], scale };
  for (const g of ['S', 'N', 'L']) {
    const names = (groups[g] || []).filter(c => scale !== 'vol' || vol[c] > 0), line = new Float64Array(n).fill(NaN), usd = new Float64Array(n);   // (only the normal-volume scale needs vol)
    const cd = new Float64Array(names.length), cv = new Float64Array(names.length);   // each name's delta and volume so far
    let acc = 0, dol = 0;
    for (let i = 0; i < n; i++) {
      let s = 0;
      names.forEach((c, k) => {
        const f = flow[c]; if (!f) return;
        const b = f.bu[i] || 0, a = f.su[i] || 0, d = b - a;
        if (vol[c] > 0) s += d / vol[c]; dol += d; cd[k] += d; cv[k] += b + a;
      });
      if (names.length) {
        acc += s / names.length;
        if (scale === 'vol') line[i] = acc;
        else if (scale === 'usd') line[i] = dol;
        else { let r = 0, m = 0; for (let k = 0; k < names.length; k++) if (cv[k] > 0) { r += cd[k] / cv[k]; m++; } line[i] = m ? 100 * r / m : NaN; }
      }
      usd[i] = dol;
    }
    out[g] = { line, usd, names: names.length };
    let prev = 0;   // the last side the line was on (a minute exactly at 0 keeps it)
    for (let i = 0; i < closed; i++) {
      const v = line[i], sd = v > 0 ? 1 : v < 0 ? -1 : 0;
      if (!sd) continue;
      if (prev && sd !== prev) out.flips.push({ i, g, d: sd });
      prev = sd;
    }
  }
  return out;
}

window.NsbGroups = { night, findEvents, outcomes, summarise, cvd, T, KINDS, TFS, GLOBEX_MIN, SESSION_MIN };
})();
