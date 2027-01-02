// Shared by the patient page and the doctor's dashboard: the dosing rule, the encryption and the storage. No page code here.
// ---- every clinical number is in R, for the doctor to approve
const R = {
  low: 70, veryLow: 54, veryHigh: 300, days: 7, need: 4, minReads: 4,
  hi: { basic: [130, 180, 180, 180], corr: [130, 130, 130, 180] },
  // several doses may go up in one week, never by more than a tenth of the daily total together, and none that came near a low
  maxChanges: 3, weekCap: .1, near: 80, gapHours: 4, selfJump: .2,
  // sharing the corrections: half of them move each week, a dose grows by a fifth at most, and a rise counts from 20 mg/dL on at least 4 days
  move: .5, moveLow: .35, lowWin: 28, doseCap: .2, minRise: 20, minUnits: 1, hours: [8, 5, 6, 5],
  steps: [4, 3, 3, 3],                                  // how far above the doctor's dose the patient may go: bedtime, then meals
  up: d => (d < 10 ? 1 : d < 40 ? 2 : 4),
  // lowering a dose: 10 to 20% of it, which is the usual guide after a low. Above 50 units the old flat 6 was under a tenth, so it follows the dose
  down: d => (d < 10 ? 1 : d < 20 ? 2 : d < 40 ? 4 : Math.max(6, Math.round(d * .12))),
  goodWeeks: 2, restDays: 30, stuck: 3,
  // correction before a meal. Rows start at 151, 201, 251, 301; level = units for every 50 above target, by the units taken in a day
  rows: [151, 201, 251, 301], levels: [[18, .5], [35, 1], [60, 1.5], [80, 2], [120, 3]], perKg: .5,
  // ---- the four safety rules added after the reliability review
  capKg: 1,            // an absolute ceiling on the daily units: never above this many units for each kilogram, whatever the readings say
  realGap: .2,         // the first week only collects: if what the patient really takes is a fifth below the written dose, the tool starts from the real one
  red: ['verylow', 'again', 'floor0', 'lows'],   // only these reach the patient as "call the clinic today"; the rest wait in the doctor's dashboard
  tags: ['sport', 'ill', 'food', 'ster'],  // the unusual day: a high on such a day is not counted, a low on it still stops every raise
  // below target before a meal the same table runs backwards, one row only: a step down, never more than a fifth of the dose.
  // Not after a low that was just treated, because the sugar taken for it is still coming up.
  back: 100, backCap: .2, backMax: 3, hypoHours: 2,
  // ---- type 1: the floor, the long-acting dose, repeated lows and ketones
  floorPct: .5,        // a dose is never walked below half of what the doctor wrote, and never to zero. Below that it is the doctor's decision, not the tool's
  nightDrop: 50,       // ADA's own example of a bedtime-to-morning fall that says the long-acting dose is already too big
  lowHold: 14, lowStop: 3, lowStopWin: 28,   // two lows in two weeks stop the raises; three in four weeks stop the tool and call the doctor
  // the pace, chosen by the doctor for each patient. 'care' is the default: it waits a week longer after lows and moves
  // less of the correction. 'fast' is the older behaviour: quicker to target, and more lows. The hard safety rules
  // (the floor, the ceiling, the untaken dose, the long-acting dose, the ketone lines) are the same in both.
  ketone: 250, ketoneDays: 2,  // type 1: two highs of 250 or more in one day, or illness, means the ketone question comes before any dose talk
  // ---- uncovered snacks. An unplanned snack lifts one reading, the patient corrects it, and the correction is then
  // shared into the fixed doses: a permanent raise bought by a one-off biscuit. The answer asks the patient for nothing
  // new: the tool believes the climb that repeats on most days instead of the middle day of the week. Measured in
  // tests/sim5.js over 700 patients and seven snacking patterns: lows on snack-free days 11.4 -> 8.0 per 1000 readings,
  // and under 54 there 3.7 -> 2.6, at the cost of about 2 mg/dL on the average. 'fast' keeps the middle day.
  riseQ: { care: .25, fast: .5 },
  // a plan that arrives from Raqeem ticks "older or frail" by itself from these, which only makes the suggested correction smaller.
  // under 18, or an eGFR under 15, only writes a warning: SPEC.md section 2 leaves children and dialysis out
  link: { older: 65, egfr: 45, child: 18, dialysis: 15 },
  // the choices suggested for a patient that arrives from Raqeem (Rule.suggest). 'fast' needs every one of these to be recorded and
  // good: HbA1c at least this high, eGFR at least this good, and doses still at or under this many units for each kilogram
  auto: { a1c: 9, egfr: 60, perKg: .7, max: { frail: 1, care: 2, fast: 3 } }
};
// نسخة الأداة. تتغير مع كل تحديث يُرفع، ويُكتب الرقم في app/version.json، فتعرف الصفحة المفتوحة في جوال المريض أن فيه أحدث منها
const APPV = '1.2.0';
const DAY = 864e5;
const dayOf = t => { const d = new Date(t); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const dayNo = s => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / DAY); };
const addDays = (s, n) => new Date((dayNo(s) + n) * DAY).toISOString().slice(0, 10);

