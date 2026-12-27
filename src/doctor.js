// The doctor's dashboard, in English like the rest of the doctor's side. mountDoctor(root, {api, base, now, preview, onPhone})
const DOC = {
  basal: ['Lantus', 'Basaglar', 'Toujeo', 'Tresiba'], meal: ['NovoRapid', 'Fiasp', 'Apidra', 'Humalog'], ins: ['Bedtime', 'Breakfast', 'Lunch', 'Dinner'],
  col: { basic: ['Fasting', 'After breakfast', 'After lunch', 'After dinner'], corr: ['Before breakfast', 'Before lunch', 'Before dinner', 'Bedtime'] },
  stop: { verylow: 'Glucose under 54', lows: 'Three lows or more in four weeks', floor0: 'Long-acting dose is down to half of what you wrote. The tool will not lower it further', again: 'Low twice at the same time of day', corr: 'Low after a correction dose', floor: 'Dose went below your lower limit', none: 'Problem at a time with no dose', top: 'Reached your maximum dose', stuck: 'Raised 3 times without improvement', sick: 'Reports illness, steroids, pregnancy or fasting', ceiling: 'Reached the daily ceiling you set' },
  // amber: waits here for you, the patient goes on with the week
  calm: { real2: 'Says the written dose is what is taken, but recorded less. Check which is right', basal: 'Glucose falls from bedtime to morning: long-acting dose not raised (overbasalization)', missed: 'Records less than the written dose: that dose was not raised', again2: 'Low twice in the week, at different times', floor: 'Dose below your lower limit', none: 'Problem at a time with no dose', top: 'Reached your maximum dose', stuck: 'Raised 3 times without improvement', ceiling: 'Reached the daily ceiling you set' }
};
function mountDoctor(root, { api, base, now = Date.now, preview = false, onPhone }) {
  let D = null, P = new Map(), since = null, sel = null, form = null, q = '', flt = 'all', page = 0, err = '', timer = null, del = false, note = '', salt0 = '', bk = null, inc = null, msg = '', up = false, vis = null;
  const BKDAY = 'mawzoon_backup_at';
  const backupAge = () => { try { const t = +localStorage.getItem(BKDAY) || 0; return t ? dayNo(today()) - dayNo(dayOf(t)) : null; } catch (e) { return null; } };
  const dEn = s => new Date(dayNo(s) * DAY).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' }), today = () => dayOf(now());
  const ago = t => { const n = dayNo(today()) - dayNo(dayOf(t)); return n <= 0 ? 'today' : n === 1 ? 'yesterday' : `${n} days ago`; };
  // what the doctor should know about each patient, worst first
  function status(p) {
    const s = p.st, pl = p.plan; if (!s) return { r: 3, g: 'wait', t: 'Has not opened the link yet' };
    if (s.pend) return { r: 0, g: 'call', t: `Low now${s.pend.v ? `: ${s.pend.v}` : ''}, not finished answering` };
    if (s.stop) return { r: 0, g: 'call', t: DOC.stop[s.stop] || 'Needs you' };
    const re = s.hist.filter(h => h.k === 'real').pop(); if (re && now() - Date.parse(re.e + 'T00:00') < 14 * DAY) return { r: 1, g: 'rev', t: `Started again from the doses really taken: ${re.taken} a day, you wrote ${re.written}` };
    if (s.wait) return { r: 0, g: 'rev', t: `Waiting for you to approve: ${s.wait.ch.map(c => `${DOC.ins[c.i]} ${c.from} to ${c.to}`).join(', ')}` };
    if (s.flag) return { r: 1, g: 'rev', t: DOC.calm[s.flag] || 'Waiting for your review' };
    const own = s.hist.at(-1); if (own?.k === 'self' && own.over && now() - Date.parse(own.e + 'T00:00') < 8 * DAY) return { r: 0, g: 'call', t: 'Set a dose above your limit' };
    const lw = s.lows.filter(l => now() - l.t < 7 * DAY).pop(); if (lw) return { r: 1, g: 'low', t: `Low${lw.v ? ` ${lw.v}` : ''}, ${ago(lw.t)}` };
    if (pl.pause) return { r: 4, g: 'ok', t: 'Changes paused by you' };
    const lt = last(p); if (s.wk && dayNo(today()) - dayNo(lt ? dayOf(lt) : s.wk.s) >= 3) return { r: 2, g: 'quiet', t: `No readings for ${dayNo(today()) - dayNo(lt ? dayOf(lt) : s.wk.s)} days` };
    if (!s.wk) return s.rest ? { r: 5, g: 'ok', t: `Reached the dose, next check ${dEn(s.rest)}` } : { r: 3, g: 'wait', t: 'Has not started a week' };
    const n = dayNo(today()) - dayNo(s.wk.s); return { r: 4, g: 'ok', t: n < 0 ? 'Next week starts tomorrow' : n >= 7 ? 'Week finished, decision open' : `Day ${n + 1} of 7` };
  }
  const last = p => Math.max(0, ...Object.values(p.st?.wk?.r || {}).filter(x => x.v != null).map(x => x.t)) || (p.st?.hist.length && p.st.hist.at(-1).k !== 'doc' ? Date.parse(p.st.hist.at(-1).e + 'T12:00') : 0);
  const inT = p => { let a = 0, b = 0; if (p.st) { const s = Rule.stats(p.plan, p.st.wk); a = s.ok; b = s.all; for (const h of p.st.hist.slice(-2)) if (h.all && b < 28) { a += h.ok; b += h.all; } } return b ? Math.round(100 * a / b) : null; };
  async function load() {
    const r = await api.list(D.auth, since); if (r.now) since = r.now;
    await Promise.all(r.rows.map(async w => {
      try { const m = await Box.open(D.key, 'meta' + w.code, w.meta), k = await Box.key(m.k); P.set(w.code, { code: w.code, m, plan: await Box.open(k, 'plan' + w.code, w.plan), st: w.log ? await Box.open(k, 'log' + w.code, w.log) : null, raw: w }); }
      catch (e) { P.set(w.code, { code: w.code, bad: true }); }
    })); return r.rows.length;
  }
  // One passphrase, one salt: the key is made from both, so a backup carries its salt and a restored project keeps the same key.
  // That is what lets the whole thing move to another database, or another host, with every printed barcode still working.
  async function login(pass, file) {
    const salt = await api.salt();
    if (file && file.salt) {
      if (salt && salt !== file.salt) throw new Error('This backup belongs to another passphrase. Restore it into an empty database, or the records will not open.');
      salt0 = file.salt; D = await Box.doctor(pass, salt0);
      if (!salt) await api.init(salt0, D.auth);
      await api.restore(D.auth, file.rows);
    } else if (!salt) { if (pass.trim().length < 12) throw new Error('Use at least 12 characters, for example four words.'); salt0 = Box.rnd(16); D = await Box.doctor(pass, salt0); await api.init(salt0, D.auth); }
    else { salt0 = salt; D = await Box.doctor(pass, salt); }
    try { await load(); } catch (e) { D = null; throw e; }
    up = true;
    timer = setInterval(() => { if (!document.hidden) refresh(); }, 60000);
  }
  const refresh = async () => { if (!D) return; try { const n = await load(); err = ''; if (n && !form) draw(); } catch (e) { err = 'No connection. Showing the last data received.'; if (!form) draw(); } };
  async function write(p, m, plan) { const k = await Box.key(m.k); await api.put(D.auth, p, await Box.seal(D.key, 'meta' + p, m), await Box.seal(k, 'plan' + p, plan)); await load(); }
  const B = (a, t, v = '', c = '') => `<button type="button" class="${c}" data-a="${a}" data-v="${esc(v)}">${t}</button>`;
  const link = p => `${base}#${p.code}${p.m.k}`;
  const qr = t => { const x = qrcode(0, 'M'); x.addData(t, 'Byte'); x.make(); return x.createSvgTag({ cellSize: 4, margin: 16, scalable: true }); };

  // ---- a plan that came from another tool on this computer (link.js). It only fills the form: Save stays with the doctor
  const doseLine = d => [1, 2, 3, 0].filter(i => d[i]).map(i => `${DOC.ins[i]} ${d[i]}`).join(', ');
  function take(x) {
    const r = Link.read(x, now()); inc = null; err = r.err || ''; msg = ''; if (r.err) return draw();
    const w = r.who, all = [...P.values()].filter(p => p.m), p = all.find(q => w.id && q.m.id === w.id) || (w.file && all.find(q => q.m.file === w.file && (!w.id || !q.m.id)));
    del = false; q = ''; flt = 'all';
    if (!p) { form = { nu: true, inc: r, twin: all.some(q => w.n && q.m.n === w.n && (!w.id || w.n.includes(' '))) }; sel = null; draw(); return showForm(); }
    const have = p.st?.dose || p.plan.start; sel = p.code; form = null;
    if (r.doses && (JSON.stringify(r.doses) !== JSON.stringify(have) || r.drug.some((d, i) => d && d !== p.plan.drug[i]))) { form = { p, inc: r }; draw(); return showForm(); }
    msg = r.doses ? `Already in Mawzoon with the same doses as ${r.from}. Nothing to change.` : `Already in Mawzoon. The doses in ${r.from} were not used, and nothing changed here. ${r.stop.join(' ')}`;
    draw(); showForm();
  }
  const WAITING = 'A patient plan has arrived. It opens after the passphrase.';
  const showForm = () => root.querySelector('.det')?.scrollIntoView({ block: 'nearest' });
  function arrived(x) {
    inc = x;
    // still locked, or the list is still loading: never redrawn, so a half-typed passphrase stays. It opens after the list is in
    if (!up) { const e = root.querySelector('#pa'); if (e) { e.textContent = WAITING; e.hidden = false; } return; }
    if (!form) return take(x);
    // a form is open with typing in it: never thrown away without asking, so the form is not redrawn, only a line is added above it
    root.querySelector('.det .arr')?.remove(); root.querySelector('.det')?.insertAdjacentHTML('afterbegin', `<div class="ask arr"><p>A new patient plan has arrived. This form is not saved yet.</p><div class="row">${B('inc', 'Leave this form and open the new plan')}</div></div>`); showForm();
  }

  // ---- the visit summary: plain English lines like the notes of Raqeem, ready to paste under "Glucose Monitoring". No name in it
  function visitText(p) {
    const v = Rule.visit(p.plan, p.st, now()), d = s => s.split('-').reverse().join('-'), sum = a => a.reduce((x, y) => x + y, 0), corr = p.plan.mode === 'corr';
    const one = (a, drug) => [a[0] && `${drug[0]} ${a[0]} units at bedtime`, sum(a.slice(1)) && `${drug[1]} ${['B', 'L', 'D'].map((k, i) => a[i + 1] && `${k} ${a[i + 1]}`).filter(Boolean).join(' / ')} units pre-meal`].filter(Boolean).join(', ') + ` (total ${sum(a)} units/day)`;
    const was = one(v.start, v.drug0), is = one(v.now, v.drug), L = v.lows, o = [`Insulin self-adjustment follow-up (Mawzoon)${v.from ? `, ${d(v.from)} to ${d(today())}` : ''}:`];
    o.push(`- Prescribed at start: ${was}`, was === is ? '- Current doses: unchanged' : `- Current doses: ${is}`);
    const tg = `target 70-${R.hi[p.plan.mode][0]} ${corr ? 'before meals' : 'fasting'}, 70-180 ${corr ? 'at bedtime' : '2 hours after meals'}`;
    if (v.a) o.push(`- Average SMBG: ${v.a.avg} mg/dL in the first week, ${v.b.avg} mg/dL in the latest week`, `- Readings in target: ${v.a.pct}% in the first week, ${v.b.pct}% in the latest week (${tg})`);
    else if (v.b) o.push(`- Average SMBG: ${v.b.avg} mg/dL from ${v.b.n} readings, ${v.b.pct}% in target (${tg})`);
    else o.push('- No glucose readings recorded');
    if (L.n) o.push(`- Hypoglycemia (<70 mg/dL): ${L.n}${L.n >= 40 ? ' or more' : ''} recorded, ${L.very ? `${L.very} below 54` : 'none below 54'}${L.min != null ? `, lowest ${L.min} mg/dL` : ''}${L.blank ? `, ${L.blank} without a value` : ''}, last on ${d(L.last)}`);
    else if (v.got) o.push('- Hypoglycemia (<70 mg/dL): none recorded');
    if (v.want) o.push(`- Adherence to monitoring: ${v.got} of ${v.want} planned readings (${Math.round(100 * v.got / v.want)}%)${v.last ? `, last reading ${d(v.last)}` : ''}`);
    if (v.short.length) o.push(`- Injected less than prescribed this week: ${v.short.map(i => DOC.ins[i].toLowerCase()).join(', ')} dose`);
    if (p.st?.wait) o.push(`- Dose change awaiting approval: ${p.st.wait.ch.map(c => `${DOC.ins[c.i].toLowerCase()} ${c.from} to ${c.to} units`).join(', ')}`);
    return o.join('\n');
  }

  const act = {
    visit: async () => {
      const code = sel, text = visitText(P.get(code)); let ok = false; try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {}
      vis = { code, text, ok }; draw(); if (!ok && sel === code && !form) { const e = root.querySelector('.vis pre'), s = getSelection(); s.removeAllRanges(); s.selectAllChildren(e); }
    },
    inc: () => { if (inc) take(inc); },
    pick: c => { sel = c; form = null; del = false; msg = ''; vis = null; draw(); root.querySelector('.det')?.scrollIntoView({ block: 'nearest' }); }, close: () => { sel = null; msg = ''; draw(); }, flt: v => { flt = flt === v ? 'all' : v; page = 0; draw(); }, page: v => { page = +v; draw(); },
    add: () => { form = { nu: true }; sel = null; draw(); root.querySelector('#f_n').focus(); }, edit: () => { form = { p: P.get(sel) }; draw(); }, cancel: () => { form = null; if (inc) return take(inc); draw(); },
    save: saveForm, lock: () => { clearInterval(timer); D = null; up = false; P = new Map(); since = null; sel = form = inc = null; msg = ''; draw(); }, refresh,
    pause: async () => { const p = P.get(sel); await write(p.code, p.m, { ...p.plan, pause: !p.plan.pause }); draw(); },
    copy: () => navigator.clipboard?.writeText(link(P.get(sel))).then(() => { note = 'Link copied'; draw(); note = ''; }).catch(() => {}),
    del: async () => { if (!del) { del = true; return draw(); } await api.del(D.auth, sel); P.delete(sel); sel = null; del = false; draw(); },
    phone: () => onPhone?.(P.get(sel)),
    yes1: async () => { const p = P.get(sel), d = [...(p.st.dose || p.plan.start)]; p.st.wait.ch.forEach(c => { d[c.i] = c.to; }); await write(p.code, p.m, { ...p.plan, start: d, pv: now() }); draw(); },
    no1: async () => { const p = P.get(sel); await write(p.code, p.m, { ...p.plan, start: [...(p.st.dose || p.plan.start)], pv: now() }); draw(); },
    // the file holds the sealed rows and the salt, and nothing readable. Without the passphrase it opens nothing, so the passphrase is kept apart from it
    backup: () => {
      const rows = [...P.values()].filter(p => p.raw).map(p => ({ code: p.raw.code, meta: p.raw.meta, plan: p.raw.plan, log: p.raw.log, rev: p.raw.rev }));
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'mawzoon', v: 2, at: new Date().toISOString(), salt: salt0, rows }, null, 1)], { type: 'application/json' }));
      a.download = `mawzoon-backup-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      try { localStorage.setItem(BKDAY, String(Date.now())); } catch (e) {}
      note = `Saved ${rows.length} patients`; draw(); note = '';
    },
    restore: async v => {
      if (v === 'pick') { root.querySelector('#bkf').click(); return; }
      if (!bk) return; const n = bk.rows.length; await api.restore(D.auth, bk.rows); bk = null; await load(); note = `Restored ${n} patients`; draw(); note = '';
    }
  };
  async function saveForm() {
    const g = i => root.querySelector('#' + i), n = g('f_n').value.trim().replace(/\s+/g, ' '), id = digits(g('f_id').value), st = [0, 1, 2, 3].map(i => +digits(g('f_d' + i).value) || 0), mode = g('f_m').value, er = g('f_e');
    const bad = !n ? 'Write the name of the patient.' : !/^[12]\d{9}$/.test(id) ? 'The national ID is 10 digits and starts with 1 or 2.' : [...P.values()].some(p => p.m?.id === id && p.code !== form.p?.code) ? 'This ID is already on the list.' : !st.some(Boolean) ? 'Enter at least one dose.' : st.some(d => d > 100) ? 'A dose above 100 units is not accepted. Check the numbers.' : '';
    if (bad) { er.textContent = bad; return; }
    const old = form.p, kg = +digits(g('f_w').value) || 0, taken = g('f_a').checked, frail = g('f_x').checked, lv = mode === 'corr' ? +g('f_lv').value || Rule.level(st, kg, taken, frail) : 0;
    if (kg && (kg < 20 || kg > 300)) { er.textContent = 'Check the weight.'; return; }
    if (mode === 'corr' && !lv) { er.textContent = 'No correction is suggested for this patient. Choose a level yourself, or use the plan without correction.'; return; }
    const cap = +digits(g('f_cap').value) || 0;
    if (cap && cap < st.reduce((a, b) => a + b, 0)) { er.textContent = 'The maximum is below the doses you entered. Check it.'; return; }
    const same = old && !g('f_new').checked, plan = { ...(same ? old.plan : {}), av: APPV, n, pv: same ? old.plan.pv : now(), mode: same ? old.plan.mode : mode, drug: [g('f_b').value, g('f_r').value], start: same ? old.plan.start : st, lv: same ? old.plan.lv : lv, max: +g('f_mx').value, pace: g('f_pc').value, kg, cap, confirm: g('f_cf').checked, pin: g('f_pn').checked ? id.slice(-4) : '', note: g('f_t').value.trim(), pause: same ? !!old.plan.pause : false, ...(same ? {} : { base: { t: now(), d: st, drug: [g('f_b').value, g('f_r').value] } }) };
    if (same && (JSON.stringify(st) !== JSON.stringify(old.st?.dose || old.plan.start) || mode !== old.plan.mode || (mode === 'corr' && lv !== old.plan.lv))) { er.textContent = 'You changed the doses or the plan type. Tick "Start again from these doses" to send them.'; return; }
    try { const code = old?.code || Box.rnd(16); await write(code, { ...(old?.m || {}), ...(form.inc?.who.file ? { file: form.inc.who.file } : {}), n, id, k: old?.m.k || Box.rnd(16), w: kg, a: taken, x: frail }, plan); form = null; sel = code; msg = ''; if (inc) return take(inc); draw(); } catch (e) { er.textContent = 'Not saved: ' + e.message; }
  }

  function vForm() {
    const p = form.p, x = form.inc, w = x?.who, have = p && (p.st?.dose || p.plan.start), d = x?.doses || have || ['', '', '', ''];
    const l = x ? { ...p?.plan, drug: [0, 1].map(i => x.drug[i] || p?.plan.drug[i]), mode: p?.plan.mode || (x.doses && !x.drug[1] ? 'basic' : 'corr') } : p?.plan;
    // a new patient from the other tool: the choices are suggested from the data, and the reason is written under each one (see auto below)
    const why = !p && w ? Rule.suggest(w, [0, 0, 0, 0]).risk.join(', ') : '', Y = id => (!p && w ? `<small class="why" id="y_${id}"></small>` : '');
    const F = (id, lab, v, x = '') => `<label for="${id}">${lab}<input id="${id}" value="${esc(v)}" autocomplete="off" ${x}></label>`, S = (id, lab, o, v) => `<label for="${id}">${lab}<select id="${id}">${o.map(([a, b]) => `<option value="${a}" ${a === v ? 'selected' : ''}>${b}</option>`).join('')}</select>${Y(id)}</label>`;
    return `<section class="det"><h2>${p ? 'Edit patient' : 'Add a patient'}</h2>${x ? vInc(x, p, have) : ''}<div class="g2">${F('f_n', 'Name', p?.m.n || w?.n || '', 'dir="auto"')}${F('f_id', 'National ID', p?.m.id || w?.id || '', 'inputmode="numeric" maxlength="10"')}</div>
      <h3>Current doses, units</h3><div class="g4">${[1, 2, 3, 0].map(i => F('f_d' + i, DOC.ins[i], d[i], 'inputmode="numeric" maxlength="3"')).join('')}</div>
      <div class="g2">${S('f_r', 'Meal insulin', DOC.meal.map(x => [x, x]), l?.drug[1])}${S('f_b', 'Bedtime insulin', DOC.basal.map(x => [x, x]), l?.drug[0])}
      ${S('f_m', 'Plan type', [['corr', 'Before meals, with correction'], ['basic', 'Fasting and 2 h after meals']], l?.mode)}${S('f_mx', 'Dose increases allowed in one week', [['3', 'Up to 3'], ['2', 'Up to 2'], ['1', 'One only']], String(l?.max || 3))}${S('f_pc', 'Pace after a low', [['care', 'Careful: waits a week after two lows, ignores one-off snacks'], ['fast', 'Faster: only the week of the low']], l?.pace === 'fast' ? 'fast' : 'care')}${F('f_w', 'Weight, kg', p?.m.w || w?.kg || '', 'inputmode="numeric" maxlength="3"')}${F('f_cap', 'Absolute maximum, total units a day', l?.cap || '', 'inputmode="numeric" maxlength="3"')}${S('f_lv', 'Correction, units per 50 above target', [['', 'Use the suggestion'], ...R.levels.map(x => [String(x[1]), String(x[1])])], l?.lv ? String(l.lv) : '')}</div>
      <label class="ck"><input type="checkbox" id="f_a" ${p?.m.a === false || (!p && w?.missed) ? '' : 'checked'}> Takes the prescribed doses regularly${!p && w?.missed ? ` <b>(${esc(x.from)}: missed doses)</b>` : ''}</label><label class="ck"><input type="checkbox" id="f_x" ${p?.m.x || why ? 'checked' : ''}> Older or frail, eGFR under 45, or recent lows${why ? ` <b>(ticked from ${esc(x.from)}: ${esc(why)})</b>` : ''}</label><p id="f_s" class="hint"></p>
      <label for="f_t">Your words to the patient (optional, Arabic)<textarea id="f_t" rows="2" dir="rtl">${esc(l?.note || '')}</textarea></label>
      <label class="ck"><input type="checkbox" id="f_pn" ${p && l.pin === '' ? '' : 'checked'}> Ask the patient for the last 4 digits of the national ID when the link is opened on a new phone.</label>
      <label class="ck"><input type="checkbox" id="f_cf" ${p && l.confirm === false ? '' : 'checked'}> Every dose change waits for my approval. Leave it on until this patient's suggestions have matched your own decisions for a few weeks.</label>
      ${p ? '<label class="ck"><input type="checkbox" id="f_new"> Start again from these doses. New limits are set around them and the patient begins a new week.</label>' : '<input type="checkbox" id="f_new" checked hidden>'}
      <p id="f_e" role="alert"></p><div class="row">${B('save', p ? 'Save' : 'Save and show the barcode', '', 'go')}${B('cancel', 'Cancel')}</div></section>`;
  }
  // what came from the other tool, in its own words, above the numbers it became
  function vInc(x, p, have) {
    const n = x.saved ? dayNo(today()) - dayNo(dayOf(x.saved)) : 0, w = x.who, lines = [...x.note];
    if (n > 0) lines.push(`Last saved in ${x.from} ${n === 1 ? 'yesterday' : `${n} days ago`}. Check that it is still the plan.`);
    if (w.type && !/^(type 1|lada|gestational)$/i.test(w.type)) lines.push(`${w.type} diabetes. The rules in Mawzoon were reviewed for type 1.`);
    const not = [w.age && w.age < R.link.child && `age ${w.age}`, w.unaware && 'does not feel lows', w.egfr && w.egfr < R.link.dialysis && `eGFR ${w.egfr}`].filter(Boolean);
    if (not.length) lines.push(`Mawzoon is not meant for this patient as recorded: ${not.join(', ')}. The decision is yours.`);
    if (!p && !w.id) lines.push('The national ID did not arrive. Type it below.');
    if (!p && w.n && !/[\u0600-\u06FF]/.test(w.n)) lines.push('The name is in English letters. The patient sees it like this, change it if you like.');
    if (form.twin) lines.push('A patient with the same name is already on the list.');
    return `<div class="ask inc" role="status"><h3>${x.doses ? `From ${esc(x.from)}. Check the doses, then save` : `From ${esc(x.from)}: the doses were not filled in`}</h3>${x.stop.map(t => `<p class="er">${esc(t)}</p>`).join('')}
      ${x.text.length ? `<p>Written in ${esc(x.from)}:</p><ul>${x.text.map(t => `<li dir="ltr">${esc(t)}</li>`).join('')}</ul>` : ''}
      ${p ? `<p>In Mawzoon now: <b>${doseLine(have)}</b> (${esc(p.plan.drug.join(', '))})<br>From ${esc(x.from)}: <b>${doseLine(x.doses)}</b> (${esc(x.drug.filter(Boolean).join(', '))})</p><p>${JSON.stringify(have) === JSON.stringify(x.doses) ? 'Only the insulin is different, the units are the same. Save sends the new name to the patient.' : 'Mawzoon may have changed the doses since that plan was written. To send the doses below to the patient, tick "Start again from these doses". To keep the present ones, press Cancel.'}</p>` : ''}
      ${lines.map(t => `<p class="hint">${esc(t)}</p>`).join('')}</div>`;
  }
  // the suggested choices follow the doses and the weight while they are typed. A choice the doctor touched is never moved again
  const AUTO = ['f_m', 'f_mx', 'f_pc', 'f_lv'];
  function auto(g) {
    if (form.p || !form.inc) return; const own = form.own || new Set(), d = [0, 1, 2, 3].map(i => +digits(g('f_d' + i).value) || 0), w = { ...form.inc.who, missed: !g('f_a').checked };
    const s = Rule.suggest(w, d, +digits(g('f_w').value) || 0), meals = d[1] + d[2] + d[3] > 0, mode = own.has('f_lv') && g('f_lv').value && meals ? 'corr' : s.mode;
    for (const [k, v] of [['f_pc', s.pace], ['f_mx', String(s.max)], ['f_m', mode]]) if (!own.has(k)) g(k).value = v;
    const say = (k, t) => { g('y_' + k).textContent = t; };
    say('f_pc', `Suggested: ${s.pace === 'fast' ? 'faster' : 'careful'}. ${[s.why.length ? `Because: ${s.why.join(', ')}.` : '', s.blank.length ? `Not recorded: ${s.blank.join(', ')}.` : ''].filter(Boolean).join(' ')}`);
    say('f_mx', s.max === 1 ? `Suggested: one only. Because: ${s.risk.join(', ')}.` : `Suggested: up to ${s.max}, with the ${s.pace === 'fast' ? 'faster' : 'careful'} pace.`);
    say('f_m', !d.some(Boolean) ? '' : s.mode === 'corr' ? 'Suggested: with correction, because there is meal insulin.' : `Suggested: without correction, because ${meals ? 'the daily total is too small for a correction step' : 'there is no meal insulin'}.`);
  }
  // the suggested correction, redrawn as the doses, weight and adherence are typed
  function hint() {
    const g = i => root.querySelector('#' + i), e = g('f_s'); if (!e) return; auto(g); const d = [0, 1, 2, 3].map(i => +digits(g('f_d' + i).value) || 0), t = d.reduce((a, b) => a + b, 0), kg = +digits(g('f_w').value) || 0;
    if (g('f_m').value !== 'corr' || !t) { e.textContent = ''; return; } const s = Rule.level(d, kg, g('f_a').checked, g('f_x').checked), use = +g('f_lv').value || s;
    e.textContent = `${s ? `Suggested: ${s} per 50.` : 'No correction suggested.'} Total ${t} units a day${kg ? `, ${(t / kg).toFixed(2)} units/kg` : ''}.${kg ? '' : ' Add the weight for a closer figure.'}${g('f_a').checked ? '' : ' Never above 1, because the doses are not taken regularly.'}${(c => (c < Infinity ? ` Ceiling ${c} units a day.` : ' No ceiling: add the weight or write a maximum.'))(Rule.capTDD({ cap: +digits(g('f_cap').value) || 0, kg }))}${use ? ` Units to add: 151-200: ${Rule.units(use, 0)}, 201-250: ${Rule.units(use, 1)}, 251-300: ${Rule.units(use, 2)}, over 300: ${Rule.units(use, 3)} and stop there.` : ''}`;
  }
  const chE = h => (h.ch || []).map(x => `${DOC.ins[x.i]} ${x.from} to ${x.to}`).join(', ');
  const kindEn = h => ({ real: `Started again from the doses really taken: ${chE(h)}`, wait: `Sent you for approval: ${chE({ ch: h.ask })}`, up: `Raised: ${chE(h)}${h.U ? `. Corrections were ${h.U} units a day` : ''}`, down: 'Lowered after a low: ' + chE(h), self: `Changed by the patient: ${chE(h)}${h.over ? ', above your limit' : ''}`, near: 'No change, some readings close to low', ok: 'No change, week in target', hold: 'No change, had a low', few: 'Not enough readings', cause: 'No change, fixing a cause first', keep: 'Kept the same doses', call: 'Told to stop raising and bring it to the visit', sick: 'Told to stop raising and bring it to the visit', doc: 'New doses from you' }[h.k] || h.k);
  function vDet() {
    const p = P.get(sel); if (!p) return ''; if (p.bad) return '<section class="det"><p>This record cannot be opened with this passphrase.</p></section>';
    const s = p.st, x = status(p), C = DOC.col[p.plan.mode], w = s?.wk, z = w ? Rule.stats(p.plan, w) : null, dose = s?.dose || p.plan.start;
    return `<section class="det"><div class="hd"><div><h2 dir="auto">${esc(p.m.n)}</h2><p>${esc(p.m.id)}</p></div>${B('close', 'Close')}</div>${msg ? `<p class="ask" role="status">${esc(msg)}</p>` : ''}<p class="st ${x.g}">${esc(x.t)}</p>
      <div class="ds">${[1, 2, 3, 0].filter(i => p.plan.start[i]).map(i => `<div><span>${DOC.ins[i]}</span><b>${dose[i]}</b><small>${dose[i] !== p.plan.start[i] ? `your dose ${p.plan.start[i]}, ` : ''}max ${Rule.ladder(i, p.plan.start[i]).at(-1)}</small></div>`).join('')}</div>
      <p class="hint">${(c => (c < Infinity ? `Daily ceiling ${c} units; ${dose.reduce((a, b) => a + b, 0)} now.` : 'No daily ceiling for this patient. Add the weight or a maximum in Edit.'))(Rule.capTDD(p.plan))} The tool never goes above it, whatever the readings say.${(t => (t && p.m.w ? ` Long-acting ${dose[0]} units: ${Math.round(100 * dose[0] / t)}% of the daily total, ${(dose[0] / p.m.w).toFixed(2)} units/kg.` : ''))(dose.reduce((a, b) => a + b, 0))}</p>
      <p class="hint">Pace after a low: ${p.plan.pace === 'fast' ? '<b>faster</b>. Only the week of the low holds, the full share of the correction moves, and the middle day of the week is believed. Quicker to target, more lows.' : '<b>careful</b> (default). Two lows in two weeks hold the next week too, less of the correction moves after a low, and a rise is believed only when it repeats on most days of the week, so an uncovered snack does not buy a permanent raise.'} The floor, the ceiling and the ketone rules are the same either way.</p>
      ${p.plan.mode === 'corr' ? `<p class="hint">Correction before meals: ${p.plan.lv} per 50 above target.${(v => (v !== p.plan.lv ? ` With the present doses the suggestion is ${v || 'none'}.` : ''))(Rule.level(dose, p.m.w, p.m.a !== false, p.m.x))} It changes only when you change it.</p>` : ''}
      <div class="row">${B('visit', 'Copy visit summary', '', 'go')}</div>${vis?.code === sel ? `<div class="ask vis" role="status"><p><b>${vis.ok ? 'Copied.' : 'Copying was blocked here. The text is selected, press Ctrl+C.'}</b> In Raqeem, paste it in the Notes box under Glucose Monitoring.</p><pre dir="ltr">${esc(vis.text)}</pre></div>` : ''}
      ${(g => (g ? `<h3>Since the start</h3><div class="ba"><div><span>${g.la === 'week' ? 'First week' : 'First 3 days'}</span><b>${g.a.avg}</b><small>${g.a.pct}% in target</small></div><div><span>${g.la === 'week' ? `Week ${g.w}` : 'Last 3 days'}</span><b>${g.b.avg}</b><small>${g.b.pct}% in target</small></div><div class="${g.b.avg < g.a.avg ? 'dn' : ''}"><span>Average change</span><b>${g.b.avg - g.a.avg > 0 ? '+' : ''}${g.b.avg - g.a.avg}</b><small>mg/dL</small></div></div>` : ''))(s && Rule.progress(p.plan, s))}
      ${w ? `<h3>Week from ${dEn(w.s)}</h3><div class="scroll"><table class="log"><thead><tr><th>Day</th>${C.map((c, i) => `<th>${c}<small>high: over ${R.hi[p.plan.mode][i]}</small></th>`).join('')}</tr></thead><tbody>${[0, 1, 2, 3, 4, 5, 6].map(d => `<tr><th>${d + 1}</th>${[0, 1, 2, 3].map(c => { const v = w.r[`${d}-${c}`]; return `<td class="${v?.v != null ? Rule.kind(p.plan.mode, c, v.v) : ''}">${v ? (v.v ?? 'missed') : ''}${v?.u ? ` <small>+${v.u}</small>` : ''}</td>`; }).join('')}</tr>`).join('')}</tbody><tfoot><tr><th>High days</th>${z.hi.map(n => `<td>${n}</td>`).join('')}</tr>${p.plan.mode === 'corr' ? `<tr><th>Correction units</th>${z.cu.map(n => `<td>${n || ''}</td>`).join('')}</tr>` : ''}</tfoot></table></div>` : ''}
      ${(q => (q ? `<h3>Where glucose climbs</h3><div class="ba four">${[0, 1, 2, 3].map(i => `<div class="${q.E[i].length >= R.need && q.m[i] >= R.minRise ? 'up' : ''}"><span>${['Bedtime to fasting', 'Breakfast to lunch', 'Lunch to dinner', 'Dinner to bedtime'][i]}</span><b>${q.E[i].length ? (q.m[i] > 0 ? '+' : '') + Math.round(q.m[i]) : '-'}</b><small>${['Long-acting', 'Breakfast dose', 'Lunch dose', 'Dinner dose'][i]}, ${q.E[i].length} days</small></div>`).join('')}</div><p class="hint">Middle value over the week, with the effect of the correction added back. This is what decides which dose is raised.</p>` : ''))(w && p.plan.mode === 'corr' && z.all > 7 && Rule.rises(p.plan, w, dose))}
      ${s?.hist.length ? `<h3>Decisions</h3><div class="scroll"><table class="hs"><thead><tr><th>Date</th><th>Decision</th><th>In target</th></tr></thead><tbody>${s.hist.slice(-10).reverse().map(h => `<tr><td>${dEn(h.e)}</td><td>${esc(kindEn(h))}</td><td>${h.all ? `${Math.round(100 * h.ok / h.all)}%` : ''}</td></tr>`).join('')}</tbody></table></div>` : ''}
      ${s?.wait ? `<div class="ask"><h3>The patient is waiting for your approval</h3><table class="hs"><tbody>${s.wait.ch.map(c => `<tr><td>${DOC.ins[c.i]}</td><td>${c.from} &rarr; <b>${c.to}</b></td></tr>`).join('')}</tbody></table><p class="hint">Sent ${dEn(s.wait.e)}. Approve sends the new doses to the patient and starts a new week around them. Decline keeps the present doses and starts a new week.</p><div class="row">${B('yes1', 'Approve these doses', '', 'go')}${B('no1', 'Decline, keep the present doses')}</div></div>` : ''}
      <div class="row">${B('edit', 'Edit doses or note', '', 'go')}${B('pause', p.plan.pause ? 'Allow changes again' : 'Pause dose changes')}${onPhone ? B('phone', 'Open as this patient') : ''}</div>
      <div class="qr">${qr(link(p))}<div><h3>Patient barcode</h3><p>The same code always opens this patient's page, also on a new phone. It holds no name and no ID, but whoever has it can open the page, so give it to the patient only.</p>${preview ? '<p><b>Preview: this code does not open a page yet.</b></p>' : ''}${B('copy', note || 'Copy link')}</div></div>
      <div class="row">${B('del', del ? 'Press again to delete for good' : 'Delete patient', '', del ? 'bad' : 'txt')}</div></section>`;
  }
  function draw() {
    if (!D) {
      root.innerHTML = `<div class="doc" dir="ltr" lang="en"><form class="login"><h1>Mawzoon</h1><p>The passphrase opens the names and readings on this computer. It is not stored anywhere and cannot be recovered, so keep a written copy in a safe place.</p><p class="ask" role="status" id="pa" ${inc ? '' : 'hidden'}>${inc ? WAITING : ''}</p><label for="pp">Passphrase<input id="pp" type="password" autocomplete="current-password"></label><p id="pe" role="alert"></p><button class="go">Open</button>
        <details class="rst"><summary>Restore from a backup file</summary><p class="hint">Use this on a new, empty database: pick the backup file, then type the passphrase it was made with. The patients, their plans and their barcodes come back exactly as they were.</p><input id="bkl" type="file" accept=".json,application/json"><p id="bn" class="hint"></p></details></form></div>`;
      root.querySelector('form').onsubmit = async e => { e.preventDefault(); const b = root.querySelector('.go'), m = root.querySelector('#pe'); b.disabled = true; b.textContent = 'Opening'; try { await login(root.querySelector('#pp').value, bk); bk = null; if (inc) take(inc); else draw(); } catch (x) { m.textContent = /wrong/.test(x.message) ? 'Wrong passphrase.' : x.message; b.disabled = false; b.textContent = 'Open'; } }; return;
    }
    const all = [...P.values()].filter(p => !p.bad).map(p => ({ p, x: status(p), l: last(p) })), cnt = g => all.filter(a => a.x.g === g).length, nq = digits(q), tq = q.trim();
    const rows = all.filter(a => (flt === 'all' || a.x.g === flt) && (!tq || a.p.m.n.includes(tq) || (nq && a.p.m.id.includes(nq)))).sort((a, b) => a.x.r - b.x.r || b.l - a.l), N = 50, pages = Math.max(1, Math.ceil(rows.length / N)); page = Math.min(page, pages - 1);
    const act_ = document.activeElement?.id === 'dq' ? root.querySelector('#dq').selectionStart : null;
    root.innerHTML = `<div class="doc" dir="ltr" lang="en"><header><h1>Mawzoon<small> dose follow-up</small></h1><div class="row">${B('add', 'Add patient', '', 'go')}${preview ? '' : B('backup', note || (a => (a == null ? 'Backup' : a === 0 ? 'Backup (saved today)' : `Backup (${a} days ago)`))(backupAge()), '', (a => (a == null || a > 7 ? 'go' : ''))(backupAge()))}${preview ? '' : B('restore', 'Restore', 'pick')}<input id="bkf" type="file" accept=".json,application/json" hidden>${B('refresh', 'Refresh')}${B('lock', 'Lock')}</div></header>${err ? `<p class="er">${err}</p>` : ''}
      <div class="kp">${[['call', 'Call today'], ['rev', 'For your review'], ['low', 'Low this week'], ['quiet', 'Stopped recording'], ['wait', 'Not started'], ['ok', 'On track']].map(([g, t]) => `<button type="button" class="${g}" data-a="flt" data-v="${g}" aria-pressed="${flt === g}"><b>${cnt(g)}</b><span>${t}</span></button>`).join('')}</div>
      <div class="cols ${form || sel ? 'open' : ''}"><section class="lst"><label for="dq" class="sr">Search</label><input id="dq" type="search" placeholder="Search by name or ID" value="${esc(q)}" dir="auto"><table><thead><tr><th>Patient</th><th>Status</th><th>Average</th><th>Last reading</th></tr></thead><tbody>
      ${rows.slice(page * N, page * N + N).map(({ p, x, l }) => { const g = p.st && Rule.progress(p.plan, p.st); return `<tr class="${sel === p.code ? 'on' : ''}"><td><button type="button" class="nm" data-a="pick" data-v="${p.code}"><span dir="auto">${esc(p.m.n)}</span><small>${esc(p.m.id)}</small></button></td><td><span class="st ${x.g}">${esc(x.t)}</span></td><td>${g ? `${g.a.avg} to <b>${g.b.avg}</b>` : ''}</td><td>${l ? ago(l) : ''}</td></tr>`; }).join('') || `<tr><td colspan="4">${all.length ? 'No patient matches.' : 'No patients yet. Press Add patient.'}</td></tr>`}</tbody></table>
      ${pages > 1 ? `<div class="row pg">${page ? B('page', 'Previous', page - 1) : ''}<span>${page * N + 1} to ${Math.min(rows.length, page * N + N)} of ${rows.length}</span>${page < pages - 1 ? B('page', 'Next', page + 1) : ''}</div>` : ''}</section>${form ? vForm() : vDet()}</div></div>`;
    hint(); if (act_ != null) { const e = root.querySelector('#dq'); e.focus(); try { e.setSelectionRange(act_, act_); } catch (x) {} }
  }
  root.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && act[b.dataset.a]) Promise.resolve(act[b.dataset.a](b.dataset.v)).catch(x => { err = 'Not saved: ' + x.message; draw(); }); });
  const readBackup = f => new Promise((res, rej) => { const r = new FileReader(); r.onerror = () => rej(new Error('x')); r.onload = () => { try { const j = JSON.parse(r.result); if (!j || !Array.isArray(j.rows) || !j.salt) throw new Error('x'); res(j); } catch (x) { rej(x); } }; r.readAsText(f); });
  root.addEventListener('change', async e => {
    if (e.target.id !== 'bkf' && e.target.id !== 'bkl') return; const login = e.target.id === 'bkl', f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { bk = await readBackup(f); } catch (x) { bk = null; }
    if (login) { root.querySelector('#bn').textContent = bk ? `${bk.rows.length} patients in this file, saved ${(bk.at || '').slice(0, 10)}. Now type the passphrase that was in use when it was made.` : 'This is not a Mawzoon backup file.'; return; }
    if (!bk) { err = 'This is not a Mawzoon backup file.'; return draw(); }
    if (bk.salt !== salt0) { bk = null; err = 'This backup was made with another passphrase. Open it with Restore on the lock screen of an empty database.'; return draw(); }
    err = ''; try { await act.restore(); } catch (x) { err = 'Not restored: ' + x.message; draw(); }
  });
  root.addEventListener('input', e => { if (e.target.id === 'dq') { q = e.target.value; page = 0; draw(); } else if (form) { if (AUTO.includes(e.target.id)) (form.own ||= new Set()).add(e.target.id); hint(); } });
  draw(); if (!preview) Link.listen(arrived); return { login, draw, arrived, refresh, act, P, status, inT, write, get since() { return since; } };
}
