// Uncovered snacks. An unplanned snack lifts one reading; the patient corrects it; the correction is shared into the
// fixed doses at the end of the week; and the raise then stands on days with no snack. This measures that, and
// compares the ways of handling it. The glucose model shares the tool's own assumptions, so it tests the arithmetic
// and the guards, not biology. Run: node sim5.js
const { R, Rule, State, dayOf, DAY } = require('../src/core.js');
let seed = 23; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, G = () => Math.sqrt(-2 * Math.log(rnd() + 1e-9)) * Math.cos(6.283 * rnd());

function one(o) {
  const need = [16 + rnd() * 26, 6 + rnd() * 10, 7 + rnd() * 11, 7 + rnd() * 11].map(Math.round), tdd = need.reduce((a, b) => a + b);
  const start = need.map(n => Math.max(2, Math.round(n * (1 - .22 * rnd())))), S0 = 1800 / tdd;
  const plan = { pv: 1, mode: 'corr', start, lv: Rule.level(start), max: 3, kg: 0, pace: o.pace || 'care' }; if (!plan.lv) return null;
  let st = State.fresh(plan); st.rebased = true;
  let g = 140 + 50 * rnd(), w70 = 0, w54 = 0, cleanLow = 0, cleanLow54 = 0, cleanReads = 0, sum = 0, n = 0, last = 0, lastN = 0, raises = 0, snackRaises = 0;
  for (let wk = 0; wk < o.weeks; wk++) {
    st.wk = { s: dayOf(Date.now()), r: {}, low: [] }; let low = false; const S = S0 * (1 + .15 * G());
    const raised = st.hist.at(-1)?.k === 'up';                    // a raise made at the end of last week is being lived with this week
    for (let d = 0; d < 7 && !low; d++) {
      // the snack: unplanned on a random day and a random window, or the same window every day
      const has = o.every ? true : rnd() < (o.rate || 0), slot = o.every ? (o.slot ?? 2) : 1 + Math.floor(rnd() * 3);
      const size = has ? (o.size || 60) * (.6 + .8 * rnd()) : 0;
      const marks = has && o.marks && rnd() < o.marks;            // did he remember to mark the day?
      for (let c = 0; c < 4; c++) {
        const v = Math.round(Math.max(35, Math.min(600, g + 22 * G()))), i = (c + 1) % 4;
        const lt = Object.entries(st.wk.r).some(([k, x]) => +k[0] === d && x.v != null && x.v < R.low);
        const x = Rule.now(plan, { ...st, lastDose: 0 }, c, v, lt, 0); const u = x ? x.u : 0;
        st.wk.r[`${d}-${c}`] = { v, t: 1, ...(marks ? { x: 'food' } : {}), d: st.dose[i] + u, ...(u ? { u } : {}) };
        n++; sum += v; if (wk >= o.weeks - 2) { last += v; lastN++; }
        if (!has) { cleanReads++; if (v < R.low) { cleanLow++; if (v < R.veryLow) cleanLow54++; } }   // the days that tell the truth: no snack
        if (v < R.low) { low = true; w70++; if (v < R.veryLow) w54++; const q = Rule.low(plan, st, c, v, 'no', Date.now()); (q.ch || []).forEach(z => { st.dose[z.i] = z.to; }); st.lows.push({ t: Date.now(), c, v }); g = 130; break; }
        const miss = (i ? need[i] - st.dose[i] - u : 0) + R.hours[i] / 24 * (need[0] - st.dose[0]);
        g += S * miss + (c === slot ? size : 0) + 22 * G() - (g - 120) * .25; if (g > 260) g -= (g - 260) * .5;
      }
    }
    if (low) continue;
    const x = Rule.decide(plan, st);
    if (x.k === 'up') { x.ch.forEach(q => { st.dose[q.i] = q.to; }); raises += x.ch.length; snackRaises += x.ch.filter(q => st.dose[q.i] > need[q.i] + 1).length; st.hist.push({ k: 'up', e: dayOf(Date.now()), ch: x.ch, hi: x.s.hi, all: n, ok: 0, sum: 0 }); }
    else st.hist.push({ k: x.k, e: dayOf(Date.now()), hi: x.s.hi, all: 0 });
  }
  return { w70, w54, cleanLow, cleanLow54, cleanReads, avg: lastN ? last / lastN : 0, raises, over: st.dose.some((q, z) => q > need[z] * 1.25 + 1), overUnits: st.dose.reduce((a, q, z) => a + Math.max(0, q - need[z]), 0) };
}

function run(name, o) {
  const N = o.N || 700; let A = { w70: 0, w54: 0, cl: 0, cl54: 0, cr: 0, avg: 0, raises: 0, over: 0, ou: 0, k: 0 };
  for (let p = 0; p < N; p++) { const r = one({ weeks: 8, ...o }); if (!r) continue; A.k++; A.w70 += r.w70; A.w54 += r.w54; A.cl += r.cleanLow; A.cl54 += r.cleanLow54; A.cr += r.cleanReads; A.avg += r.avg; A.raises += r.raises; A.over += r.over ? 1 : 0; A.ou += r.overUnits; }
  const k = A.k, per = (x, d) => (d ? (1000 * x / d).toFixed(2) : '-');
  console.log(name.padEnd(34), '| lows', (A.w70 / k).toFixed(2), '| <54', (A.w54 / k).toFixed(2),
    '| lows per 1000 readings on snack-free days', per(A.cl, A.cr).padStart(5), '| <54 there', per(A.cl54, A.cr).padStart(5),
    '| mean', String(Math.round(A.avg / k)).padStart(3), '| raises', (A.raises / k).toFixed(1), '| above need', Math.round(100 * A.over / k) + '%', (A.ou / k).toFixed(1), 'units');
}

const ARMS = {
  'the middle day (the faster pace)': { riseQ: .5 },
  'the climb on most days (.35)': { riseQ: .35 },
  'the climb on nearly all days (.25) - the default now': { riseQ: .25 }
};
const TYPES = {
  'no snacks at all': {},
  'snacks 3 days a week, any time': { rate: .4 },
  'snacks most days, any time': { rate: .7 },
  'a big snack 2 days a week': { rate: .28, size: 95 },
  'the same snack every day, after lunch': { every: 1, slot: 2 },
  'snacks 3 days, marks half of them': { rate: .4, marks: .5 },
  'snacks 3 days, marks every one': { rate: .4, marks: 1 }
};
for (const [t, to] of Object.entries(TYPES)) {
  console.log('\n== ' + t);
  for (const [a, ao] of Object.entries(ARMS)) {
    seed = 23; const q = R.riseQ.care;
    R.riseQ.care = ao.riseQ; run(a, to); R.riseQ.care = q;
  }
}