const Rule = {
  // index 0 bedtime insulin, 1 breakfast, 2 lunch, 3 dinner; the reading in column c judges the insulin with the same index, in both modes
  ladder(i, start) {
    const v = []; for (let d = Math.max(0, start - R.down(start)); d < start; d += R.up(d)) v.push(d);
    let d = start; v.push(d); for (let k = 0; k < R.steps[i]; k++) { d += R.up(d); v.push(d); } return v;
  },
  raise: (i, start, d) => Rule.ladder(i, start).find(x => x > d) ?? null,
  // the floor: half of the dose the doctor wrote, and never zero. In type 1 a dose cannot be walked down to nothing, and
  // long-acting insulin is never stopped, so below the floor the tool stops lowering and asks for the doctor instead
  floor: (i, start) => (start ? Math.max(1, Math.ceil(start * R.floorPct)) : 0),
  lower(i, start, d) {
    const fl = Rule.floor(i, start), to = Math.max(Math.min(fl, d), d - R.down(d));
    return { to, call: to <= fl || to < Rule.ladder(i, start)[0] };
  },
  units: (lv, row) => Math.floor((R.rows[row] - 100) / 50 * lv),
  // the suggested level. Weight can raise it by one, and only if 1800/daily units predicts no reading under 70; frail means older, eGFR under 45 or recent lows
  level(doses, kg = 0, taken = true, frail = false) {
    const t = doses.reduce((a, b) => a + b, 0), at = u => R.levels.filter(l => u >= l[0]).length - 1; let i = at(t); if (i < 0) return 0;
    const w = kg * R.perKg, safe = lv => R.rows.every((g, r) => g - Rule.units(lv, r) * 1800 / t >= R.low);
    if (w > t && at((t + w) / 2) > i && safe(R.levels[i + 1][1])) i++;
    if (!taken) i = Math.min(i, 1); if (frail) i--; return i < 0 ? 0 : R.levels[i][1];
  },
  // the starting choices for a new patient, from what the other tool knows (Link.read().who) and the doses in the form. Only a suggestion:
  // the doctor sees the reason beside each one and can change it. Anything not recorded counts on the careful side
  suggest(w, doses, kg = 0) {
    const A = R.auto, t = doses.reduce((a, b) => a + b, 0), perKg = kg && t ? t / kg : 0, taken = !w.missed, u = x => `${x.toFixed(2)} units/kg`;
    const risk = [w.age >= R.link.older && `age ${w.age}`, w.egfr && w.egfr < R.link.egfr && `eGFR ${w.egfr}`, w.lows && 'recent lows', w.unaware && 'does not feel lows'].filter(Boolean), frail = risk.length > 0;
    const t1 = /^(type 1|lada)$/i.test(w.type);
    const no = [...risk, !taken && 'doses are missed', w.type && !t1 && w.type, w.age && w.age < R.link.child && `age ${w.age}`, w.egfr >= R.link.egfr && w.egfr < A.egfr && `eGFR ${w.egfr}`, !w.lows && w.hypo === 'rare' && 'a low now and then', w.a1c && w.a1c < A.a1c && `HbA1c ${w.a1c}%`, perKg > A.perKg && u(perKg)].filter(Boolean);
    const blank = [!w.type && 'type of diabetes', !w.age && 'age', !kg && 'weight', !t && 'doses', !w.a1c && 'HbA1c', !w.egfr && 'eGFR', !w.lows && !w.hypo && 'how often lows happen'].filter(Boolean);
    const pace = no.length || blank.length ? 'care' : 'fast', small = t > 0 && !Rule.level(doses, kg, taken, frail);
    const mode = t && !(doses[1] + doses[2] + doses[3]) ? 'basic' : small ? 'basic' : 'corr';
    return { pace, max: A.max[frail ? 'frail' : pace], mode, frail, taken, risk, small: small && mode === 'basic', why: pace === 'fast' ? [`HbA1c ${w.a1c}%`, 'no lows', `eGFR ${w.egfr}`, `age ${w.age}`, u(perKg)] : no, blank };
  },
  kind: (mode, c, v) => (v < R.low ? 'l' : v > R.hi[mode][c] ? 'h' : 'ok'),
  // what to inject now, in the plan with correction: the reading before a meal goes with that meal, the bedtime reading with the bedtime dose
  now(plan, st, c, v, lowToday, t, tag) {
    const i = (c + 1) % 4, fix = st.dose[i]; if (plan.mode !== 'corr' || !fix) return null;
    const x = Rule.corr(plan, c, v, false), o = { c, i, v, fix, u: 0, why: '', call: v >= R.rows[3] };
    if (c < 3 && v < R.back && v >= R.low) {                       // below target before a meal, not at bedtime
      const fresh = (st.lows || []).some(q => t - q.t < R.hypoHours * 36e5);
      // a meal dose still acting, or a day of exercise or illness, makes a second fall likely: then the step down stays even after a treated low
      const risky = (st.lastDose && t - st.lastDose < R.gapHours * 36e5) || tag === 'sport' || tag === 'ill';
      const cut = plan.lv ? Math.min(Rule.units(plan.lv, 0), R.backMax, Math.floor(fix * R.backCap)) : 0;
      if (fresh && !risky) o.why = 'fed';                            // treated a low just now: the usual dose, and eat straight away
      else if (cut > 0) { o.cut = cut; o.why = fresh ? 'fedless' : 'less'; }
      else if (fresh) o.why = 'fed';
      return o;
    }
    if (!x || !x.u) return o;
    o.why = st.stop || plan.pause ? 'stop' : st.noCorr ? 'off' : lowToday ? 'low' : st.lastDose && t - st.lastDose < R.gapHours * 36e5 ? 'soon' : ''; if (!o.why) o.u = x.u; return o;
  },
  corr(plan, c, v, lowToday) {
    if (plan.mode !== 'corr' || c > 2 || !plan.lv || !plan.start[c + 1] || lowToday || v < R.rows[0]) return null;
    const row = R.rows.filter(g => v >= g).length - 1, u = Rule.units(plan.lv, row); return u || row === 3 ? { u, call: row === 3 } : null;
  },
  stats(plan, wk) {
    const s = { hi: [0, 0, 0, 0], lo: [0, 0, 0, 0], n: [0, 0, 0, 0], cd: [0, 0, 0, 0], cu: [0, 0, 0, 0], v: [[], [], [], []], x: [0, 0, 0, 0], ok: 0, all: 0, sum: 0, dn: [0, 0, 0, 0], ds: [0, 0, 0, 0], xh: 0 };
    for (const [k, x] of Object.entries(wk?.r || {})) {
      if (x.v == null) continue; const c = +k.split('-')[1], z = Rule.kind(plan.mode, c, x.v);
      s.n[c]++; s.all++; s.sum += x.v; s.v[c].push(x.v);
      // a reading the patient marked as an unusual day (sport, illness, different food, steroids) is not counted as a high, but a low on it still counts
      if (x.x) { s.x[c]++; if (z === 'l') s.lo[c]++; else { s.ok++; if (z === 'h') s.xh++; } } else if (z === 'h') s.hi[c]++; else if (z === 'l') s.lo[c]++; else s.ok++;
      if (x.u) { s.cd[c]++; s.cu[c] += x.u; }
      if (x.d != null) { const i = (c + 1) % 4; s.dn[i]++; s.ds[i] += Math.max(0, x.d - (x.u || 0)); }   // the fixed part of what was really injected, the correction taken off
    } return s;
  },
  // the weekly decision: a low stops every raise. Otherwise each time of day that is high on most days points to one dose, one step each, fasting first
  // the absolute ceiling on the daily units. The doctor may write it for the patient; otherwise it comes from the weight, and without a weight there is none
  capTDD: plan => (plan.cap ? +plan.cap : plan.kg ? Math.round(plan.kg * R.capKg) : Infinity),
  // the first week only collects: what the patient really injects against what the doctor wrote
  real(plan, s) {
    const used = [0, 1, 2, 3].filter(i => plan.start[i]); if (used.some(i => s.dn[i] < R.need)) return null;
    const mean = used.map(i => s.ds[i] / s.dn[i]), w = used.reduce((a, i) => a + plan.start[i], 0), g = mean.reduce((a, b) => a + b, 0);
    if (!w || g >= w * (1 - R.realGap)) return null;
    const dose = [...plan.start]; used.forEach((i, q) => { dose[i] = Math.max(0, Math.round(mean[q])); });
    return { dose, written: w, taken: Math.round(g) };
  },
  decide(plan, st) {
    if (plan.pause || st.stop) return { k: 'stop' };
    const s = Rule.stats(plan, st.wk), H = R.hi[plan.mode], mid = a => { const b = [...a].sort((x, y) => x - y); return b.length ? (b[(b.length - 1) >> 1] + b[b.length >> 1]) / 2 : 0; };
    if ((st.wk.low || []).length || s.lo.some(Boolean)) return { k: 'hold', s };
    // a week that follows two lows does not raise either: the cause of a low is usually still there the week after
    if (plan.pace !== 'fast' && (st.lows || []).filter(l => Date.now() - l.t < R.lowHold * DAY).length >= 2) return { k: 'hold2', s };
    // before the first change of all: if the written dose is not the dose being taken, start again from the real one and tell the doctor
    if (!st.hist.some(h => h.k !== 'doc') && !st.rebased) { const x = Rule.real(plan, s); if (x) return { k: 'real', s, ...x }; }
    const high = [0, 1, 2, 3].filter(c => s.hi[c] >= R.need).sort((a, b) => (!a ? -1 : !b ? 1 : s.hi[b] - s.hi[a] || a - b));
    if (high.length && high[0] > 0 && s.n[0] < R.minReads) return { k: 'few', s };     // without the fasting readings the first cause can't be judged
    const sh = plan.mode === 'corr' ? Rule.share(plan, st, s) : null; if (sh) return sh;
    if (!high.length) return s.n.some(n => n < R.minReads) ? { k: 'few', s } : { k: 'ok', s };
    const ch = [], skip = [], weeks = st.hist.filter(h => h.k !== 'doc').slice(-R.stuck), tdd = st.dose.reduce((a, b) => a + b, 0), max = Math.min(R.maxChanges, plan.max || R.maxChanges); let add = 0;
    for (const c of high) {
      // a high that is only carried over from the time before it is left alone: take that excess away and count the high days again
      const from = c && s.n[plan.mode === 'corr' ? c - 1 : 0] >= R.minReads ? (plan.mode === 'corr' ? c - 1 : 0) : -1, over = from < 0 ? 0 : Math.max(0, mid(s.v[from]) - H[from]);
      const own = s.v[c].filter(v => v - over > H[c]).length, to = plan.start[c] ? Rule.raise(c, plan.start[c], st.dose[c]) : null;
      const stuck = weeks.length === R.stuck && weeks.every(h => h.k === 'up' && h.ch.some(x => x.i === c)) && s.hi[c] >= weeks[0].hi[c];
      const hitCap = tdd + add + (to == null ? 0 : to - st.dose[c]) > Rule.capTDD(plan);
      const why = !plan.start[c] ? 'none' : stuck ? 'stuck' : to == null ? 'top' : hitCap ? 'ceiling' : !c && Rule.overBasal(plan, st, s) ? 'basal' : Rule.short(st, s, c) ? 'missed' : own < R.need ? 'carry' : Math.min(...s.v[c]) < R.near ? 'near' : ch.length >= max ? 'max' : ch.length && add + to - st.dose[c] > tdd * R.weekCap ? 'cap' : '';
      if (why) skip.push({ i: c, why }); else { ch.push({ i: c, from: st.dose[c], to }); add += to - st.dose[c]; }
    }
    if (ch.length) return { k: 'up', ch, skip, s };
    const call = skip.find(x => ['none', 'stuck', 'top'].includes(x.why)); return call ? { k: 'call', why: call.why, i: call.i, s, skip } : { k: 'near', s, skip };
  },
  // the plan with correction: where does glucose climb? Each stretch of the day belongs to one dose: bedtime to fasting = the long-acting,
  // one meal reading to the next = the meal dose between them. The effect of the correction taken there is added back, so what is left is the
  // climb the fixed dose failed to cover. Over a steady week the climbs add up to the corrections, which is why the units can be shared by them.
  rises(plan, wk, dose) {
    const S = 1800 / dose.reduce((a, b) => a + b, 0), at = (d, c) => wk.r[`${d}-${c}`], ok = x => x && x.v != null && !x.x, E = [[], [], [], []];
    const full = (x, i) => ok(x) && x.d != null && x.d + (x.n || 0) >= dose[i];                      // a missed or smaller dose, or an unusual day, says nothing about the dose itself
    for (let d = 0; d < R.days; d++) {
      for (let c = 0; c < 3; c++) if (full(at(d, c), c + 1) && ok(at(d, c + 1))) E[c + 1].push(at(d, c + 1).v - at(d, c).v + ((at(d, c).u || 0) - (at(d, c).n || 0)) * S);
      if (full(at(d, 3), 0) && ok(at(d + 1, 0))) E[0].push(at(d + 1, 0).v - at(d, 3).v);
    }
    // the middle day of the week, or lower. A snack lifts the worst days only, so believing a lower day means the tool
    // raises for the shortfall that is there on most days, and lets the one-off spike pass
    const Q = R.riseQ[plan.pace === 'fast' ? 'fast' : 'care'];
    const q = a => { const b = [...a].sort((x, y) => x - y); if (!b.length) return 0; if (Q >= .5) return (b[(b.length - 1) >> 1] + b[b.length >> 1]) / 2; return b[Math.min(b.length - 1, Math.floor((b.length - 1) * Q))]; };
    return { S, E, m: E.map(q) };
  },
  // ADA's own test for overbasalization: a large fall from bedtime to morning, or a low in that window, says the long-acting
  // dose is already bigger than the patient needs. Raising it then is the mistake the standards warn about, so the tool
  // refuses that one raise and leaves it for the doctor, who can see the same number in his dashboard.
  overBasal(plan, st, s) {
    if (s.lo[0]) return true; if (plan.mode !== 'corr') return false;
    const E = Rule.rises(plan, st.wk, st.dose).E[0];
    return E.length >= R.need && E.filter(x => x <= -R.nightDrop).length * 2 >= E.length;
  },
  // a dose that is not actually being taken is not the dose to raise: the week says the written dose and the injected dose differ
  short: (st, s, i) => s.dn[i] >= R.need && s.ds[i] / s.dn[i] < st.dose[i] * (1 - R.realGap),
  share(plan, st, s) {
    const T = Object.entries(st.wk.r).filter(([k, x]) => +k[2] < 3 && x.v != null && x.d != null), days = new Set(T.map(([k]) => k[0])).size, tot = T.reduce((a, [, x]) => a + (x.u || 0), 0); if (!days || tot / days < R.minUnits) return null;
    const U = tot / days; if (U < R.minUnits) return null;
    const { E, m } = Rule.rises(plan, st.wk, st.dose), used = [0, 1, 2, 3].filter(i => plan.start[i]); if (used.some(i => E[i].length < R.need)) return { k: 'few', s, dose: true };
    const tdd = st.dose.reduce((a, b) => a + b, 0), night = plan.start[0] ? Math.max(0, m[0]) : 0, H = R.hours, w = [0, 0, 0, 0], skip = [];
    // a missing long-acting dose lifts the day as well, in proportion to the hours; and a fall overnight is taken off dinner
    [1, 2, 3].forEach(i => { if (!plan.start[i]) return; const all = m[i] + (i === 3 ? Math.min(0, m[0]) : 0), b = Math.min(Math.max(0, all), night * H[i] / H[0]); w[0] += b; w[i] = Math.max(0, all - b); }); w[0] += night;
    const lowEnd = i => Math.min(...s.v[i], ...(i === 3 ? s.v[0] : []));
    [0, 1, 2, 3].forEach(i => {
      const steady = E[i].filter(x => x > 0).length >= R.need, top = plan.start[i] && Rule.ladder(i, plan.start[i]).at(-1) <= st.dose[i];
      const why = !w[i] ? '' : w[i] < R.minRise || !steady ? 'small' : lowEnd(i) < R.near ? 'near' : top ? 'top' : !i && Rule.overBasal(plan, st, s) ? 'basal' : Rule.short(st, s, i) ? 'missed' : ''; if (!w[i] || why) { if (why && why !== 'small') skip.push({ i, why }); w[i] = 0; }
    });
    const max = Math.min(R.maxChanges, plan.max || R.maxChanges), pick = [0, 1, 2, 3].filter(i => w[i]).sort((a, b) => w[b] - w[a]); pick.slice(max).forEach(i => { w[i] = 0; skip.push({ i, why: 'max' }); });
    const W = w.reduce((a, b) => a + b, 0); if (!W) { const c = skip.find(x => x.why === 'top'); return c ? { k: 'call', why: 'top', i: c.i, s, skip } : { k: 'near', s, skip }; }
    const headroom = Math.max(0, Rule.capTDD(plan) - tdd); if (!headroom) { skip.push({ i: pick[0], why: 'ceiling' }); return { k: 'near', s, skip }; }
    // after any low in the last four weeks a smaller share of the correction moves into the fixed doses
    const mv = (st.lows || []).some(x => Date.now() - x.t < R.lowWin * DAY) && plan.pace !== 'fast' ? R.moveLow : R.move;
    const units = Math.max(1, Math.min(headroom, Math.round(Math.min(U * mv, tdd * R.weekCap)))), room = i => Math.min(Math.max(1, Math.floor(st.dose[i] * R.doseCap)), Rule.ladder(i, plan.start[i]).at(-1) - st.dose[i]);
    const add = [0, 0, 0, 0]; for (let n = 0; n < units; n++) { const i = pick.slice(0, max).filter(q => w[q] && add[q] < room(q)).sort((a, b) => (units * w[b] / W - add[b]) - (units * w[a] / W - add[a]))[0]; if (i == null || (n && units * w[i] / W - add[i] < .25)) break; add[i]++; }
    const ch = [0, 1, 2, 3].filter(i => add[i]).map(i => ({ i, from: st.dose[i], to: st.dose[i] + add[i], w: Math.round(100 * w[i] / W) }));
    return { k: 'up', ch, skip, s, U: Math.round(U * 10) / 10, m: m.map(Math.round) };
  },
  // average and share in target at the start and now: first and last 3 days inside the first week, then first week against the latest one
  progress(plan, st) {
    const W = st.hist.filter(h => h.all >= 14 && h.sum), cur = Rule.stats(plan, st.wk), mk = (sum, all, ok) => ({ avg: Math.round(sum / all), pct: Math.round(100 * ok / all) });
    const now = cur.all >= 14 ? cur : W.length > 1 ? W.at(-1) : null;
    if (W.length && now) return { a: mk(W[0].sum, W[0].all, W[0].ok), b: mk(now.sum, now.all, now.ok), la: 'week', w: W.length + (now === cur ? 1 : 0) };
    const r = Object.entries(st.wk?.r || {}).filter(([, x]) => x.v != null).map(([k, x]) => ({ d: +k[0], ok: Rule.kind(plan.mode, +k[2], x.v) === 'ok', v: x.v })), part = f => { const p = r.filter(f); return p.length >= 6 ? mk(p.reduce((q, x) => q + x.v, 0), p.length, p.filter(x => x.ok).length) : null; };
    const D = Math.max(-1, ...r.map(x => x.d)); if (D < 5) return null; const a = part(x => x.d < 3), b = part(x => x.d > D - 3); return a && b ? { a, b, la: 'days' } : null;
  },
  // everything a visit summary needs, in numbers and without words. It starts where the doctor last wrote the doses (plan.base), or
  // from the first record when the patient is older than that field. A high on an unusual day is not "in target" here: this goes to a medical file
  visit(plan, st, t) {
    const B = plan.base, day0 = B ? dayOf(B.t) : '', live = st && st.pv === plan.pv, hist = (st?.hist || []).filter(h => !B || h.k !== 'doc' && h.s >= day0), wk = live ? st.wk : null;
    const past = hist.filter(h => h.k !== 'doc' && (h.all || h.s !== h.e)).map(h => {
      const d = Math.min(R.days, dayNo(h.e) - dayNo(h.s) + (h.k === 'down' ? 0 : 1));       // a week cut short by a low ends in the middle of a day
      return { s: h.s, all: h.all, sum: h.sum || 0, ok: h.ok - (h.xh || 0), want: Math.max(h.all, 4 * d) };
    });
    const c = Rule.stats(plan, wk), n = wk ? Math.max(0, dayNo(dayOf(t)) - dayNo(wk.s)) : 0, today = Object.entries(wk?.r || {}).filter(([k, x]) => +k[0] === n && x.v != null).length;
    const W = wk && (n || c.all) ? [...past, { s: wk.s, all: c.all, sum: c.sum, ok: c.ok - c.xh, want: Math.max(c.all, 4 * Math.min(R.days, n) + (n < R.days ? today : 0)) }] : past;
    const add = k => W.reduce((a, w) => a + w[k], 0), mk = w => ({ s: w.s, avg: Math.round(w.sum / w.all), pct: Math.round(100 * w.ok / w.all), n: w.all }), full = W.filter(w => w.all >= 14 && w.sum), any = add('all');
    const lows = (st?.lows || []).filter(l => !B || l.t >= B.t), val = lows.map(l => l.v).filter(v => v != null), first = B ? null : (st?.hist || [])[0];
    const last = Math.max(0, ...Object.values(wk?.r || {}).filter(x => x.v != null).map(x => x.t)), lastPast = past.filter(w => w.all).length ? hist.filter(h => h.all).at(-1).e : '';
    return {
      from: day0 || first?.s || wk?.s || '', start: B?.d || first?.dose || plan.start, drug0: B?.drug || plan.drug, now: live ? st.dose : plan.start, drug: plan.drug,
      a: full.length > 1 ? mk(full[0]) : null, b: full.length ? mk(full.at(-1)) : any ? mk({ s: W[0].s, all: any, sum: add('sum'), ok: add('ok') }) : null,
      lows: { n: lows.length, very: val.filter(v => v < R.veryLow).length, blank: lows.length - val.length, min: val.length ? Math.min(...val) : null, last: lows.length ? dayOf(Math.max(...lows.map(l => l.t))) : '' },
      got: any, want: add('want'), last: last ? dayOf(last) : lastPast, short: wk ? [1, 2, 3, 0].filter(i => st.dose[i] && Rule.short(st, c, i)) : []
    };
  },
  // a reading under 70: cause is 'known', 'no' or 'corr' (after a correction dose)
  low(plan, st, i, v, cause, t, severe) {
    // a second low in the week is urgent when it falls at the same time of day, because that points at one dose; at another time it waits for the doctor
    const near = (st.lows || []).filter(x => t - x.t < 7 * DAY), again = near.some(x => x.c === i), o = { k: 'known', i, call: '' };
    if (near.length) o.call = again ? 'again' : 'again2';
    // three lows in four weeks, whatever their times and whatever the patient says caused them, are the doctor's business
    if ((st.lows || []).filter(x => t - x.t < R.lowStopWin * DAY).length + 1 >= R.lowStop) o.call = Rule.worse(o.call, 'lows');
    if (severe || (v != null && v < R.veryLow)) o.call = 'verylow';
    if (cause === 'corr') { o.k = 'nocorr'; o.call = Rule.worse(o.call, 'corr'); return o; }
    if (cause === 'known' && !again && o.call !== 'lows') return o;
    // raises made in the last week are taken back with it, whichever dose they were
    const h = st.hist.at(-1), rec = h?.k === 'up' && dayNo(dayOf(t)) - dayNo(h.e) <= 7 ? h.ch : [], ch = rec.filter(x => x.i !== i && st.dose[x.i] > x.from).map(x => ({ i: x.i, from: st.dose[x.i], to: Math.max(Math.min(Rule.floor(x.i, plan.start[x.i]), st.dose[x.i]), x.from) }));
    if (plan.start[i] && st.dose[i]) {
      const x = Rule.lower(i, plan.start[i], st.dose[i]), was = rec.find(y => y.i === i), fl = Rule.floor(i, plan.start[i]);
      const to = Math.max(Math.min(fl, st.dose[i]), Math.min(x.to, was ? was.from : x.to));
      if (to < st.dose[i]) ch.unshift({ i, from: st.dose[i], to });
      // at the floor the tool has nothing left to lower, so it stops and says so: for the long-acting dose that reaches the patient at once
      if (x.call || to >= st.dose[i]) o.call = Rule.worse(o.call, i === 0 && to <= fl ? 'floor0' : 'floor');
    } else o.call = Rule.worse(o.call, 'none');
    o.k = ch.length ? 'down' : 'none'; o.ch = ch; return o;
  },
  // three grades instead of one alarm: red reaches the patient as "call today", amber waits in the doctor's dashboard, yellow is a reminder only
  urgency: call => (!call ? '' : R.red.includes(call) ? 'red' : call === 'corr' ? 'yellow' : 'amber'),
  // when two things are wrong at once the patient is told the graver one, and never a softer one over a red
  order: ['', 'corr', 'floor', 'none', 'again2', 'floor0', 'again', 'lows', 'verylow'],
  worse: (a, b) => (Rule.order.indexOf(b) > Rule.order.indexOf(a) ? b : a)
};

