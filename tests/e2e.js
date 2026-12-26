const { chromium } = require('/opt/node22/lib/node_modules/playwright'), jsQR = require('jsqr'), { PNG } = require('pngjs');
let n = 0, f = 0; const ok = (c, m) => { n++; if (!c) { f++; console.log('FAIL', m); } }; const U = 'http://localhost:8101';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const errs = [];
  const ctx = async o => { const c = await b.newContext(o); await c.route(/googleapis|gstatic/, r => r.abort()); const p = await c.newPage(); p.setDefaultTimeout(6000); (globalThis.PG = globalThis.PG || []).push(p); p.on('pageerror', e => errs.push(e.message)); return p; };
  const phone = { viewport: { width: 390, height: 844 }, locale: 'ar-SA', timezoneId: 'Asia/Riyadh' };
  const at = (day, h = 7) => new Date(Date.UTC(2027, 0, day, h - 3));
  const d = await ctx({ viewport: { width: 1300, height: 900 }, timezoneId: 'Asia/Riyadh' });
  await d.goto(U + '/doctor.html');
  await d.fill('#pp', 'short'); await d.click('.go'); await d.waitForFunction(() => /12 characters/.test(document.querySelector('#pe').textContent));
  await d.fill('#pp', 'four words like these'); await d.click('.go'); await d.waitForSelector('.kp');
  await d.click('[data-a=add]');
  for (const [k, v] of Object.entries({ f_n: 'محمد أحمد', f_id: '1000000001', f_d1: '8', f_d2: '10', f_d3: '10', f_d0: '22', f_w: '100', f_t: '<img src=x onerror=alert(1)> ركّز' })) await d.fill('#' + k, v);
  await d.selectOption('#f_m', 'corr'); await d.uncheck('#f_cf');
  ok(/Suggested: 1 per 50/.test(await d.textContent('#f_s')), 'suggest: ' + await d.textContent('#f_s'));
  await d.click('.det .go'); ok(/three parts/.test(await d.textContent('#f_e')), 'name check');
  await d.fill('#f_n', 'محمد أحمد التجريبي'); await d.click('.det .go'); await d.waitForSelector('.qr svg');
  const png = PNG.sync.read(await d.locator('.qr svg').screenshot()), L = jsQR(Uint8ClampedArray.from(png.data), png.width, png.height)?.data;
  ok(/#[\w-]{44}$/.test(L || ''), 'QR reads: ' + L);

  const p = await ctx(phone), sees = []; p.on('request', r => { if (/rpc/.test(r.url())) sees.push(r.postData()); });
  await p.clock.setFixedTime(at(3)); await p.goto(L);
  await p.waitForSelector('[data-a=unlock]'); await p.fill('#rv', '0002'); await p.click('[data-a=unlock]');
  ok(/الأرقام ما ضبطت/.test(await p.textContent('.er1')), 'wrong four digits refused');
  await p.fill('#rv', '0001'); await p.click('[data-a=unlock]'); await p.waitForSelector('.wel');
  ok(/محمد أحمد التجريبي/.test(await p.textContent('.hero h1')), 'own name'); ok(await p.locator('.note img').count() === 0, 'note escaped');
  ok(/معمولة لك أنت/.test(await p.textContent('.pt')), 'welcome'); await p.click('[data-a=hello]'); await p.click('[data-a=today]');
  for (let day = 0; day < 7; day++) {
    for (const v of [115, 171, 120, 150]) {
      await p.fill('#rv', String(v)); await p.click('[data-a=save]'); const t = await p.textContent('.main');
      ok(new RegExp({ 115: 'أخذت 8 ', 171: 'أخذت 11 ', 120: 'أخذت 10 ', 150: 'أخذت 22 ' }[v]).test(t), 'dose for ' + v + ': ' + t.slice(0, 120)); await p.click('[data-a=took] >> nth=0'); await p.clock.setFixedTime(at(3 + day, { 115: 13, 171: 19, 120: 23, 150: 23 }[v]));
    }
    if (day < 6) { ok(/خلصت قراءات اليوم/.test(await p.textContent('.main')), 'day done'); await p.waitForTimeout(200); await p.clock.setFixedTime(at(4 + day)); await p.reload(); await p.waitForSelector('.ds'); }
  }
  let t = await p.textContent('.main');
  ok(/زوّد إنسولين الفطور/.test(t) && /بمعدل وحدة/.test(t), 'weekly: ' + t.slice(0, 200)); ok(await p.locator('[data-a=use]').count() === 0, 'no button before the checks'); ok(await p.locator('.prog').count() === 1, 'start and now shown');
  const checks = async () => { for (let i = 0; i < 5; i++) await p.click(`[data-a=chk][data-v="${i}-0"]`); };
  const first = q => q.locator('.ds b').first().textContent();
  await checks(); await p.screenshot({ path: '/tmp/dec.png', fullPage: true }); await p.click('[data-a=use]'); ok(await first(p) === '9', 'dose 9');
  await p.click('[data-a=undo]'); ok(await first(p) === '8', 'undo'); await p.waitForTimeout(500); await p.reload(); await p.waitForSelector('.ds'); await p.waitForTimeout(300); ok(await first(p) === '8', 'undo kept');
  await checks(); await p.click('[data-a=use]'); await p.waitForTimeout(700);

  const p2 = await ctx(phone); await p2.clock.setFixedTime(at(10)); await p2.goto(L);
  await p2.waitForSelector('[data-a=unlock]'); ok(true, 'a new phone asks for the four digits');
  await p2.fill('#rv', '0001'); await p2.click('[data-a=unlock]');
  await p2.waitForSelector('.ds'); ok(await first(p2) === '9', 'new phone restores');
  await p2.fill('#rv', '٦٢'); await p2.click('[data-a=save]'); ok(/سكرك نازل: 62/.test(await p2.textContent('.main')), 'low card');
  await p2.click('[data-v=no]'); t = await p2.textContent('.main'); ok(/ننقّص هالجرعات/.test(t) && /22/.test(t) && /18/.test(t), 'lower bedtime dose'); await p2.click('[data-a=lowdone]'); await p2.waitForTimeout(500);
  // offline, then back
  await p2.clock.setFixedTime(at(11)); await p2.reload(); await p2.waitForSelector('#rv'); await p2.route(/rpc/, r => r.abort()); await p2.fill('#rv', '118'); await p2.click('[data-a=save]');
  await p2.waitForFunction(() => /جوالك/.test(document.querySelector('.net').textContent)); await p2.unroute(/rpc/); await p2.reload(); await p2.waitForFunction(() => document.querySelector('.net')?.textContent === 'محفوظ'); await p2.waitForTimeout(500);
  await d.click('[data-a=refresh]'); await d.waitForTimeout(600); t = await d.textContent('.det'); ok(/Lowered after a low: Bedtime 22 to 18, Breakfast 9 to 8/.test(t) && /Raised: Breakfast 8 to 9/.test(t) && /118/.test(t), 'doctor sees all: ' + t.slice(0, 400));
  await d.screenshot({ path: '/tmp/doc1.png', fullPage: true });
  // the patient changes a dose: above the limit it asks, and the doctor sees it
  await p2.click('[data-a=took] >> nth=0'); await p2.click('[data-a=dose]'); await p2.fill('#d1', '20'); await p2.click('[data-a=dosesave]'); ok(await p2.locator('#sure').count() === 1, 'asks above the limit'); await p2.check('#sure'); await p2.click('[data-a=dosesave]'); ok(await first(p2) === '20', 'own change'); await p2.waitForTimeout(500);
  await d.click('[data-a=refresh]'); await d.waitForTimeout(500); ok(/above your limit/i.test(await d.textContent('.det')), 'doctor told');
  await p2.click('[data-a=calc]'); await p2.click('[data-a=calcm] >> nth=1'); await p2.fill('#rv', '260'); await p2.click('[data-a=calcgo]'); ok(/أخذت 13 وحدة|بدون تصحيح/.test(await p2.textContent('.main')), 'meal dose outside the week');
  // the doctor sends new doses
  await d.click('[data-a=edit]'); await d.fill('#f_d0', '20'); await d.click('.det .go'); ok(/Start again/.test(await d.textContent('#f_e')), 'must confirm');
  await d.check('#f_new'); await d.click('.det .go'); await d.waitForSelector('.qr'); await p2.reload(); await p2.waitForFunction(() => document.querySelector('.nt b')?.textContent === '20', null, { timeout: 5000 }); ok(true, 'new plan');
  const raw = require('child_process').execSync('psql -h /tmp -p 5544 -U postgres -d t9 -tAc "select * from mawzoon_patient"').toString(); ok(raw.length > 200 && !/محمد|1000000001|NovoRapid/.test(raw + sees.join()), 'server sees no name, ID or doses');
  const w = await ctx({}); await w.goto(U + '/doctor.html'); await w.fill('#pp', 'four words like thesE'); await w.click('.go'); await w.waitForFunction(() => /Wrong/.test(document.querySelector('#pe').textContent)); ok(true, 'wrong passphrase');
  await d.click('[data-a=del]'); ok(await d.locator('.det').count() === 1, 'two presses'); await d.click('[data-a=del]'); await d.waitForFunction(() => !document.querySelector('.det'));
  await p2.reload(); await p2.waitForFunction(() => /وقف/.test(document.querySelector('h1').textContent)); ok(true, 'link closed');
  ok(!errs.length, 'page errors ' + errs); console.log(n - f, 'of', n, 'passed'); await b.close();
  })().catch(async e => { for (const q of PG) console.log('PAGE', (await q.textContent('body > div').catch(() => '')).slice(0, 260)); console.log('CRASH', e.stack.slice(0, 900) + require('fs').writeFileSync('/tmp/x', '')); process.exit(1); });
