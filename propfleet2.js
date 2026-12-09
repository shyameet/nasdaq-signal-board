// Prop maths fleets - the redesigned section (paper-propfleet.html; LIVE 9/12/2026 as the Paper page's "Prop maths fleets" view, was the preview).
// Owner 3/12/2026: "I told you to run the funded strategies on the funded accounts, as if we were trading the real funded accounts
// instead of evals ... add all our eval passing strategies on those tabs as well ... redesign that section properly with proper
// calendar and all". His answers: funded accounts from day 1 (no evaluation, no fee); eval fleets for every eval-passing strategy
// (which ones: he picks later); a Mon-Fri month calendar like the Paper page Overview's calendar, each day: P&L, passes, payouts,
// blown accounts; tap a day for what happened.
// PAPER ONLY - nothing here trades. Two records, the SAME format (propfleet.js's header documents every field), the same layout:
//   "Funded from day 1"            data/propfleet/funded.json  (SUMEET-PC writes it: every line a funded account from the
//                                  2026-12-01 session; until it is on the site the switch shows a waiting state)
//   "Eval then funded (today's)"   data/propfleet/fleets.json  (?pf=sample: data/propfleet/fleets_sample.json, as the live page)
// The default is "Funded from day 1" when that file is there, else today's record. Both are read with propfleet.js's own reader
// (window.PropFleet.norm: one reading of the record for both pages) and its cards / table / line panel where they fit as they are.
//
// THE MONTH CALENDAR - which record fields it uses (after PropFleet.norm; a line = lines[i] in the switches, not "not run"):
//   a session        = a date in the record's "dates" (the older sample: "sessions"). Mon-Fri only; a weekday that no line in the
//                      switches has a row for is greyed (no session: a CME holiday, before the record, after its last date = not yet).
//   the day's P&L    = the sum of lines[i].equity.pl[k] for dates[k] (chain.py: the account's P&L that day: its trade; norm() keeps
//                      only the dates whose equity.stage is 'E' or 'F' - '-' = no session of that line). A record without "pl":
//                      norm() takes the balance step inside one account (none on a payout day). It is the P&L on the charts of every
//                      account in the switches, evaluations included - money comes only through payouts.
//   passed           = lines[i].accounts[] with type "eval", end == the date and result "pass"
//   payouts ($)      = lines[i].accounts[].payouts [[date, $]] on the date: their count and sum (to us, after the split)
//   ended (blown)    = lines[i].accounts[] with end == the date and result "fail" / "timeout" (evaluation) or "lost" (funded);
//                      "emptied" / "live" / "closed" ends are listed in the day panel, not counted as blown
//   tap a day        = one row an account: the line (plan · market), the account (Eval n / Funded n: its place among the line's
//                      accounts of that type), its P&L that day (equity.pl where equity.acct == the account's number) and what
//                      happened: new account (accounts[].start == the date; an evaluation's price = accounts[].cost, which includes
//                      Topstep's re-billing), passed (+ activation accounts[].act), payout, ended (result), "may still change"
//                      (accounts[].provisional). The record has no single trades (entry / exit times, prices): only each day's P&L.
(function () {
  'use strict';
  const $ = id => document.getElementById(id);
  if (!$('pv-sec')) return;
  const PF = window.PropFleet;
  if (!PF) { $('pv-body').innerHTML = '<div class="empty">propfleet.js did not load: the page cannot read the record.</div>'; return; }

  // ---------------------------------------------------------------- small helpers (the same as propfleet.js's)
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ok = v => typeof v === 'number' && isFinite(v);
  const int = v => ok(v) ? String(Math.round(v)) : '–';
  const isDate = s => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);
  const usd0 = v => !ok(v) ? '–' : (v < -0.5 ? '−$' : '$') + Math.round(Math.abs(v)).toLocaleString('en-US');
  const sgn0 = v => !ok(v) ? '–' : (v > 0.5 ? '+$' : v < -0.5 ? '−$' : '$') + Math.round(Math.abs(v)).toLocaleString('en-US');
  const usdP = v => !ok(v) ? '–' : '$' + (Math.abs(v - Math.round(v)) < 0.005 ? Math.round(v).toLocaleString('en-US') : v.toFixed(2));
  const kNum = v => Math.abs(v) >= 999.5 ? (Math.abs(v) / 1000).toFixed(Math.abs(v) >= 9995 ? 0 : 1) + 'k' : String(Math.round(Math.abs(v)));
  const k$ = v => !ok(v) ? '–' : (v > 0.5 ? '+' : v < -0.5 ? '−' : '') + kNum(v);           // a phone's calendar square: "−58k", "+450"
  const cls = v => ok(v) ? (v > 0.5 ? 'up' : v < -0.5 ? 'down' : 'zero') : 'zero';
  const dOf = (s, o) => isDate(s) ? new Date(s + 'T12:00:00Z').toLocaleDateString('en-GB', Object.assign({ timeZone: 'UTC' }, o)) : '–';
  const dDay = s => dOf(s, { weekday: 'short', day: 'numeric', month: 'short' });
  const dLong = s => dOf(s, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' });
  const addD = (s, n) => { const d = new Date(s + 'T12:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); };
  const wd = s => new Date(s + 'T12:00:00Z').getUTCDay();
  const plural = (n, w) => `${int(n)} ${w}${n === 1 ? '' : 's'}`;
  const lineName = L => `${PF.planName(L.plan)} ${L.size} · ${PF.mktName(L.root)}`;
  const CME_CLOSED = new Set(['2026-12-25', '2027-01-01', '2027-03-26', '2027-12-24']);   // = propfleet.js (the runner's extend.CME_CLOSED)
  const BLOWN = /fail|lost|blow|timeout/;
  const END_TXT = { pass: 'passed', passed: 'passed', fail: 'failed', failed: 'failed', timeout: 'failed (30 sessions, no pass)', lost: 'lost (hit the floor)',
    emptied: 'emptied (paid out)', live: 'moved to a live account (the paper account ends)', closed: 'closed after the last payout', ended: 'ended' };
  const todayCT = () => PF.ctWall(new Date()).slice(0, 10);   // the calendar's "today": the date in Chicago, as the rest of the page

  // ---------------------------------------------------------------- the two records
  const SAMPLE = (() => { try { return new URLSearchParams(location.search).get('pf') === 'sample'; } catch (e) { return false; } })();
  const REC = {
    funded: { url: 'data/propfleet/funded.json', D: null, err: '', at: 0, busy: false },
    eval: { url: SAMPLE ? 'data/propfleet/fleets_sample.json' : 'data/propfleet/fleets.json', D: null, err: '', at: 0, busy: false },
  };
  const RELOAD_MS = 300000, FETCH_MS = 8000;
  const f = { size: 'all', mkt: 'all', show: 'money' };
  let mode = null, picked = false, month = null, day = null, sel = null, allOpen = false;   // nothing is stored in the browser

  async function fetchRec(k) {
    const R = REC[k];
    if (R.busy) return;
    R.busy = true;
    const c = typeof AbortController === 'function' ? new AbortController() : null, t = c ? setTimeout(() => c.abort(), FETCH_MS) : 0;
    try {
      const r = await fetch(R.url, Object.assign({ cache: 'no-cache' }, c ? { signal: c.signal } : {}));
      if (r.status === 404) R.err = 'none';                     // not on the site (yet): the funded record's waiting state
      else if (!r.ok) throw new Error('HTTP ' + r.status);
      else { const j = PF.norm(await r.json()); if (j) { R.D = j; R.err = ''; } else R.err = 'bad'; }
    } catch (e) { R.err = R.D ? '' : 'down'; } finally { clearTimeout(t); R.busy = false; R.at = Date.now(); }
  }
  async function loadAll() {
    await Promise.all([fetchRec('funded'), fetchRec('eval')]);
    if (!picked) mode = REC.funded.D ? 'funded' : 'eval';        // the default: funded from day 1 once its record is there
    render();
  }

  // ---------------------------------------------------------------- the answer cards (funded from day 1: no evaluation to pass)
  const plSum = L => L.equity.reduce((s, e) => s + (ok(e.pl) ? e.pl : 0), 0);
  function cardsFunded(D) {
    const lines = D.lines.filter(L => PF.inView(L, f)), t = PF.sumOf(lines), run = lines.filter(L => !L.off && L.started), none = !t.started;
    const startTxt = `starts with the ${dDay(D.start)} session`, costs = t.fees + t.activations;
    const open = run.reduce((s, L) => s + L.accounts.filter(a => a.phase === 'funded' && a.result === 'open' && !a.end).length, 0);
    const card = (cl, lbl, val, sub, attr) => `<div class="pf-card ${cl}"${attr || ''}><span class="pf-lbl">${lbl}</span><span class="pf-val">${val}</span><span class="pf-sub">${sub}</span></div>`;
    // best / worst: by money (= payouts here), then by the P&L on the charts (no payout yet: every line's money is $0)
    const rank = run.slice().sort((a, b) => b.totals.money - a.totals.money || plSum(b) - plSum(a));
    const lineCard = (cl, lbl, L) => L
      ? card(`${cl} pf-pick ${cls(L.totals.money)}`, lbl, `<span class="num">${sgn0(L.totals.money)}</span>`, esc(lineName(L)) + `<br><span class="muted">P&amp;L on the charts ${esc(sgn0(plSum(L)))}</span>`,
        ` role="button" tabindex="0" data-id="${esc(L.id)}" title="${esc('Open ' + lineName(L))}"`)
      : card('zero', lbl, '–', none ? startTxt : 'one line only');
    const other = Math.max(0, t.funded - t.lost - open);
    return card(`pf-money ${none ? 'zero' : cls(t.money)}`, 'Money so far', `<span class="num">${none ? '–' : sgn0(t.money)}</span>`,
      none ? startTxt : `payouts ${usd0(t.payouts)}${costs > 0.5 ? ` − costs ${usd0(costs)}` : ' · no evaluation, no fee'}`)
      + card('', 'Funded accounts', `<span class="num">${none ? '–' : int(t.funded)}</span><span class="pf-of"> started</span>`,
        none ? startTxt : `${int(t.lost)} blown · ${int(open)} trading${other ? ` · ${int(other)} closed` : ''}`)
      + card(t.payouts > 0.5 ? 'up' : 'zero', 'Payouts', `<span class="num">${none ? '–' : usd0(t.payouts)}</span>`,
        none ? startTxt : `${plural(t.n_payouts, 'payout')} from ${plural(t.funded, 'funded account')}`)
      + lineCard('pf-best', 'Best line', rank[0] || null) + lineCard('pf-worst', 'Worst line', rank.length > 1 ? rank[rank.length - 1] : null);
  }

  // ---------------------------------------------------------------- the month calendar
  function statsOf(D) {   // date -> what the lines in the switches did that day (the fields: the header of this file)
    const M = new Map(), g = d => { let x = M.get(d); if (!x) M.set(d, x = { pl: 0, nPl: 0, rows: 0, pass: 0, nPay: 0, paid: 0, ended: 0, closed: 0, fresh: 0 }); return x; };
    for (const L of D.lines) {
      if (L.off || !PF.inView(L, f)) continue;
      for (const e of L.equity) { const x = g(e.d); x.rows++; if (ok(e.pl)) { x.pl += e.pl; x.nPl++; } }
      for (const a of L.accounts) {
        if (isDate(a.start)) g(a.start).fresh++;
        if (isDate(a.end)) { const x = g(a.end); if (/pass/.test(a.result)) x.pass++; else if (BLOWN.test(a.result)) x.ended++; else x.closed++; }
        for (const p of a.payouts) { const x = g(p.date); x.nPay++; x.paid += p.amount; }
      }
    }
    return M;
  }
  function monthsOf(D) {   // the months that have data (sessions or line rows); none yet: the record's first month
    const s = new Set(D.sessions.map(d => d.slice(0, 7)));
    for (const L of D.lines) for (const e of L.equity) s.add(e.d.slice(0, 7));
    if (!s.size) s.add((isDate(D.start) ? D.start : todayCT()).slice(0, 7));
    return [...s].sort();
  }
  const active = x => !!x && (x.rows || x.fresh || x.pass || x.nPay || x.ended || x.closed);
  const chip = (k, v, c) => `<div class="chip"><span class="k">${k}</span><span class="v num${c ? ' ' + c : ''}">${v}</span></div>`;
  function renderCal(D, fm) {
    const ms = monthsOf(D), today = todayCT();
    if (!ms.includes(month)) month = ms.includes(today.slice(0, 7)) ? today.slice(0, 7) : ms[ms.length - 1];
    const mi = ms.indexOf(month), S = statsOf(D), sset = new Set(D.sessions);
    const last = D.through || D.sessions[D.sessions.length - 1] || null;
    $('h-cal').textContent = dOf(month + '-15', { month: 'long', year: 'numeric' });
    $('pv-prev').disabled = mi <= 0; $('pv-next').disabled = mi >= ms.length - 1;
    $('pv-prev').title = mi > 0 ? dOf(ms[mi - 1] + '-15', { month: 'long', year: 'numeric' }) : 'no earlier month in the record';
    $('pv-next').title = mi < ms.length - 1 ? dOf(ms[mi + 1] + '-15', { month: 'long', year: 'numeric' }) : 'no later month in the record';
    // the weeks: Monday of the month's first weekday's week to Friday of its last weekday's week
    const first = month + '-01', mEnd = addD(addD(first, 31).slice(0, 7) + '-01', -1);
    let d0 = first; while (wd(d0) === 0 || wd(d0) === 6) d0 = addD(d0, 1); while (wd(d0) !== 1) d0 = addD(d0, -1);
    let d1 = mEnd; while (wd(d1) === 0 || wd(d1) === 6) d1 = addD(d1, -1); while (wd(d1) !== 5) d1 = addD(d1, 1);
    const sum = { pl: 0, nPl: 0, pass: 0, nPay: 0, paid: 0, ended: 0 };
    let html = '<div class="pv-grid" role="group" aria-labelledby="h-cal"><div class="pv-wh">Mon</div><div class="pv-wh">Tue</div><div class="pv-wh">Wed</div><div class="pv-wh">Thu</div><div class="pv-wh">Fri</div>';
    for (let d = d0; d <= d1; d = addD(d, 1)) {
      if (wd(d) === 0 || wd(d) === 6) continue;
      if (d.slice(0, 7) !== month) { html += '<div class="pv-d out" aria-hidden="true"></div>'; continue; }
      const x = S.get(d), isT = d === today, dn = `<span class="dn">${esc(String(Number(d.slice(8))))}${isT ? '<small>today</small>' : ''}</span>`;
      if (!active(x)) {   // no session for these lines: greyed (after the record's last date: not yet)
        const fut = !last || d > last;
        const why = fut ? (isT ? 'today: its numbers come after the close' : 'not yet') : CME_CLOSED.has(d) ? 'no session (CME closed)'
          : d < D.start ? 'before the record starts' : sset.has(d) ? 'no session of the lines in the switches' : 'no session in the record';
        html += `<div class="pv-d dc off${fut ? ' fut' : ''}${isT ? ' today' : ''}" title="${esc(`${dLong(d)}: ${why}`)}">${dn}</div>`;
        continue;
      }
      for (const k in sum) sum[k] += x[k];
      const pl = x.nPl ? x.pl : null, k = 'k-' + (pl == null || cls(pl) === 'zero' ? 'flat' : cls(pl));
      const bits = [];
      if (x.pass) bits.push(`${plural(x.pass, 'evaluation')} passed`);
      if (x.nPay) bits.push(`${plural(x.nPay, 'payout')} ${usd0(x.paid)}`);
      if (x.ended) bits.push(`${plural(x.ended, 'account')} ended`);
      if (x.fresh) bits.push(`${plural(x.fresh, 'new account')}`);
      const t = `${dLong(d)}: P&L ${pl == null ? '–' : sgn0(pl)} on ${plural(x.rows, 'account')}${bits.length ? ' · ' + bits.join(' · ') : ''}`;
      const ic = (x.pass ? `<i class="p"><span class="w">✓ ${int(x.pass)} passed</span><span class="c">✓${int(x.pass)}</span></i>` : '')
        + (x.nPay ? `<i class="y"><span class="w">$ ${esc(usd0(x.paid).slice(1))} paid${x.nPay > 1 ? ` (${int(x.nPay)})` : ''}</span><span class="c">$${esc(kNum(x.paid))}</span></i>` : '')
        + (x.ended ? `<i class="f"><span class="w">✗ ${int(x.ended)} ended</span><span class="c">✗${int(x.ended)}</span></i>` : '');
      html += `<button type="button" class="pv-d dc ${k}${isT ? ' today' : ''}${d === day ? ' sel' : ''}" data-d="${d}" aria-pressed="${d === day}" title="${esc(t)}" aria-label="${esc(t)}">`
        + `${dn}<span class="n ${pl == null ? 'zero' : cls(pl)}"><span class="w">${esc(pl == null ? '–' : sgn0(pl))}</span><span class="c">${esc(pl == null ? '–' : k$(pl))}</span></span>`
        + (ic ? `<span class="ic">${ic}</span>` : '') + '</button>';
    }
    $('pv-cal').innerHTML = html + '</div>';
    $('pv-chips').innerHTML = chip('P&amp;L this month', sum.nPl ? sgn0(sum.pl) : '–', sum.nPl ? cls(sum.pl) : '')
      + (fm ? '' : chip('Passed', int(sum.pass), sum.pass ? 'up' : ''))
      + chip('Payouts', `${usd0(sum.paid)}${sum.nPay ? ` <small>in ${int(sum.nPay)}</small>` : ''}`, sum.paid > 0.5 ? 'up' : '')
      + chip('Ended (blown)', int(sum.ended), sum.ended ? 'down' : '');
    $('pv-leg').innerHTML = '<span><i class="sw k-up"></i>up day</span><span><i class="sw k-down"></i>down day</span><span><i class="sw k-flat"></i>flat</span>'
      + '<span><i class="sw pv-sw-off"></i>no session / not yet</span><span><i class="sw pv-sw-today"></i>today (Chicago)</span>'
      + `<span class="pv-lt">${fm ? '' : '<b class="up">✓</b> evaluations passed · '}<b class="pv-y">$</b> payouts, to us after the split · <b class="down">✗</b> accounts ended: blown${fm ? '' : ', or an evaluation out of time'}</span>`
      + `<span class="pv-lt">The P&amp;L is what the accounts made or lost on the charts${fm ? '' : ', evaluations included'}; money comes only through payouts. A session runs from 17:00 CT the evening before to 16:00 CT.</span>`;
    renderDay(D, S);
  }

  // the tapped day: one row an account, grouped by plan
  function endEvent(a) {
    const w = END_TXT[a.result] || a.result;
    return /pass/.test(a.result) ? ['p', `✓ passed${a.act ? ` · activation ${usdP(a.act)}` : ''}`] : BLOWN.test(a.result) ? ['f', `✗ ${w}`] : ['m', `■ ${w}`];
  }
  function dayRows(D, d) {
    const plans = PF.plansOf(D, f.size), roots = PF.rootsOf(D);
    let out = '', n = 0;
    for (const p of plans) {
      let rows = '';
      for (const r of roots) {
        const L = D.lines.find(q => q.plan === p.plan && q.root === r);
        if (!L || L.off || !PF.inView(L, f)) continue;
        const e = L.equity.find(q => q.d === d) || null;
        const nOf = a => L.accounts.filter(b => b.phase === a.phase).indexOf(a) + 1;
        let accts = L.accounts.filter(a => (isDate(a.start) && a.start <= d && (!a.end || d <= a.end)) || a.payouts.some(q => q.date === d));
        if (!accts.length && e) accts = [null];
        const owner = e ? accts.find(a => a && e.n != null && a.n === e.n) || accts[accts.length - 1] : undefined;
        for (const a of accts) {
          const pl = e && a === owner ? e.pl : null, ev = [];
          if (a && a.start === d) ev.push(['b', a.phase === 'eval' ? `+ new evaluation${a.cost ? ` (${usdP(a.cost)})` : ''}` : `+ new funded account${a.cost ? ` (${usdP(a.cost)})` : ''}`]);
          if (a) for (const q of a.payouts) if (q.date === d) ev.push(['y', `$ payout ${usd0(q.amount)}`]);
          if (a && a.end === d) { ev.push(endEvent(a)); if (a.prov) ev.push(['m', 'may still change (its market’s newest session)']); }
          if (pl == null && !ev.length) continue;
          const ph = a ? a.phase : e && e.ph === 'F' ? 'funded' : 'eval';
          const acc = a ? `<span class="pf-ch ${ph === 'funded' ? 'fu' : 'ev'}">${ph === 'funded' ? 'Funded' : 'Eval'} ${int(nOf(a))}</span>` : '<span class="pf-ch">–</span>';
          rows += `<tr><td class="mk">${esc(PF.mktName(L.root))}</td><td class="ac">${acc}</td>`
            + `<td class="r num pl ${pl == null ? 'zero' : cls(pl)}" title="${pl == null && a && a.payouts.some(q => q.date === d) ? 'a payout day: the record has no day P&amp;L' : ''}">${pl == null ? '–' : esc(sgn0(pl))}</td>`
            + `<td class="wh">${ev.map(([c, s]) => `<span class="pv-e ${c}">${esc(s)}</span>`).join('')}</td></tr>`;
          n++;
        }
      }
      if (rows) out += `<tr class="grp"><td colspan="4">${esc(PF.planName(p.plan))} <span>${esc(p.size)}</span></td></tr>${rows}`;
    }
    return { html: out, n };
  }
  function renderDay(D, S) {
    const box = $('pv-day');
    const x = day && S.get(day);
    if (!day || !active(x) || day.slice(0, 7) !== month) { box.hidden = true; box.innerHTML = ''; if (day && day.slice(0, 7) === month && !active(x)) day = null; return; }
    const pl = x.nPl ? x.pl : null, r = dayRows(D, day);
    box.innerHTML = `<div class="dh"><b>${esc(dLong(day))}</b><span>P&amp;L <span class="num ${pl == null ? '' : cls(pl)}">${esc(pl == null ? '–' : sgn0(pl))}</span>`
      + ` <span class="muted">on ${esc(plural(x.rows, 'account'))}</span></span>`
      + (x.pass ? `<span class="up">✓ ${esc(plural(x.pass, 'evaluation'))} passed</span>` : '')
      + (x.nPay ? `<span class="pv-y">$ ${esc(plural(x.nPay, 'payout'))}, ${esc(usd0(x.paid))}</span>` : '')
      + (x.ended ? `<span class="down">✗ ${esc(plural(x.ended, 'account'))} ended</span>` : '')
      + (x.fresh ? `<span class="pv-b">+ ${esc(plural(x.fresh, 'new account'))}</span>` : '')
      + '<button type="button" class="x" aria-label="Close">×</button></div>'
      + (r.n ? '<div class="pv-dtw"><table class="pv-dt"><thead><tr><th>Market</th><th>Account</th><th class="r">Day</th><th>What happened</th></tr></thead>'
        + `<tbody>${r.html}</tbody></table></div><p class="note">Day = the account's P&amp;L that day on the charts (one row an account). The record keeps each day's result, not the single trades.</p>`
        : '<div class="muted">Nothing for the lines in the switches on this day.</div>');
    box.hidden = false;
  }

  // ---------------------------------------------------------------- every line: today's table, the picked line's panel
  function numbersFunded(D) {
    const rows = D.lines.filter(L => PF.inView(L, f)).sort((a, b) => (a.size === b.size ? 0 : a.size === '25K' ? -1 : 1) || D.lines.indexOf(a) - D.lines.indexOf(b));
    const costs = rows.some(L => L.totals && (L.totals.fees + L.totals.activations) > 0.5);
    const td = (v, c) => `<td class="r num${c ? ' ' + c : ''}">${v}</td>`;
    const body = rows.map(L => {
      const t = L.totals;
      if (L.off) return `<tr><td>${esc(PF.planName(L.plan))} ${esc(L.size)}</td><td>${esc(PF.mktName(L.root))}</td><td colspan="${costs ? 7 : 6}" class="muted">${esc(L.off)}</td></tr>`;
      return `<tr><td>${esc(PF.planName(L.plan))} ${esc(L.size)}${L.flagged ? ' <i class="pf-flag" title="failed the 2019-24 check; runs anyway">!</i>' : ''}</td><td>${esc(PF.mktName(L.root))}</td>`
        + `<td class="r">${L.mode === 'cut' || !L.aim ? 'gold rule' : `<span class="num">${usd0(L.aim)}</span>`}</td>` + td(int(t.funded)) + td(int(t.lost)) + td(int(t.funded_days))
        + td(L.started ? sgn0(plSum(L)) : '–', L.started ? cls(plSum(L)) : '') + td(`${int(t.n_payouts)} · ${usd0(t.payouts)}`)
        + (costs ? td(usd0(t.fees + t.activations)) : '') + td(L.started ? sgn0(t.money) : '–', L.started ? cls(t.money) : '') + '</tr>';
    }).join('');
    return '<div class="pf-tw"><table class="pf-nt"><thead><tr><th>Plan</th><th>Market</th><th class="r">Daily win</th><th class="r">Funded accounts</th><th class="r">Blown</th>'
      + `<th class="r">Funded days</th><th class="r">P&amp;L on the charts</th><th class="r">Payouts</th>${costs ? '<th class="r">Costs</th>' : ''}<th class="r">Money</th></tr></thead><tbody>${body}</tbody></table></div>`;
  }
  function panelFunded(L, D) {   // the picked line, funded from day 1: today's panel without the evaluation parts
    if (!L) return PF.panelHtml(null, D).replace('every account it bought', 'every account');
    const t = L.totals;
    const kv = (k, v, c) => `<div class="pf-kv"><span>${k}</span><b class="num ${c || ''}">${v}</b></div>`;
    const aim = L.mode === 'cut' || L.root === 'GC' ? 'the live gold rule' : ok(L.aim) ? `daily win ${usd0(L.aim)}` : '';
    const stats = L.off || !L.started ? '' : '<div class="pf-kvs">' + kv('Money so far', sgn0(t.money), cls(t.money))
      + kv('Payouts', `${usd0(t.payouts)}${t.n_payouts ? ` <small>in ${int(t.n_payouts)}</small>` : ''}`, t.payouts > 0.5 ? 'up' : '')
      + kv('Funded accounts', `${int(t.funded)}${t.lost ? ` · ${int(t.lost)} lost` : ''}`) + kv('P&amp;L on the charts', sgn0(plSum(L)), cls(plSum(L))) + '</div>';
    const fu = L.rule ? L.rule : L.mode === 'cut' || L.root === 'GC'
      ? `The live gold rule: ${L.size === '25K' ? '5 micro gold (MGC)' : '1 gold (GC)'}, target 2.5 / stop 19.3 points, the stop cut when the room is short.`
      : `${PF.mktName(L.root)}, aims to win ${usd0(L.aim)} a day; the stop is the whole room left. Entry time and size are re-picked each month from earlier months only.`;
    const cost = L.accounts.reduce((s, a) => s + (a.cost || 0) + (a.act || 0), 0), pk = PF.pickHtml(L, D);
    const rec = `<dl class="pf-rec"><dt>Funded</dt><dd>${esc(fu)}</dd>${pk ? `<dt>This month</dt><dd>${pk}</dd>` : ''}<dt>Costs</dt>`
      + `<dd>${cost > 0.5 ? esc(`${usd0(cost)} so far (the record's account costs).`) : 'None: the account starts funded, no evaluation and no fee.'}</dd></dl>`
      + (L.flagged ? '<p class="pf-warn"><i class="pf-flag">!</i> This line failed the 2019-24 check (its daily win was the best-ranked one, not a pass). It runs anyway, as the plan says.</p>' : '');
    return `<div class="pf-ph"><div><span class="pf-k">${esc(PF.mktName(L.root))}${aim ? ' · ' + esc(aim) : ''}</span><h3>${esc(PF.planName(L.plan))} <span>${esc(L.size)}</span></h3></div>`
      + '<button type="button" class="pf-x" aria-label="Close">×</button></div>'
      + PF.nowHtml(L).replace('passed: the funded account starts the next session of its market', 'the next funded account starts the next session of its market') + stats
      + (L.off ? '' : !L.started ? `<div class="pf-nochart">Its first session is the ${esc(dDay(L.starts || D.start))} session; the numbers come after its close.</div>`
        : `<h4>Money so far <small>payouts${cost > 0.5 ? ' − costs' : ''}, after each session</small></h4>${PF.chartSvg(L)}`
        + `<h4>Every session</h4>${PF.calHtml(L, D)}<h4>Accounts <small>newest first</small></h4>${PF.acctsHtml(L)}`)
      + `<h4>How this line trades</h4>${rec}`;
  }
  function segBtns(box, items, cur) {
    box.innerHTML = items.map(([v, txt]) => `<button type="button" data-v="${esc(v)}" aria-pressed="${v === cur}">${esc(txt)}</button>`).join('');
  }
  function renderLines(D, fm) {
    const shows = fm ? [['money', 'Money'], ['payouts', 'Payouts']] : [['money', 'Money'], ['passed', 'Evaluations passed'], ['payouts', 'Payouts']];
    if (!shows.some(s => s[0] === f.show)) f.show = 'money';
    segBtns($('pv-show'), shows, f.show);
    // funded from day 1: no evaluation price under the plan name (the table shows the plan card's evaluation price when a line has one)
    const T = fm ? Object.assign({}, D, { lines: D.lines.map(L => L.card ? Object.assign({}, L, { card: null }) : L) }) : D;
    const key = fm
      ? '<b>Each line</b> trades the funded account on its market from its first session, as if it were the real funded account: no evaluation, no fee.<br>'
        + '<i class="sw up"></i>made money <i class="sw down"></i>lost money <i class="sw zero"></i>no payout yet / not started · <span class="pf-ch fu">Funded · day 12</span> on its funded account, session 12 · '
      : '<b>Each line</b> buys the plan&#39;s evaluation and passes it with MGM 1st on Nasdaq, then trades the funded account on its market; when an account ends it buys a new evaluation the next session.<br>'
        + '<i class="sw up"></i>made money <i class="sw down"></i>lost money <i class="sw zero"></i>not started · '
        + '<span class="pf-ch ev">Eval · day 3</span> in its evaluation, session 3 <span class="pf-ch fu">Funded · day 12</span> on its funded account · ';
    $('pv-body').innerHTML = PF.tableHtml(T, f, sel)
      + `<p class="pf-key">${key}<i class="pf-flag">!</i> failed the 2019-24 check, runs anyway · `
      + (D.lines.some(L => L.changed) ? '<i class="pf-flag pf-chg">≠</i> a result already shown changed · ' : '')
      + `<i class="sw off"></i>not run. ${fm ? 'Money = payouts (to us, after the split) − any account costs.' : 'Money = payouts − evaluation fees − activations. Evaluation fees are the prices on our plan cards (some include a sale price).'}</p>`
      + `<details class="pf-all"${allOpen ? ' open' : ''}><summary>All the numbers</summary>${fm ? numbersFunded(D) : PF.numbersHtml(D, f)}</details>`;
    renderSide();
  }
  function renderSide() {
    const D = (REC[mode] || {}).D, side = $('pv-side'), L = sel && D ? D.lines.find(x => x.id === sel) : null;
    if (sel && !L) sel = null;
    const keep = side.scrollTop;
    side.innerHTML = !D ? '' : mode === 'funded' ? panelFunded(L, D) : PF.panelHtml(L, D);
    side.classList.toggle('open', !!L);
    side.scrollTop = L && side.dataset.id === L.id ? keep : 0;
    side.dataset.id = L ? L.id : '';
  }
  function pick(id, keep) {   // a box toggles its line; a card (keep) always opens it
    sel = sel === id && !keep ? null : id;
    for (const b of document.querySelectorAll('#pv-body .pf-c[data-id]')) { const on = b.dataset.id === sel; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); }
    renderSide();
  }

  // ---------------------------------------------------------------- the page
  function emptyText(k, R) {
    if (k === 'funded') {
      if (R.err === 'none' || (!R.at && !R.D)) return R.at ? '<b>Waiting for SUMEET-PC&#39;s funded-from-day-1 record</b><span>Every line as a funded account from the Tue 1 Dec 2026 session: no evaluation, no fee. It shows here, in this same layout, once data/propfleet/funded.json is on the site.</span>' : 'Loading…';
      return R.err === 'bad' ? 'The funded-from-day-1 record is not in the expected form. Retrying every 5 minutes.' : 'The funded-from-day-1 record could not be loaded. Retrying every 5 minutes.';
    }
    return !R.at ? 'Loading the fleets…' : R.err === 'none' ? 'No numbers yet: the fleets start with the Tue 1 Dec 2026 session and each session is added after its close.'
      : R.err === 'bad' ? 'The fleets record is not in the expected form. Retrying every 5 minutes.' : 'The fleets record could not be loaded. Retrying every 5 minutes.';
  }
  function render() {
    const k = mode || 'eval', R = REC[k], D = R.D, fm = k === 'funded';
    for (const b of document.querySelectorAll('#pv-rec button')) b.setAttribute('aria-pressed', String(b.dataset.rec === mode));
    $('pv-rec-f').textContent = REC.funded.D ? '' : REC.funded.at ? (REC.funded.err === 'none' ? 'waiting' : 'not read') : '';
    const bh = D ? PF.bandHtml(D, SAMPLE && !fm).replace('paper.html#propfleet', 'paper-propfleet.html') : '';
    $('pv-band').hidden = !bh; $('pv-band').innerHTML = bh;
    $('pv-alerts').innerHTML = D ? PF.alertsHtml(D, new Date()) : '';
    const emp = $('pv-empty');
    if (!D || D.withheld) {
      $('pv-filt').hidden = true; $('pv-cal-sec').hidden = true; $('pv-lines-sec').hidden = true;
      $('pv-cards').innerHTML = ''; $('pv-note').innerHTML = '';
      emp.innerHTML = D ? 'The VPS held this update back.' : emptyText(k, R); emp.hidden = false;
      $('pv-side').innerHTML = ''; $('pv-side').classList.remove('open');
      setBar();
      return;
    }
    emp.hidden = true; emp.innerHTML = '';
    const roots = PF.rootsOf(D);
    if (f.mkt !== 'all' && !roots.includes(f.mkt)) f.mkt = 'all';
    if (!['all', '25K', '50K'].includes(f.size)) f.size = 'all';
    segBtns($('pv-mkt'), [['all', 'All markets']].concat(roots.map(r => [r, PF.mktName(r)])), f.mkt);
    for (const b of document.querySelectorAll('#pv-filt .seg[data-f="size"] button')) b.setAttribute('aria-pressed', String(b.dataset.v === f.size));
    $('pv-filt').hidden = false; $('pv-cal-sec').hidden = false; $('pv-lines-sec').hidden = false;
    const note = PF.noteHtml(D);
    $('pv-note').innerHTML = fm ? note.replace('Evaluation prices are the ones on our plan cards (some include a sale price). ', 'Every line starts as a funded account: no evaluation, no fee. ') : note;
    $('pv-cards').innerHTML = fm ? cardsFunded(D) : PF.cardsHtml(D, f);
    renderCal(D, fm);
    renderLines(D, fm);
    setBar();
  }
  let barH = 0;
  function setBar() {   // the top bar can wrap to two rows on a phone: the band and the line panel stay under it (as paper.js)
    const h = $('bar').offsetHeight;
    if (h !== barH) { barH = h; document.documentElement.style.setProperty('--bar-h', h + 'px'); }
  }
  window.addEventListener('resize', setBar);

  $('pv-rec').addEventListener('click', e => {
    const b = e.target.closest('button[data-rec]');
    if (!b || b.dataset.rec === mode) return;
    mode = b.dataset.rec; picked = true; sel = null; day = null;
    render();
  });
  $('pv-filt').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]'), s = b && b.closest('.seg[data-f]');
    if (!s) return;
    f[s.dataset.f] = b.dataset.v; render();
  });
  $('pv-show').addEventListener('click', e => {
    const b = e.target.closest('button[data-v]'), D = (REC[mode] || {}).D;
    if (!b || !D) return;
    f.show = b.dataset.v; renderLines(D, mode === 'funded');
  });
  const stepMonth = n => { const D = (REC[mode] || {}).D; if (!D) return; const ms = monthsOf(D), i = ms.indexOf(month) + n; if (i >= 0 && i < ms.length) { month = ms[i]; renderCal(D, mode === 'funded'); } };
  $('pv-prev').addEventListener('click', () => stepMonth(-1));
  $('pv-next').addEventListener('click', () => stepMonth(1));
  $('pv-cal').addEventListener('click', e => {
    const b = e.target.closest('button[data-d]'), D = (REC[mode] || {}).D;
    if (!b || !D) return;
    day = day === b.dataset.d ? null : b.dataset.d;
    for (const x of document.querySelectorAll('#pv-cal .pv-d[data-d]')) { const on = x.dataset.d === day; x.classList.toggle('sel', on); x.setAttribute('aria-pressed', String(on)); }
    renderDay(D, statsOf(D));
    if (day) $('pv-day').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  });
  $('pv-day').addEventListener('click', e => {
    if (!e.target.closest('button.x')) return;
    day = null; $('pv-day').hidden = true; $('pv-day').innerHTML = '';
    for (const x of document.querySelectorAll('#pv-cal .pv-d.sel')) { x.classList.remove('sel'); x.setAttribute('aria-pressed', 'false'); }
  });
  $('pv-body').addEventListener('click', e => { const b = e.target.closest('.pf-c[data-id]'); if (b) pick(b.dataset.id); });
  $('pv-body').addEventListener('toggle', e => { if (e.target.matches && e.target.matches('details.pf-all')) allOpen = e.target.open; }, true);
  $('pv-cards').addEventListener('click', e => { const c = e.target.closest('.pf-pick[data-id]'); if (c) pick(c.dataset.id, true); });
  $('pv-cards').addEventListener('keydown', e => { const c = e.target.closest('.pf-pick[data-id]'); if (c && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); pick(c.dataset.id, true); } });
  $('pv-side').addEventListener('click', e => { if (e.target.closest('.pf-x')) pick(sel); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && sel) pick(sel); });
  setInterval(() => { if (!document.hidden && Date.now() - Math.min(REC.funded.at, REC.eval.at) > RELOAD_MS) loadAll(); }, 15000);
  setBar();
  render();
  loadAll();
})();