// ---- the patient's own record
const State = {
  fresh: plan => ({ pv: plan.pv, dose: [...plan.start], wait: null, wk: null, hist: [], lows: [], stop: '', good: 0, rest: '', noCorr: false, seen: false, lastDose: 0, t: 0 }),
  // a new plan from the doctor starts again from the doctor's doses and keeps the history
  adopt(plan, st, today) {
    if (!st) return State.fresh(plan); if (st.pv === plan.pv) return st;
    return { ...State.fresh(plan), hist: [...st.hist, { k: 'doc', e: today, dose: [...plan.start] }], lows: st.lows, seen: st.seen, lastDose: st.lastDose };
  },
  // two phones on one link: the later record wins, and readings of the same week are joined, the later one in each box
  merge(a, b) {
    if (!a || !b) return a || b; const [x, y] = a.t >= b.t ? [a, b] : [b, a];
    if (x.pv !== y.pv) return x.pv > y.pv ? x : y;
    if (x.hist.length !== y.hist.length) return x.hist.length > y.hist.length ? x : y;
    if (!x.wk || !y.wk || x.wk.s !== y.wk.s) return x;
    const r = { ...y.wk.r }; for (const [k, v] of Object.entries(x.wk.r)) if (!r[k] || v.t >= r[k].t) r[k] = v;
    const lows = [...x.lows]; y.lows.forEach(l => { if (!lows.some(m => m.t === l.t)) lows.push(l); });
    const wl = [...x.wk.low]; y.wk.low.forEach(l => { if (!wl.some(m => m.t === l.t)) wl.push(l); });
    return { ...x, wk: { ...x.wk, r, low: wl }, lows, stop: x.stop || y.stop };
  }
};

