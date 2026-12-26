// The paths added after the edge-case review, driven through the preview (its own browser storage, no database)
const { chromium } = require('/opt/node22/lib/node_modules/playwright');
let n = 0, f = 0; const ok = (c, m) => { n++; if (!c) { f++; console.log('FAIL', m); } }; const U = 'http://localhost:8101/preview.html';
const txt = p => p.textContent('#phone .main').then(t => t.replace(/\s+/g, ' ').trim());
(async () => {
  const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
  const c = await b.newContext({ viewport: { width: 430, height: 950 }, locale: 'ar-SA', timezoneId: 'Asia/Riyadh' });
  await c.route(/googleapis|gstatic/, r => r.abort()); const p = await c.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.setDefaultTimeout(8000);
  await p.goto(U); await p.waitForSelector('#phone .pt', { timeout: 20000 });

  // ---- a patient who has not started: the reading box
  const open = async name => { await p.click('#bd'); await p.waitForSelector('.kp'); await p.click(`.lst >> text=${name}`); await p.waitForSelector('.det'); await p.click('[data-a=phone]'); await p.waitForSelector('#phone .pt'); if (await p.locator('.wel').count()) await p.click('[data-a=hello]'); };
  await open('مريم جاسم التجريبي');
  if (await p.locator('[data-a=today]').count()) await p.click('[data-a=today]');
  await p.waitForSelector('#rv');

  // mmol/L instead of mg/dL
  await p.fill('#rv', '7.2'); await p.click('[data-a=save]'); await p.waitForSelector('text=وحدة القياس');
  ok(/130/.test(await txt(p)), 'mmol offered as 130: ' + (await txt(p)).slice(0, 120));
  await p.click('[data-a=mmol][data-v="130"]'); await p.waitForTimeout(400);
  ok(/130/.test(await p.textContent('.log')), 'the reading went in as 130');

  // the meter wrote LO
  const clear = async () => { for (let i = 0; i < 4; i++) { if (await p.locator('#phone [data-a=took]').count()) { await p.click('#phone [data-a=took]'); await p.waitForTimeout(300); continue; } if (await p.locator('#phone [data-a=ok]').count()) { await p.click('#phone [data-a=ok]'); await p.waitForTimeout(300); continue; } break; } };
  await clear();
  await p.click('[data-a=hilo]'); await p.waitForSelector('[data-a=meterlo]'); await p.click('[data-a=meterlo]'); await p.waitForTimeout(400);
  ok(/سكرك نازل/.test(await txt(p)), 'LO opens the low flow: ' + (await txt(p)).slice(0, 80));
  await p.click('[data-a=cause][data-v=no]'); await p.waitForTimeout(400);
  ok(/ننقّص/.test(await txt(p)), 'and it lowers the dose');
  await p.click('[data-a=lowdone]'); await p.waitForTimeout(500);
  ok(/تحت 54/.test(await p.textContent('#phone')), 'LO counts as a severe low');

  // ---- below target before a meal: one step down, and none right after a low was treated
  await open('نورة سالم التجريبي');
  const card = async v => { await clear(); await p.waitForSelector('#rv'); await p.fill('#rv', String(v)); await p.click('[data-a=save]'); await p.waitForTimeout(500); return txt(p); };
  let t = await card(95);
  ok(/ننقّص/.test(t) && /−1/.test(t), 'a step down at 95: ' + t.slice(0, 160));
  const big = await p.textContent('#phone .big'); ok(/^\d+/.test(big.trim()), 'a total is shown: ' + big.replace(/\s+/g, ' '));

  // ---- the suggestion waits for the doctor
  await open('محمد أحمد التجريبي');
  await p.click('#fill'); await p.waitForTimeout(1500);
  t = await txt(p);
  if (/قبل ما تزوّد/.test(t)) { for (let i = 0; i < 6; i++) { const q = await p.locator(`[data-a=chk][data-v="${i}-0"]`).count(); if (q) await p.click(`[data-a=chk][data-v="${i}-0"]`); } await p.waitForTimeout(300); }
  t = await txt(p);
  ok(await p.locator('[data-a=send]').count() === 1 && await p.locator('[data-a=use]').count() === 0, 'the patient sends it, and cannot use it himself: ' + t.slice(0, 120));
  const before0 = await p.textContent('#phone .ds');
  await p.click('[data-a=send]'); await p.waitForTimeout(600);
  ok((await p.textContent('#phone .ds')) === before0, 'the doses do not move while it waits');
  ok(/وصل الاقتراح للدكتور|اقتراحك عند الدكتور/.test(await p.textContent('#phone')), 'the patient is told it was sent');
  await p.click('#bd'); await p.waitForSelector('.kp');
  ok(/Waiting for you to approve/.test(await p.textContent('.lst')), 'the dashboard shows it is waiting');
  await p.click('.lst >> text=محمد أحمد التجريبي'); await p.waitForSelector('.ask');
  await p.click('[data-a=yes1]'); await p.waitForTimeout(900);
  await p.click('[data-a=phone]'); await p.waitForSelector('#phone .pt'); await p.waitForTimeout(600);
  const after = await p.textContent('#phone .ds');
  ok(after !== before0, 'the patient has the new doses after approval: before=' + before0.replace(/\s+/g, ' ') + ' after=' + after.replace(/\s+/g, ' ') + ' main=' + (await txt(p)).slice(0, 120));

  // ---- type 1: a high that stays up is a ketone question, and illness brings the sick-day lines
  await open('نورة سالم التجريبي');
  let g = await card(265);
  ok(!/افحص الكيتون/.test(g), 'one high reading is a number, not a ketone warning');
  g = await card(265);
  ok(/افحص الكيتون/.test(g) && /لا توقف إنسولين النوم/.test(g), 'the second high of the same day brings the ketone lines with the dose: ' + g.slice(0, 150));
  g = await card(120);
  ok(!/افحص الكيتون/.test(g), 'and a reading of 120 does not');
  await open('سعيد ناصر التجريبي');
  if (await p.locator('[data-a=today]').count()) await p.click('[data-a=today]');
  await clear(); await p.waitForSelector('[data-a=tagq]');
  await p.click('[data-a=tagq]'); await p.waitForSelector('[data-a=tagset][data-v=ill]');
  await p.click('[data-a=tagset][data-v=ill]'); await p.waitForTimeout(400);
  g = await txt(p);
  ok(/قِس كل 4 ساعات/.test(g) && /افحص الكيتون/.test(g), 'marking the day as illness gives the sick-day lines: ' + g.slice(0, 140));
  // ---- the hypo card teaches 15 grams, and what does not work
  await p.click('[data-a=ok]'); await p.waitForTimeout(300); await clear();
  await p.click('[data-a=lowat]'); await p.waitForTimeout(300);
  g = await txt(p);
  ok(/15 جرام/.test(g) && /الشوكولاتة/.test(g), 'the low card says 15 grams, and that chocolate is not one of them');

  // ---- the visit summary: one press, the dashboard shows it and it has no name in it
  await p.click('#bd'); await p.waitForSelector('.kp'); await p.click('.lst >> text=نورة سالم التجريبي'); await p.click('[data-a=visit]'); await p.waitForSelector('.vis pre');
  g = await p.textContent('.vis pre'); ok(/Prescribed at start: Lantus/.test(g) && /SMBG/.test(g) && /Adherence/.test(g) && !/نورة|undefined|NaN|null/.test(g), 'the visit summary: ' + g);
  await p.click('.lst >> text=مريم جاسم التجريبي'); ok(await p.locator('.vis').count() === 0, 'and it does not stay on the screen of another patient');

  ok(errs.length === 0, 'no page errors: ' + errs.join(' | '));
  console.log(`${n - f} of ${n} passed`); await b.close(); process.exit(f ? 1 : 0);
})();
