// التحديث والمرضى يستخدمون الأداة. تُصنع البيانات بالنسخة الحالية، ثم تُبنى "نسخة أحدث" تضيف حقلًا جديدًا،
// وتُفحص الاتجاهات الأربعة: القديم يقرأ ما كتبه الجديد، والجديد يقرأ ما كتبه القديم، والباركود نفسه، وحقل
// النسخة الجديدة لا يضيع حين يحفظ طبيبٌ على صفحة قديمة. شغّل: خادمان على نفس القاعدة (انظر README) ثم node upgrade.js
const { chromium } = require('/opt/node22/lib/node_modules/playwright'), jsQR = require('jsqr'), { PNG } = require('pngjs');
let n = 0, f = 0; const ok = (c, m) => { n++; if (!c) { f++; console.log('FAIL', m); } };
const OLD = 'http://localhost:8105', NEW = 'http://localhost:8106', PASS = 'four words like these';
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] }); const errs = [];
  const ctx = async o => { const c = await b.newContext(o); await c.route(/googleapis|gstatic/, r => r.abort()); const p = await c.newPage(); p.setDefaultTimeout(8000); p.on('pageerror', e => errs.push(e.message)); return p; };
  const phone = { viewport: { width: 390, height: 844 }, locale: 'ar-SA', timezoneId: 'Asia/Riyadh' };

  // ---- النسخة الحالية: طبيب ومريض وقراءات
  const d = await ctx({ viewport: { width: 1300, height: 900 }, timezoneId: 'Asia/Riyadh' });
  await d.goto(OLD + '/doctor.html'); await d.fill('#pp', PASS); await d.click('.go'); await d.waitForSelector('.kp');
  await d.click('[data-a=add]');
  for (const [k, v] of Object.entries({ f_n: 'سعد الدوسري التجريبي', f_id: '1000000007', f_d1: '8', f_d2: '10', f_d3: '10', f_d0: '22', f_w: '70' })) await d.fill('#' + k, v);
  await d.selectOption('#f_m', 'corr'); await d.uncheck('#f_cf'); await d.uncheck('#f_pn'); await d.click('.det .go'); await d.waitForSelector('.qr svg');
  const png = PNG.sync.read(await d.locator('.qr svg').screenshot());
  const link = jsQR(Uint8ClampedArray.from(png.data), png.width, png.height)?.data || '';
  ok(/#[\w-]{44}$/.test(link), 'the barcode reads: ' + link);

  const p = await ctx(phone); await p.goto(link); await p.waitForSelector('.wel');
  await p.click('[data-a=hello]'); await p.click('[data-a=today]');
  for (const v of [120, 170]) { await p.fill('#rv', String(v)); await p.click('[data-a=save]'); await p.click('[data-a=took] >> nth=0'); }
  const doses = await p.locator('.ds b').allTextContents();
  ok(doses.length === 4, 'the patient has his doses on the version he started with');

  // ---- النسخة الأحدث: نفس القاعدة، صفحة أخرى، وحقل جديد في الخطة
  const q = await ctx(phone); await q.goto(link.replace(OLD, NEW)); await q.waitForSelector('.ds');
  ok((await q.locator('.ds b').allTextContents()).join() === doses.join(), 'the newer version opens the data the old one wrote, with the same doses');
  ok(link.split('#')[1] === (await q.evaluate(() => location.hash.slice(1))), 'the barcode in his hand still opens the same page');
  await q.fill('#rv', '150'); await q.click('[data-a=save]'); await q.click('[data-a=took] >> nth=0');
  await q.waitForTimeout(400);

  // القراءة التي سجلها على الجديدة تظهر في الصفحة القديمة المفتوحة في جواله
  await p.reload(); await p.waitForSelector('.ds'); await p.waitForTimeout(400);
  ok(/150/.test(await p.textContent('.log')), 'the old page in his phone sees what the new one saved');
  await p.fill('#rv', '140'); await p.click('[data-a=save]'); await p.click('[data-a=took] >> nth=0'); await p.waitForTimeout(400);
  await q.reload(); await q.waitForSelector('.ds'); await q.waitForTimeout(400);
  ok(/140/.test(await q.textContent('.log')), 'and the new page sees what the old one saved');

  // ---- الحقل الجديد: يكتبه طبيب على النسخة الجديدة، ولا يضيع حين يحفظ على النسخة القديمة
  const e = await ctx({ viewport: { width: 1300, height: 900 } });
  await e.goto(NEW + '/doctor.html'); await e.fill('#pp', PASS); await e.click('.go'); await e.waitForSelector('.kp');
  await e.click('.lst .nm'); await e.click('[data-a=edit]'); await e.fill('#f_t', 'من النسخة الجديدة'); await e.click('.det .go'); await e.waitForSelector('.qr svg');
  await d.reload(); await d.fill('#pp', PASS); await d.click('.go'); await d.waitForSelector('.kp');
  await d.click('.lst .nm'); await d.click('[data-a=edit]'); await d.fill('#f_t', 'من النسخة القديمة'); await d.click('.det .go'); await d.waitForSelector('.qr svg');
  await e.reload(); await e.fill('#pp', PASS); await e.click('.go'); await e.waitForSelector('.kp'); await e.click('.lst .nm'); await e.click('[data-a=edit]');
  ok(/من النسخة القديمة/.test(await e.inputValue('#f_t')), 'the doctor edit made on the old page is there');
  ok(await e.evaluate(() => !!window.__keptNewField), 'the field only the newer version knows survived a save made on the old page');

  // ---- شريط التحديث: صفحة قديمة ما زالت مفتوحة في الجوال، والموقع عليه نسخة أحدث
  await p.route('**/version.json*', r => r.fulfill({ status: 200, body: '{"v":"1.1.0"}' }));
  await p.reload(); await p.waitForSelector('.ds'); await p.waitForTimeout(1200);
  ok(await p.locator('.upb').count() === 1, 'the old page offers the update');
  ok(await q.locator('.upb').count() === 0, 'and the up-to-date page does not');

  ok(!errs.length, 'no page errors: ' + errs.slice(0, 2));
  console.log(`${n - f} of ${n} passed`);
  await b.close(); process.exit(f ? 1 : 0);
})().catch(e => { console.log('CRASH', e.stack.slice(0, 700)); process.exit(1); });