// ---- encryption: the server only ever gets sealed text and a random code
const te = new TextEncoder(), td = new TextDecoder();
const b64 = u => { let s = ''; u.forEach(b => { s += String.fromCharCode(b); }); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
const Box = {
  rnd: n => b64(crypto.getRandomValues(new Uint8Array(n))),
  key: raw => crypto.subtle.importKey('raw', typeof raw === 'string' ? unb64(raw) : raw, 'AES-GCM', false, ['encrypt', 'decrypt']),
  async seal(key, what, obj) {
    const iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(what) }, key, te.encode(JSON.stringify(obj))));
    const o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); return b64(o);
  },
  async open(key, what, text) { if (!text) return null; const u = unb64(text); return JSON.parse(td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.slice(0, 12), additionalData: te.encode(what) }, key, u.slice(12)))); },
  // the doctor's passphrase makes two separate things: a pass for the server and a key that never leaves the doctor's browser
  async doctor(pass, salt) {
    const base = await crypto.subtle.importKey('raw', te.encode(pass.normalize('NFKC').trim()), 'PBKDF2', false, ['deriveBits']);
    const bits = new Uint8Array(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(salt), iterations: 600000 }, base, 512));
    return { auth: b64(bits.slice(0, 32)), key: await Box.key(bits.slice(32)) };
  }
};

