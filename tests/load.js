// 1000 made-up patients: all save at the same moment, then every record is checked against its own patient, then the dashboard opens
const C = require('../src/core.js'), { chromium } = require('/opt/node22/lib/node_modules/playwright'), U = 'http://localhost:8102';
(async () => {
  const api = C.Cloud(U, 'x'), PASS = 'a thousand made up people'; let salt = await api.salt(); const fresh = !salt; if (fresh) salt = C.Box.rnd(16);
  const A = await C.Box.doctor(fresh ? PASS : 'four words like these', salt); if (fresh) await api.init(salt, A.auth);
  const T = Date.now(), ps = Array.from({ length: 1000 }, (_, i) => ({ i, code: C.Box.rnd(16), k: C.Box.rnd(16), plan: { n: `مريض رقم ${i}`, pv: 1, mode: 'basic', drug: ['Lantus', 'NovoRapid'], start: [10 + i % 40, 5 + i % 9, 6, 7], lv: 0, note: '', ct: '', pause: false } }));
  for (const p of ps) p.K = await C.Box.key(p.k);
  await Promise.all(ps.map(async p => api.put(A.auth, p.code, await C.Box.seal(A.key, 'meta' + p.code, { n: p.plan.n, id: String(1000000000 + p.i), k: p.k }), await C.Box.seal(p.K, 'plan' + p.code, p.plan))));
  const S = p => { const s = C.State.fresh(p.plan), r = {}; for (let d = 0; d < 6; d++) for (let c = 0; c < 4; c++) r[`${d}-${c}`] = { v: 80 + (p.i * 7 + d * 5 + c) % 170, t: T - (6 - d) * C.DAY }; s.wk = { s: C.dayOf(T - 6 * C.DAY), r, low: [] }; s.t = T; s.hist = Array.from({ length: 52 }, (_, w) => ({ k: 'ok', s: '2026-01-01', e: '2026-01-08', dose: s.dose, hi: [0, 1, 2, 1], lo: [0, 0, 0, 0], cd: [0, 0, 0, 0], cu: [0, 0, 0, 0], ok: 20, all: 28 })); return s; };
  const logs = await Promise.all(ps.map(async p => C.Box.seal(p.K, 'log' + p.code, S(p)))); const t0 = Date.now(); const r = await Promise.all(ps.map((p, i) => api.ptPut(p.code, logs[i], 0)));
  console.log('saved together:', r.filter(x => x.ok).length, 'in', Date.now() - t0, 'ms; sealed size after a year', logs[0].length, 'bytes each');
  let good = 0; await Promise.all(ps.map(async p => { const g = await api.ptGet(p.code), pl = await C.Box.open(p.K, 'plan' + p.code, g.plan), l = await C.Box.open(p.K, 'log' + p.code, g.log); if (pl.n === p.plan.n && JSON.stringify(l.wk.r) === JSON.stringify(S(p).wk.r)) good++; })); console.log('each got exactly their own record:', good);
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }), c = await b.newContext({ viewport: { width: 1300, height: 850 } }); await c.route(/googleapis/, r => r.abort()); const d = await c.newPage();
  await d.goto(U + '/doctor.html'); await d.fill('#pp', fresh ? PASS : 'four words like these'); const t1 = Date.now(); await d.click('.go'); await d.waitForSelector('.kp'); console.log('dashboard with 1000 open in', Date.now() - t1, 'ms');
  const t2 = Date.now(); await d.fill('#dq', '1000000777'); await d.waitForFunction(() => document.querySelectorAll('.lst tbody tr').length === 1); console.log('search', Date.now() - t2, 'ms', await d.textContent('.lst tbody tr .nm')); await b.close();
})();
