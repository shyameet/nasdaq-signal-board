// Prop maths fleets: a view of the Paper page, US futures (owner 1/12/2026: "run paper fleets for the 25K and 50K accounts ...
// the new Nasdaq funded strategy similar to gold ... Nasdaq, S&P 500, crude oil, silver, Dow Jones ... paper testing as walk
// forward from tomorrow on our paper fleet website ... for both 25K and 50K accounts").
// PAPER ONLY - nothing here trades. Every 25K and 50K plan with no daily loss limit x one market = one LINE, one paper account
// at a time: buy the plan's evaluation and pass it with MGM 1st on Nasdaq (MNQ), then trade the funded account on the line's
// market (prop maths: Nasdaq, S&P 500, Dow, crude oil, silver; gold = the live gold rule); when an account ends, the next
// evaluation is bought the next session. Settings frozen on 1 Dec 2026 (frozen_settings_2026-12-01.json), walk-forward from the
// 1 Dec 2026 session. The VPS replays each session after the close and writes the record below; this page only shows it.
//
// The record: data/propfleet/fleets.json = what the fleet engine's run() writes (propfleet\engine\chain.py, run(start='2026-12-01'))
// {
//   "kind": "propfleet" (chain.py before 1 Dec wrote none: then "basis" naming PROPFLEET / chain.py marks it), "paper": true,
//   "built_ct": "2026-12-01 18:45" (Chicago time; "built" = the machine's clock, shown without a zone), "start": "2026-12-01",
//   "end": "2026-12-23" | null (the last session in the record), "data_end": {"NQ": "2026-12-22", ..., "GC": "2026-12-23",
//   "MGM1": "2026-12-23"} (the last session each market's prices are in for; MGM1 = the evaluations' Nasdaq paths),
//   "dates": ["2026-12-01", ...] (the fleet calendar: every equity array below has one value per date),
//   "lines": [{"plan": "Topstep 50K", "size": "50K", "root": "NQ", "market": "Nasdaq", "key": "NQ|275", "aim": 275, "mode": "pmcut"
//     | "cut" (gold), "flagged": false (failed the 2019-24 check), "firm": "Topstep", "price": 49, "act": 149,
//     "eval": {"T": 3000, "DD": 2000, "min_days", "cons", "micros", "points"}, "card": {"price", "act", "dd", "target", "monthly"} (optional),
//     "state": {"stage": "eval" | "funded", "start": date | null (null = the next account starts the next session, "note" says so),
//               "day": sessions used, "bal": P&L from the account's start (0), "room", eval: "target", "need";
//               funded: "floor", "payouts", "paid", "next_payout": {"rule", "need", "need_days", "need_cycle", "day_min"},
//               "next_trade": {"micros", "target", "stop"}},
//     "accounts": [{"type": "eval", "start", "end", "result": "pass" | "fail" | "timeout" | "open", "days" (traded), "sessions",
//                   "bal", "cost" (Topstep billed again every 21 sessions open), "act" (on a pass)}
//                | {"type": "funded", "start", "end", "result": "lost" | "emptied" | "live" | "open", "days", "sessions",
//                   "payouts": [["2026-12-09", 450.0], ...] (to us, after the split), "paid", "cost": 0}],
//     "totals": {"evals", "passed", "failed", "funded", "lost", "emptied", "live", "payouts_n", "payouts", "fees", "activations",
//                "money"} (money = payouts - evaluation fees - activations), "picks": [["2026-12", "T2", 10]], "pick_now": {...},
//     "baseline": {"start", "end", "months", totals..., "pass_rate", "per_month": {...}} (the line's own 2025-26 history, same engine),
//     "equity": {"money": [$ to date a date], "bal": [the open account's P&L a date], "stage": "EEF-..." (E evaluation, F funded,
//                - no session of its own that date), "pl": [the day's P&L a date] (optional: without it the page takes the balance step)}},
//    {"plan": ..., "root": "GC", "key": null, "why": "not allowed / no line"} (a line that does not run)],
//   "summary": {...}, "total": {...}   (the page sums the lines itself, so its switches work; "total" is checked against that sum),
//   "waiting": ["plain note", ...] and "data_notes": [{"kind": "market_paused" | "line_wait" | "mgm1_gap" | "mgm1_waiting" |
//     "ledger_changed" | "accepted_gap" | "stale" | "info", "text": one plain sentence, "root"?, "date"?}] (shown above the cards, by
//     kind; "info" = information only - an estimated roll gap, a session published with a data warning, a thin tick file - shown
//     quietly below the others and never in "waiting"), "stale": {"newest_data": date} (the runner saw the
//   data more than one session behind), "held": {"why", "since_ct", "last_good_end"} (the daily run failed at a step: the record is
//   the last good one, a 'Paused' banner says so), "ledger": {"mismatches": n, "lines_flagged": n, "accepted": [{"run", "reason", "n"}]}
//   (published results that changed: a 'Results changed' banner; accepted = a checked data correction re-based them)
// }
// The page also says the numbers are out of date when the newest market's prices are more than one closed session behind now.
// The older shape below is read too (the made-up sample data/propfleet/fleets_sample.json, opened with ?pf=sample):
// {
//   "kind": "propfleet", "v": 1, "paper": true, "sample": true (only in the sample),
//   "start": "2026-12-01", "frozen": "2026-12-01", "through": "2026-12-23" | null, "built_ct": "2026-12-23 18:45",
//   "sessions": ["2026-12-01", ...],                       the sessions replayed so far
//   "eval_rule": "MGM 1st on Nasdaq (MNQ), passing mode: ...",   optional, plain words
//   "lines": [{
//     "id": "Lucid Flex 25K|NQ", "plan": "Lucid Flex 25K", "firm": "Lucid", "size": "25K", "root": "NQ"  (NQ ES YM CL SI GC),
//     "mode": "pmcut" | "cut", "aim": 250 (the daily win $, gold 0), "flagged": false (true = failed the 2019-24 check),
//     "off": "Gold is not allowed at this firm"     (a line that does not run: no state / accounts / equity),
//     "card": {"price": 70, "act": 0, "dd": 1000, "target": 1250}   optional plan card, "rule": "..." optional funded text,
//     "state": {"phase": "eval" | "funded", "acct": 3, "day": 2 (0 = starts the next session), "balance": 25310.0,
//               "start": 25000, "room": 1310.0, "need": 940.0 (eval: $ still needed to pass; funded: to the next payout or null)},
//     "accounts": [{"n": 1, "phase": "eval" | "funded", "start": "2026-12-01", "end": "2026-12-02" | null,
//                   "result": "open" | "passed" | "failed" | "lost" | "emptied" | "closed", "days": 2,
//                   "payouts": [{"date": "2026-12-09", "amount": 450.0}] (after the split), "cost": 70.0 (evaluation price / activation)}],
//     "totals": {"evals": 3, "passed": 1, "failed": 1, "funded": 1, "lost": 0, "funded_days": 6, "n_payouts": 1,
//                "payouts": 450.0, "fees": 210.0, "activations": 0.0, "money": 240.0}   money = payouts - fees - activations,
//     "equity": [["2026-12-01", -70.0 (money to date), 24850.0 (the account's balance), "E" | "F", -150.0 (its day P&L), 1 (account n)], ...]
//   }],
//   "summary": {"all": {...totals}, "by_plan": {...}, "by_root": {...}}   (the page sums the lines itself, so its switches work)
// }
// Common alternative names (evals_bought, evals_passed, funded_accounts, kind / status for phase, [date, amount] payouts,
// equity as objects) are read too, and missing totals are summed from the accounts. A record that starts before the settings
// were frozen (a replay of past sessions, e.g. chain.py history / sample) gets a PAST REPLAY band: it is not walk-forward.
(function (root) {
  'use strict';
  // Russell 2000 (added 1 Dec 2026, its lines start later: the record's 'starts') sits with the other index markets
  const MKT = [['NQ', 'Nasdaq'], ['ES', 'S&P 500'], ['YM', 'Dow'], ['RTY', 'Russell 2000'], ['CL', 'Crude oil'], ['SI', 'Silver'], ['GC', 'Gold']];
  const MKT_NAME = Object.fromEntries(MKT), MKT_ORDER = MKT.map(m => m[0]);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ok = v => typeof v === 'number' && isFinite(v);
  const num = v => { const x = typeof v === 'string' && v.trim() !== '' ? Number(v) : v; return ok(x) ? x : null; };
  const int = v => ok(v) ? String(Math.round(v)) : '–';
  const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const usd0 = v => !ok(v) ? '–' : (v < -0.5 ? '−$' : '$') + Math.round(Math.abs(v)).toLocaleString('en-US');
  const sgn0 = v => !ok(v) ? '–' : (v > 0.5 ? '+$' : v < -0.5 ? '−$' : '$') + Math.round(Math.abs(v)).toLocaleString('en-US');
  const k$ = v => !ok(v) ? '' : Math.abs(v) >= 999.5 ? (v < 0 ? '−' : '+') + (Math.abs(v) / 1000).toFixed(Math.abs(v) >= 9995 ? 0 : 1) + 'k'
    : (v > 0.5 ? '+' : v < -0.5 ? '−' : '') + Math.round(Math.abs(v));
  const cls = v => ok(v) ? (v > 0.5 ? 'up' : v < -0.5 ? 'down' : 'zero') : 'zero';
  const dOf = (s, o) => isDate(s) ? new Date(s + 'T12:00:00Z').toLocaleDateString('en-GB', Object.assign({ timeZone: 'UTC' }, o)) : '–';
  const dShort = s => dOf(s, { day: 'numeric', month: 'short' });                       // "1 Dec"
  const dDay = s => dOf(s, { weekday: 'short', day: 'numeric', month: 'short' });      // "Tue 1 Dec"
  const dLong = s => dOf(s, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const addD = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const wd = s => new Date(s + 'T12:00:00Z').getUTCDay();
  const mktName = r => MKT_NAME[r] || String(r || '');
  // plain plan names: "FN Rapid Pro 50K (now)" -> "FundedNext Rapid Pro" (the size has its own switch and label)
  const planName = p => String(p || '').replace(/\s*\(now\)\s*/i, ' ').replace(/\b\d+K\b/, ' ').replace(/^FN\b/, 'FundedNext').replace(/\s+/g, ' ').trim();
  const sizeOf = L => L.size || ((String(L.plan || '').match(/\b(\d+K)\b/) || [])[1]) || '';
  // a plan price as the firm writes it: $49, $84.99, $130.20
  const usdP = v => !ok(v) ? '–' : '$' + (Math.abs(v - Math.round(v)) < 0.005 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2));
  // the prop maths entry windows (rahul_cal/pm_lines.py TIMES, New York time): in at, the evening before the session's day?, flat by
  const TIMES = { T1: ['18:00', 1, '08:10'], T2: ['18:00', 1, '15:35'], T3: ['18:15', 1, '15:35'], T4: ['18:15', 1, '08:10'], T5: ['20:00', 1, '08:10'],
    T6: ['03:00', 0, '09:25'], T7: ['09:30', 0, '11:30'], T8: ['09:30', 0, '15:35'], T9: ['10:00', 0, '15:35'] };
  const timeTxt = tn => { const t = TIMES[tn]; return t ? `in at ${t[0]} New York time${t[1] ? ' the evening before' : ''}, flat by ${t[2]}` : ''; };
  // the plan says gold runs only where the firm allows it (not FundedNext, not MFFU)
  const NO_GOLD = /^(FN|FundedNext|MFFU|MyFundedFutures)\b/i;
  const offText = (why, rootName) => { const s = String(why || '').trim(); return rootName === 'GC' && /not allowed|no line/i.test(s) ? 'Gold is not allowed at this firm' : s || 'Not run'; };

  // ---------------------------------------------------------------- reading the record
  const pickNum = (o, ...ks) => { for (const k of ks) { const v = o ? num(o[k]) : null; if (v != null) return v; } return null; };
  const phaseOf = v => { const s = String(v || '').toLowerCase(); return /^f(und|$)/.test(s) ? 'funded' : /^e(val|$)/.test(s) ? 'eval' : 'none'; };
  function normPay(p) {
    if (Array.isArray(p)) return isDate(p[0]) && ok(num(p[1])) ? { date: p[0], amount: num(p[1]) } : null;
    if (p && typeof p === 'object') { const d = p.date || p.d, a = pickNum(p, 'amount', 'amt', 'usd', 'paid'); return isDate(d) && a != null ? { date: d, amount: a } : null; }
    return null;
  }
  function normAcct(a, i) {
    const pays = (Array.isArray(a.payouts) ? a.payouts : []).map(normPay).filter(Boolean);
    const res = String(a.result || a.how || a.why || (a.end ? 'ended' : 'open')).toLowerCase();
    return { n: pickNum(a, 'n', 'no', 'acct') || i + 1, phase: phaseOf(a.phase || a.kind || a.type || a.stage),
      start: isDate(a.start) ? a.start : isDate(a.bought) ? a.bought : null, end: isDate(a.end) ? a.end : isDate(a.ended) ? a.ended : null,
      result: res, days: pickNum(a, 'sessions', 'days', 'n_days'), traded: pickNum(a, 'days'), payouts: pays, cost: pickNum(a, 'cost', 'price', 'fee') || 0,
      act: /pass/.test(res) ? pickNum(a, 'act', 'activation') || 0 : 0,
      prov: a.provisional === true };   // chain.py: ended on its market's newest session, so it can still change when the next one comes in
  }
  function normEq(e, dates) {
    let rows = [];
    if (Array.isArray(e)) rows = e.map(r => Array.isArray(r) ? { d: r[0], money: num(r[1]), bal: num(r[2]), ph: r[3], pl: num(r[4]), n: num(r[5]) }
      : r && typeof r === 'object' ? { d: r.date || r.d, money: pickNum(r, 'money', 'cash', 'net'), bal: pickNum(r, 'balance', 'bal'),
        ph: r.phase || r.ph, pl: pickNum(r, 'pl', 'day_pl', 'day'), n: pickNum(r, 'acct', 'n') } : null);
    else if (e && Array.isArray(e.dates)) rows = e.dates.map((d, i) => ({ d, money: num((e.money || [])[i]), bal: num((e.balance || [])[i]),
      ph: (e.phase || [])[i], pl: num((e.pl || [])[i]), n: num((e.acct || [])[i]) }));
    else if (e && Array.isArray(e.money) && Array.isArray(dates))   // chain.py: one value a record date; stage 'E' / 'F' / '-' (no row: market closed, no data yet, not started)
      rows = dates.map((d, i) => ({ d, money: num(e.money[i]), bal: num((e.bal || [])[i]), ph: (typeof e.stage === 'string' ? e.stage[i] : (e.stage || [])[i]) || '',
        pl: num((e.pl || [])[i]), n: num((e.acct || [])[i]) })).filter(r => r.ph !== '-');
    return rows.filter(r => r && isDate(r.d) && r.money != null).map(r => Object.assign(r, { ph: /^f/i.test(String(r.ph || '')) ? 'F' : /^e/i.test(String(r.ph || '')) ? 'E' : '' }))
      .sort((a, b) => a.d < b.d ? -1 : a.d > b.d ? 1 : 0);
  }
  function totalsFrom(accts) {
    const ev = accts.filter(a => a.phase === 'eval'), fu = accts.filter(a => a.phase === 'funded');
    const pays = fu.concat(ev).flatMap(a => a.payouts);
    const fees = ev.reduce((s, a) => s + (a.cost || 0), 0), acts = fu.reduce((s, a) => s + (a.cost || 0), 0) + ev.reduce((s, a) => s + (a.act || 0), 0), paid = pays.reduce((s, p) => s + p.amount, 0);
    return { evals: ev.length, passed: ev.filter(a => /pass/.test(a.result)).length, failed: ev.filter(a => /fail/.test(a.result)).length,
      funded: fu.length, lost: fu.filter(a => /lost|blow|fail/.test(a.result)).length, funded_days: fu.reduce((s, a) => s + (a.days || 0), 0),
      n_payouts: pays.length, payouts: paid, fees, activations: acts, money: paid - fees - acts };
  }
  function normLine(L, dates, engRec) {
    const off = L.off ? String(L.off) : L.key === null || L.run === false || (L.why && !L.key && !L.accounts) ? offText(L.why, L.root) : null;
    const accounts = (Array.isArray(L.accounts) ? L.accounts : []).map(normAcct).sort((a, b) => (a.start || '') < (b.start || '') ? -1 : (a.start || '') > (b.start || '') ? 1 : a.n - b.n);
    const tf = totalsFrom(accounts), t0 = L.totals || {};
    const totals = {
      evals: pickNum(t0, 'evals', 'evals_bought', 'bought'), passed: pickNum(t0, 'passed', 'evals_passed'), failed: pickNum(t0, 'failed', 'evals_failed'),
      funded: pickNum(t0, 'funded', 'funded_accounts'), lost: pickNum(t0, 'lost', 'funded_lost'), funded_days: pickNum(t0, 'funded_days'),
      n_payouts: pickNum(t0, 'n_payouts', 'payouts_n', 'payout_count'), payouts: pickNum(t0, 'payouts_usd', 'paid', 'payouts'),
      fees: pickNum(t0, 'fees', 'eval_fees'), activations: pickNum(t0, 'activations', 'act'), money: pickNum(t0, 'money', 'net') };
    for (const k in totals) if (totals[k] == null) totals[k] = tf[k];
    if (pickNum(t0, 'money', 'net') == null) totals.money = totals.payouts - totals.fees - totals.activations;
    const st = L.state || L.now || {};
    // chain.py writes balances as P&L from the account's start (0); the page shows the account's dollars (25K / 50K + P&L). A real
    // balance is never below the size minus its drawdown, so a value under half the size can only be P&L from 0.
    const base = (parseInt(sizeOf(L), 10) || 0) * 1000;
    const absBal = v => v == null ? null : engRec && base && Math.abs(v) < base / 2 ? base + v : v;
    const equity = normEq(L.equity, dates);
    if (engRec) {
      const starts = new Set(accounts.map(a => a.start)), paidOn = new Set(accounts.flatMap(a => a.payouts.map(p => p.date)));
      let prev = null;
      for (const e of equity) {   // no 'pl' in the record: the day's P&L from the balance step inside one account (a payout day has none:
        e.bal = absBal(e.bal);    // the balance also drops by the gross payout, and the record keeps only the payout after the split)
        if (e.pl == null) e.pl = e.bal == null ? null : starts.has(e.d) ? e.bal - base : paidOn.has(e.d) || prev == null ? null : e.bal - prev;
        prev = e.bal;
      }
    }
    const started = !off && (equity.length > 0 || accounts.length > 0);
    const stDate = isDate(st.start) ? st.start : null;
    const np = st.next_payout && typeof st.next_payout === 'object' ? st.next_payout : null;
    const nt = st.next_trade && typeof st.next_trade === 'object' ? st.next_trade : null;
    let state = started ? { phase: phaseOf(st.phase || st.kind || st.status || st.stage), acct: pickNum(st, 'acct', 'n'), day: pickNum(st, 'day', 'days'),
      balance: absBal(pickNum(st, 'balance', 'bal')), room: pickNum(st, 'room'),
      need: pickNum(st, 'need', 'to_pass') != null ? pickNum(st, 'need', 'to_pass') : pickNum(np, 'need'),
      waiting: engRec && !stDate && !(pickNum(st, 'day', 'days') > 0), note: st.note ? String(st.note) : '',
      dataWait: typeof st.waiting === 'string' && st.waiting ? st.waiting : '',   // chain.py: the line waits for data that is not in yet
      pay: np ? { need: pickNum(np, 'need'), days: pickNum(np, 'need_days'), cycle: pickNum(np, 'need_cycle'), dayMin: pickNum(np, 'day_min') } : null,
      next: nt ? { micros: pickNum(nt, 'micros'), target: pickNum(nt, 'target'), stop: pickNum(nt, 'stop') } : null }
      : { phase: 'none' };
    if (started && state.phase === 'none' && accounts.length) {  // no state in the record: from its last account
      const a = accounts[accounts.length - 1], open = a.result === 'open' && !a.end;
      state = { phase: open ? a.phase : /pass/.test(a.result) ? 'funded' : 'eval', acct: null, day: open ? a.days : 0, balance: null, room: null, need: null };
    }
    // the plan card: the record's "card" first, else chain.py's price / act / eval {T, DD}; Topstep bills the evaluation again every
    // 21 sessions it stays open (pe_map MONTHLY = Topstep, TradeDay)
    const c0 = L.card && typeof L.card === 'object' ? L.card : {}, ev0 = L.eval && typeof L.eval === 'object' ? L.eval : {};
    const card = { price: pickNum(c0, 'price') != null ? pickNum(c0, 'price') : num(L.price), act: pickNum(c0, 'act', 'activation') != null ? pickNum(c0, 'act', 'activation') : num(L.act),
      dd: pickNum(c0, 'dd', 'DD', 'drawdown') != null ? pickNum(c0, 'dd', 'DD', 'drawdown') : pickNum(ev0, 'DD', 'dd'),
      target: pickNum(c0, 'target', 'T') != null ? pickNum(c0, 'target', 'T') : pickNum(ev0, 'T', 'target'),
      monthly: typeof c0.monthly === 'boolean' ? c0.monthly : /^(Topstep|TradeDay)\b/i.test(String(L.firm || L.plan || '')) };
    const picks = (Array.isArray(L.picks) ? L.picks : []).filter(p => Array.isArray(p) && /^\d{4}-\d{2}$/.test(String(p[0]))).map(p => ({ month: String(p[0]), time: String(p[1] || ''), micros: num(p[2]) }));
    const pdt = L.pick_data_to && typeof L.pick_data_to === 'object' ? L.pick_data_to : {};
    for (const p of picks) if (isDate(pdt[p.month])) p.dataTo = pdt[p.month];
    const pn = L.pick_now && typeof L.pick_now === 'object' && /^\d{4}-\d{2}$/.test(String(L.pick_now.month)) ? L.pick_now : null;
    if (pn && !picks.some(p => p.month === pn.month)) picks.push({ month: String(pn.month), time: pn.time ? String(pn.time) : '', micros: num(pn.micros), now: true, dataTo: isDate(pn.data_to) ? pn.data_to : null });
    // the evaluation as chain.py runs it: micros and points of MGM 1st, at most 30 sessions
    const evr = { micros: pickNum(ev0, 'micros'), tp: Array.isArray(ev0.points) ? num(ev0.points[0]) : null, sp: Array.isArray(ev0.points) ? num(ev0.points[1]) : null };
    // chain.py forward(): a closed account or a month pick already published that the newest run gives differently (append-only ledger)
    const led = L.ledger && typeof L.ledger === 'object' ? { ok: L.ledger.ok !== false, n: Array.isArray(L.ledger.mismatches) ? L.ledger.mismatches.length : 0 } : null;
    const aim = num(L.aim);
    return { id: String(L.id || `${L.plan}|${L.root}`), plan: String(L.plan || ''), firm: String(L.firm || ''), size: sizeOf(L), root: String(L.root || ''),
      mode: String(L.mode || (L.root === 'GC' ? 'cut' : 'pmcut')), aim, flagged: L.flagged === true || L.ok === false, off,
      card: card.price != null || card.dd != null || card.target != null ? card : null, rule: L.rule ? String(L.rule) : null, picks, evr,
      changed: !off && led && !led.ok ? led.n || 1 : 0,
      baseline: L.baseline && typeof L.baseline === 'object' && L.baseline.per_month ? L.baseline : null,
      baselineTick: L.baseline_tick && typeof L.baseline_tick === 'object' && L.baseline_tick.per_month ? L.baseline_tick : null,
      last: equity.length ? equity[equity.length - 1].d : null,
      state, accounts: off ? [] : accounts, totals: off ? null : totals, equity: off ? [] : equity, started,
      starts: isDate(L.starts) ? L.starts : null };   // chain.py: a market added after the walk-forward began starts on this session
  }
  const builtTxt = (s, zone) => { const m = /^(\d{4}-\d{2}-\d{2})[ T](\d{2}:\d{2})/.exec(String(s || '')); return m ? `${dDay(m[1])} ${m[2]}${zone}` : String(s || '') + zone; };
  function norm(j) {
    if (!j || typeof j !== 'object') return null;
    const eng = /PROPFLEET|chain\.py/i.test(String(j.basis || ''));   // the fleet engine's run() record (chain.py)
    if ((j.kind !== 'propfleet' && !(j.kind == null && eng)) || j.paper !== true || !Array.isArray(j.lines)) return null;
    const dates = Array.isArray(j.sessions) ? j.sessions : Array.isArray(j.dates) ? j.dates : [];
    const lines = j.lines.filter(L => L && typeof L === 'object' && L.plan && L.root).map(L => normLine(L, dates, eng));
    // a gold box the record leaves out, at a firm that does not allow gold (the plan): 'not run', not an empty box
    if (lines.some(L => L.root === 'GC')) {
      for (const p of [...new Set(lines.map(L => L.plan))]) {
        const any = lines.find(L => L.plan === p);
        if (!lines.some(L => L.plan === p && L.root === 'GC') && NO_GOLD.test(any.firm || any.plan))
          lines.push(normLine({ plan: p, size: any.size, firm: any.firm, root: 'GC', mode: 'cut', key: null, why: 'not allowed' }, dates, eng));
      }
    }
    const sessions = dates.filter(isDate).sort();
    const start = isDate(j.start) ? j.start : '2026-12-01', frozen = isDate(j.frozen) ? j.frozen : '2026-12-01';
    // the record's own total against the page's sum of its lines (a field the page misreads shows here, not as quiet zeros)
    const tot = j.total && typeof j.total === 'object' ? j.total : null, run = lines.filter(L => !L.off && L.started);
    const sum = k => run.reduce((s, L) => s + (L.totals[k] || 0), 0);
    const mism = tot ? [['money', 'money'], ['evals', 'evals'], ['passed', 'passed'], ['payouts', 'payouts']].filter(([k, tk]) => num(tot[tk]) != null && Math.abs(sum(k) - num(tot[tk])) > 1).map(x => x[0]) : [];
    const h = j.held && typeof j.held === 'object' ? j.held : null;
    const acc = j.ledger && Array.isArray(j.ledger.accepted) ? j.ledger.accepted.filter(x => x && typeof x === 'object') : [];
    return { sample: j.sample === true, note: j.note ? String(j.note) : '', start, frozen, replay: start < frozen, eng,
      through: isDate(j.through) ? j.through : isDate(j.end) ? j.end : sessions[sessions.length - 1] || null,
      built: j.built_ct ? builtTxt(j.built_ct, ' CT') : j.built ? builtTxt(j.built, '') : '', sessions,
      dataEnd: j.data_end && typeof j.data_end === 'object' ? j.data_end : null, evalRule: j.eval_rule ? String(j.eval_rule) : '', lines, withheld: j.withheld === true,
      mismatch: mism,
      // chain.py: plain notes on data that is not in yet (a missing MGM1 row: the evaluations wait; time lines behind the base lines)
      waiting: (Array.isArray(j.waiting) ? j.waiting : []).filter(s => typeof s === 'string' && s).map(String),
      // the runner: the same notes with their kind (market_paused, mgm1_gap, mgm1_waiting, accepted_gap, stale)
      notes: (Array.isArray(j.data_notes) ? j.data_notes : []).filter(n => n && typeof n === 'object' && typeof n.text === 'string' && n.text)
        .map(n => ({ kind: String(n.kind || ''), text: String(n.text) })),
      // the runner: an earlier step failed, so these are the last good numbers ('paused since ..., last good data ...')
      held: h ? { why: String(h.why || ''), since: h.since_ct ? String(h.since_ct) : '', lastGood: isDate(h.last_good_end) ? h.last_good_end : null } : null,
      staleRec: j.stale && typeof j.stale === 'object' && isDate(j.stale.newest_data) ? j.stale.newest_data : null,
      // chain.py forward(): published results that changed (the append-only ledger): lines flagged and differences; 'accepted' =
      // a checked data correction that re-based the ledger
      ledger: j.ledger && typeof j.ledger === 'object' ? { lines: num(j.ledger.lines_flagged) || 0, n: num(j.ledger.mismatches) || 0,
        accepted: acc.map(x => ({ run: String(x.run || ''), reason: String(x.reason || ''), n: num(x.n) })) } : null };
  }

  // ---------------------------------------------------------------- what the switches pick, and the sums
  const plansOf = (D, size) => {  // plan names in the record's order, 25K first
    const seen = [];
    for (const L of D.lines) if ((size === 'all' || L.size === size) && !seen.some(p => p.plan === L.plan)) seen.push({ plan: L.plan, size: L.size, firm: L.firm });
    const zo = z => z === '25K' ? 0 : z === '50K' ? 1 : 2;
    return seen.map((p, i) => [p, i]).sort((a, b) => zo(a[0].size) - zo(b[0].size) || a[1] - b[1]).map(x => x[0]);
  };
  const rootsOf = D => MKT_ORDER.filter(r => D.lines.some(L => L.root === r)).concat([...new Set(D.lines.map(L => L.root))].filter(r => !MKT_ORDER.includes(r)));
  const inView = (L, f) => (f.size === 'all' || L.size === f.size) && (f.mkt === 'all' || L.root === f.mkt);
  function sumOf(lines) {
    const run = lines.filter(L => !L.off && L.started), t = { evals: 0, passed: 0, failed: 0, funded: 0, lost: 0, funded_days: 0, n_payouts: 0, payouts: 0, fees: 0, activations: 0, money: 0 };
    for (const L of run) for (const k in t) t[k] += L.totals[k] || 0;
    const running = run.filter(L => L.state.phase === 'eval' && L.accounts.some(a => a.phase === 'eval' && a.result === 'open')).length;
    return Object.assign(t, { lines: lines.filter(L => !L.off).length, started: run.length, running,
      inEval: run.filter(L => L.state.phase === 'eval').length, inFunded: run.filter(L => L.state.phase === 'funded').length });
  }
  function bestWorst(lines) {
    const run = lines.filter(L => !L.off && L.started);
    if (!run.length) return { best: null, worst: null };
    let best = run[0], worst = run[0];
    for (const L of run) { if (L.totals.money > best.totals.money) best = L; if (L.totals.money < worst.totals.money) worst = L; }
    return { best, worst: run.length > 1 ? worst : null };
  }
  const lineName = L => `${planName(L.plan)} ${L.size} · ${mktName(L.root)}`;
  const chipOf = L => {
    if (L.off) return '<span class="pf-ch off">not run</span>';
    if (!L.started) return '<span class="pf-ch no">not started</span>';
    const s = L.state, ph = s.phase === 'funded' ? 'fu' : s.phase === 'eval' ? 'ev' : 'no';
    const w = s.phase === 'funded' ? 'Funded' : s.phase === 'eval' ? 'Eval' : 'Waiting';
    return `<span class="pf-ch ${ph}">${w} · ${ok(s.day) && s.day > 0 ? 'day ' + int(s.day) : 'next session'}</span>`;
  };
  const chipTitle = L => {
    if (L.off) return L.off;
    if (!L.started) return L.starts ? `starts with the ${dDay(L.starts)} session (added after the walk-forward began)` : 'starts with the first session of the walk-forward';
    const s = L.state;
    const w = s.phase === 'funded' ? 'Funded account' : 'Evaluation';
    return `${w}${ok(s.day) && s.day > 0 ? `, ${int(s.day)} session${s.day === 1 ? '' : 's'} so far` : ', starts the next session'}${L.last ? `; numbers to the ${dDay(L.last)} session` : ''}`;
  };

  // ---------------------------------------------------------------- the answer cards
  function cardsHtml(D, f) {
    const lines = D.lines.filter(L => inView(L, f)), t = sumOf(lines), bw = bestWorst(lines);
    const none = !t.started;
    const card = (cl, lbl, val, sub, extra, attr) => `<div class="pf-card ${cl}"${attr || ''}><span class="pf-lbl">${lbl}</span><span class="pf-val">${val}</span>${extra || ''}<span class="pf-sub">${sub}</span></div>`;
    const startTxt = `starts with the ${dDay(D.start)} session`;
    const ended = t.passed + t.failed, runE = Math.max(0, t.evals - ended);
    const w = x => t.evals ? (x / t.evals * 100).toFixed(1) : 0;
    const evBar = t.evals ? `<span class="pf-evbar" aria-hidden="true"><i class="p" style="width:${w(t.passed)}%"></i><i class="f" style="width:${w(t.failed)}%"></i><i class="r" style="width:${w(runE)}%"></i></span>` : '';
    const lineCard = (cl, lbl, L) => L
      ? card(`${cl} pf-pick ${cls(L.totals.money)}`, lbl, `<span class="num">${sgn0(L.totals.money)}</span>`, esc(lineName(L)), '',
        ` role="button" tabindex="0" data-id="${esc(L.id)}" title="${esc('Open ' + lineName(L))}"`)
      : card('zero', lbl, '–', none ? startTxt : 'one line only');
    return card(`pf-money ${none ? 'zero' : cls(t.money)}`, 'Money so far', `<span class="num">${none ? '–' : sgn0(t.money)}</span>`,
      none ? startTxt : `payouts ${usd0(t.payouts)} − evaluations ${usd0(t.fees)}${t.activations ? ` − activations ${usd0(t.activations)}` : ''}`)
      + card('', 'Evaluations passed', `<span class="num">${none ? '–' : int(t.passed)}</span><span class="pf-of"> of ${none ? '–' : int(t.evals)} bought</span>`,
        none ? startTxt : `${int(t.failed)} failed · ${int(runE)} still running`, evBar)
      + card(t.payouts > 0.5 ? 'up' : 'zero', 'Payouts', `<span class="num">${none ? '–' : usd0(t.payouts)}</span>`,
        none ? startTxt : `${int(t.n_payouts)} payout${t.n_payouts === 1 ? '' : 's'} from ${int(t.funded)} funded account${t.funded === 1 ? '' : 's'}${t.lost ? ` · ${int(t.lost)} lost` : ''}`)
      + lineCard('pf-best', 'Best line', bw.best) + lineCard('pf-worst', 'Worst line', bw.worst);
  }

  // ---------------------------------------------------------------- the table: plan rows x market columns
  function cellMain(L, show) {
    const t = L.totals;
    if (show === 'passed') return { v: `${int(t.passed)} of ${int(t.evals)}`, c: t.passed ? 'up' : t.failed ? 'down' : 'zero', t: `${int(t.passed)} of ${int(t.evals)} evaluations passed` };
    if (show === 'payouts') return { v: t.n_payouts ? usd0(t.payouts) : '$0', c: t.payouts > 0.5 ? 'up' : 'zero', t: `${int(t.n_payouts)} payout${t.n_payouts === 1 ? '' : 's'}, ${usd0(t.payouts)}` };
    return { v: sgn0(t.money), c: cls(t.money), t: `money so far ${sgn0(t.money)}` };
  }
  function cellHtml(L, show, sel) {
    if (!L) return '<td><div class="pf-c none" title="no line in the record">–</div></td>';
    const flag = (L.flagged ? '<i class="pf-flag" title="Failed the 2019-24 check: its daily win was the best-ranked one, not a pass. It runs anyway.">!</i>' : '')
      + (L.changed ? '<i class="pf-flag pf-chg" title="A result already shown came out different in the newest run: the data behind it changed. Open the line.">≠</i>' : '');
    if (L.off) return `<td><div class="pf-c off" title="${esc(L.off)}"><span class="pf-m">not run</span><span class="pf-why">${esc(L.off.replace(/ at this firm$/i, ''))}</span></div></td>`;
    if (!L.started) return `<td><button type="button" class="pf-c zero${sel === L.id ? ' on' : ''}" data-id="${esc(L.id)}" aria-pressed="${sel === L.id}" title="${esc(lineName(L) + ': not started yet')}">`
      + `<span class="pf-m">–</span>${chipOf(L)}${flag}</button></td>`;
    const m = cellMain(L, show);
    return `<td><button type="button" class="pf-c ${m.c}${sel === L.id ? ' on' : ''}" data-id="${esc(L.id)}" aria-pressed="${sel === L.id}"`
      + ` title="${esc(`${lineName(L)}: ${m.t}. ${chipTitle(L)}.`)}"><span class="pf-m num">${esc(m.v)}</span>${chipOf(L)}${flag}</button></td>`;
  }
  function tableHtml(D, f, sel) {
    const roots = f.mkt === 'all' ? rootsOf(D) : [f.mkt];
    const plans = plansOf(D, f.size);
    if (!plans.length) return '<div class="empty">No plan in this switch.</div>';
    const get = (p, r) => D.lines.find(L => L.plan === p.plan && L.root === r) || null;
    const multi = roots.length > 1;
    // prices are not in for every market on the same day: a column whose market is behind the newest one says to which day
    const de = D.dataEnd || {}, newest = Object.values(de).filter(isDate).sort().pop() || null;
    const behind = r => isDate(de[r]) && newest && de[r] < newest ? `<small class="pf-to" title="${esc(`${mktName(r)} prices are in to the ${dDay(de[r])} session`)}">to ${esc(dShort(de[r]))}</small>`
      : r in de && !isDate(de[r]) && newest ? `<small class="pf-to" title="${esc(`${mktName(r)}: a price file is missing, the line waits`)}">prices missing</small>` : '';
    const head = `<thead><tr><th class="pf-pl">Plan</th>${roots.map(r => `<th>${esc(mktName(r))}${behind(r)}</th>`).join('')}${multi ? '<th class="pf-tot">All markets</th>' : ''}</tr></thead>`;
    let body = '', lastZ = null;
    const sizes = [...new Set(plans.map(p => p.size))];
    for (const p of plans) {
      if (sizes.length > 1 && p.size !== lastZ) { body += `<tr class="pf-grp"><th colspan="${roots.length + 1 + (multi ? 1 : 0)}">${esc(p.size)} accounts</th></tr>`; lastZ = p.size; }
      const ls = roots.map(r => get(p, r));
      const any = D.lines.find(L => L.plan === p.plan && L.card) || null;
      const price = any && ok(num(any.card.price)) ? `evaluation ${usdP(num(any.card.price))}` : '';
      const rt = sumOf(ls.filter(Boolean));
      body += `<tr><th class="pf-pl" scope="row"><b>${esc(planName(p.plan))}</b><span>${esc(p.size)}${price ? ' · ' + price : ''}</span></th>`
        + ls.map(L => cellHtml(L, f.show, sel)).join('')
        + (multi ? `<td class="pf-tot"><span class="num ${rt.started ? cls(rt.money) : 'zero'}">${rt.started ? sgn0(rt.money) : '–'}</span></td>` : '') + '</tr>';
    }
    const colT = roots.map(r => sumOf(D.lines.filter(L => L.root === r && (f.size === 'all' || L.size === f.size))));
    const all = sumOf(D.lines.filter(L => inView(L, f)));
    const foot = `<tfoot><tr><th class="pf-pl">All plans</th>${colT.map(t => `<td><span class="num ${t.started ? cls(t.money) : 'zero'}">${t.started ? sgn0(t.money) : '–'}</span></td>`).join('')}`
      + (multi ? `<td class="pf-tot"><span class="num ${all.started ? cls(all.money) : 'zero'}">${all.started ? sgn0(all.money) : '–'}</span></td>` : '') + '</tr></tfoot>';
    return `<div class="pf-tw"><table class="pf-t">${head}<tbody>${body}</tbody>${foot}</table></div>`;
  }

  // ---------------------------------------------------------------- all the numbers (behind a toggle)
  function numbersHtml(D, f) {
    const rows = D.lines.filter(L => inView(L, f)).sort((a, b) => (a.size === b.size ? 0 : a.size === '25K' ? -1 : 1) || D.lines.indexOf(a) - D.lines.indexOf(b));
    const td = (v, c) => `<td class="r num${c ? ' ' + c : ''}">${v}</td>`;
    const body = rows.map(L => {
      const t = L.totals;
      if (L.off) return `<tr><td>${esc(planName(L.plan))} ${esc(L.size)}</td><td>${esc(mktName(L.root))}</td><td colspan="10" class="muted">${esc(L.off)}</td></tr>`;
      return `<tr><td>${esc(planName(L.plan))} ${esc(L.size)}${L.flagged ? ' <i class="pf-flag" title="failed the 2019-24 check; runs anyway">!</i>' : ''}</td><td>${esc(mktName(L.root))}</td>`
        + `<td class="r">${L.mode === 'cut' || !L.aim ? 'gold rule' : `<span class="num">${usd0(L.aim)}</span>`}</td>` + td(int(t.evals)) + td(int(t.passed)) + td(int(t.failed)) + td(int(t.funded)) + td(int(t.funded_days))
        + td(`${int(t.n_payouts)} · ${usd0(t.payouts)}`) + td(usd0(t.fees)) + td(usd0(t.activations)) + td(L.started ? sgn0(t.money) : '–', L.started ? cls(t.money) : '') + '</tr>';
    }).join('');
    return '<div class="pf-tw"><table class="pf-nt"><thead><tr><th>Plan</th><th>Market</th><th class="r">Daily win</th><th class="r">Evaluations</th><th class="r">Passed</th>'
      + '<th class="r">Failed</th><th class="r">Funded</th><th class="r">Funded days</th><th class="r">Payouts</th><th class="r">Evaluation fees</th><th class="r">Activations</th>'
      + `<th class="r">Money</th></tr></thead><tbody>${body}</tbody></table></div>`;
  }

  // ---------------------------------------------------------------- the side panel: one line's money, sessions and accounts
  function recipe(L, D) {
    const c = L.card || {}, price = num(c.price), act = num(c.act), dd = num(c.dd), tg = num(c.target);
    const e = L.evr || {};
    const ev = `MGM 1st on Nasdaq${ok(e.micros) ? `, ${int(e.micros)} micro Nasdaq (MNQ)` : ' (MNQ)'}${ok(e.tp) && ok(e.sp) ? `, target ${e.tp} / stop ${e.sp} points (the target cut to what is still needed, the stop to the room)` : ''},`
      + ` until it passes${ok(tg) ? ` the ${usd0(tg)} target` : ''}${ok(dd) ? ` with ${usd0(dd)} drawdown` : ''}${ok(e.micros) ? '; at most 30 sessions' : ''}.`;
    const fu = L.rule ? L.rule : L.mode === 'cut' || L.root === 'GC'
      ? `The live gold rule: ${L.size === '25K' ? '5 micro gold (MGC)' : '1 gold (GC)'}, target 2.5 / stop 19.3 points, the stop cut when the room is short.`
      : `${mktName(L.root)}, aims to win ${usd0(L.aim)} a day; the stop is the whole room left. Entry time and size are re-picked each month from earlier months only.`;
    const cost = `${ok(price) ? `Each evaluation ${usdP(price)}, the price on our plan card${c.monthly ? ' (billed again every 21 sessions it stays open)' : ''}` : "Each evaluation at the price on our plan card"}${ok(act) && act > 0 ? `, activation ${usdP(act)} on a pass` : ', no activation fee'}. When an account ends, a new evaluation the next session.`;
    const pk = pickHtml(L, D);
    return `<dl class="pf-rec"><dt>Evaluation</dt><dd>${esc(ev)}</dd><dt>Funded</dt><dd>${esc(fu)}</dd>${pk ? `<dt>This month</dt><dd>${pk}</dd>` : ''}<dt>Costs</dt><dd>${esc(cost)}</dd></dl>`
      + (L.flagged ? '<p class="pf-warn"><i class="pf-flag">!</i> This line failed the 2019-24 check (its daily win was the best-ranked one, not a pass). It runs anyway, as the plan says.</p>' : '');
  }
  function pickHtml(L, D) {   // the prop maths line's entry window and size for the month of its newest session (picked from earlier months only)
    if (!L.picks || !L.picks.length || L.mode === 'cut' || L.root === 'GC') return '';
    const m = (L.last || D.through || D.start || '').slice(0, 7), p = L.picks.find(q => q.month === m) || (!L.last ? L.picks.find(q => q.now) : null);
    if (!p) return '';
    const mo = dOf(p.month + '-15', { month: 'long' });
    if (!p.time || !TIMES[p.time]) return esc(`${mo}: no trade (no setting had paid yet).`);
    return esc(`${mo}: ${timeTxt(p.time)}, ${int(p.micros)} micro${p.micros === 1 ? '' : 's'}.`)
      + (p.now ? ` <span class="muted">${esc(`Picked before the month's first session${p.dataTo ? ` from prices to ${dShort(p.dataTo)}` : ''}; final once last month is complete.`)}</span>` : '');
  }
  function chartSvg(L) {
    const E = L.equity;
    if (!E.length) return '<div class="pf-nochart">No session yet.</div>';
    const W = 360, H = 150, pl = 46, pr = 10, pt = 10, pb = 22;
    const ys = E.map(e => e.money), lo = Math.min(0, ...ys), hi = Math.max(0, ...ys), span = hi - lo || 1;
    const x = i => pl + (E.length === 1 ? (W - pl - pr) / 2 : i * (W - pl - pr) / (E.length - 1));
    const y = v => pt + (hi - v) / span * (H - pt - pb);
    let d = `M${x(0).toFixed(1)},${y(E[0].money).toFixed(1)}`;
    for (let i = 1; i < E.length; i++) d += `H${x(i).toFixed(1)}V${y(E[i].money).toFixed(1)}`;   // money moves in steps
    const z = y(0).toFixed(1), area = `${d}V${z}H${x(0).toFixed(1)}Z`;
    const id = 'pfc' + Math.abs([...L.id].reduce((h, ch) => (h * 31 + ch.charCodeAt(0)) | 0, 7));
    const pays = new Set(L.accounts.flatMap(a => a.payouts.map(p => p.date)));
    const ends = new Map(L.accounts.filter(a => a.end && /fail|lost|blow|timeout/.test(a.result)).map(a => [a.end, a]));
    const marks = E.map((e, i) => pays.has(e.d) ? `<path class="pf-mk up" d="M${x(i).toFixed(1)},${(y(e.money) - 5).toFixed(1)}l4,5l-4,5l-4,-5z"><title>${esc(dDay(e.d))}: payout</title></path>`
      : ends.has(e.d) ? `<circle class="pf-mk down" cx="${x(i).toFixed(1)}" cy="${y(e.money).toFixed(1)}" r="3.2"><title>${esc(dDay(e.d))}: ${esc(ends.get(e.d).phase === 'eval' ? 'evaluation failed' : 'funded account lost')}</title></circle>` : '').join('');
    const last = E[E.length - 1];
    const lab = v => `<text x="${pl - 6}" y="${(y(v) + 3.5).toFixed(1)}" text-anchor="end">${esc(k$(v) || '0')}</text>`;
    return `<svg class="pf-chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(`Money so far, ${dShort(E[0].d)} to ${dShort(last.d)}: ${sgn0(last.money)}`)}">`
      + `<defs><clipPath id="${id}a"><rect x="0" y="0" width="${W}" height="${z}"/></clipPath><clipPath id="${id}b"><rect x="0" y="${z}" width="${W}" height="${H}"/></clipPath></defs>`
      + `<line class="pf-zero" x1="${pl}" x2="${W - pr}" y1="${z}" y2="${z}"/>`
      + `<path class="pf-ar up" d="${area}" clip-path="url(#${id}a)"/><path class="pf-ar down" d="${area}" clip-path="url(#${id}b)"/>`
      + `<path class="pf-ln up" d="${d}" clip-path="url(#${id}a)" pathLength="1"/><path class="pf-ln down" d="${d}" clip-path="url(#${id}b)" pathLength="1"/>`
      + marks + (hi > 0.5 && y(0) - y(hi) > 11 ? lab(hi) : '') + lab(0) + (lo < -0.5 && y(lo) - y(0) > 11 ? lab(lo) : '')   // no two labels on top of each other
      + `<text x="${pl}" y="${H - 6}">${esc(dShort(E[0].d))}</text><text x="${W - pr}" y="${H - 6}" text-anchor="end">${esc(dShort(last.d))}</text></svg>`;
  }
  function calHtml(L, D) {
    const E = new Map(L.equity.map(e => [e.d, e]));
    const ss = D.sessions.length ? D.sessions : L.equity.map(e => e.d);
    if (!ss.length) return '<div class="pf-nochart">No session yet.</div>';
    const ev = new Map();  // date -> [icon, class, words]
    const put = (d, x) => { if (!isDate(d)) return; if (!ev.has(d)) ev.set(d, []); ev.get(d).push(x); };
    const nOf = (a, ph) => L.accounts.filter(b => b.phase === ph).indexOf(a) + 1;
    for (const a of L.accounts) {
      const nm = a.phase === 'funded' ? `funded ${nOf(a, 'funded')}` : `evaluation ${nOf(a, 'eval')}`;
      put(a.start, ['+', 'b', `${nm} starts`]);
      for (const p of a.payouts) put(p.date, ['$', 'y', `payout ${usd0(p.amount)}`]);
      if (a.end) put(a.end, /pass/.test(a.result) ? ['✓', 'p', `${nm} passed`] : /fail|lost|blow|timeout/.test(a.result) ? ['✗', 'f', `${nm} ${a.phase === 'eval' ? (a.result === 'timeout' ? 'failed (30 sessions, no pass)' : 'failed') : 'lost'}`] : ['■', 'm', `${nm} ${(RES[a.result] || [a.result])[0]}`]);
    }
    let d0 = ss[0]; while (wd(d0) !== 1) d0 = addD(d0, -1);
    let d1 = ss[ss.length - 1]; while (wd(d1) !== 5) d1 = addD(d1, 1);
    const sset = new Set(ss), lastD = L.last || ss[ss.length - 1], weeks = [];
    for (let d = d0; d <= d1; d = addD(d, 1)) {
      if (wd(d) === 0 || wd(d) === 6) continue;
      if (wd(d) === 1) weeks.push('');
      const e = E.get(d), x = ev.get(d) || [], dn = dOf(d, { day: 'numeric' }) + (dOf(d, { day: 'numeric' }) === '1' || d === d0 ? ' ' + dOf(d, { month: 'short' }) : '');
      // no row for this line: before the record, not in yet for this market (prices not in), or no session of its market that day
      if (!e) { weeks[weeks.length - 1] += `<div class="pf-d ${d < ss[0] || d > lastD ? 'fut' : 'off'}" title="${esc(dLong(d))}${d > ss[ss.length - 1] ? ': not yet' : d > lastD ? ': prices not in yet for this market' : sset.has(d) ? ': no session of this line' : ': no session'}"><span class="dn">${esc(dn)}</span></div>`; continue; }
      const t = `${dLong(d)}: ${e.ph === 'F' ? 'funded' : 'evaluation'} day ${ok(e.pl) ? sgn0(e.pl) : '– (payout day)'}${ok(e.bal) ? ', balance ' + usd0(e.bal) : ''}, money so far ${sgn0(e.money)}${x.length ? ' · ' + x.map(q => q[2]).join(' · ') : ''}`;
      weeks[weeks.length - 1] += `<div class="pf-d ${e.ph === 'F' ? 'fu' : 'ev'}" title="${esc(t)}"><span class="dn">${esc(dn)}</span><b class="${cls(e.pl)}">${ok(e.pl) ? esc(k$(e.pl) || '0') : '–'}</b>`
        + (x.length ? `<span class="ic">${x.map(q => `<i class="${q[1]}">${q[0]}</i>`).join('')}</span>` : '') + '</div>';
    }
    const hd = '<span>Mon</span><span>Tue</span><span>Wed</span><span>Thu</span><span>Fri</span>', KEEP = 13;   // a long record: the newest 13 weeks open, older ones behind a toggle
    const old = weeks.length > KEEP + 2 ? weeks.slice(0, weeks.length - KEEP) : [], now = old.length ? weeks.slice(-KEEP) : weeks;
    return (old.length ? `<details class="pf-older"><summary>Earlier weeks <span class="muted">${int(old.length)}</span></summary><div class="pf-cal">${hd}${old.join('')}</div></details>` : '')
      + `<div class="pf-cal">${hd}${now.join('')}</div>`
      + '<p class="pf-key"><i class="sw ev"></i>evaluation day <i class="sw fu"></i>funded day · the number is the account\'s day · <i class="b">+</i> starts <i class="p">✓</i> passed <i class="f">✗</i> failed / lost <i class="y">$</i> payout</p>';
  }
  const RES = { open: ['running', ''], passed: ['passed', 'up'], failed: ['failed', 'down'], pass: ['passed', 'up'], fail: ['failed', 'down'],
    timeout: ['failed (30 sessions, no pass)', 'down'], live: ['moved to a live account (the paper account ends)', 'up'], lost: ['lost (hit the floor)', 'down'], emptied: ['emptied (paid out)', ''], closed: ['closed after the last payout', ''], ended: ['ended', ''] };
  function acctsHtml(L) {
    if (!L.accounts.length) return '<div class="pf-nochart">No account yet.</div>';
    const nOf = (a, ph) => L.accounts.filter(b => b.phase === ph).indexOf(a) + 1;
    const row = a => {
      const r = RES[a.result] || [a.result, /fail|lost/.test(a.result) ? 'down' : /pass/.test(a.result) ? 'up' : ''];
      const word = a.result === 'open' ? (a.phase === 'funded' ? 'trading' : 'running') : r[0];
      const paid = a.payouts.reduce((s, p) => s + p.amount, 0);
      return `<tr><td><span class="pf-ch ${a.phase === 'funded' ? 'fu' : 'ev'}">${a.phase === 'funded' ? 'Funded' : 'Eval'} ${int(nOf(a, a.phase))}</span></td>`
        + `<td class="pf-dt">${esc(dShort(a.start))} → ${a.end ? esc(dShort(a.end)) : 'now'}${ok(a.days) ? `<span class="muted">${int(a.days)} session${a.days === 1 ? '' : 's'}${ok(a.traded) && a.traded !== a.days ? ` · ${int(a.traded)} traded` : ''}</span>` : ''}</td>`
        + `<td class="res ${r[1]}">${esc(word)}${a.prov ? '<span class="muted" title="it ended on its market\'s newest session: the next session\'s prices can still change it">may still change</span>' : ''}</td><td class="r num${paid > 0.5 ? ' up' : ''}" title="${esc(a.payouts.map(p => `${dShort(p.date)} ${usd0(p.amount)}`).join(' · '))}">${a.payouts.length ? usd0(paid) + `<span class="muted">${int(a.payouts.length)} payout${a.payouts.length === 1 ? '' : 's'}</span>` : '–'}</td>`
        + `<td class="r num"${a.act ? ` title="${esc(`evaluation ${usdP(a.cost)} + activation ${usdP(a.act)}`)}"` : ''}>${a.cost + (a.act || 0) ? '−' + usd0(a.cost + (a.act || 0)) : '$0'}</td></tr>`;
    };
    const head = '<thead><tr><th>Account</th><th>Dates</th><th>Result</th><th class="r">Paid</th><th class="r">Cost</th></tr></thead>', KEEP = 20;   // the newest 20 open, older ones behind a toggle
    const all = L.accounts.slice().reverse(), now = all.length > KEEP + 5 ? all.slice(0, KEEP) : all, old = all.slice(now.length);
    return `<div class="pf-at-w"><table class="pf-at">${head}<tbody>${now.map(row).join('')}</tbody></table></div>`
      + (old.length ? `<details class="pf-older"><summary>Older accounts <span class="muted">${int(old.length)}</span></summary><div class="pf-at-w"><table class="pf-at">${head}<tbody>${old.map(row).join('')}</tbody></table></div></details>` : '');
  }
  function nowHtml(L) {
    if (L.off) return `<div class="pf-now muted">${esc(L.off)}: this line does not run.</div>`;
    if (!L.started) return '<div class="pf-now muted">Not started yet.</div>';
    const s = L.state, bits = [];
    const pts = v => String(Math.round(v * 100) / 100);
    if (s.waiting) {   // the last account ended: the next one starts the next session
      bits.push(s.phase === 'funded' ? 'passed: the funded account starts the next session of its market' : 'a new evaluation is bought the next Nasdaq session');
      if (s.phase === 'eval' && ok(s.need)) bits.push(`it needs <b class="num">${usd0(s.need)}</b> to pass${ok(s.room) ? `, <b class="num">${usd0(s.room)}</b> room to the floor` : ''}`);
    } else {
      if (ok(s.balance)) bits.push(`balance <b class="num">${usd0(s.balance)}</b>`);
      if (ok(s.room)) bits.push(`room to the floor <b class="num">${usd0(s.room)}</b>`);
      if (s.phase === 'eval' && ok(s.need)) bits.push(`needs <b class="num">${usd0(s.need)}</b> more to pass`);
      if (s.phase === 'funded' && s.pay) {   // the firm's payout rule: what is still missing
        const p = s.pay, w = [];
        if (ok(p.need) && p.need > 0.5) w.push(`<b class="num">${usd0(p.need)}</b> more profit`);
        if (ok(p.cycle) && p.cycle > 0.5) w.push(`<b class="num">${usd0(p.cycle)}</b> more this cycle`);
        if (ok(p.days) && p.days > 0) w.push(`<b class="num">${int(p.days)}</b> more day${p.days === 1 ? '' : 's'}${ok(p.dayMin) && p.dayMin > 0 ? ` of ${usd0(p.dayMin)} or more` : ''}`);
        if (w.length) bits.push(`next payout after ${w.join(' and ')}`);
      } else if (s.phase === 'funded' && ok(s.need)) bits.push(`<b class="num">${usd0(s.need)}</b> more to the next payout`);
      if (s.phase === 'funded' && s.next && ok(s.next.micros)) bits.push(`next session ${int(s.next.micros)} micros${ok(s.next.target) && ok(s.next.stop) ? `, target ${pts(s.next.target)} / stop ${pts(s.next.stop)} points` : ''}`);
    }
    if (L.last) bits.push(`numbers to the ${esc(dDay(L.last))} session`);
    return `<div class="pf-now">${chipOf(L)}<span>${bits.join(' · ')}</span></div>`
      + (s.dataWait ? `<p class="pf-warn">${esc(plainDates(s.dataWait))}</p>` : '')
      + (L.changed ? `<p class="pf-warn pf-bad-w"><i class="pf-flag pf-chg">≠</i> ${esc(`${int(L.changed)} result${L.changed === 1 ? '' : 's'} of this line already shown (a closed account or a month's pick) came out different in the newest run: the data behind it changed.`)}</p>` : '');
  }
  function panelHtml(L, D) {
    if (!L) return '<div class="pf-hint"><b>Tap a box</b> to see that line here: its money session by session, every session in a calendar and every account it bought.</div>';
    const t = L.totals;
    const kv = (k, v, c) => `<div class="pf-kv"><span>${k}</span><b class="num ${c || ''}">${v}</b></div>`;
    const stats = L.off || !L.started ? '' : '<div class="pf-kvs">'
      + kv('Money so far', sgn0(t.money), cls(t.money)) + kv('Evaluations passed', `${int(t.passed)} of ${int(t.evals)}`)
      + kv('Funded accounts', `${int(t.funded)}${t.lost ? ` · ${int(t.lost)} lost` : ''}`) + kv('Payouts', `${usd0(t.payouts)}${t.n_payouts ? ` <small>in ${int(t.n_payouts)}</small>` : ''}`, t.payouts > 0.5 ? 'up' : '') + '</div>';
    const aim = L.mode === 'cut' || L.root === 'GC' ? 'the live gold rule' : ok(L.aim) ? `daily win ${usd0(L.aim)}` : '';
    return `<div class="pf-ph"><div><span class="pf-k">${esc(mktName(L.root))}${aim ? ' · ' + esc(aim) : ''}</span><h3>${esc(planName(L.plan))} <span>${esc(L.size)}</span></h3></div>`
      + '<button type="button" class="pf-x" aria-label="Close">×</button></div>'
      + nowHtml(L) + stats
      + (L.off ? '' : !L.started ? `<div class="pf-nochart">Its first session is the ${esc(dDay(L.starts || D.start))} session; the numbers come after its close.</div>`
        : `<h4>Money so far <small>payouts − evaluations − activations, after each session</small></h4>${chartSvg(L)}`
        + `<h4>Every session</h4>${calHtml(L, D)}<h4>Accounts <small>newest first</small></h4>${acctsHtml(L)}`)
      + baseHtml(L, D)
      + `<h4>How this line trades</h4>${recipe(L, D)}`;
  }
  function baseHtml(L, D) {   // plan: 'compared with the line's own 2025-26 history from the research (same engine) so a drift shows'
    const b = L.baseline, pm = b && b.per_month, bt = L.baselineTick, pt = bt && bt.per_month;
    if (!pm || L.off) return '';
    const n = L.equity.length, mo = n / 21, t = L.totals || {};
    const f = k => mo > 0 ? t[k] / mo : null;
    const yr = s => isDate(s) ? `${dShort(s)} ${s.slice(0, 4)}` : '–';
    const row = (lbl, k, fw, fmt) => `<tr><td>${lbl}</td><td class="r num">${fmt(k === 'rate' ? b.pass_rate : pm[k])}</td>${pt ? `<td class="r num">${fmt(k === 'rate' ? bt.pass_rate : pt[k])}</td>` : ''}<td class="r num">${n ? fmt(fw) : '–'}</td></tr>`;
    const pr = v => ok(v) ? Math.round(v * 100) + '%' : '–', one = v => ok(v) ? v.toFixed(1) : '–';
    const mon = s => isDate(s) ? dOf(s, { month: 'short', year: 'numeric' }) : '–';
    return `<h4>Against its own history <small>a month · ${esc(yr(b.start))} – ${esc(yr(b.end))}, the same engine</small></h4>`
      + `<div class="pf-at-w"><table class="pf-at pf-base"><thead><tr><th></th><th class="r">History</th>${pt ? `<th class="r" title="${esc(`${yr(bt.start)} – ${yr(bt.end)}: the evaluations on ticks only, as the forward`)}">Since ${esc(mon(bt.start))}</th>` : ''}<th class="r">Forward</th></tr></thead><tbody>`
      + row('Evaluations bought', 'evals', f('evals'), one) + row('Passed', 'rate', t.evals ? t.passed / t.evals : null, pr)
      + row('Payouts', 'payouts', f('payouts'), usd0) + row('Money', 'money', f('money'), sgn0)
      + `</tbody></table></div><p class="pf-key">Forward: a month = 21 of its sessions; ${int(n)} session${n === 1 ? '' : 's'} so far. A few weeks are far too few to call a drift.`
      + (pt ? ` History: evaluations bought up to 30 Nov 2025 ran on one-minute prices, later ones on ticks. Since ${esc(mon(bt.start))}: ticks only, as the forward, so judge the forward pass rate against that column.` : '') + '</p>';
  }
  function dataEndTxt(D) {   // prices are not in for every market on the same day: say so instead of showing flat days
    const de = D.dataEnd || {}, by = new Map();
    for (const [r, d] of Object.entries(de)) if (isDate(d)) { if (!by.has(d)) by.set(d, []); by.get(d).push(r === 'MGM1' ? 'MGM (evaluations)' : mktName(r)); }
    return by.size > 1 ? ' · prices in to: ' + [...by.entries()].sort().map(([d, rs]) => `${rs.join(', ')} ${dShort(d)}`).join(' · ') : '';
  }
  function bandHtml(D, sampleUrl) {   // made-up days, or past sessions replayed with settings frozen after them: never shown as results
    if (!D) return '';
    if (D.sample) return `<b>SAMPLE DATA</b> made-up days for building the page, not results.${sampleUrl ? ' <a href="paper.html#propfleet">Open the real fleets</a>' : ''}`;
    if (D.replay) return `<b>PAST REPLAY</b> sessions from ${esc(dOf(D.start, { day: 'numeric', month: 'short', year: 'numeric' }))} replayed with settings frozen on ${esc(dOf(D.frozen, { day: 'numeric', month: 'short', year: 'numeric' }))}: research history, not walk-forward results.`;
    return '';
  }
  function noteHtml(D) {
    const thr = D.through ? `${D.sessions.length || ''} session${D.sessions.length === 1 ? '' : 's'}${D.sessions.length ? ', ' : ''}through the ${dDay(D.through)} session` : `the first numbers come after the ${dDay(D.start)} session closes`;
    const full = s => dOf(s, { day: 'numeric', month: 'short', year: 'numeric' });
    return (D.replay ? '<b>Paper replay of past sessions, not walk-forward.</b> '   // the PAST REPLAY band says the rest
      : `<b>Paper, walk-forward from ${esc(full(D.start))} · settings frozen ${esc(dOf(D.frozen, { day: 'numeric', month: 'short' }))}, never changed.</b> `
        + 'Evaluation prices are the ones on our plan cards (some include a sale price). ')
      + `<span class="muted">${esc(thr)}${D.built ? ` · built ${esc(D.built)}` : ''}${esc(dataEndTxt(D))}.</span>`
      + (D.mismatch && D.mismatch.length ? ` <span class="pf-bad">The record's own total (${esc(D.mismatch.join(', '))}) differs from the sum of its lines: the record needs a check.</span>` : '');
    // the held banner, changed results, data not in yet and out-of-date numbers are in the alerts above the cards (alertsHtml)
  }
  const plainDates = s => String(s).replace(/\b(\d{4}-\d{2}-\d{2})\b/g, (m, d) => dDay(d)).replace(/\bMGM1\b/g, 'MGM');

  // ---------------------------------------------------------------- alerts above the numbers: held, changed results, data notes, out of date
  // full CME closures (= the runner's extend.CME_CLOSED): no session on these weekdays
  const CME_CLOSED = new Set(['2026-12-25', '2027-01-01', '2027-03-26', '2027-12-24']);
  const tradingDay = d => wd(d) !== 0 && wd(d) !== 6 && !CME_CLOSED.has(d);
  function ctWall(now) {   // 'YYYY-MM-DD HH:MM' Chicago wall time of a moment
    try {
      const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Chicago', year: 'numeric', month: '2-digit', day: '2-digit',
        hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(now).map(x => [x.type, x.value]));
      return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
    } catch (e) { return new Date(now.getTime() - 6 * 3600e3).toISOString().slice(0, 16).replace('T', ' '); }
  }
  // the newest market's prices against the sessions that have closed (16:00 CT) by now: more than one behind = out of date
  function staleOf(D, now) {
    if (!D || D.sample || D.replay || !(now instanceof Date)) return null;
    const de = D.dataEnd || {}, ends = MKT_ORDER.map(r => de[r]).filter(isDate).sort();
    if (!ends.length) return null;
    const newest = ends[ends.length - 1], w = ctWall(now);
    let d = w.slice(0, 10);
    if (!(tradingDay(d) && w.slice(11) >= '16:00')) { d = addD(d, -1); while (!tradingDay(d)) d = addD(d, -1); }
    let n = 0;
    for (let x = addD(newest, 1); x <= d; x = addD(x, 1)) if (tradingDay(x)) n++;
    return n > 1 ? { newest, closed: d, behind: n } : null;
  }
  const NOTE_KIND = { market_paused: ['warn', 'Market paused'], line_wait: ['warn', 'Data not in yet'], mgm1_gap: ['warn', 'Evaluations waiting'],
    mgm1_waiting: ['warn', 'Evaluations waiting'], ledger_changed: ['bad', 'Results changed'], accepted_gap: ['info', 'No-data day'],
    stale: ['warn', 'Out of date'], info: ['quiet', 'For information'] };
  const INFO_SHOWN = 3;   // information notes shown at once; the rest behind a 'more' toggle (opening it never moves the page)
  function alertsHtml(D, now) {
    if (!D) return '';
    const out = [], box = (cl, t, body, role) => `<div class="pf-al ${cl}"${role ? ` role="${role}"` : ''}><b class="t">${esc(t)}</b>${body}</div>`;
    const list = xs => xs.length === 1 ? `<span>${esc(plainDates(xs[0]))}</span>` : `<ul>${xs.map(x => `<li>${esc(plainDates(x))}</li>`).join('')}</ul>`;
    if (D.held) {
      const since = D.held.since ? builtTxt(D.held.since, ' CT') : '';
      out.push(box('bad', 'Paused', `<span>${esc(`${since ? `Since ${since}: ` : ''}${D.held.why || 'the daily update stopped'}.`)} `
        + `${esc(`The numbers below are the last good ones${D.held.lastGood ? `, with data to the ${dDay(D.held.lastGood)} session` : ''}; they are not updated until the next good run.`)}</span>`, 'alert'));
    }
    if (D.ledger && D.ledger.n) {
      out.push(box('bad', 'Results changed', `<span>${esc(`${int(D.ledger.n)} result${D.ledger.n === 1 ? '' : 's'} already shown (closed accounts or month picks) came out different in the newest run, on ${int(D.ledger.lines)} line${D.ledger.lines === 1 ? '' : 's'} marked ≠: the data behind them changed. They stay marked until the data is checked.`)}</span>`, 'alert'));
    }
    const st = staleOf(D, now);
    if (st) out.push(box('warn', 'Out of date', `<span>${esc(`Prices stop at the ${dDay(st.newest)} session and ${st.behind} sessions have closed since (to ${dDay(st.closed)}): these numbers are behind${D.built ? `; last update built ${D.built}` : ''}.`)}</span>`));
    // the runner's data notes by kind, then any other 'waiting' line
    const byKind = new Map(), seen = new Set();
    for (const n of D.notes || []) {
      seen.add(n.text);
      if (n.kind === 'stale' && st) continue;          // the page's own count above says the same, newer
      const k = NOTE_KIND[n.kind] ? n.kind : 'other';
      if (!byKind.has(k)) byKind.set(k, []);
      byKind.get(k).push(n.text);
    }
    const rest = (D.waiting || []).filter(w => !seen.has(w));
    if (rest.length) byKind.set('other', (byKind.get('other') || []).concat(rest));
    for (const k of ['stale', 'market_paused', 'line_wait', 'mgm1_gap', 'mgm1_waiting', 'other', 'ledger_changed', 'accepted_gap']) {
      const xs = byKind.get(k);
      if (!xs || !xs.length) continue;
      if (k === 'mgm1_waiting' && byKind.has('mgm1_gap')) continue;   // shown in the one 'Evaluations waiting' box below the gap
      if (k === 'ledger_changed' && D.ledger && D.ledger.n) continue;   // the 'Results changed' banner above says the same
      if (k === 'line_wait' && byKind.has('other')) continue;           // one 'Data not in yet' box (with the other lines, below)
      const [cl, t] = NOTE_KIND[k] || ['warn', 'Data not in yet'];
      const ys = k === 'mgm1_gap' ? xs.concat(byKind.get('mgm1_waiting') || []) : k === 'other' ? (byKind.get('line_wait') || []).concat(xs) : xs;
      out.push(box(cl, k === 'mgm1_gap' ? 'Evaluations waiting' : t, list(ys)));
    }
    if (D.ledger && D.ledger.accepted && D.ledger.accepted.length) {
      out.push(box('info', 'Corrected', list(D.ledger.accepted.map(a => `${a.n != null ? `${int(a.n)} published result${a.n === 1 ? '' : 's'}` : 'Published results'} re-based${a.run ? ` on ${a.run.slice(0, 10)}` : ''} after a checked data correction${a.reason ? `: ${a.reason}` : ''}`))));
    }
    // information only (an estimated roll gap, a session published with a data warning, a thin tick file): quiet, below everything else
    const inf = byKind.get('info') || [];
    if (inf.length) {
      const more = inf.slice(INFO_SHOWN), ul = xs => `<ul>${xs.map(x => `<li>${esc(plainDates(x))}</li>`).join('')}</ul>`;
      out.push(box('quiet', NOTE_KIND.info[1], (more.length ? ul(inf.slice(0, INFO_SHOWN)) : list(inf))
        + (more.length ? `<details class="pf-more"><summary>${int(more.length)} more note${more.length === 1 ? '' : 's'}</summary>${ul(more)}</details>` : '')));
    }
    return out.join('');
  }

  const core = { norm, normLine, sumOf, bestWorst, plansOf, rootsOf, inView, planName, mktName, cardsHtml, tableHtml, numbersHtml, panelHtml, chartSvg, calHtml, acctsHtml, noteHtml, totalsFrom, baseHtml, nowHtml, pickHtml, recipe, bandHtml,
    alertsHtml, staleOf, ctWall };
  if (typeof document === 'undefined' || typeof window === 'undefined') { if (typeof module !== 'undefined') module.exports = core; return; }
  root.PropFleet = core;

  // ---------------------------------------------------------------- the page (DOM)
  const $ = id => document.getElementById(id);
  if (!$('pf-sec')) return;
  const SAMPLE = (() => { try { return new URLSearchParams(location.search).get('pf') === 'sample'; } catch (e) { return false; } })();
  const URL_ = SAMPLE ? 'data/propfleet/fleets_sample.json' : 'data/propfleet/fleets.json';
  const RELOAD_MS = 300000, FETCH_MS = 8000;
  const f = { size: 'all', mkt: 'all', show: 'money' };
  let D = null, err = '', busy = false, at = 0, sel = null, allOpen = false;   // nothing is stored in the browser (as the rest of the page)
  const visible = () => !$('pf-sec').hidden;

  async function load() {
    if (busy) return;
    busy = true;
    const c = typeof AbortController === 'function' ? new AbortController() : null, t = c ? setTimeout(() => c.abort(), FETCH_MS) : 0;
    try {
      const r = await fetch(URL_, Object.assign({ cache: 'no-cache' }, c ? { signal: c.signal } : {}));
      if (r.status === 404) { err = 'none'; }
      else if (!r.ok) throw new Error('HTTP ' + r.status);
      else { const j = norm(await r.json()); if (j) { D = j; err = ''; } else err = 'bad'; }
    } catch (e) { err = D ? '' : 'down'; } finally { clearTimeout(t); busy = false; at = Date.now(); }
    render();
  }
  function segBtns(box, items, cur) {
    box.innerHTML = items.map(([v, txt, n]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${v === cur}">${esc(txt)}${n != null ? `<span class="vc">${esc(n)}</span>` : ''}</button>`).join('');
  }
  function alertsBox() {   // the alerts sit right under the band, above the switches and the cards (made here: paper.html is unchanged)
    let a = $('pf-alerts');
    if (!a) {
      a = document.createElement('div');
      a.id = 'pf-alerts';
      a.className = 'pf-alerts';
      a.setAttribute('aria-live', 'polite');
      $('pf-sample').insertAdjacentElement('afterend', a);
    }
    return a;
  }
  function render() {
    const box = $('pf-body'), cards = $('pf-cards'), note = $('pf-note'), band = $('pf-sample');
    const bh = bandHtml(D, SAMPLE);
    band.hidden = !bh;
    $('pf-filt').hidden = !D;   // no record yet: nothing to switch
    if (bh) band.innerHTML = bh;
    alertsBox().innerHTML = alertsHtml(D, new Date());
    if (!D) {
      note.innerHTML = noteHtml({ start: '2026-12-01', frozen: '2026-12-01', through: null, sessions: [], built: '' });
      cards.innerHTML = '';
      box.innerHTML = `<div class="empty">${err === 'none' ? 'No numbers yet: the fleets start with the Tue 1 Dec 2026 session and each session is added after its close. <a href="paper.html?pf=sample#propfleet">See the page with sample data</a>.'
        : err === 'bad' ? 'The fleets record is not in the expected form. Retrying every 5 minutes.' : err === 'down' ? 'The fleets record could not be loaded. Retrying every 5 minutes.' : 'Loading the fleets…'}</div>`;
      $('pf-side').innerHTML = ''; $('pf-side').classList.remove('open');
      return;
    }
    if (D.withheld) { box.innerHTML = '<div class="empty">The VPS held this update back.</div>'; return; }
    const roots = rootsOf(D);
    if (f.mkt !== 'all' && !roots.includes(f.mkt)) f.mkt = 'all';
    if (!['all', '25K', '50K'].includes(f.size)) f.size = 'all';
    if (!['money', 'passed', 'payouts'].includes(f.show)) f.show = 'money';
    segBtns($('pf-mkt'), [['all', 'All markets']].concat(roots.map(r => [r, mktName(r)])), f.mkt);
    for (const s of document.querySelectorAll('#pf-filt .seg[data-pff="size"] button, #pf-filt .seg[data-pff="show"] button'))
      s.setAttribute('aria-pressed', String(s.dataset.v === f[s.parentElement.dataset.pff]));
    note.innerHTML = noteHtml(D);
    cards.innerHTML = cardsHtml(D, f);
    box.innerHTML = tableHtml(D, f, sel)
      + '<p class="pf-key"><b>Each line</b> buys the plan&#39;s evaluation and passes it with MGM 1st on Nasdaq, then trades the funded account on its market; when an account ends it buys a new evaluation the next session.<br>'
      + '<i class="sw up"></i>made money <i class="sw down"></i>lost money <i class="sw zero"></i>not started · '
      + '<span class="pf-ch ev">Eval · day 3</span> in its evaluation, session 3 <span class="pf-ch fu">Funded · day 12</span> on its funded account · '
      + '<i class="pf-flag">!</i> failed the 2019-24 check, runs anyway · '
      + (D.lines.some(L => L.changed) ? '<i class="pf-flag pf-chg">≠</i> a result already shown changed · ' : '')
      + '<i class="sw off"></i>not run. Money = payouts − evaluation fees − activations. Evaluation fees are the prices on our plan cards (some include a sale price).</p>'
      + `<details class="pf-all"${allOpen ? ' open' : ''}><summary>All the numbers</summary>${numbersHtml(D, f)}</details>`;
    renderSide();
  }
  function renderSide() {
    const side = $('pf-side'), L = sel && D ? D.lines.find(x => x.id === sel) : null;
    if (sel && !L) sel = null;
    const keep = side.scrollTop;
    side.innerHTML = panelHtml(L, D);
    side.classList.toggle('open', !!L);
    side.scrollTop = L && side.dataset.id === (L && L.id) ? keep : 0;
    side.dataset.id = L ? L.id : '';
  }
  function pick(id, keep) {  // a box toggles its line; a card (keep) always opens it
    sel = sel === id && !keep ? null : id;
    for (const b of document.querySelectorAll('#pf-body .pf-c[data-id]')) { const on = b.dataset.id === sel; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
    renderSide();  // the panel is beside the table (sticky) or a bottom sheet: the page itself never moves
  }
  $('pf-filt').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]'), s = b && b.closest('.seg[data-pff]');
    if (!s || !D) return;
    f[s.dataset.pff] = b.dataset.v; render();
  });
  $('pf-body').addEventListener('click', e => { const b = e.target.closest('.pf-c[data-id]'); if (b) pick(b.dataset.id); });
  $('pf-body').addEventListener('toggle', e => { if (e.target.matches && e.target.matches('details.pf-all')) allOpen = e.target.open; }, true);
  $('pf-cards').addEventListener('click', e => { const c = e.target.closest('.pf-pick[data-id]'); if (c) pick(c.dataset.id, true); });
  $('pf-cards').addEventListener('keydown', e => { const c = e.target.closest('.pf-pick[data-id]'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(c.dataset.id, true); } });
  $('pf-side').addEventListener('click', e => { if (e.target.closest('.pf-x')) pick(sel); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && sel && visible()) pick(sel); });
  function open() { if (!D || Date.now() - at > RELOAD_MS) load(); else render(); }
  document.addEventListener('paper:view', e => { if (e.detail === 'propfleet') open(); });
  setInterval(() => { if (visible() && !document.hidden && Date.now() - at > RELOAD_MS) load(); }, 15000);
  if (visible()) open();
})(typeof window !== 'undefined' ? window : this);