// ---- storage: Cloud talks to the database functions in setup.sql, Local keeps the same behaviour inside one browser for the preview
function Cloud(url, anon) {
  const call = async (fn, body) => {
    const r = await fetch(`${url}/rest/v1/rpc/${fn}`, { method: 'POST', headers: { 'content-type': 'application/json', apikey: anon, authorization: `Bearer ${anon}` }, body: JSON.stringify(body) });
    if (!r.ok) throw new Error((await r.json().catch(() => ({}))).message || `HTTP ${r.status}`); return r.json();
  };
  return {
    ptGet: code => call('mawzoon_pt_get', { p_code: code }), ptPut: (code, log, rev) => call('mawzoon_pt_put', { p_code: code, p_log: log, p_rev: rev }),
    salt: () => call('mawzoon_doc_salt', {}), init: (salt, auth) => call('mawzoon_doc_init', { p_salt: salt, p_auth: auth }),
    list: (auth, since) => call('mawzoon_doc_list', { p_auth: auth, p_since: since || null }),
    put: (auth, code, meta, plan) => call('mawzoon_doc_put', { p_auth: auth, p_code: code, p_meta: meta, p_plan: plan }),
    del: (auth, code) => call('mawzoon_doc_del', { p_auth: auth, p_code: code }),
    restore: (auth, rows) => call('mawzoon_doc_restore', { p_auth: auth, p_rows: rows })
  };
}
function Local(name) {
  let db = null; try { db = JSON.parse(localStorage.getItem(name)); } catch (e) {}
  db = db || { doc: null, rows: {}, n: 0 };
  const save = () => { try { localStorage.setItem(name, JSON.stringify(db)); } catch (e) {} }, need = a => { if (!db.doc || db.doc.auth !== a) throw new Error('wrong passphrase'); };
  return {
    ptGet: async c => { const r = db.rows[c]; return r ? { plan: r.plan, log: r.log, rev: r.rev } : null; },
    ptPut: async (c, log, rev) => { const r = db.rows[c]; if (!r) throw new Error('unknown code'); if (r.rev !== rev) return { rev: r.rev, ok: false }; r.log = log; r.rev++; r.at = ++db.n; save(); return { rev: r.rev, ok: true }; },
    salt: async () => db.doc?.salt ?? null, init: async (salt, auth) => { if (db.doc) throw new Error('already set'); db.doc = { salt, auth }; save(); return true; },
    list: async (a, since) => { need(a); return { now: db.n, rows: Object.entries(db.rows).filter(([, r]) => r.at > (since || 0)).map(([code, r]) => ({ code, ...r })) }; },
    put: async (a, code, meta, plan) => { need(a); const r = db.rows[code] || { log: null, rev: 0 }; db.rows[code] = { ...r, meta, plan, at: ++db.n }; save(); return true; },
    del: async (a, code) => { need(a); delete db.rows[code]; save(); return true; },
    restore: async (a, rows) => { need(a); rows.forEach(r => { if (!db.rows[r.code]) db.rows[r.code] = { meta: r.meta, plan: r.plan, log: r.log, rev: r.rev || 0, at: ++db.n }; }); save(); return true; },
    wipe: () => { db = { doc: null, rows: {}, n: 0 }; save(); }
  };
}
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const digits = s => String(s ?? '').replace(/[٠-٩۰-۹]/g, c => c.charCodeAt(0) & 15).replace(/\D/g, '');
if (typeof module !== 'undefined') module.exports = { R, APPV, Rule, State, Box, Cloud, Local, dayOf, dayNo, addDays, digits, esc, DAY };
