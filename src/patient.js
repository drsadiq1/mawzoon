// The patient's page. mountPatient(root, {api, code, key, now, preview})
const NAME = 'موزون';   // the tool's name, in one place so it can be changed in one line
const PT = {
  ins: ['إنسولين النوم', 'إنسولين الفطور', 'إنسولين الغداء', 'إنسولين العشاء'], sh: ['النوم', 'الفطور', 'الغداء', 'العشاء'],
  col: { basic: ['الصايم', 'بعد الفطور', 'بعد الغداء', 'بعد العشاء'], corr: ['قبل الفطور', 'قبل الغداء', 'قبل العشاء', 'قبل النوم'] },
  when: { basic: ['أول ما تصحى، قبل الأكل', 'بعد أول لقمة بساعتين', 'بعد أول لقمة بساعتين', 'بعد أول لقمة بساعتين'], corr: ['أول ما تصحى، قبل الأكل', 'قبل ما تاكل الغداء', 'قبل ما تاكل العشاء', 'قبل ما تنام'] },
  meal: ['', 'الفطور', 'الغداء', 'العشاء'],
  chk: ['فاتتك جرعات هالأسبوع، أو أخذتها متأخرة بعد الأكل؟', 'تضرب في مكان متورم أو فيه كتلة، أو تعيد استخدام نفس الرأس؟', 'القلم مفتوح من أكثر من 28 يومًا، أو تعرض للحرارة؟', 'أكلك كان غير المعتاد: عصير، حلا، تمر كثير، عزايم؟', 'مرضت هالأسبوع، أو بدأت كورتيزون، أو حملتِ، أو ناوي تصوم؟'],
  chkMeal: 'قِس يومين قبل الوجبة اللي بعدها، وللعشاء قبل النوم. طلع أقل من 100؟',
  // a dose the tool left alone on purpose, explained to the patient without asking him to do anything about it
  soft: { missed: 'ما زوّدناه لأن المسجّل أقل من الجرعة المكتوبة', basal: 'ما زوّدناه لأن سكرك ينزل من وقت النوم إلى الصبح', ceiling: 'وصل الحد الأعلى لمجموع جرعاتك اليومي' },
  tag: { sport: 'رياضة أو مجهود زايد', ill: 'مرض أو حرارة', food: 'أكل غير معتاد: عزيمة، حلا، تمر', ster: 'كورتيزون' },
  // amber: the doctor sees it in his dashboard, and the patient goes on with his week
  calm: { real2: 'قلت إن المكتوب هو اللي تاخذه، والمسجّل أقل منه.', basal: 'سكرك ينزل من وقت النوم إلى الصبح، فما زوّدنا إنسولين النوم.', missed: 'المسجّل إنك تاخذ أقل من الجرعة المكتوبة، فما زوّدناها.', again2: 'نزل سكرك مرة ثانية هالأسبوع، بس في وقت ثاني من اليوم.', floor: 'جرعتك نزلت أقل من الحد اللي حدده الدكتور.', none: 'الارتفاع في وقت ما له جرعة في خطتك.', top: 'وصلت آخر زيادة حددها لك الدكتور.', stuck: 'زوّدت نفس الجرعة 3 مرات وما تحسنت الأرقام.', ceiling: 'وصلت الحد الأعلى لمجموع جرعاتك اليومي.' },
  stop: { verylow: 'نزل سكرك تحت 54.', lows: 'نزل سكرك 3 مرات أو أكثر في آخر 4 أسابيع.', floor0: 'جرعة إنسولين النوم وصلت نصف اللي كتبه لك الدكتور، وما ننقّصها أكثر من نفسنا.', again: 'نزل سكرك أكثر من مرة في أسبوع.', corr: 'نزل سكرك بعد جرعة تصحيح. وقّف التصحيح.', floor: 'جرعتك نزلت أقل من الحد اللي حدده الدكتور.', none: 'المشكلة في وقت ما له جرعة في خطتك.', top: 'وصلت آخر زيادة حددها لك الدكتور.', stuck: 'زوّدت نفس الجرعة 3 مرات وما تحسنت الأرقام.', sick: 'فيه شيء تغيّر في صحتك، ويحتاج الدكتور يراجع جرعاتك.', doctor: 'الدكتور طلب توقف التعديل حاليًا.' }
};
const dAr = s => { const n = dayNo(s) * DAY; return new Intl.DateTimeFormat('ar-SA-u-ca-gregory-nu-latn', { weekday: 'long', day: 'numeric', month: 'numeric', timeZone: 'UTC' }).format(n); };
const tAr = t => new Intl.DateTimeFormat('ar-SA-u-nu-latn', { hour: 'numeric', minute: '2-digit' }).format(t);
const units = n => (n % 1 ? `${n} وحدة` : n === 1 ? 'وحدة' : n === 2 ? 'وحدتين' : n >= 3 && n <= 10 ? `${n} وحدات` : `${n} وحدة`);
const daysAr = n => (n === 1 ? 'يوم واحد' : n === 2 ? 'يومين' : n <= 10 ? `${n} أيام` : `${n} يوم`);

// three calm pictures of the week: n = readings recorded on each of the 7 days, d = today
const scenes = (() => {
  const W = 480, X = k => 446 - k * 58, wrap = (h, t) => `<svg viewBox="0 0 ${W} 170" role="img" aria-label="${t}">${h}</svg>`, T = (x, y, k, on) => `${on ? `<circle cx="${x}" cy="${y - 6}" r="14" fill="#2b7a78"/>` : ''}<text x="${x}" y="${y}" text-anchor="middle" font-size="16" font-weight="700" fill="${on ? '#fff' : '#41676a'}">${k + 1}</text>`, lab = d => (d >= 0 && d < 7 ? `اليوم ${d + 1} من 7` : 'أسبوعك');
  return {
    // a leaf opens every day and fills with the day's readings; the flower opens with the seventh
    branch: (n, d) => { const by = x => 104 + 10 * Math.sin(x / 62), full = n[6] > 0;
      return wrap(`<path d="M480 ${by(480)} ${Array.from({ length: 23 }, (_, q) => { const x = 460 - q * 20; return `L${x} ${by(x).toFixed(1)}`; }).join(' ')}" fill="none" stroke="#7fb5a6" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>
        ${n.map((c, k) => { const x = X(k), y = by(x), s = c ? .72 + c * .07 : .5, up = k % 2 ? 'rotate(-28)' : 'rotate(24)'; return `<g transform="translate(${x} ${y.toFixed(1)}) ${up} scale(${s})"><path d="M0 0C-26 -22 -24 -58 0 -78C24 -58 26 -22 0 0z" fill="${c === 4 ? '#8ecbb5' : c ? '#b9dfd0' : '#fff'}" stroke="#7fb5a6" stroke-width="${c ? 0 : 3}" ${c ? '' : 'stroke-dasharray="5 6"'}/><path d="M0 -4V-58" stroke="${c ? '#fff' : 'none'}" stroke-width="2.5" opacity=".8"/></g>${T(x, 158, k, k === d)}`; }).join('')}
        <g transform="translate(34 ${by(34).toFixed(1)}) scale(${full ? 1 : .55})">${[0, 72, 144, 216, 288].map(a => `<ellipse transform="rotate(${a})" cy="-15" rx="10" ry="15" fill="${full ? '#f5b9a4' : '#fbdccf'}"/>`).join('')}<circle r="8" fill="#fbe3a6"/></g>`, lab(d)); },
    // choppy water on the right settles day by day, and the boat is where the patient is today
    sea: (n, d) => { const y = (x, o) => o - (4 + 24 * (x / W) ** 1.5) * Math.sin(x / 21), line = o => Array.from({ length: 61 }, (_, q) => `${q ? 'L' : 'M'}${q * 8} ${y(q * 8, o).toFixed(1)}`).join(''), bx = X(Math.min(6, Math.max(0, d))), by = y(bx, 82);
      return wrap(`<path d="${line(82)}V170H0z" fill="#cfe9ec"/><path d="${line(100)}V170H0z" fill="#b3dce1"/><g transform="translate(${bx} ${(by + 4).toFixed(1)})"><path d="M-24 -6H24L15 10H-15z" fill="#f0a98e"/><path d="M0 -10V-54" stroke="#41676a" stroke-width="3"/><path d="M3 -52Q30 -30 22 -13H3z" fill="#fff"/><path d="M-3 -44Q-20 -26 -15 -13H-3z" fill="#fdeee6"/></g>${n.map((c, k) => `<circle cx="${X(k)}" cy="132" r="5" fill="${c ? '#2b7a78' : '#fff'}"/>${T(X(k), 160, k, k === d)}`).join('')}`, lab(d)); },
    // the steps, without sun or palm: each one takes colour as its readings come in, up to the flag
    steps: (n, d) => wrap(`${n.map((c, k) => { const x = W - (k + 1) * 60, h = 34 + k * 13; return `<rect x="${x + 3}" y="${170 - h}" width="54" height="${h + 14}" rx="12" fill="${['#fff', '#dcefeb', '#c6e5df', '#aedad2', '#93cdc3'][c]}" stroke="${k === d ? '#2b7a78' : '#c9e0dc'}" stroke-width="${k === d ? 3 : 1.5}"/><text x="${x + 30}" y="${170 - h + 24}" text-anchor="middle" font-size="17" font-weight="700" fill="#24494c">${k + 1}</text>`; }).join('')}<rect x="-14" y="44" width="70" height="140" rx="12" fill="#fde3d6"/><path d="M28 44V10" stroke="#41676a" stroke-width="3" stroke-linecap="round"/><path d="M28 10Q42 4 54 12V30Q42 22 28 28z" fill="#f0a98e"/>`, lab(d))
  };
})();

