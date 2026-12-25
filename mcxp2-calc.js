/* Pattern 2 engine (owner's 3m rule, v3) for the Signal Board, run in the browser on 1-minute bars. Closed bars only.
   SHORT at a 3m close: the 3m EMA 8-47 wave crosses down through the 3m EMA 21-47 wave while that is above 0 (blue), with the 3h and 1D EMA 5-8 waves
   below 0 and the 7m and 9m EMA 21-47 waves below 0. LONG = the mirror (21-47 below 0, yellow; owner 23/12). Bars are counted from the session open
   (`anchor` ms after 00:00 UTC; MCX 03:30 UTC = 09:00 IST). Daily wave from daily candles before today. One trade at a time per market; target and stop
   as a share of the entry price; stop first when both touch in one minute; flat `flatMin` minutes before the session's last minute; no entries in the
   last `noNewMin` minutes. */
(function (G) {
  const MIN = 60000, DAY = 86400000;
  function emaPair(a, b) { return { a, b, ka: 2 / (a + 1), kb: 2 / (b + 1), ea: NaN, eb: NaN }; }
  function closedWaves(m, anchor, tf, pairs) {
    // per minute: the value of each pair's wave as of the last CLOSED tf bar (the minute that completes a bar counts it)
    const n = m.t.length, out = pairs.map(() => new Float64Array(n).fill(NaN)), st = pairs.map(p => emaPair(p[0], p[1]));
    const key = t => { const d = Math.floor((t - anchor) / DAY); return d * 100000 + Math.floor((t - anchor - d * DAY) / MIN / tf); };
    for (let i = 0; i < n; i++) {
      const k = key(m.t[i]), kn = i + 1 < n ? key(m.t[i + 1]) : null;
      const barEnd = (Math.floor((m.t[i] - anchor) / DAY) * DAY + anchor) + (Math.floor(((m.t[i] - anchor) % DAY + DAY) % DAY / MIN / tf) + 1) * tf * MIN;
      const done = m.t[i] + MIN >= barEnd || (kn !== null && kn !== k);
      st.forEach((s, j) => {
        if (done) { s.ea = isNaN(s.ea) ? m.c[i] : s.ea + s.ka * (m.c[i] - s.ea); s.eb = isNaN(s.eb) ? m.c[i] : s.eb + s.kb * (m.c[i] - s.eb); }
        out[j][i] = s.ea - s.eb;
      });
    }
    return out;
  }
  function dailyWave(m, anchor, daily) {        // EMA 5-8 of daily closes BEFORE each minute's session day
    const n = m.t.length, out = new Float64Array(n).fill(NaN), sd = t => Math.floor((t - anchor) / DAY);
    const rows = daily.slice().sort((x, y) => x[0] - y[0]); let e5 = NaN, e8 = NaN, j = 0, val = NaN;
    for (let i = 0; i < n; i++) {
      const d = sd(m.t[i]);
      while (j < rows.length && sd(rows[j][0]) < d) { const c = rows[j][1]; e5 = isNaN(e5) ? c : e5 + 2 / 6 * (c - e5); e8 = isNaN(e8) ? c : e8 + 2 / 9 * (c - e8); val = e5 - e8; j++; }
      out[i] = val;
    }
    return out;
  }
  function compute(m, opt) {
    // m: {t[], o[], h[], l[], c[]} ms UTC, oldest first. opt: {anchor, daily:[[t ms, close]], tgt, stp (shares of price), tick, flatMin, noNewMin, sessionEnd(t)->ms}
    const n = m.t.length, A = opt.anchor;
    const [f3, s3] = closedWaves(m, A, 3, [[8, 47], [21, 47]]), [y7] = closedWaves(m, A, 7, [[21, 47]]), [y9] = closedWaves(m, A, 9, [[21, 47]]);
    const [u3h] = closedWaves(m, A, 180, [[5, 8]]), d1 = dailyWave(m, A, opt.daily);
    const key3 = t => { const d = Math.floor((t - A) / DAY); return d * 100000 + Math.floor((t - A - d * DAY) / MIN / 3); };
    const sig = new Int8Array(n); let pf = NaN, ps = NaN;
    const trades = [], state = new Array(n);
    let pos = null;
    for (let i = 0; i < n; i++) {
      const t = m.t[i], end3 = i + 1 >= n ? (t + MIN) % (3 * MIN) === (A % (3 * MIN)) : key3(m.t[i + 1]) !== key3(t) || t + MIN >= (Math.floor((t - A) / (3 * MIN)) + 1) * 3 * MIN + A;
      const bear = u3h[i] < 0 && d1[i] < 0 && y7[i] < 0 && y9[i] < 0, bull = u3h[i] > 0 && d1[i] > 0 && y7[i] > 0 && y9[i] > 0;
      const se = opt.sessionEnd(t), late = t + MIN > se - opt.noNewMin * MIN;
      if (pos && i > pos.i) {                                  // manage the open trade on this minute
        const k = pos.side, hitS = k < 0 ? m.h[i] >= pos.stop : m.l[i] <= pos.stop, hitT = k < 0 ? m.l[i] <= pos.target : m.h[i] >= pos.target;
        const flat = t + MIN >= se - opt.flatMin * MIN;
        if (hitS || hitT || flat) { const px = hitS ? pos.stop : hitT ? pos.target : m.c[i]; trades.push({ ...pos, out: t + MIN, exit: px, why: hitS ? 'stop' : hitT ? 'target' : 'session end', pts: (px - pos.entry) * k }); pos = null; }
      }
      if (end3) {
        if (!isNaN(pf) && !late) {
          if (pf >= ps && f3[i] < s3[i] && s3[i] > 0 && bear) sig[i] = -1;
          else if (pf <= ps && f3[i] > s3[i] && s3[i] < 0 && bull) sig[i] = 1;
        }
        pf = f3[i]; ps = s3[i];
      }
      if (sig[i] && !pos) {
        const k = sig[i], e = m.c[i], tk = opt.tick, rt = v => Math.round(v / tk) * tk;
        pos = { i, side: k, t: t + MIN, entry: e };
        const tg = opt.tgtPts != null ? opt.tgtPts : e * opt.tgt, sp = opt.stpPts != null ? opt.stpPts : e * opt.stp;
        pos.target = rt(e - k * -tg); pos.stop = rt(e - k * sp);
      }
      state[i] = { f3: f3[i], s3: s3[i], y7: y7[i], y9: y9[i], u3h: u3h[i], d1: d1[i], bear, bull };
    }
    return { sig, trades, open: pos, state, f3, s3 };
  }
  G.MCXP2 = { compute };
})(window);
