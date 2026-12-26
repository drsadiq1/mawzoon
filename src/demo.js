// Preview only: made-up patients, a clock that can be moved, and buttons that fill readings. Nothing leaves this browser.
{
  const $ = i => document.getElementById(i), api = Local('mawzoon_demo2'), PASS = 'demo demo demo'; let off = +(() => { try { return localStorage.getItem('mawzoon_demo2_off'); } catch (e) { return 0; } })() || 0;
  const now = () => Date.now() + off; let pt = null, doc = null, cur = null, auth;
  const setOff = v => { off = v; try { localStorage.setItem('mawzoon_demo2_off', v); } catch (e) {} };
  const NAMES = ['محمد أحمد التجريبي', 'فاطمة علي التجريبي', 'حسن عبدالله التجريبي', 'زينب حسين التجريبي', 'سعيد ناصر التجريبي', 'مريم جاسم التجريبي', 'يوسف خالد التجريبي', 'نورة سالم التجريبي', 'عبدالعزيز فهد التجريبي', 'هدى راشد التجريبي'];
  const NOTE = 'قراءة بعد الفطور هي اللي تهمني معك هالفترة. ركّز عليها، والباقي ماشي زين.';
  // each: plan type, doses, days already recorded, what the week looks like
  const SEED = [
    { mode: 'corr', d: [22, 8, 10, 10], days: 6, w: [205, 255, 190, 140] }, { mode: 'corr', d: [24, 9, 10, 11], days: 5, w: [116, 124, 120, 150], old: [[186, 208, 190, 215], [164, 172, 158, 188], [138, 146, 136, 166]] },
    { mode: 'corr', d: [18, 6, 8, 8], days: 4, w: [116, 122, 125, 150], low: 48 }, { mode: 'corr', d: [30, 12, 14, 12], days: 5, w: [168, 190, 170, 175], shift: 4 },
    { mode: 'corr', d: [26, 10, 12, 10], days: 3, w: [120, 124, 122, 150] }, { mode: 'corr', d: [16, 6, 6, 6], days: 0, w: [] },
    { mode: 'basic', d: [22, 8, 10, 10], days: 6, w: [118, 212, 165, 171], note: NOTE }, { mode: 'corr', d: [20, 7, 9, 9], days: 6, w: [152, 122, 124, 160] },
    // the written dose is far above the dose really taken: the tool stops and starts again from the real one
    { mode: 'corr', d: [30, 12, 14, 12], kg: 85, days: 7, w: [196, 214, 202, 206], take: .45 },
    // two days marked as unusual: their highs are not counted, a low on them still holds the week
    { mode: 'corr', d: [24, 9, 11, 10], kg: 54, days: 6, w: [188, 196, 184, 180], tag: { 2: 'sport', 4: 'food' } }];
  const wob = (v, k) => v + ((k * 37) % 19) - 9;
  async function seed() {
    const salt = Box.rnd(16), A = await Box.doctor(PASS, salt); await api.init(salt, A.auth);
    for (const [n, s] of SEED.entries()) {
      const code = Box.rnd(16), k = Box.rnd(16), K = await Box.key(k), t0 = now() - (s.days + (s.shift || 0)) * DAY, plan = { n: NAMES[n], pv: t0, mode: s.mode, drug: ['Lantus', 'NovoRapid'], start: s.d, lv: s.mode === 'corr' ? Rule.level(s.d) : 0, kg: s.kg || 72, cap: 0, confirm: n === 0, pin: '', note: s.note || '', ct: '', pause: false };
      await api.put(A.auth, code, await Box.seal(A.key, 'meta' + code, { n: NAMES[n], id: String(1000000001 + n), k, w: s.kg || 72 }), await Box.seal(K, 'plan' + code, plan));
      if (!s.w.length) continue; const st = State.fresh(plan); st.t = now(); st.seen = n > 0;
      (s.old || []).forEach((o, q, all) => { const wk = { r: {} }; for (let d = 0; d < 7; d++) o.forEach((v, c) => { wk.r[`${d}-${c}`] = { v: wob(v, d * 4 + c) }; }); const z = Rule.stats(plan, wk), e = addDays(dayOf(t0), -7 * (all.length - 1 - q)), from = s.d.map((x, i) => (i === 0 ? x - 2 * (all.length - q) : x)); st.hist.push({ k: 'up', s: addDays(e, -7), e, dose: from, hi: z.hi, lo: z.lo, cd: z.cd, cu: z.cu, ok: z.ok, all: z.all, sum: z.sum, ch: [{ i: 0, from: from[0], to: from[0] + 2 }] }); }); st.wk = { s: dayOf(t0), r: {}, low: [] };
      if (s.tag) st.wk.tag = { ...s.tag };
      for (let d = 0; d < s.days; d++) for (let c = 0; c < 4; c++) { const v = wob(s.w[c], d * 4 + c), x = Rule.corr(plan, c, v, false), took = Math.round(s.d[(c + 1) % 4] * (s.take || 1)); st.wk.r[`${d}-${c}`] = { v, t: t0 + d * DAY + c * 36e5, ...(s.tag?.[d] ? { x: s.tag[d] } : {}), ...(s.mode === 'corr' ? { d: took + (x ? x.u : 0) } : {}), ...(x ? { u: x.u } : {}) }; }
      if (s.low) { const e = { t: now() - DAY, c: 1, v: s.low, k: `${s.days - 1}-1`, s: st.wk.s, a: 'down' }; st.wk.r[`${s.days - 1}-1`] = { v: s.low, t: e.t }; st.lows.push(e); st.wk.low.push(e); st.stop = 'verylow'; }
      await api.ptPut(code, await Box.seal(K, 'log' + code, st), 0);
    }
  }
  let sc = 'branch';
  const view = v => { $('phone').hidden = v !== 'phone'; $('doctor').hidden = v !== 'doctor'; $('tools').hidden = v !== 'phone'; $('bp').setAttribute('aria-pressed', v === 'phone'); $('bd').setAttribute('aria-pressed', v === 'doctor'); $('when').textContent = `تاريخ التجربة: ${dAr(dayOf(now()))}`; };
  async function phone(p) { cur = p; pt?.unmount(); pt = mountPatient($('phone'), { api, code: p.code, key: p.m.k, now, preview: true, scene: sc }); await pt.ready; view('phone'); scrollTo(0, 0); }
  async function fill(n) {
    const st = pt.st, pl = pt.plan; st.seen = true; if (st.pend) return; st.ask = null; if (!st.wk) { pt.act.today(); }
    const S = SEED[NAMES.indexOf(pl.n)], base = S?.w.length ? S.w : [118, 205, 160, 165];
    for (let i = 0; i < n; i++) {
      const s = pt.st, d = dayNo(dayOf(now())) - dayNo(s.wk.s);
      if (d >= 0 && d < 7) for (let c = 0; c < 4; c++) if (!s.wk.r[`${d}-${c}`]) { const drop = [0, 1, 2, 3].filter(i => (pl.mode === 'corr' ? i <= c : i === c || !i)).reduce((a, i) => a + (s.dose[i] - pl.start[i]) * (i ? 26 : 16), 0), v = Math.max(82, wob(base[c] - drop, d * 4 + c)); const x = Rule.corr(pl, c, v, false); s.wk.r[`${d}-${c}`] = { v, t: now(), ...(pl.mode === 'corr' ? { d: s.dose[(c + 1) % 4] + (x && !s.noCorr && !s.stop ? x.u : 0) } : {}), ...(x && !s.noCorr && !s.stop ? { u: x.u } : {}) }; }
      if (d >= 6) break; setOff(off + DAY);
    }
    pt.st.t = now(); pt.act.ok(); await pt.refresh(); view('phone');
  }
  (async () => {
    if (!(await api.salt())) await seed();
    doc = mountDoctor($('doctor'), { api, base: 'https://example.com/dose/', now, preview: true, onPhone: phone }); await doc.login(PASS); doc.draw();
    await phone([...doc.P.values()].find(p => p.m.id === '1000000001') || [...doc.P.values()][0]); $('load').hidden = true; if (location.hash === '#doctor') $('bd').click();
    $('bp').onclick = () => { view('phone'); pt.refresh(); }; $('bd').onclick = async () => { await doc.refresh(); doc.draw(); view('doctor'); };
    document.querySelectorAll('[data-s]').forEach(b => { b.onclick = () => { sc = b.dataset.s; pt.scene = sc; document.querySelectorAll('[data-s]').forEach(x => x.setAttribute('aria-pressed', x === b)); }; });
    $('day').onclick = async () => { setOff(off + DAY); await pt.refresh(); view('phone'); }; $('fill').onclick = () => fill(7);
    $('reset').onclick = () => { try { Object.keys(localStorage).filter(k => k.startsWith('mawzoon_')).forEach(k => localStorage.removeItem(k)); } catch (e) {} api.wipe(); location.reload(); };
    if (location.hash === '#doctor') $('bd').click(); window.__demo = { api, get pt() { return pt; }, doc, setOff, now };
  })().catch(e => { $('load').textContent = 'ما اشتغلت المعاينة: ' + e.message; });
}