function mountPatient(root, { api, code, key, now = Date.now, preview = false, scene = 'branch' }) {
  const LS = 'mawzoon_p_' + code; let K, plan, st, rev = 0, net = '', undo = null, checks = {}, say = null, edit = null, off = {}, calc = null, dead = false, busy = false, again = false;
  // the four digits are a lock on a lost barcode, not a password: they keep a stranger's phone from opening the page
  let unlocked = false; try { unlocked = localStorage.getItem(LS + '_u') === '1'; } catch (e) {}
  const today = () => dayOf(now()), nDay = () => (st.wk ? dayNo(today()) - dayNo(st.wk.s) : -1);
  const cache = () => { try { localStorage.setItem(LS, JSON.stringify({ plan, st, rev })); } catch (e) {} };
  const msg = (h, p) => { root.innerHTML = `<div class="pt"><section class="hero"><h1>${h}</h1><p>${p}</p></section></div>`; };

  async function pull() {
    const r = await api.ptGet(code); if (!r) { try { localStorage.removeItem(LS); } catch (e) {} dead = true; msg('هذا الرابط وقف', 'تواصل مع الدكتور عشان يعطيك باركود جديد.'); return false; }
    plan = await Box.open(K, 'plan' + code, r.plan); const remote = r.log ? await Box.open(K, 'log' + code, r.log) : null; rev = r.rev;
    const before = JSON.stringify(st), m = State.merge(st, remote); st = State.adopt(plan, m, today()); cache(); return JSON.stringify(remote) !== JSON.stringify(st) || before !== JSON.stringify(st);
  }
  async function push() {
    if (busy) { again = true; return; } busy = true;
    try {
      for (let k = 0; k < 5; k++) { const r = await api.ptPut(code, await Box.seal(K, 'log' + code, st), rev); rev = r.rev; if (r.ok) break; await pull(); if (dead) return; }
      net = 'محفوظ'; cache();
    } catch (e) { net = 'محفوظ في جوالك، ويوصل الدكتور لما يرجع النت'; }
    busy = false; const n = root.querySelector('.net'); if (n) n.textContent = net; if (again) { again = false; return push(); }
  }
  const save = () => { st.t = now(); cache(); draw(); return push(); };
  const snap = () => { undo = JSON.stringify(st); };

  // ---- what the patient does
  const nextStart = () => (nDay() < R.days && nDay() >= 0 ? addDays(today(), 1) : today());
  function close(k, x = {}) {
    const s = st.wk ? Rule.stats(plan, st.wk) : { hi: [0, 0, 0, 0], lo: [0, 0, 0, 0], n: [0, 0, 0, 0], cd: [0, 0, 0, 0], cu: [0, 0, 0, 0], ok: 0, all: 0 };
    st.hist.push({ k, s: st.wk?.s || today(), e: today(), dose: [...st.dose], hi: s.hi, lo: s.lo, cd: s.cd, cu: s.cu, ok: s.ok, all: s.all, sum: s.sum || 0, xh: s.xh || 0, ...x }); st.hist = st.hist.slice(-60);
    (x.ch || []).forEach(q => { st.dose[q.i] = q.to; }); off = {}; st.ask = null; st.good = k === 'ok' ? st.good + 1 : 0;
    const from = nextStart(); st.wk = null; checks = {}; edit = null;
    if (st.good >= R.goodWeeks) st.rest = addDays(today(), R.restDays); else st.wk = { s: from, r: {}, low: [] };
  }
  function start(s) { st.wk = { s, r: {}, low: [] }; st.rest = ''; save(); }
  function put(d, c, v, dose) {
    snap(); const k = `${d}-${c}`, t = now(); st.wk.r[k] = { v, t, ...(st.wk.tag?.[d] ? { x: st.wk.tag[d] } : {}), ...(dose == null ? {} : { d: dose, u: Math.max(0, dose - st.dose[(c + 1) % 4]) }) }; say = null; st.ask = null; edit = null; if (st.eat?.c === c) st.eat = null;
    if (v == null) return save();
    const isToday = d === nDay(), lowToday = Object.entries(st.wk.r).some(([q, x]) => +q.split('-')[0] === d && x.v != null && x.v < R.low);
    if (v < R.low) st.pend = { c, v, t, k };
    else {
      if (st.pend?.k === k) st.pend = null; st.wk.low = st.wk.low.filter(l => l.k !== k); st.lows = st.lows.filter(l => l.k !== k || l.s !== st.wk.s);
      const x = isToday && dose == null && Rule.now(plan, st, c, v, lowToday, t, st.wk.tag?.[d]), ket = ketone(d, v);
      if (x) st.ask = { ...x, key: k, t, ket }; else say = ket ? { k: 'ket', v } : { k: Rule.kind(plan.mode, c, v), c, v };
    }
    save();
  }
  function lowAnswer(cause) {
    const p = st.pend, o = Rule.low(plan, st, p.c, p.v, cause, p.t, p.severe); p.o = o;
    if (o.k !== 'down') lowDone(); else save();
  }
  function lowDone() {
    const p = st.pend, o = p.o, ev = { t: p.t, c: p.c, v: p.v, k: p.k, s: st.wk?.s, a: o.k }; snap(); st.lows.push(ev); st.lows = st.lows.slice(-40); st.wk?.low.push(ev); st.pend = null; say = null;
    if (o.k === 'nocorr') st.noCorr = true;
    if (o.k === 'down') close('down', { ch: o.ch });
    const mi = plan.mode === 'corr' && p.c < 3 ? p.c + 1 : 0; if (mi && st.dose[mi] && p.v != null) say = { k: 'after', i: mi, known: o.k === 'known' };
    if (o.call) { if (Rule.urgency(o.call) === 'red') st.stop = o.call; else st.flag = o.call; }
    if (o.k === 'known' && !say) say = { k: 'known' }; save();
  }
  const act = {
    unlock: () => { const e = root.querySelector('#rv'), v = digits(e.value); if (v !== plan.pin) { root.querySelector('.er1').textContent = 'الأرقام ما ضبطت. جرّب مرة ثانية.'; return; } unlocked = true; try { localStorage.setItem(LS + '_u', '1'); } catch (x) {} draw(); },
    hello: () => { st.seen = true; save(); scrollTo(0, 0); }, guide: () => { st.seen = false; draw(); scrollTo(0, 0); },
    today: () => start(today()), tomorrow: () => start(addDays(today(), 1)),
    eat: c => { st.eat = { c: +c, t: now() }; save(); }, skip: c => put(nDay(), +c, null),
    save: () => { const e = root.querySelector('#rv'), raw = e.value.trim(), v = +digits(e.value).slice(0, 3), er = root.querySelector('.er1'); if (v < 20 || v > 600) { er.textContent = 'تأكد من الرقم، لازم يكون بين 20 و600.'; e.focus(); return; }
      // a reading like 7.2 or 11 is almost always mmol/L, and 7.2 x 18 = 130. We ask instead of guessing
      if (/[.,،]/.test(raw) || (v >= 2 && v <= 33 && digits(raw).length <= 2)) { const mm = /[.,،]/.test(raw) ? +raw.replace(/[,،]/, '.') : v, mg = Math.round(mm * 18); if (mg >= 20 && mg <= 600) { say = { k: 'mmol', mm, mg, v: digits(raw).length <= 3 ? v : 0 }; return draw(); } } const x = edit || { d: nDay(), c: nextC() }, q = digits(root.querySelector('#rd')?.value); if (q && +q > st.dose[(x.c + 1) % 4] * 2 + 10) { er.textContent = 'تأكد من الجرعة، تبدو كبيرة.'; return; } put(x.d, x.c, v, q ? +q : null); },
    mmol: g => { const x = edit || { d: nDay(), c: nextC() }; put(x.d, x.c, +g); },
    hilo: () => { say = { k: 'hilo' }; draw(); },
    meterhi: () => { const x = edit || { d: nDay(), c: nextC() }; put(x.d, x.c, 600); },
    meterlo: () => { const x = edit || { d: nDay(), c: nextC() }, k = `${x.d}-${x.c}`; snap(); st.wk.r[k] = { v: null, lo: true, t: now() }; st.pend = { c: x.c, v: null, t: now(), k, severe: true }; say = null; edit = null; save(); },
    clear: () => { const k = `${edit.d}-${edit.c}`; snap(); delete st.wk.r[k]; if (st.pend?.k === k) st.pend = null; st.wk.low = st.wk.low.filter(l => l.k !== k); edit = null; save(); },
    edit: v => { const [d, c] = v.split('-').map(Number); edit = { d, c }; say = null; draw(); root.querySelector('#rv').focus(); }, cancel: () => { edit = null; draw(); },
    took: v => took(+v), other: () => { st.ask.other = true; draw(); root.querySelector('#rv').focus(); }, otherok: () => { const v = digits(root.querySelector('#rv').value); if (v === '' || +v > st.ask.fix * 2 + 10) { root.querySelector('.er1').textContent = 'تأكد من الرقم، يبدو كبير على جرعتك.'; return; } took(+v); },
    calc: () => { calc = {}; say = null; draw(); }, calcm: c => { calc = { c: +c }; draw(); root.querySelector('#rv').focus(); }, calcx: () => { calc = null; draw(); },
    calcgo: () => { const v = +digits(root.querySelector('#rv').value); if (v < 20 || v > 600) { root.querySelector('.er1').textContent = 'تأكد من الرقم، لازم يكون بين 20 و600.'; return; } const c = calc.c; calc = null; if (v < R.low) st.pend = { c, v, t: now(), k: 'x' + now() }; else st.ask = { ...Rule.now(plan, st, c, v, st.lows.some(l => dayOf(l.t) === today()), now(), st.wk?.tag?.[nDay()]), t: now(), ket: ketone(nDay(), v) }; save(); },
    dose: () => { edit = { dose: true, v: [...st.dose] }; say = null; draw(); root.querySelector('.main').scrollIntoView(); }, dosesave: doseSave,
    pick: i => { off[i] = !off[i]; draw(); },
    ok: () => { say = null; draw(); },
    lowat: () => { say = { k: 'lowat' }; draw(); }, lowc: c => { st.pend = { c: +c, v: null, t: now(), k: 'x' + now() }; say = null; save(); }, nolow: () => { st.pend = null; save(); },
    cause: x => lowAnswer(x), lowdone: lowDone,
    tagq: () => { say = { k: 'tagq' }; draw(); },
    tagset: v => { const d = nDay(); snap(); st.wk.tag = st.wk.tag || {}; if (v) st.wk.tag[d] = v; else delete st.wk.tag[d];
      Object.entries(st.wk.r).forEach(([q, x]) => { if (+q.split('-')[0] === d) { if (v) x.x = v; else delete x.x; } }); say = { k: 'tagged', v }; save(); },
    chk: v => { const [i, a] = v.split('-'); checks[i] = +a; draw(); },
    send: () => { const x = Rule.decide(plan, st); if (x.k !== 'up') return; const ch = x.ch.filter(q => !off[q.i]); if (!ch.length) return; snap(); close('wait', { ask: ch, U: x.U }); st.wait = { ch, e: today() }; say = { k: 'sent' }; save(); root.querySelector('.pt').scrollIntoView(); },
    use: () => { const x = Rule.decide(plan, st); if (x.k !== 'up') return; const ch = x.ch.filter(q => !off[q.i]); if (!ch.length) return; snap(); close('up', { ch, U: x.U }); say = { k: 'used', ch }; save(); root.querySelector('.pt').scrollIntoView(); },
    end: k => { snap(); const x = Rule.decide(plan, st); if (k === 'call') { if (Rule.urgency(x.why) === 'red') st.stop = x.why; else st.flag = x.why; }
      const q = (x.skip || []).find(z => PT.soft[z.why]); if (q && !st.stop && k !== 'call') st.flag = q.why;   // "left alone, and here is why": it waits in the doctor's dashboard
      if (k === 'sick') st.stop = 'sick'; close(k); save(); },
    real: () => { const x = Rule.decide(plan, st); if (x.k !== 'real') return; snap(); st.rebased = true; close('real', { ch: [0, 1, 2, 3].filter(i => x.dose[i] !== st.dose[i]).map(i => ({ i, from: st.dose[i], to: x.dose[i] })), written: x.written, taken: x.taken }); say = { k: 'real' }; save(); },
    realno: () => { snap(); st.rebased = true; st.flag = 'real2'; close('keep'); save(); },
    undo: () => { if (!undo) return; const keep = JSON.parse(undo); undo = null; const h = st.hist.length; st = keep; if (h !== keep.hist.length) { /* the server copy has one more line; ours is the later wish */ st.pv = plan.pv; } say = null; edit = null; st.t = now(); cache(); draw(); force(); },
    ics: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([ics()], { type: 'text/calendar' })); a.download = 'reminders.ics'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }
  };
  // the 4-hour rule is off in the preview, where a whole day is tried in a minute
  function took(v) {
    const a = st.ask; snap(); const x = a.key && st.wk?.r[a.key]; if (x) { x.d = v; x.u = Math.max(0, v - a.fix); x.n = Math.max(0, a.fix - v); x.t = now(); } if (a.i && v && !preview) st.lastDose = now(); st.ask = null;
    say = { k: v ? 'took' : 'nodose', v, i: a.i }; save();
  }
  function doseSave() {
    const v = [0, 1, 2, 3].map(i => { const e = root.querySelector('#d' + i); return e ? +digits(e.value) : 0; }), er = root.querySelector('.er1'), bad = [0, 1, 2, 3].filter(i => plan.start[i] && v[i] > Math.max(Rule.ladder(i, plan.start[i]).at(-1), Math.ceil(st.dose[i] * (1 + R.selfJump)))); edit.v = v;
    if (v.some(d => d > 100)) { er.textContent = 'فيه رقم أكبر من 100. تأكد منه.'; return; }
    if (v.every((d, i) => d === st.dose[i])) { edit = null; return draw(); }
    if (bad.length && !root.querySelector('#sure')?.checked) { edit.warn = bad; return draw(); }
    const ch = [0, 1, 2, 3].filter(i => v[i] !== st.dose[i]).map(i => ({ i, from: st.dose[i], to: v[i] })); snap(); close('self', { ch, over: bad.length > 0 }); say = { k: 'self' }; save();
  }
  // undo may shorten the history, so it must replace the server copy and not be joined with it
  async function force() { try { for (let k = 0; k < 5; k++) { const r = await api.ptPut(code, await Box.seal(K, 'log' + code, st), rev); rev = r.rev; if (r.ok) break; } cache(); } catch (e) {} }
  function ics() {
    const T = plan.mode === 'corr' ? ['0700', '1230', '1900', '2300'] : ['0700', '1000', '1500', '2130'], p = s => s.replace(/-/g, '');
    return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//dose//AR', ...T.flatMap((t, c) => ['BEGIN:VEVENT', `UID:${st.wk.s}-${c}-${code.slice(0, 6)}`, `DTSTAMP:${p(today())}T000000Z`, `DTSTART:${p(st.wk.s)}T${t}00`, 'DURATION:PT10M', 'RRULE:FREQ=DAILY;COUNT=7', `SUMMARY:قياس السكر: ${PT.col[plan.mode][c]}`, 'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:قياس السكر', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT']), 'END:VCALENDAR'].join('\r\n');
  }

  // ---- what the patient sees
  const ketone = (d, v) => v >= R.veryHigh || (v >= R.ketone && [0, 1, 2, 3].filter(c => (cell(d, c)?.v ?? 0) >= R.ketone).length >= R.ketoneDays);
  const cell = (d, c) => st.wk?.r[`${d}-${c}`], nextC = () => { const d = nDay(); return [0, 1, 2, 3].find(c => !cell(d, c)) ?? -1; };
  const B = (a, t, v = '', cls = '') => `<button type="button" class="${cls}" data-a="${a}" data-v="${esc(v)}">${t}</button>`;
  const field = (lab, sub) => `<h2>${lab}</h2><p>${sub}</p><div class="inp"><input id="rv" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="${lab}"><span>mg/dL</span></div><p class="er1" role="alert"></p>`;
  const treat = '<p>خذ الحين <b>15 جرام سكر سريع</b>: نصف كوب عصير، أو 3 ملاعق صغيرة سكر، أو 3 أقراص جلوكوز. واجلس، وقِس بعد 15 دقيقة. كررها إذا بقي تحت 70.</p><p>مو كل حلا ينفع: الشوكولاتة والآيس كريم والحليب فيهم دهون تأخّر ارتفاع السكر.</p><p>ثلاث مرات وما ارتفع، أو إغماء أو تشنج؟ اتصلوا 997.</p>';
  // type 1: a high that stays up, and any illness, is a ketone question before it is a dose question. Long-acting insulin is never stopped
  const ket = '<p><b>افحص الكيتون</b> إذا عندك شرائح فحص، بول أو دم. طلع موجب؟ اشرب ماء، وكرر الفحص بعد ساعتين، ولا توقف إنسولينك. وإذا ارتفع أو ما نزل، روح الطوارئ.</p><p><b>روح الطوارئ الحين</b> إذا معه استفراغ، أو ألم بطن، أو نفس سريع وعميق، أو ريحة فم غريبة، أو تعب شديد.</p><p><b>لا توقف إنسولين النوم أبدًا</b>، حتى لو ما تاكل. إيقافه هو اللي يوصل للحُماض.</p>';
  // الصفحة لا تَعِد المريض بأن أحدًا يتابعه الآن، ولا تطلب منه الاتصال بأحد: تعطيه الخطوة الآمنة التي يفعلها بنفسه، والطوارئ وحدها عاجلة
  const reach = () => `<p class="em"><b>الحالة العاجلة ما تنتظر:</b> إغماء أو تشنج، اتصلوا 997. سكر فوق 300 مع استفراغ أو تعب شديد أو ألم بطن، روح الطوارئ.</p>`;
  // الحالات التي سببها هبوط: المريض ما ينتظر موعده إذا تكرر النزول، لأن الموعد قد يكون بعد أسابيع أو شهور
  const lowWhy = ['verylow', 'again', 'again2', 'lows', 'floor0', 'floor', 'corr'];
  const callBox = why => `<div class="card red"><h2>وقّفنا التعديل إلى أن يراجعك الدكتور</h2><p>${PT.stop[why] || ''} من الحين: خذ جرعاتك مثل ما هي مكتوبة، لا تزوّد أي جرعة من نفسك، ولا توقف إنسولين النوم أبدًا. وكمّل تسجيل قراءاتك عادي، فهي اللي تبيّن الصورة.</p>${lowWhy.includes(why) ? '<p><b>ولا تنتظر موعدك إذا تكرر النزول:</b> راجع العيادة في أقرب فرصة، أو الطوارئ إذا نزل تحت 54، أو احتجت أحد يساعدك، أو صار وأنت نايم.</p>' : '<p>هذي تظهر للدكتور في لوحته، وخذ الصفحة معك في موعدك الجاي. ما حد يتابع صفحتك لحظة بلحظة.</p>'}${reach()}</div>`;
  const calmBox = why => `<div class="card soft"><h2>خلّي الدكتور يشوفها</h2><p>${PT.calm[why] || ''} ما تغيّر شيء في جرعاتك، وتقدر تكمّل أسبوعك عادي. هذي تظهر للدكتور في لوحته، ويراجعها معك في موعدك. ما حد يتابع صفحتك لحظة بلحظة.</p></div>`;
  function pendCard() {
    const p = st.pend, o = p.o;
    if (o) return `<div class="card red"><h2>${o.ch.length > 1 ? 'ننقّص هالجرعات' : `ننقّص ${PT.ins[o.ch[0].i]}`}</h2>${chgs(o.ch)}<p>من الجرعة الجاية، لا تنتظر آخر الأسبوع.${o.ch.length > 1 ? ' رجّعنا معها الزيادة اللي صارت الأسبوع الماضي.' : ''} وبكرة يبدأ أسبوع جديد.</p>${B('lowdone', o.ch.length > 1 ? 'استخدم الجرعات الجديدة' : 'استخدم الجرعة الجديدة', '', 'go')}</div>`;
    return `<div class="card red"><h2>سكرك نازل${p.v ? `: ${p.v}` : ''}</h2>${treat}<h3>بعد ما يرتفع: تعرف السبب؟</h3><div class="opts">${B('cause', 'نعم، مثل وجبة فاتتني أو مجهود زايد', 'known')}${B('cause', 'لا، ما أعرف السبب', 'no')}${plan.mode === 'corr' && !st.noCorr ? B('cause', 'نزل بعد جرعة تصحيح', 'corr') : ''}</div>${B('nolow', p.v ? 'كتبت الرقم غلط' : 'رجوع', '', 'txt')}</div>`;
  }
  const chgs = ch => `<ul class="chs">${ch.map(q => `<li><span>${PT.ins[q.i]}</span><b>${q.from}</b><i>${q.to > q.from ? 'تزيد إلى' : 'تنقص إلى'}</i><b class="to">${q.to}</b></li>`).join('')}</ul>`;
  // reading in, dose out: the fixed dose and the correction are shown apart, then the total to inject
  function askCard() {
    const a = st.ask, W = { stop: 'التصحيح واقف إلى أن يراجعك الدكتور.', off: 'التصحيح واقف، لأن سكرك نزل بعده قبل.', low: 'بدون تصحيح، لأن سكرك نزل اليوم.', soon: 'بدون تصحيح، لأن آخر جرعة وجبة ما مر عليها 4 ساعات.', fed: 'سكرك تحت الهدف، بس أخذت سكريات قبل شوي وهي لسا ترفع. خذ جرعتك كاملة وكل الحين مباشرة، ولا تنتظر 15 دقيقة.', less: 'سكرك تحت الهدف قبل الوجبة، فننقّص خطوة وحدة من نفس جدولك بالعكس. كل الحين مباشرة بعد الإبرة.', fedless: 'أخذت سكريات قبل شوي، لكن عندك جرعة وجبة لسا شغالة أو اليوم فيه مجهود أو مرض، فالنزول ممكن يتكرر. ننقّص خطوة وحدة، وكل الحين مباشرة.' }, tot = Math.max(0, a.fix + a.u - (a.cut || 0));
    if (a.other) return `<div class="card soft"><h2>كم أخذت فعلًا؟</h2><div class="inp"><input id="rv" inputmode="numeric" maxlength="3" autocomplete="off" aria-label="كم وحدة أخذت"><span>units</span></div><p class="er1" role="alert"></p>${B('otherok', 'احفظ', '', 'go')}</div>`;
    return `<div class="card dose"><p>${PT.col.corr[a.c]}: <b>${a.v}</b></p><h2>خذ الحين ${esc(plan.drug[a.i ? 1 : 0])}</h2><div class="big"><b>${tot}</b><span>${tot > 2 && tot < 11 ? 'وحدات' : 'وحدة'}</span></div>
      ${a.i ? `<dl><div><dt>جرعة ${PT.meal[a.i]} الثابتة</dt><dd>${a.fix}</dd></div><div><dt>${a.cut ? 'ننقّص' : 'التصحيح'}</dt><dd dir="ltr">${a.cut ? '−' + a.cut : a.u ? '+' + a.u : 0}</dd></div></dl><p>${W[a.why] || (a.u ? 'أضفنا التصحيح لأن سكرك فوق الهدف قبل الوجبة.' : a.v > R.hi.corr[0] ? 'الارتفاع بسيط، وما يحتاج تصحيح.' : 'سكرك ممتاز قبل الوجبة، فما تحتاج تصحيح.')} خذها قبل الأكل مباشرة، وإذا ما راح تاكل لا تاخذها.</p>` : '<p>جرعتك الثابتة. قبل النوم ما فيه تصحيح.</p>'}
      ${a.ket ? `<div class="em"><p><b>سكرك ${a.v}، والارتفاع ثابت.</b> خذ جرعتك مثل ما هي مكتوبة فوق، وبعدها:</p>${ket}</div>` : ''}
      ${B('took', `أخذت ${units(tot)}`, tot, 'go')}<div class="row">${B('other', 'أخذت رقم ثاني', '', 'txt')}${B('took', a.i ? 'ما راح آكل' : 'ما أخذتها', 0, 'txt')}</div></div>`;
  }
  function calcCard() {
    if (calc.c == null) return `<div class="card soft"><h2>أي وجبة؟</h2><div class="opts three">${[0, 1, 2].filter(c => st.dose[c + 1]).map(c => B('calcm', PT.meal[c + 1], c)).join('')}</div>${B('calcx', 'رجوع', '', 'txt')}</div>`;
    return `<div class="card soft">${field(PT.col.corr[calc.c], 'كم سكرك الحين؟')}${B('calcgo', 'كم آخذ؟', '', 'go')}${B('calcx', 'رجوع', '', 'txt')}</div>`;
  }
  const calcBtn = () => (plan.mode === 'corr' ? B('calc', 'وقت الأكل؟ احسب جرعتي', '', 'alt') : '');
  function doseCard() {
    const w = edit.warn; return `<div class="card soft"><h2>تعديل جرعاتي</h2><p>عدّلها إذا غيّرها لك الدكتور، أو إذا المكتوب غير اللي تاخذه. يبدأ بعدها أسبوع جديد.</p><div class="de">${[1, 2, 3, 0].filter(i => plan.start[i]).map(i => `<label for="d${i}">${PT.sh[i]}<input id="d${i}" inputmode="numeric" maxlength="3" value="${edit.v[i]}"></label>`).join('')}</div><p class="er1" role="alert"></p>
      ${w ? `<div class="em"><p>${w.map(i => PT.ins[i]).join(' و')} صار أعلى من الحد اللي حدده لك الدكتور، والجرعة العالية تنزّل السكر.</p><label class="ck"><input type="checkbox" id="sure"> الدكتور هو اللي قال لي هالرقم</label></div>` : ''}${B('dosesave', 'احفظ جرعاتي', '', 'go')}${B('cancel', 'رجوع', '', 'txt')}</div>`;
  }
  function hello() {
    const M = plan.mode === 'corr';
    return `<div class="pt"><section class="hero hi">${scenes[scene]([4, 4, 4, 4, 4, 4, 4], -1)}<h1>هلا ${esc(plan.n)}</h1><p>هذي خطة معمولة لك أنت، وبجرعاتك أنت.</p></section><section class="wel"><p>إحنا نشوفك كل كم شهر، وسكرك معك كل يوم. وعشان ما تكون لحالك بين المواعيد، هذي الصفحة تمشي معك خطوة خطوة.</p>
      <ol><li><b>${M ? 'قِس قبل كل وجبة وقبل النوم' : 'قِس الصايم وبعد كل وجبة'}</b>واكتب الرقم هنا. 4 مرات في اليوم.</li><li><b>${M ? 'نقول لك كم تاخذ' : 'خذ جرعاتك المكتوبة'}</b>${M ? 'جرعتك الثابتة، ومعها التصحيح إذا احتجته. بدون حساب عليك.' : 'ثابتة طول الأسبوع، وأكلك المعتاد.'}</li><li><b>بعد 7 أيام نشوفها سوا</b>ونقترح عليك التعديل اللي يناسب أرقامك، وتشوف كيف كنت وكيف صرت.</li></ol>
      <p>فاتتك قراءة؟ عادي، كمّل. طلع رقم عالي؟ مو غلطتك، هو اللي يدلنا على الجرعة الصح. وكل ما التزمت أكثر، صار التعديل أدق وأقرب لك.</p><p class="sg">معك دايمًا،<br><b>د. صادق العلي</b></p>${B('hello', st.wk || st.hist.length ? 'رجوع لصفحتي' : 'يلا نبدأ', '', 'go wide')}</section></div>`;
  }
  function progress() {
    const p = Rule.progress(plan, st); if (!p) return ''; const g = p.a.avg - p.b.avg, up = p.b.pct - p.a.pct, better = g >= 5 || (g > -5 && up >= 10), wk = p.la === 'week', top = Math.max(p.a.avg, p.b.avg);
    const row = (l, x, c) => `<div class="pr ${c}"><span>${l}</span><i style="width:${Math.round(100 * x.avg / top)}%"><b>${x.avg}</b></i><small>${x.pct}% داخل هدفك</small></div>`;
    return `<section class="prog"><h2>${better && g >= 5 ? `متوسط سكرك نزل ${g}` : better ? 'أرقامك تتحسن' : 'بدايتك والآن'}</h2>${row(wk ? 'أول أسبوع' : 'أول 3 أيام', p.a, 'a')}${row(wk ? 'هالأسبوع' : 'آخر 3 أيام', p.b, 'b')}<p>${better ? 'هذا من التزامك، كمّل عليه.' : 'ما تغيّرت كثير للآن، وهذا عادي. قراءاتك هي اللي تدلنا على الجرعة المناسبة.'}</p></section>`;
  }
  function sayCard() {
    const s = say;
    if (s.k === 'lowat') return `<div class="card red"><h2>متى نزل سكرك تحت 70؟</h2>${treat}<div class="opts">${['وأنت نايم، أو الصايم', 'بعد الفطور إلى الغداء', 'بعد الغداء إلى العشاء', 'بعد العشاء إلى النوم'].map((t, i) => B('lowc', t, i)).join('')}</div>${B('ok', 'رجوع', '', 'txt')}</div>`;
    if (s.k === 'tagq') { const d = nDay(), cur = st.wk.tag?.[d]; return `<div class="card soft"><h2>يومك اليوم غير اعتيادي؟</h2><p>إذا اليوم فيه شيء خارج المعتاد، علّمه. ارتفاع اليوم ما ينحسب في قرار الأسبوع، وإذا نزل سكرك فيه ننقّص الجرعة عادي.</p><div class="opts">${Object.entries(PT.tag).map(([k, t]) => B('tagset', t, k, cur === k ? 'on' : '')).join('')}</div>${cur ? B('tagset', 'شيل العلامة', '', 'txt') : ''}${B('ok', 'يوم عادي', '', 'txt')}</div>`; }
    if (s.k === 'tagged') return `<div class="card ${s.v ? 'soft' : 'good'}"><h2>${s.v ? 'علّمنا اليوم' : 'شلنا العلامة'}</h2><p>${s.v ? `${PT.tag[s.v]}. قِس عادي وخذ جرعاتك عادي، والارتفاع اليوم ما ينحسب في قرار الأسبوع.` : 'رجع اليوم عادي، وقراءاته تنحسب في القرار.'}</p>${s.v === 'ill' ? `<p>وأنت مريض: قِس كل 4 ساعات على الأقل، واشرب سوائل.</p>${ket}` : ''}${B('ok', 'تمام')}</div>`;
    if (s.k === 'real') return '<div class="card good"><h2>بدينا من جرعتك الحقيقية</h2><p>يبدأ أسبوع جديد، وبعده نزيد خطوة خطوة.</p></div>';
    if (s.k === 'mmol') return `<div class="card soft"><h2>وحدة القياس</h2><p>كتبت <b>${s.mm}</b>. إذا جهازك يقيس بالـ mmol/L، فهذا يساوي <b>${s.mg}</b> mg/dL، وهي الوحدة اللي تمشي عليها خطتك.</p><div class="opts">${B('mmol', `نعم، سجّل ${s.mg} mg/dL`, s.mg, 'go')}${s.v >= 20 ? B('mmol', `لا، الرقم ${s.v} mg/dL`, s.v) : ''}</div>${B('ok', 'رجوع', '', 'txt')}</div>`;
    if (s.k === 'hilo') return `<div class="card soft"><h2>الجهاز كتب HI أو LO</h2><p>بعض الأجهزة تكتب حرفين بدل الرقم: HI يعني أعلى من مدى الجهاز، وLO يعني أقل منه. الاثنين يحتاجون تصرف الحين.</p><div class="opts">${B('meterhi', 'الجهاز كتب HI')}${B('meterlo', 'الجهاز كتب LO')}</div>${B('ok', 'رجوع', '', 'txt')}</div>`;
    if (s.k === 'vh') return `<div class="card red"><h2>سكرك فوق 300</h2><p>اشرب ماء، وتأكد إنك أخذت جرعتك، وقِس بعد ساعتين.</p>${ket}${B('ok', 'فهمت')}</div>`;
    if (s.k === 'ket') return `<div class="card red"><h2>سكرك ${s.v}، والارتفاع ثابت اليوم</h2><p>في النوع الأول، الارتفاع اللي يثبت ممكن يكون معه كيتون، وهذا أهم من الجرعة نفسها الحين.</p>${ket}${B('ok', 'فهمت')}</div>`;
    if (s.k === 'after') return `<div class="card soft"><h2>وجبتك الحين</h2><p>بعد ما يرتفع سكرك فوق 70 وتبدأ تاكل، خذ جرعة ${PT.meal[s.i]} الثابتة: <b>${st.dose[s.i]}</b> بدون تصحيح، وكل مباشرة بعد الإبرة بدون انتظار.${s.known ? ' باقي جرعاتك ثابتة، وإذا نزل مرة ثانية ننقّص.' : ''}</p>${B('ok', 'فهمت')}</div>`;
    if (s.k === 'used') return `<div class="card good"><h2>تم، هذي جرعاتك الجديدة</h2>${chgs(s.ch)}<p>من الجرعة الجاية، والباقي ثابت. قِس في كل الأوقات هالأسبوع، وإذا نزل سكرك تحت 70 سجّله، والأداة ترجّع الزيادة.</p>${s.ch.some(q => !q.i) ? '<p><b>زدنا إنسولين النوم:</b> قِس مرة وحدة الساعة 3 الفجر في أول ليلتين. هذا الوقت اللي ما ينتبه له أحد، ونبغى نتأكد إن سكرك ما ينزل وأنت نايم.</p>' : ''}${undo ? B('undo', 'تراجع') : ''}</div>`;
    if (s.k === 'took') return `<div class="card good"><h2>انكتبت: ${units(s.v)}</h2><p>${s.i ? 'بالعافية.' : 'نوم الهنا.'}</p></div>`;
    if (s.k === 'nodose') return `<div class="card soft"><h2>انكتبت بدون جرعة</h2><p>${s.i ? 'إذا غيّرت رأيك وأكلت، خذ جرعتك مع الأكل.' : 'لا تترك إنسولين النوم إلا إذا طلب منك الدكتور. إذا نسيته تواصل معنا.'}</p></div>`;
    if (s.k === 'sent') return `<div class="card good"><h2>وصل الاقتراح للدكتور</h2>${chgs(s.ch || st.wait?.ch || [])}<p>جرعاتك ما تغيّرت للحين. كمّل تسجيل قراءاتك، وأول ما يعتمده الدكتور توصلك الجرعة الجديدة هنا.</p></div>`;
    if (s.k === 'self') return '<div class="card good"><h2>حفظنا جرعاتك الجديدة</h2><p>يبدأ معها أسبوع جديد، والدكتور يقدر يشوف التغيير.</p></div>';
    if (s.k === 'known') return '<div class="card soft"><h2>اثبت على جرعتك</h2><p>انتبه للسبب هالمرة. وإذا نزل مرة ثانية، الأداة تنقّص الجرعة.</p></div>';
    return `<div class="card ${s.k === 'ok' ? 'deep' : 'sand'}"><h2>${s.v}، ${s.k === 'ok' ? 'داخل هدفك' : 'عالي، وانكتب'}</h2><p>${s.k === 'ok' ? 'كمّل كذا.' : 'رقم واحد ما يغيّر الجرعة. آخر الأسبوع نشوف إذا تكرر.'}</p></div>`;
  }
  function decision() {
    const x = Rule.decide(plan, st), s = x.s, C = PT.col[plan.mode], nw = 'ابدأ أسبوعًا جديدًا';
    if (x.k === 'stop') return `<div class="card soft"><h2>خلص أسبوعك</h2><p>جرعاتك ما تتغير إلى أن يراجعك الدكتور. تقدر تكمّل التسجيل.</p>${B('end', nw, 'keep', 'go')}</div>`;
    if (x.k === 'real') return `<div class="card soft"><h2>نبدأ من جرعتك الحقيقية</h2><p>المكتوب في خطتك <b>${units(x.written)}</b> في اليوم، واللي سجلته فعلًا هالأسبوع <b>${units(x.taken)}</b>. ما فيه لوم، بس عشان التعديل يطلع صح لازم نبدأ من الرقم الحقيقي، لأن الحساب على رقم أعلى ينزّل سكرك.</p>${chgs([0, 1, 2, 3].filter(i => x.dose[i] !== st.dose[i]).map(i => ({ i, from: st.dose[i], to: x.dose[i] })))}<p>بعدها نزيد خطوة خطوة إلى أن نوصل لجرعتك. الدكتور يشوف هذا في لوحته.</p>${B('real', 'ابدأ من جرعتي الحقيقية', '', 'go')}${B('realno', 'لا، المكتوب هو اللي آخذه', '', 'txt')}</div>`;
    if (x.k === 'hold') return `<div class="card soft"><h2>اثبت على جرعاتك</h2><p>نزل سكرك هالأسبوع، فما فيه زيادة. أعد الأسبوع بنفس الجرعات.</p>${B('end', nw, 'hold', 'go')}</div>`;
    if (x.k === 'hold2') return `<div class="card soft"><h2>اثبت على جرعاتك هالأسبوع</h2><p>نزل سكرك مرتين في آخر أسبوعين. السبب غالبًا ما زال موجودًا، فما نزوّد إلى أن يمر أسبوع بدون نزول. كمّل تسجيل قراءاتك عادي.</p>${B('end', nw, 'hold', 'go')}</div>`;
    if (x.k === 'near') { const q = (x.skip || []).find(z => PT.soft[z.why]); return `<div class="card soft"><h2>اثبت على جرعاتك هالأسبوع</h2><p>${q ? `${PT.ins[q.i]} ${PT.soft[q.why]}.` : 'فيه ارتفاع، لكن فيه بعد قراءات قريبة من النزول، أو الارتفاع جاي من الوقت اللي قبله.'} ما نزوّد إلى أن تتضح الصورة.</p>${B('end', nw, 'near', 'go')}</div>`; }
    if (x.k === 'few') return `<div class="card soft"><h2>القراءات ما تكفي للقرار</h2><p>${x.dose ? 'عشان نعرف أي جرعة نعدّل، نحتاج 4 أيام على الأقل فيها القراءة والجرعة اللي أخذتها.' : `نحتاج ${R.minReads} قراءات على الأقل في كل وقت.`} عندك: ${C.map((c, i) => `${c} ${s.n[i]}`).join('، ')}. عندك قراءة ما كتبتها؟ اضغط خانتها في الجدول تحت.</p>${B('end', 'أعد الأسبوع بنفس الجرعات', 'few', 'go')}</div>`;
    if (x.k === 'ok') return `<div class="card good"><h2>اثبت، أنت ماشي صح</h2><p>ما فيه وقت يرتفع أغلب الأيام. ${st.good + 1 >= R.goodWeeks ? 'أسبوعين ورا بعض، يعني وصلت لجرعتك. ارتاح شهر، وبعدها نتأكد بأسبوع واحد.' : 'أسبوع ثاني مثله وتكون وصلت لجرعتك.'}</p>${B('end', 'تمام', 'ok', 'go')}</div>`;
    if (x.k === 'call') return callBox(x.why) + B('end', 'فهمت، وأكمل التسجيل', 'call', 'go wide');
    const Q = [...PT.chk, ...(x.ch.some(q => q.i) && plan.mode === 'basic' ? [PT.chkMeal] : [])], done = Q.every((_, i) => i in checks), yes = Q.findIndex((_, i) => checks[i] === 1);
    const on = x.ch.filter(q => !off[q.i]), many = x.ch.length > 1, SK = { top: 'وصل حده', stuck: 'ما تحسّن مع الزيادات', none: 'ما له جرعة في خطتك' }, tell = x.skip.filter(q => SK[q.why]), soft = x.skip.filter(q => PT.soft[q.why]), wait = x.skip.filter(q => !SK[q.why] && !PT.soft[q.why]);
    const seg = ['من النوم إلى الصبح', 'بين الفطور والغداء', 'بين الغداء والعشاء', 'بين العشاء والنوم'];
    const why = x.U ? `<p>احتجت تصحيح بمعدل <b>${units(x.U)}</b> في اليوم. يعني جرعاتك الثابتة تحتاج زيادة، وسكرك هو اللي دلنا وين:</p><ul class="why">${x.ch.map(q => `<li><b>${seg[q.i]}</b> سكرك يطلع${x.m[q.i] >= 10 ? ` حوالي ${Math.round(x.m[q.i] / 10) * 10}` : ''}، والمسؤول ${PT.ins[q.i]}.</li>`).join('')}</ul><p>ننقل جزء من التصحيح للجرعات الثابتة، والباقي تصححه عادي، ونشوف الأسبوع الجاي.</p>${tell.length ? `<p><b>${tell.map(q => `${PT.ins[q.i]} ${SK[q.why]}`).join('، ')}.</b> تواصل معنا بخصوصه.</p>` : ''}${soft.length ? `<p>${soft.map(q => `${PT.ins[q.i]} ${PT.soft[q.why]}`).join('، ')}.</p>` : ''}` : `<ul class="why">${x.ch.map(q => `<li><b>${C[q.i]}</b> عالي ${daysAr(s.hi[q.i])} من 7${s.cd[q.i] ? `، وصححت فيه ${units(s.cu[q.i])} خلال الأسبوع` : ''}. نزوّد ${PT.ins[q.i]}.</li>`).join('')}</ul>${s.cd.some(Boolean) ? '<p>التصحيح اللي يتكرر كل يوم ننقله للجرعة الثابتة.</p>' : ''}${wait.length ? `<p>${wait.map(q => C[q.i]).join(' و')} عالي بعد، ونأجله للأسبوع الجاي عشان ما ينزل سكرك.</p>` : ''}${tell.length ? `<p><b>${tell.map(q => `${PT.ins[q.i]} ${SK[q.why]}`).join('، ')}.</b> تواصل معنا بخصوصه.</p>` : ''}${soft.length ? `<p>${soft.map(q => `${PT.ins[q.i]} ${PT.soft[q.why]}`).join('، ')}.</p>` : ''}`;
    const list = `<ul class="chs">${x.ch.map(q => `<li class="${off[q.i] ? 'off' : ''}">${many ? `<button type="button" class="pk" data-a="pick" data-v="${q.i}" role="checkbox" aria-checked="${!off[q.i]}" aria-label="${PT.ins[q.i]}">${off[q.i] ? '' : '✓'}</button>` : ''}<span>${PT.ins[q.i]}</span><b>${q.from}</b><i>تزيد إلى</i><b class="to">${q.to}</b></li>`).join('')}</ul>`;
    const qs = `<ul class="chk">${Q.map((q, i) => `<li><span>${q}</span><div>${B('chk', 'نعم', i + '-1', checks[i] === 1 ? 'on' : '')}${B('chk', 'لا', i + '-0', checks[i] === 0 ? 'on' : '')}</div></li>`).join('')}</ul>`;
    if (yes === 4) return `<div class="card soft"><h2>اقتراح الأسبوع</h2>${why}${qs}</div>${callBox('sick')}${B('end', 'فهمت، وأكمل التسجيل', 'sick', 'go wide')}`;
    return `<div class="card soft"><h2>${many ? `اقتراح الأسبوع: ${x.ch.length === 2 ? 'تعديلين' : '3 تعديلات'}` : `اقتراح الأسبوع: زوّد ${PT.ins[x.ch[0].i]}`}</h2>${why}<h3>قبل ما تزوّد، جاوب بصراحة</h3>${qs}
      ${yes >= 0 ? `<h3>لا تزوّد هالأسبوع</h3><p>صلّح السبب، وأعد الأسبوع بنفس الجرعات. ممكن هو سبب الارتفاع.</p>${B('end', nw, 'cause', 'go')}` : done ? `${list}${many ? '<p>تبي تبدأ بواحد بس؟ شيل العلامة عن الباقي.</p>' : ''}${on.length ? (plan.confirm !== false ? B('send', 'أرسلها للدكتور يعتمدها', '', 'go') : B('use', on.length > 1 ? 'استخدم الجرعات الجديدة' : 'استخدم الجرعة الجديدة', '', 'go')) : ''}${B('end', 'لا، أبقى على جرعاتي', 'keep', 'txt')}` : '<p>جاوب على الكل، وتطلع لك الجرعة الجديدة.</p>'}</div>`;
  }
  function lockCard() {
    return `<div class="pt"><section class="hero"><h1>صفحتك محمية</h1><p>اكتب آخر 4 أرقام من هويتك، مرة وحدة على هالجوال.</p></section><section class="main"><div class="card soft"><div class="inp"><input id="rv" inputmode="numeric" maxlength="4" autocomplete="off" aria-label="آخر 4 أرقام من الهوية"></div><p class="er1" role="alert"></p>${B('unlock', 'افتح صفحتي', '', 'go')}<p>نسيتها؟ راجع العيادة.</p></div></section></div>`;
  }
  const lastT = () => Math.max(0, ...Object.values(st?.wk?.r || {}).map(x => x.t || 0));
  function clockCard() {
    return `<div class="card red"><h2>تاريخ جوالك يبدو غلط</h2><p>جوالك يقول إن اليوم ${dAr(today())}، وهذا قبل آخر قراءة سجلتها. صلّح التاريخ والساعة في إعدادات جوالك، وبعدها افتح الصفحة من جديد. لا تسجل قراءات قبلها، لأنها بتدخل في اليوم الغلط.</p></div>`;
  }
  function main() {
    const d = nDay(), t = today();
    if (lastT() && now() < lastT() - 36e5) return clockCard();
    if (st.pend) return pendCard();
    if (st.ask && t === dayOf(st.ask.t) && now() - st.ask.t < 72e5) return askCard();
    if (calc) return calcCard(); if (edit?.dose) return doseCard();
    if (edit) { const x = cell(edit.d, edit.c); return `<div class="card soft">${field(`${PT.col[plan.mode][edit.c]}، ${dAr(addDays(st.wk.s, edit.d))}`, x?.v ? `المكتوب الآن ${x.v}` : 'اكتب الرقم مثل ما طلع في الجهاز')}${plan.mode === 'corr' && st.dose[(edit.c + 1) % 4] ? `<label class="rd" for="rd">كم وحدة أخذت معها؟<input id="rd" inputmode="numeric" maxlength="3" autocomplete="off" value="${x?.d ?? ''}"></label>` : ''}${B('save', 'احفظ', '', 'go')}<div class="row">${x ? B('clear', 'امسح القراءة', '', 'txt') : ''}${B('cancel', 'رجوع', '', 'txt')}</div></div>`; }
    let h = say ? sayCard() : ''; if (say?.k === 'lowat') return h;
    if (st.stop || plan.pause) h += callBox(st.stop || 'doctor'); else if (st.flag) h += calmBox(st.flag);
    if (st.wait) h += `<div class="card soft"><h2>اقتراحك عند الدكتور</h2>${chgs(st.wait.ch)}<p>أرسلناه ${dAr(st.wait.e)}. جرعاتك ما تغيّرت للحين، وأول ما يعتمده توصلك هنا. كمّل تسجيل قراءاتك عادي.</p></div>`;
    if (!st.wk) {
      if (st.rest && t < st.rest) return h + `<div class="card good"><h2>وصلت لجرعتك</h2><p>استمر على نفس الجرعات. أسبوعك القادم للتأكد يبدأ <b>${dAr(st.rest)}</b>. وإذا تغيّر سكرك قبلها، ابدأ أسبوعًا الحين.</p>${B('today', 'ابدأ أسبوعًا الحين')}</div>${calcBtn()}`;
      return h + `<div class="card soft"><h2>جاهز لأسبوعك؟</h2><p>4 قراءات في اليوم، لمدة 7 أيام فقط. جرعاتك ثابتة وأكلك المعتاد. آخر يوم تطلع لك النتيجة.</p><div class="opts two">${B('today', 'أبدأ اليوم')}${B('tomorrow', 'أبدأ بكرة')}</div></div>${calcBtn()}`;
    }
    if (d < 0) return h + `<div class="card soft"><h2>أسبوعك يبدأ ${d === -1 ? 'بكرة' : dAr(st.wk.s)}</h2><p>أول قراءة: ${PT.col[plan.mode][0]}. اليوم خذ جرعاتك مثل ما هي مكتوبة تحت.</p>${preview ? '' : B('ics', 'ذكّرني في تقويم جوالي')}</div>${calcBtn()}`;
    const c = d < R.days ? nextC() : -1;
    if (d >= R.days || (d === R.days - 1 && c < 0)) return h + decision();
    if (c < 0) return h + `<div class="card good"><h2>خلصت قراءات اليوم</h2><p>باقي ${daysAr(R.days - 1 - d)} وتطلع لك النتيجة. القراءة الجاية: ${PT.col[plan.mode][0]}، بكرة.</p></div>`;
    const e = plan.mode === 'basic' && c && st.eat?.c === c ? st.eat.t + 72e5 : 0;
    return h + `<div class="card soft">${field(PT.col[plan.mode][c], e ? (now() < e ? `موعد القياس الساعة <b>${tAr(e)}</b>` : `حان وقت القياس، من الساعة ${tAr(e)}`) : PT.when[plan.mode][c])}${B('save', plan.mode === 'corr' ? 'احفظ وشوف جرعتي' : 'احفظ القراءة', '', 'go')}<div class="row">${plan.mode === 'basic' && c && !e ? B('eat', 'بديت آكل الحين', c) : ''}${B('skip', 'فاتتني', c, 'txt')}${B('hilo', 'الجهاز كتب HI أو LO', '', 'txt')}</div>${B('tagq', st.wk.tag?.[d] ? `اليوم: ${PT.tag[st.wk.tag[d]]}` : 'يومك اليوم غير اعتيادي؟', '', 'txt')}</div>`;
  }
  function table() {
    if (!st.wk) return ''; const C = PT.col[plan.mode], H = R.hi[plan.mode], d = nDay(), s = Rule.stats(plan, st.wk);
    return `<section><h2>سجل الأسبوع</h2><p>من ${dAr(st.wk.s)} إلى ${dAr(addDays(st.wk.s, 6))}. لتعديل أي قراءة، اضغط خانتها.</p><table class="log"><thead><tr><th>اليوم</th>${C.map((c, i) => `<th>${c}<small>عالي: فوق ${H[i]}</small></th>`).join('')}</tr></thead><tbody>
      ${[0, 1, 2, 3, 4, 5, 6].map(r => `<tr class="${r === d ? 'now' : ''}"><th>${r + 1}</th>${C.map((n, c) => { const x = cell(r, c), z = x?.v != null ? Rule.kind(plan.mode, c, x.v) : ''; return `<td class="${z}">${r <= d ? `<button type="button" data-a="edit" data-v="${r}-${c}" aria-label="اليوم ${r + 1}، ${n}">${x ? (x.v ?? 'فاتت') : ''}${x?.x ? '<small>ما انحسب</small>' : z === 'h' ? '<small>عالي</small>' : z === 'l' ? '<small>نازل</small>' : ''}${x?.u ? `<small dir="ltr">+${x.u}</small>` : ''}</button>` : ''}</td>`; }).join('')}</tr>`).join('')}
      </tbody><tfoot><tr><th>كم يوم عالي؟</th>${s.hi.map(n => `<td>${n}</td>`).join('')}</tr></tfoot></table><p class="win">${s.all ? `${s.ok} من ${s.all} قراءة داخل هدفك` : ''}</p>${B('lowat', 'نزل سكري في وقت ثاني', '', 'alt')}</section>`;
  }
  const chT = h => (h.ch || []).map(q => `${PT.sh[q.i]} من ${q.from} إلى ${q.to}`).join('، ');
  const kindAr = h => ({ wait: 'أرسلنا الاقتراح للدكتور: ' + chT({ ch: h.ask }), real: 'بدينا من جرعتك الحقيقية: ' + chT(h), up: 'زوّدت: ' + chT(h), down: 'نقّصت: ' + chT(h), self: 'عدّلت بنفسك: ' + chT(h), near: 'ثبّت إلى أن تتضح الصورة', ok: 'ثبّت، والأرقام ممتازة', hold: 'ثبّت لأن السكر نزل', few: 'القراءات ما كفت', cause: 'صلّحت السبب وأعدت الأسبوع', keep: 'بقيت على نفس الجرعة', call: 'وقّفت التعديل للموعد', sick: 'وقّفت التعديل للموعد', doc: 'الدكتور حدّث جرعاتك' }[h.k] || '');
  function draw() {
    if (dead) return; if (plan.pin && !unlocked) { root.innerHTML = lockCard(); const e = root.querySelector('#rv'); if (e) e.focus(); return; } if (!st.seen) { root.innerHTML = hello(); return; } const d = nDay(), f = document.activeElement?.id === 'rv' ? root.querySelector('#rv')?.value : null;
    root.innerHTML = `<div class="pt"><section class="hero"><h1>هلا، ${esc(plan.n)}</h1><p>${st.wk && d >= 0 && d < 7 ? `اليوم ${d + 1} من 7` : 'أسبوع وقرار'}</p>${scenes[scene]([0, 1, 2, 3, 4, 5, 6].map(k => [0, 1, 2, 3].filter(c => cell(k, c)?.v != null).length), d)}</section>
      <section class="main" aria-live="polite">${main()}${undo && say?.k !== 'used' && !st.pend && !edit ? B('undo', 'تراجع عن آخر خطوة', '', 'txt') : ''}</section>
      <section class="doses"><h2>جرعاتك الآن</h2><div class="ds">${[1, 2, 3, 0].filter(i => plan.start[i]).map(i => `<div class="${i ? '' : 'nt'}"><span>${PT.sh[i]}</span><b>${st.dose[i]}</b><small>${esc(plan.drug[i ? 1 : 0])}</small></div>`).join('')}</div><p>بالوحدات. جرعات الوجبات قبل الأكل مباشرة، وما تاخذها إذا ما راح تاكل.</p>${st.pend || edit?.dose ? '' : B('dose', 'تعديل جرعاتي', '', 'alt')}</section>
      ${progress()}
      ${plan.note ? `<section class="note"><h2>كلمتي لك</h2><p>${esc(plan.note)}</p><b>د. صادق العلي</b></section>` : ''}
      ${table()}
      <section><h2>وقّف التعديل وخذها لموعدك إذا</h2><ul><li>نزل سكرك تحت 54، أو احتجت أحد يساعدك</li><li>نزل مرتين أو أكثر في أسبوع</li><li>مرضت أو تستفرغ، أو بدأت كورتيزون، أو حملتِ، أو ناوي تصوم</li></ul>${reach()}</section>
      ${st.hist.length ? `<section><h2>مشواري</h2><ul class="jr">${st.hist.slice(-8).reverse().map(h => `<li><b>${dAr(h.e)}</b><span>${kindAr(h)}</span></li>`).join('')}</ul></section>` : ''}
      <footer><p>${NAME} — للإرشاد حسب خطة د. صادق لك أنت فقط، وما تغني عن مراجعته.</p><p>${B('guide', 'كيف تشتغل الصفحة؟', '', 'txt')}</p><p class="net">${net}</p></footer></div>`;
    if (f != null) { const e = root.querySelector('#rv'); if (e) { e.value = f; e.focus(); } }
  }
  root.onclick = e => { const b = e.target.closest('[data-a]'); if (b && act[b.dataset.a]) act[b.dataset.a](b.dataset.v); };
  root.onkeydown = e => { if (e.key === 'Enter' && e.target.id === 'rv') (plan.pin && !unlocked ? act.unlock : st.ask?.other ? act.otherok : calc ? act.calcgo : act.save)(); };
  const refresh = async () => { if (dead) return; try { const ch = await pull(); if (dead) return; net = 'محفوظ'; draw(); if (ch) await push(); } catch (e) { net = 'بدون نت الآن. تقدر تكمّل، وينحفظ في جوالك'; if (st) draw(); } };
  const ready = (async () => {
    try { K = await Box.key(key); } catch (e) { return msg('الرابط ناقص', 'افتح الباركود مرة ثانية من خطتك.'); }
    try { const c = JSON.parse(localStorage.getItem(LS)); if (c) { ({ plan, st, rev } = c); draw(); } } catch (e) {}
    await refresh(); if (!plan && !dead) msg('ما فيه اتصال', 'أول مرة تفتح الصفحة تحتاج نت. جرّب بعد شوي.');
  })();
  const vis = () => { if (!document.hidden && plan) refresh(); }; document.addEventListener('visibilitychange', vis);
  return { ready, refresh, draw, get st() { return st; }, get plan() { return plan; }, put, act, set scene(v) { scene = v; draw(); }, unmount: () => { dead = true; document.removeEventListener('visibilitychange', vis); root.onclick = root.onkeydown = null; } };
}
