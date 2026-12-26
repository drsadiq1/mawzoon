// Moving house: a backup taken from one database is restored into a brand-new, empty one, and every
// patient's barcode still opens the same page. Run: two databases, two servers (see README), then node move.js
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
let n = 0, f = 0; const ok = (c, m) => { n++; if (!c) { f++; console.log('FAIL', m); } };
const A = 'http://localhost:8103', B = 'http://localhost:8104', PASS = 'four words like these';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const errs = [];
  const ctx = async () => { const c = await b.newContext({ viewport: { width: 1300, height: 900 }, acceptDownloads: true }); await c.route(/googleapis|gstatic/, r => r.abort()); const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); return p; };
  // ---- the database he starts with
  const d = await ctx(); await d.goto(A + '/doctor.html');
  await d.fill('#pp', PASS); await d.click('.go'); await d.waitForSelector('.kp');
  const add = async (name, id, dose) => { await d.click('[data-a=add]'); for (const [k, v] of Object.entries({ f_n: name, f_id: id, f_d1: dose, f_d2: '10', f_d3: '10', f_d0: '22', f_w: '70' })) await d.fill('#' + k, v); await d.click('.det .go'); await d.waitForSelector('.qr svg'); };
  await add('محمد أحمد التجريبي', '1000000001', '8');
  const link1 = await d.evaluate(() => document.querySelector('.qr svg').closest('.qr').previousElementSibling && 1);
  await add('فاطمة علي التجريبي', '1000000002', '6');
  await d.click('[data-a=copy]');
  const links = await d.evaluate(async () => { const r = []; for (const b of document.querySelectorAll('.lst .nm')) { b.click(); await new Promise(x => setTimeout(x, 120)); r.push(document.querySelector('.qr svg').getAttribute('viewBox') + '|' + document.querySelectorAll('.qr svg path').length); } return r; });
  ok((await d.locator('.lst tbody tr').count()) === 2, 'two patients before the move');
  const dl = await Promise.all([d.waitForEvent('download'), d.click('[data-a=backup]')]);
  const file = await dl[0].path(); const txt = require('fs').readFileSync(file, 'utf8'), j = JSON.parse(txt);
  ok(j.app === 'mawzoon' && j.salt && j.rows.length === 2, 'the backup file carries its salt and both patients: ' + Object.keys(j).join(','));
  ok(!/محمد|فاطمة|1000000001/.test(txt), 'and nothing readable: no name and no ID in the file');
  ok(/Saved 2 patients/.test(await d.textContent('header')), 'it says what was saved: ' + (await d.textContent('header')).replace(/\s+/g, ' ').slice(0, 80));
  await d.reload(); await d.fill('#pp', PASS); await d.click('.go'); await d.waitForSelector('.kp');
  ok(/saved today/i.test(await d.textContent('header')), 'and afterwards the button says when the last backup was taken');

  // ---- a brand-new, empty database: restore, same passphrase
  const e = await ctx(); await e.goto(B + '/doctor.html');
  await e.waitForSelector('.rst summary'); await e.click('.rst summary');
  await e.setInputFiles('#bkl', file); await e.waitForFunction(() => /2 patients in this file/.test(document.querySelector('#bn').textContent));
  await e.fill('#pp', PASS); await e.click('.go'); await e.waitForSelector('.kp');
  const names = await e.textContent('.lst');
  ok(/محمد أحمد التجريبي/.test(names) && /فاطمة علي التجريبي/.test(names), 'both patients open in the new database, by name: ' + names.replace(/\s+/g, ' ').slice(0, 120));
  const links2 = await e.evaluate(async () => { const r = []; for (const b of document.querySelectorAll('.lst .nm')) { b.click(); await new Promise(x => setTimeout(x, 120)); r.push(document.querySelector('.qr svg').getAttribute('viewBox') + '|' + document.querySelectorAll('.qr svg path').length); } return r; });
  ok(JSON.stringify(links) === JSON.stringify(links2), 'every barcode is the same barcode: the printed papers still work');
  // the wrong passphrase on the restored database still refuses
  const w = await ctx(); await w.goto(B + '/doctor.html'); await w.fill('#pp', PASS + 'x'); await w.click('.go');
  await w.waitForFunction(() => /Wrong passphrase/.test(document.querySelector('#pe').textContent)); ok(true, 'and the wrong passphrase opens nothing');
  // restoring the same file again changes nothing
  await e.click('[data-a=close]').catch(() => {}); await e.setInputFiles('#bkf', file); await e.waitForTimeout(900);
  ok((await e.locator('.lst tbody tr').count()) === 2, 'restoring the same file twice does not duplicate anyone');
  ok(!errs.length, 'no page errors: ' + errs.join(' | '));
  console.log(`${n - f} of ${n} passed`); await b.close(); process.exit(f ? 1 : 0);
})();
