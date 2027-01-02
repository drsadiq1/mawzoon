// ---- الربط: خطة مريض تصل جاهزة من أداة أخرى على نفس الكمبيوتر (رقيم اليوم، وكيروير لاحقًا).
// الصيغة ثابتة ومرقّمة، وشرحها الكامل في LINK.md. هذا الملف يعرف الصيغة وحدها، ولا يعرف شيئًا عن رقيم: ترجمة رقيم
// إلى هذه الصيغة شغل أداة الربط، فإن تغيّر رقيم تغيّرت هي، ولا تتغيّر هذه الصفحة ولا بيانات المرضى.
//
// Two rules: a dose is never guessed (anything missing or unexpected leaves every dose empty and says why), and nothing is
// ever saved from here (it fills the form, and the doctor presses Save).
const Link = {
  V: 1, FMT: 'mawzoon-link',
  BASAL: ['Lantus', 'Basaglar', 'Toujeo', 'Tresiba'], MEAL: ['NovoRapid', 'Fiasp', 'Apidra', 'Humalog'],
  // why a sender could not give the doses. A code this page does not know still stops, with the general sentence
  WHY: {
    none: 'No insulin is written in the plan.',
    kind: 'Mawzoon works with one long-acting insulin at bedtime and one rapid insulin with meals. This one does not fit',
    two: 'Two insulins of the same kind are in the plan. Leave one',
    text: 'This dose is not written in a way that can be read with certainty',
    empty: 'This insulin has no dose written',
    morning: 'The long-acting insulin is written for the morning. Mawzoon tells the patient to take it at bedtime, so it was not filled in',
    time: 'The time of the long-acting insulin is not written. Mawzoon tells the patient to take it at bedtime. Choose Bedtime in the plan and send again',
    pregnancy: 'Gestational diabetes. The targets in Mawzoon are not made for pregnancy.',
    unknown: 'A medicine the link tool does not know, so it cannot tell whether it is an insulin. The link tool has to be updated'
  },
  NOTE: {
    off: 'Stopped or on hold in the plan, and not included',
    unseen: 'The file number was not found on the open page. Check that this is the right patient.'
  },
  // message in, form values out. { err } = nothing can be used. Otherwise { ok, who, doses|null, stop:[...], note:[...] }
  read(x, t = Date.now()) {
    const S = (v, n = 120) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '');
    if (!x || typeof x !== 'object' || x.fmt !== Link.FMT) return { err: 'What arrived is not a plan for Mawzoon. Nothing was filled in.' };
    if (!Number.isInteger(x.v) || x.v < 1) return { err: 'The plan arrived without a version number. Nothing was filled in.' };
    if (x.v > Link.V) return { err: 'The link tool is newer than this page. Reload the page and send again. Nothing was filled in.' };
    const p = x.patient && typeof x.patient === 'object' ? x.patient : {}, num = (v, a, b) => (typeof v === 'number' && v >= a && v <= b ? v : 0);
    const id = /^[12]\d{9}$/.test(S(p.id)) ? S(p.id) : '', who = { n: S(p.name), id, file: S(p.file, 40), kg: Math.round(num(p.kg, 20, 300)), age: num(p.age, 1, 120), type: S(p.type, 30), egfr: num(p.egfr, 1, 200), lows: p.lows === true, unaware: p.unaware === true, a1c: num(p.a1c, 4, 20), hypo: ['none', 'rare', 'often'].includes(p.hypo) ? p.hypo : '', missed: p.missed === true };
    if (!who.n && !id && !who.file) return { err: 'The plan arrived without a patient. Nothing was filled in.' };
    const line = (T, q) => { const k = S(q && q.code, 20), d = S(q && q.detail, 160); return Object.hasOwn(T, k) ? T[k] + (d ? (/\.$/.test(T[k]) ? ' ' : ': ') + d : '') : ''; };
    const list = v => (Array.isArray(v) ? v.slice(0, 12) : []);
    const stop = list(x.stop).map(q => line(Link.WHY, q) || `The doses could not be read. ${S(q && q.detail, 160)}`.trim()), note = list(x.note).map(q => line(Link.NOTE, q)).filter(Boolean);
    if (/gestational/i.test(who.type) && !list(x.stop).some(q => q && q.code === 'pregnancy')) stop.push(Link.WHY.pregnancy);
    let doses = null, drug = ['', ''];
    const bad = m => { stop.push(m); return 0; }, D = (v, lab) => (v === 0 || v === null || v === undefined ? 0 : Number.isInteger(v) && v > 0 && v <= 100 ? v : bad(`${lab}: ${S(String(v), 20)} is not a dose between 1 and 100 whole units.`));
    if (!stop.length) {
      const b = x.basal, m = x.meal, d = [0, 0, 0, 0];
      if (b) {
        if (!Link.BASAL.includes(b.name)) bad(`${Link.WHY.kind}: ${S(b.name, 40) || '?'}`);
        else if (b.time !== 'bedtime') bad(b.time === 'morning' ? Link.WHY.morning + '.' : Link.WHY.time + '.');
        else { drug[0] = b.name; d[0] = D(b.units, b.name) || (stop.length ? 0 : bad(`${Link.WHY.empty}: ${b.name}`)); }
      }
      if (m) {
        if (!Link.MEAL.includes(m.name)) bad(`${Link.WHY.kind}: ${S(m.name, 40) || '?'}`);
        else { drug[1] = m.name; ['breakfast', 'lunch', 'dinner'].forEach((k, i) => { d[i + 1] = D(m[k], `${m.name}, ${k}`); }); if (!stop.length && !(d[1] + d[2] + d[3])) bad(`${Link.WHY.empty}: ${m.name}`); }
      }
      if (!b && !m) bad(Link.WHY.none);
      if (!stop.length) doses = d;
    }
    const saved = typeof x.saved === 'number' && x.saved > 0 && x.saved <= t + 864e5 ? x.saved : 0;
    return { ok: true, who, doses, drug: doses ? drug : ['', ''], stop, note, from: S(x.from, 30) || 'another tool', saved, text: list(x.text).map(v => S(v, 160)).filter(Boolean) };
  },
  // the only door into the page: a message from a script on this same page and address. The answer says it was received, so the
  // sender can forget the patient. The plan stays in the memory of this tab, and is never written anywhere before Save
  listen(got) {
    addEventListener('message', e => {
      if (e.source !== window || e.origin !== location.origin || !e.data || e.data.type !== 'MAWZOON_LINK_PLAN') return;
      postMessage({ type: 'MAWZOON_LINK_GOT', id: e.data.id }, location.origin); got(e.data.plan);
    });
    postMessage({ type: 'MAWZOON_LINK_READY', v: Link.V }, location.origin);
  }
};
if (typeof module !== 'undefined') module.exports = Link;
