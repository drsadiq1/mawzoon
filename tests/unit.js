const C=require('../src/core.js'),{R,Rule,State,Box}=C;let n=0,f=0;const eq=(a,b,m)=>{n++;if(JSON.stringify(a)!==JSON.stringify(b)){f++;console.log('FAIL',m,JSON.stringify(a),'expected',JSON.stringify(b))}};
eq(Rule.ladder(0,22),[18,20,22,24,26,28,30],'ladder 22');eq(Rule.ladder(1,8),[7,8,9,10,12],'ladder 8');
const lv=(t,...a)=>Rule.level([t,0,0,0],...a);eq([17,18,34,35,50,59,60,79,80,119,120].map(t=>lv(t)),[0,.5,.5,1,1,1,1.5,1.5,2,2,3],'levels');
eq([.5,1,1.5,2,3].map(l=>[0,1,2,3].map(r=>Rule.units(l,r))),[[0,1,1,2],[1,2,3,4],[1,3,4,6],[2,4,6,8],[3,6,9,12]],'units');
eq([lv(80,0,false),lv(80,0,true,true),lv(50,0,true,true),lv(30,0,true,true),lv(50,100),lv(55,160),lv(20,200)],[1,1.5,.5,0,1,1.5,.5],'taken, frail, weight');
for(let t=18;t<=300;t++)for(let kg=0;kg<=250;kg+=5){const l=lv(t,kg);if(kg&&l>lv(t)&&!R.rows.every((g,r)=>g-Rule.units(l,r)*1800/t>=70))eq(l,'',`weight unsafe ${t} ${kg}`)}
{const bad=[];for(let t=18;t<=300;t++)if(!R.rows.every((g,r)=>g-Rule.units(lv(t),r)*1800/t>=70))bad.push(t);console.log('predicted under 70 without weight, daily units:',bad.join(' ')||'none')}
const P=(m='basic',o={})=>({pv:1,mode:m,start:[22,8,10,10],lv:1,...o}),W=(cols,o={})=>{const r={};cols.forEach((a,c)=>a.forEach((v,d)=>{if(v!=null)r[d+'-'+c]={v,t:1}}));return{...State.fresh(P()),hist:[{k:'keep',e:'2025-12-01',all:0},{k:'keep',e:'2025-12-08',all:0}],wk:{s:'2026-01-01',r,low:[]},...o}},k=(v,n)=>Array(7).fill(110).fill(v,0,n);
eq([150,151,200,201,300,301,500].map(v=>{const x=Rule.corr(P('corr'),0,v,false);return x&&[x.u,x.call]}),[null,[1,false],[1,false],[2,false],[3,false],[4,true],[4,true]],'corr table = paper');
eq(Rule.corr(P('corr'),3,250,false),null,'no bed corr');eq(Rule.corr(P('corr'),0,250,true),null,'no corr after low');eq(Rule.corr(P(),0,250,false),null,'basic');
const D=(p,s)=>{const x=Rule.decide(p,s);return x.k==='up'?x.ch.map(c=>[c.i,c.from,c.to]).concat(x.skip.map(q=>q.why)):x.k+(x.why?':'+x.why:'')},o=k(110,0),up=(...i)=>({k:'up',e:'2026-01-01',hi:[0,5,0,0],ch:i.map(i=>({i,from:1,to:2}))});
eq(D(P(),W([k(140,4),k(200,7),o,o])),[[0,22,24],[1,8,9]],'fasting and breakfast');eq(D(P(),W([k(160,7),k(200,7),o,o])),[[0,22,24],'carry'],'meal high only carried from fasting');
eq(D(P(),W([o,k(200,5),k(200,6),k(200,4)])),[[2,10,12],[1,8,9],[3,10,12]],'three, 5 units is a tenth of 50');eq(D(P(),W([k(140,4),k(220,5),k(220,6),k(220,4)])),[[0,22,24],[2,10,12],[1,8,9],'max'],'never 4');eq(D(P('basic',{max:1}),W([k(140,4),k(220,5),o,o])),[[0,22,24],'max'],'doctor allows one');
eq(D(P('basic',{start:[10,5,5,5]}),W([o,k(220,7),k(220,6),k(220,5)],{dose:[10,5,5,5]})),[[1,5,6],[2,5,6],'cap'],'small doses, small total');eq(D(P(),W([k(140,3),k(200,3),o,o])),'ok','3 is not enough');eq(D(P(),W([k(130,7),k(180,7),k(180,7),k(180,7)])),'ok','edge');
eq(D(P(),W([k(140,4),k(69,1),o,o])),'hold','low blocks');eq(D(P(),W([o,[75,200,200,200,200,200,200],o,o])),'near','near low blocks that dose');eq(D(P(),W([[110],k(200,7),o,o])),'few','no fasting');eq(D(P(),W([k(140,7),o,o,o],{dose:[30,8,10,10]})),'call:top','top');eq(D(P('basic',{pause:true}),W([k(200,7)])),'stop','pause');
eq(D(P('corr'),W([k(180,7),k(170,7),k(110,0),k(150,7)])),[[0,22,24],'carry'],'corr: lunch reading carried');eq(D(P('corr'),W([k(180,7),k(215,7),o,o])),[[0,22,24],[1,8,9]],'corr: rises on its own too');
eq(D(P(),W([o,k(200,5),o,o],{hist:[up(1),up(1),up(1)]})),'call:stuck','stuck');eq(D(P(),W([o,k(200,4),o,o],{hist:[up(1),up(1),up(1)],dose:[22,10,10,10]})),[[1,10,12]],'improving goes on');
const L=(v,c,s={},m='corr')=>{const x=Rule.low(P(m),{...W([[]]),...s},1,v,c,1e12);return[x.k,(x.ch||[]).map(q=>[q.i,q.from,q.to]),x.call]},t0=C.dayOf(1e12-2*864e5);
eq(L(65,'known'),['known',[],''],'known');eq(L(65,'no'),['down',[[1,8,7]],''],'down');eq(L(50,'known'),['known',[],'verylow'],'<54');eq(L(65,'known',{lows:[{t:1e12-864e5,c:1}]}),['down',[[1,8,7]],'again'],'repeat same time');eq(L(65,'known',{lows:[{t:1e12-864e5,c:3}]}),['known',[],'again2'],'repeat another time waits for the doctor');eq(L(65,'no',{lows:[{t:1e12-8*864e5}]}),['down',[[1,8,7]],''],'old low');eq(L(65,'corr'),['nocorr',[],'corr'],'after corr');eq(L(65,'no',{dose:[22,7,10,10]}),['down',[[1,7,6]],'floor'],'floor');
eq(L(65,'no',{dose:[24,9,12,10],hist:[{k:'up',e:t0,ch:[{i:0,from:22,to:24},{i:1,from:8,to:9},{i:2,from:10,to:12}]}]}),['down',[[1,9,8],[0,24,22],[2,12,10]],''],'all recent raises taken back');
eq(L(65,'no',{dose:[24,8,10,10],hist:[{k:'up',e:'2001-08-01',ch:[{i:0,from:22,to:24}]}]}),['down',[[1,8,7]],''],'old raise stays');
const N=(v,s={},c=1,low=false)=>{const x=Rule.now(P('corr'),{...State.fresh(P('corr')),...s},c,v,low,1e12);return x&&[x.i,x.fix,x.u,x.why]};
eq([N(120),N(171),N(260),N(171,{},1,true),N(171,{lastDose:1e12-36e5}),N(171,{lastDose:1e12-5*36e5}),N(171,{stop:'top'}),N(171,{noCorr:true}),N(260,{},3)],[[2,10,0,''],[2,10,1,''],[2,10,3,''],[2,10,0,'low'],[2,10,0,'soon'],[2,10,1,''],[2,10,0,'stop'],[2,10,0,'off'],[0,22,0,'']],'dose now');
{const p=Rule.progress(P(),W([[200,200,200,170,150,140,140]].concat([1,2,3].map(()=>[200,200,200,170,150,140,140]))));eq([p.a.avg,p.b.avg,p.la],[200,143,'days'],'progress');eq(Rule.progress(P(),W([o.slice(0,4)])),null,'too early')}
{let bad=0;for(let n=0;n<20000;n++){const st=[0,1,2,3].map(()=>2+Math.floor(Math.random()*50)),s=W([0,1,2,3].map(()=>Array(7).fill(0).map(()=>85+Math.floor(Math.random()*200))),{dose:[...st]}),x=Rule.decide(P(n%2?'corr':'basic',{start:st}),s);if(x.k!=='up')continue;const a=x.ch.reduce((q,c)=>q+c.to-c.from,0);if(x.ch.length>3||(x.ch.length>1&&a>st.reduce((p,q)=>p+q)*.1)||x.ch.some(c=>c.to-c.from>R.up(c.from)))bad++}eq(bad,0,'20000 random weeks stay inside the limits')}
// sharing the corrections: a week made from known climbs. climbs = [night, breakfast, lunch, dinner] left by the fixed doses
const wkOf=(cl,{g=130,start=[22,8,10,10],d0=0,drop={}}={})=>{const p=P('corr',{start}),r={},S=1800/start.reduce((a,b)=>a+b);let v=g;for(let d=0;d<7;d++)for(let c=0;c<4;c++){const i=(c+1)%4,x=Rule.now(p,{...State.fresh(p)},c,Math.round(v),false,0),u=x.u;r[d+'-'+c]={v:Math.round(v),t:1,d:drop[d+'-'+c]??start[i]+u,...(u?{u}:{})};v+=cl[i]-u*S}return[p,{...State.fresh(p),wk:{s:'2026-01-01',r,low:[]}}]},who=(...a)=>{const x=Rule.decide(...wkOf(...a));return x.ch?x.ch.map(c=>c.i):x.k+(x.dose?'-dose':'')};
eq(who([0,75,0,0]),[1],'breakfast');eq(who([0,0,75,0]),[2],'lunch');eq(who([0,0,0,75]),[3],'dinner');eq(who([60,35,45,35]),[0],'long-acting all day');eq(who([60,110,45,35],{g:160}),[0,1],'long-acting and breakfast');
eq(who([-40,75,0,0],{g:200}),[1],'night fall');eq(who([0,75,0,0],{drop:{'0-0':0,'1-0':0,'2-0':0,'3-0':4}}),'few-dose','missed breakfast doses are not judged');
{const[p,s]=wkOf([60,110,45,35],{g:160}),x=Rule.decide(p,s),a=x.ch.reduce((q,c)=>q+c.to-c.from,0);eq(a<=Math.max(1,Math.round(Math.min(x.U/2,5))),true,'half of the corrections at most');s.wk.low.push({});eq(Rule.decide(p,s).k,'hold','low stops sharing')}
// every reachable state: raises stay inside the ladder, lowering never goes up or below zero
for(let i=0;i<4;i++)for(let s=1;s<=100;s++){const l=Rule.ladder(i,s);for(let d=0;d<=l.at(-1);d++){const u=Rule.raise(i,s,d);if(u!=null&&(u<=d||u>l.at(-1)||(d>=l[0]&&u-d>R.up(d))))eq(u,'',`raise ${i} ${s} ${d}`);
// lowering never goes up, never below the floor (half the doctor's dose, never zero), and stops there instead of walking to nothing
const w=Rule.lower(i,s,d),fl=Rule.floor(i,s);if(w.to>d||w.to<Math.min(fl,d)||(d>fl&&w.to>=d)||(d&&!w.to))eq(w,`floor ${fl}`,`lower ${s} ${d}`);if(w.to<=fl&&!w.call)eq(w,'call expected at the floor',`lower ${s} ${d}`)}}
const a=W([[110]]),b=structuredClone(a);a.t=5;b.t=4;b.wk.r['1-1']={v:200,t:9};eq(Object.keys(State.merge(a,b).wk.r).sort(),['0-0','1-1'],'merge joins');eq(C.digits('١٢٣ ۴'),'1234','digits');eq(C.addDays('2026-12-30',3),'2027-01-02','days');
(async()=>{const x=await Box.key(Box.rnd(16)),y=await Box.key(Box.rnd(16)),s=await Box.seal(x,'a',{n:'محمد'});eq(await Box.open(x,'a',s),{n:'محمد'},'open');for(const[q,w]of[[y,'a'],[x,'b']])eq(await Box.open(q,w,s).then(()=>1,()=>0),0,'wrong key/box');console.log(n-f,'of',n,'passed')})();

// ---- the four safety rules added after the reliability review
{
  const WD = (cols, o = {}) => { const r = {}; cols.forEach((a, c) => a.forEach((x, d) => { if (x != null) r[d + '-' + c] = typeof x === 'number' ? { v: x, t: 1 } : { t: 1, ...x }; })); return { ...State.fresh(P()), hist: [{ k: 'keep', e: '2025-12-01', all: 0 }, { k: 'keep', e: '2025-12-08', all: 0 }], wk: { s: '2026-01-01', r, low: [] }, ...o }; };
  // 3. an absolute ceiling on the daily units, from the weight
  eq([Rule.capTDD({ start: [] }), Rule.capTDD({ kg: 70 }), Rule.capTDD({ kg: 70, cap: 40 })], [null, 70, 40].map(x => x ?? Infinity), 'the ceiling: written, else weight, else none');
  eq(D(P('basic', { kg: 50 }), W([k(140, 4), o, o, o])), 'near', 'at the ceiling nothing goes up');
  eq(D(P('basic', { kg: 60 }), W([k(140, 4), o, o, o])), [[0, 22, 24]], 'under the ceiling it does');
  eq(D(P('basic', { kg: 51 }), W([k(140, 4), o, o, o])), 'near', 'a step that would cross the ceiling is refused, not trimmed');
  // 1. the first week only collects: the written dose against the dose really taken
  const take = (c, u) => Array(7).fill(0).map(() => ({ v: 120, d: u }));
  eq(Rule.real(P('corr'), Rule.stats(P('corr'), WD([take(0, 22), take(1, 8), take(2, 10), take(3, 10)]).wk)), null, 'takes what is written: nothing to do');
  eq(Rule.real(P('corr'), Rule.stats(P('corr'), WD([take(0, 11), take(1, 4), take(2, 5), take(3, 5)]).wk)), { dose: [5, 11, 4, 5], written: 50, taken: 25 }, 'takes half: start again from the real dose');
  eq(D(P('corr'), WD([take(0, 11), take(1, 4), take(2, 5), take(3, 5)], { hist: [] })), 'real', 'the first decision of all says so');
  eq(D(P('corr'), WD([take(0, 11), take(1, 4), take(2, 5), take(3, 5)], { hist: [], rebased: true })), 'ok', 'and only once');
  // 4. the unusual day: a high on it is not counted, a low on it still stops every raise
  const tag = (v, n, t = 'sport') => Array(7).fill({ v: 110 }).fill({ v, x: t }, 0, n);
  eq(D(P(), WD([o, k(200, 7), o, o])), [[1, 8, 9]], 'seven highs at breakfast: it goes up');
  eq(D(P(), WD([o, tag(200, 7), o, o])), 'ok', 'the same seven, all marked sport: it does not');
  eq(D(P(), WD([o, [...tag(200, 3), 200, 200, 200, 200], o, o])), [[1, 8, 9]], 'three marked, four left: still enough');
  eq(D(P(), WD([k(140, 4), tag(60, 1), o, o])), 'hold', 'a low on an unusual day still holds the week');
  // 5. below target before a meal: a step down from the same table, and never after a low that was just treated
  const NB = (v, s = {}, c = 1, t = 1e12, tag) => { const x = Rule.now(P('corr'), { ...State.fresh(P('corr')), ...s }, c, v, false, t, tag); return x && [x.fix, x.u, x.cut || 0, x.why]; };
  eq([NB(95), NB(120), NB(69), NB(151)], [[10, 0, 1, 'less'], [10, 0, 0, ''], [10, 0, 0, ''], [10, 1, 0, '']], 'a step down under 100, nothing between 100 and 150, and the low flow under 70');
  eq(NB(95, { lows: [{ t: 1e12 - 36e5, c: 1 }] }), [10, 0, 0, 'fed'], 'no step down right after a low was treated');
  eq(NB(95, { lows: [{ t: 1e12 - 5 * 36e5, c: 1 }] }), [10, 0, 1, 'less'], 'but a low five hours ago no longer counts');
  eq(NB(95, {}, 3), [22, 0, 0, ''], 'no step down at bedtime');
  // after a treated low the usual dose is right, unless a meal dose is still acting or the day is unusual
  eq(NB(95, { lows: [{ t: 1e12 - 36e5, c: 1 }], lastDose: 1e12 - 2 * 36e5 }), [10, 0, 1, 'fedless'], 'a meal dose still acting brings the step down back');
  eq(NB(95, { lows: [{ t: 1e12 - 36e5, c: 1 }] }, 1, 1e12, 'sport'), [10, 0, 1, 'fedless'], 'and so does a day marked as exercise');
  eq(NB(95, { lows: [{ t: 1e12 - 36e5, c: 1 }] }, 1, 1e12, 'food'), [10, 0, 0, 'fed'], 'but a day marked as different food does not');
  const NB0 = (v, s, pl = {}) => { const p = { ...P('corr'), ...pl }; const x = Rule.now(p, { ...State.fresh(p), ...s }, 0, v, false, 1e12); return x && [x.fix, x.cut || 0, x.why]; };
  eq([NB0(95, { dose: [22, 4, 10, 10] }), NB0(95, { dose: [22, 30, 10, 10] })], [[4, 0, ''], [30, 1, 'less']], 'a dose of 4 is too small for a step down');
  eq([NB0(95, { dose: [22, 30, 10, 10] }, { lv: 3 }), NB0(95, { dose: [22, 12, 10, 10] }, { lv: 3 })], [[30, 3, 'less'], [12, 2, 'less']], 'at level 3 the step is 3 units, and a fifth of the dose caps it at 2');
  // a low at the same time of day as one in the past week lowers that dose at once, by 10 to 20%, even when the patient knows the cause
  eq([L(65, 'known', { lows: [{ t: 1e12 - 864e5, c: 1 }] })[0], L(65, 'known', { lows: [{ t: 1e12 - 864e5, c: 3 }] })[0]], ['down', 'known'], 'the same time lowers the dose, another time does not');
  { const bad = []; for (let d = 10; d <= 120; d++) { const q = R.down(d) / d; if (q < .09 || q > .21) bad.push(`${d}:${Math.round(q * 100)}%`); } eq(bad, [], 'from 10 units up, every step down is 10 to 20% of the dose'); }
  eq([4, 6, 9].map(R.down), [1, 1, 1], 'under 10 units the step is one unit, because half units are not used');
  // 2. three grades of alert instead of one alarm
  eq(['verylow', 'again', 'again2', 'floor', 'none', 'top', 'stuck', 'corr', ''].map(Rule.urgency), ['red', 'red', 'amber', 'amber', 'amber', 'amber', 'amber', 'yellow', ''], 'red reaches the patient, amber waits for the doctor');
}
console.log(`${n - f} of ${n} passed`);

// ---- the type 1 safety rules added in this round
{
  const DAY = C.DAY, now = Date.now();
  // 1. the floor: a dose is never walked below half of what the doctor wrote, and never to zero
  eq([Rule.floor(0, 24), Rule.floor(1, 8), Rule.floor(1, 1), Rule.floor(2, 0)], [12, 4, 1, 0], 'the floor is half the doctor dose, never zero');
  eq([Rule.lower(0, 24, 14), Rule.lower(0, 24, 13), Rule.lower(0, 24, 12), Rule.lower(0, 24, 8)],
     [{ to: 12, call: true }, { to: 12, call: true }, { to: 12, call: true }, { to: 8, call: true }], 'it stops at the floor instead of walking down to nothing');
  { // the same low, every week: the bedtime dose stops at half, and the patient is told to call
    const plan = P('corr', { start: [24, 8, 10, 10], kg: 70 }); let st = State.fresh(plan), t = now, seen = [];
    for (let w = 0; w < 8; w++) { const q = Rule.low(plan, st, 0, 62, 'no', t); (q.ch || []).forEach(c => { st.dose[c.i] = c.to; }); st.lows.push({ t, c: 0, v: 62 }); seen.push(st.dose[0]); t += 7 * DAY; }
    eq(seen, [20, 16, 14, 12, 12, 12, 12, 12], 'eight weekly lows: bedtime insulin stops at 12, half of the 24 the doctor wrote');
    eq(Rule.urgency(Rule.low(plan, st, 0, 62, 'no', t).call), 'red', 'and the patient is told to call the clinic');
  }
  // 2. three lows in four weeks reach the patient, whatever he says caused them
  const lows = n => Array.from({ length: n }, (_, j) => ({ t: now - (j + 1) * 3 * DAY, c: 3, v: 60 }));
  eq([0, 1, 2].map(n => Rule.low(P('corr'), { ...State.fresh(P('corr')), lows: lows(n) }, 1, 65, 'known', now).call), ['', 'again2', 'lows'], 'the third low in four weeks is not left to the week after');
  eq(Rule.urgency('lows'), 'red', 'and it is red');
  eq(Rule.worse(Rule.worse('', 'floor'), 'verylow'), 'verylow', 'the graver alert wins');
  eq(Rule.worse('verylow', 'floor'), 'verylow', 'and a softer one never replaces it');
  // 3. the week after two lows does not raise either
  const wk = W([k(140, 4), k(200, 7), o, o]);
  eq(D(P(), wk), [[0, 22, 24], [1, 8, 9]], 'a clean week raises');
  eq(D(P(), { ...wk, lows: lows(2) }), 'hold2', 'two lows in the last two weeks: no raise this week');
  eq(D(P(), { ...wk, lows: [{ t: now - 20 * DAY, c: 1, v: 60 }, { t: now - 25 * DAY, c: 1, v: 60 }] }), [[0, 22, 24], [1, 8, 9]], 'older lows do not hold it for ever');
  // 4. a dose that is not being taken is not raised
  // the dose written beside a reading is the dose injected at that moment: the reading in column c carries dose (c+1)%4
  const week = (f, start = [22, 8, 10, 10]) => { const r = {}; for (let d = 0; d < 7; d++) for (let q = 0; q < 4; q++) r[`${d}-${q}`] = { v: f.v(q), t: 1, d: f.d(q, start[(q + 1) % 4]) }; return { ...State.fresh(P('corr')), rebased: true, hist: [{ k: 'ok', e: '2026-01-01', all: 28 }], wk: { s: '2026-01-01', r, low: [] } }; };
  const notTaken = (i, fix) => week({ v: q => (q === i ? 210 : 120), d: (q, full) => ((q + 1) % 4 === i ? fix : full) });
  const S = st => Rule.stats(P('corr'), st.wk);
  eq(Rule.short(notTaken(1, 8), S(notTaken(1, 8)), 1), false, 'takes the written breakfast dose');
  eq(Rule.short(notTaken(1, 4), S(notTaken(1, 4)), 1), true, 'takes half of it');
  eq(Rule.decide(P('corr'), notTaken(1, 8)).ch.map(c => c.i), [1], 'a breakfast dose that is taken and still high goes up');
  eq(Rule.decide(P('corr'), notTaken(1, 0)).k, 'near', 'a breakfast dose never injected is not raised');
  eq(Rule.decide(P('corr'), notTaken(1, 0)).skip.some(q => q.i === 1 && q.why === 'missed'), true, 'and the doctor is told why');
  // 5. overbasalization: glucose falls from bedtime to morning, so the long-acting dose is not the one to raise
  const night = fall => week({ v: q => (q === 3 ? 240 : q === 0 ? 240 - fall : 150), d: (q, full) => full });
  eq(Rule.overBasal(P('corr'), night(70), S(night(70))), true, 'a fall of 70 from bedtime to morning, every night');
  eq(Rule.overBasal(P('corr'), night(10), S(night(10))), false, 'a small fall is not overbasalization');
  eq(Rule.decide(P('corr'), night(70)).ch?.some(c => c.i === 0) || false, false, 'the fasting number is high, but the long-acting dose is not the answer');
  eq(Rule.decide(P('corr'), night(70)).skip.some(q => q.i === 0 && q.why === 'basal'), true, 'and the doctor sees the reason');
  eq(Rule.decide(P('corr'), night(10)).ch.some(c => c.i === 0), true, 'without the overnight fall the same high does raise it');
  // 6. the backup only opens with its own salt: this is why the file carries it
  (async () => {
    const salt = Box.rnd(16), a = await Box.doctor('four words like these', salt), sealed = await Box.seal(a.key, 'meta1', { n: 'مريض' });
    const same = await Box.doctor('four words like these', salt), other = await Box.doctor('four words like these', Box.rnd(16));
    eq(await Box.open(same.key, 'meta1', sealed), { n: 'مريض' }, 'same passphrase and same salt: the backup opens');
    eq(await Box.open(other.key, 'meta1', sealed).then(() => 1, () => 0), 0, 'same passphrase, a new salt: it does not. The backup must carry its salt');
    eq(same.auth, a.auth, 'and the pass for the server is the same, so a restored project knows the doctor');
    console.log(`${n - f} of ${n} passed`);
  })();
}

// taking back last week's raises stops at the floor too: the floor is a floor whichever way the dose is lowered
{
  const plan = P('corr', { start: [24, 8, 10, 10] }), t0 = C.dayOf(1e12 - 2 * 864e5);
  const st = { ...State.fresh(plan), dose: [14, 8, 10, 10], hist: [{ k: 'up', e: t0, ch: [{ i: 0, from: 6, to: 14 }] }] };
  eq(Rule.low(plan, st, 1, 60, 'no', 1e12).ch.map(q => [q.i, q.from, q.to]), [[1, 8, 7], [0, 14, 12]], 'the bedtime raise is taken back only to the floor, 12, not to the 6 it came from');
  console.log(`${n - f} of ${n} passed`);
}

// the pace the doctor sets for each patient: it changes how long the tool waits after lows, and nothing about the hard limits
{
  const DAY = C.DAY, two = [{ t: Date.now() - 2 * DAY, c: 1, v: 60 }, { t: Date.now() - 5 * DAY, c: 3, v: 62 }];
  const wk = { ...W([k(140, 4), k(200, 7), o, o]), lows: two };
  eq(D(P('basic', { pace: 'care' }), wk), 'hold2', 'careful: the week after two lows does not raise');
  eq(D(P('basic', { pace: 'fast' }), wk), [[0, 22, 24], [1, 8, 9]], 'faster: the same week does raise');
  eq(D(P(), wk), 'hold2', 'and careful is what a patient with no pace set gets');
  // the hard rules do not follow the pace
  const plan = P('corr', { start: [24, 8, 10, 10], pace: 'fast' });
  eq(Rule.lower(0, 24, 14).to, 12, 'the floor is the floor in both paces');
  const fast = { ...State.fresh(plan), dose: [24, 8, 10, 10] };
  eq(Rule.low(plan, fast, 0, 50, 'no', Date.now()).call, 'verylow', 'and so is the red alert under 54');
  console.log(`${n - f} of ${n} passed`);
}

// uncovered snacks: the careful pace believes the climb that repeats on most days, the faster pace the middle day
{
  const wk = { r: {} };
  // a big climb before bedtime on four days of seven, nothing on the other three: snacks most evenings, not a dose problem.
  // (with two or three snack days the middle day already filters them out; four is where the middle day starts to be fooled)
  for (let d = 0; d < 7; d++) for (let c = 0; c < 4; c++) wk.r[`${d}-${c}`] = { v: 120 + (c === 3 && d < 4 ? 90 : 0), t: 1, d: [22, 8, 10, 10][(c + 1) % 4] };
  const climbs = pace => Rule.rises(P('corr', { pace }), wk, [22, 8, 10, 10]).m[3];
  eq([climbs('care'), climbs('fast'), climbs(undefined)], [0, 90, 0], 'careful lets the snack pass, faster carries it into the dose, and no pace set means careful');
  // a real shortfall, there every day of the week, is seen by both paces
  const real = { r: {} };
  for (let d = 0; d < 7; d++) for (let c = 0; c < 4; c++) real.r[`${d}-${c}`] = { v: 120 + (c === 3 ? 90 : 0), t: 1, d: [22, 8, 10, 10][(c + 1) % 4] };
  eq([Rule.rises(P('corr', { pace: 'care' }), real, [22, 8, 10, 10]).m[3], Rule.rises(P('corr', { pace: 'fast' }), real, [22, 8, 10, 10]).m[3]], [90, 90], 'a climb that is there every day is believed by both paces');
  console.log(`${n - f} of ${n} passed`);
}

// ---- a plan that arrives from Raqeem (link.js, LINK.md): read exactly, or not at all
{
  const Link = require('../src/link.js'), T = 1.8e12;
  const good = (o = {}) => ({ fmt: 'mawzoon-link', v: 1, from: 'Raqeem', saved: T - 1000, patient: { name: 'محمد أحمد  التجريبي', id: '1000000001', file: '778899', kg: 81.6, age: 34, type: 'Type 1', egfr: 95 }, basis: 'plan', text: ['Lantus: 22 units QHS'], basal: { name: 'Lantus', units: 22, time: 'bedtime' }, meal: { name: 'NovoRapid', breakfast: 8, lunch: 10, dinner: 9 }, stop: [], note: [], ...o });
  const rd = o => Link.read(good(o), T), none = (o, re, m) => { const r = rd(o); eq([r.ok, r.doses, r.drug], [true, null, ['', '']], m + ': no dose passes'); eq(re.test(r.stop.join(' ')), true, m + ': says why: ' + r.stop.join(' ')); };
  let r = rd(); eq([r.doses, r.drug, r.who.n, r.who.id, r.who.kg, r.stop], [[22, 8, 10, 9], ['Lantus', 'NovoRapid'], 'محمد أحمد التجريبي', '1000000001', 82, []], 'a full plan');
  eq(rd({ meal: null }).doses, [22, 0, 0, 0], 'bedtime only'); eq(rd({ basal: null }).doses, [0, 8, 10, 9], 'meals only'); eq(rd({ meal: { name: 'Fiasp', breakfast: 6, lunch: 0, dinner: 7 } }).doses, [22, 6, 0, 7], 'a meal without a dose');
  for (const x of [null, 5, 'x', {}, { fmt: 'other' }]) eq([typeof Link.read(x).err, Link.read(x).ok], ['string', undefined], 'not a plan');
  eq(/newer/.test(rd({ v: 2 }).err), true, 'a newer format is refused'); eq(/version/.test(rd({ v: undefined }).err), true, 'no version'); eq(/without a patient/.test(rd({ patient: {} }).err), true, 'no patient');
  for (const u of [8.5, '8', -2, 101, 1e9, NaN, {}, true]) { none({ basal: { name: 'Lantus', units: u, time: 'bedtime' } }, /not a dose/, 'bedtime ' + String(u)); none({ meal: { name: 'NovoRapid', breakfast: u, lunch: 10, dinner: 9 } }, /not a dose/, 'breakfast ' + String(u)); }
  none({ basal: { name: 'Lantus', units: 0, time: 'bedtime' } }, /no dose written/, 'zero'); none({ meal: { name: 'NovoRapid' } }, /no dose written/, 'empty meals'); none({ basal: null, meal: null }, /No insulin/, 'nothing');
  none({ basal: { name: 'Lantus', units: 22, time: 'morning' } }, /morning/, 'morning'); none({ basal: { name: 'Lantus', units: 22 } }, /time/, 'no time'); none({ basal: { name: 'NPH', units: 22, time: 'bedtime' } }, /NPH/, 'another insulin'); none({ meal: { name: 'constructor', breakfast: 5 } }, /does not fit/, 'odd name');
  none({ patient: { name: 'ن س ع', type: 'Gestational' } }, /pregnancy/, 'gestational'); none({ stop: [{ code: 'text', detail: 'Lantus: 20-22 units' }] }, /20-22/, 'stopped by the sender, even with doses beside it'); none({ stop: [{ code: 'later', detail: 'z' }] }, /could not be read. z/, 'a reason this page does not know'); none({ stop: [{ code: 'toString' }] }, /could not/, 'odd code'); none({ stop: [null] }, /could not/, 'odd stop');
  eq([rd({ readings: [{ at: 1, v: 120 }], extra: 1 }).doses, rd({ note: [{ code: 'later' }] }).note], [[22, 8, 10, 9], []], 'fields added later are ignored, not refused');
  eq([rd({ patient: { name: 'ن', id: '99', kg: 9999, egfr: '12' } }).who], [{ n: 'ن', id: '', file: '', kg: 0, age: 0, type: '', egfr: 0, lows: false, unaware: false, a1c: 0, hypo: '', missed: false }], 'a wrong ID or weight is left empty');
  console.log(n - f, 'of', n, 'passed, with the link');

  // the suggested choices: faster only when everything is recorded and good, careful for anything else
  const all = { age: 34, type: 'Type 1', egfr: 95, a1c: 10.2, hypo: 'none', lows: false, unaware: false, missed: false }, D = [22, 8, 10, 9], g = (o = {}, d = D, kg = 82) => { const s = Rule.suggest({ ...all, ...o }, d, kg); return [s.pace, s.max, s.mode, s.frail]; };
  eq(g(), ['fast', 3, 'corr', false], 'everything known and good');
  for (const [o, m] of [[{ age: 0 }, 'age'], [{ type: '' }, 'type'], [{ egfr: 0 }, 'eGFR'], [{ a1c: 0 }, 'HbA1c'], [{ hypo: '' }, 'lows']]) eq(g(o), ['care', 2, 'corr', false], 'not recorded: ' + m);
  eq(g({}, D, 0), ['care', 2, 'corr', false], 'not recorded: weight');
  for (const o of [{ age: 17 }, { type: 'Type 2' }, { egfr: 59 }, { a1c: 8.9 }, { hypo: 'rare' }, { missed: true }]) eq(g(o), ['care', 2, 'corr', false], 'careful: ' + JSON.stringify(o));
  eq(g({}, D, 60), ['care', 2, 'corr', false], 'careful: over 0.7 units/kg');
  for (const o of [{ age: 65 }, { egfr: 44 }, { lows: true }, { unaware: true }]) eq(g(o), ['care', 1, 'corr', true], 'at risk: ' + JSON.stringify(o));
  eq(g({}, [22, 0, 0, 0])[2], 'basic', 'no meal insulin'); eq([g({}, [5, 3, 3, 3])[2], Rule.level([5, 3, 3, 3], 82, true, false)], ['basic', 0], 'too few units for a correction step'); eq(g({}, [0, 0, 0, 0]), ['care', 2, 'corr', false], 'no doses yet');
  eq(Rule.suggest({}, D, 0).pace, 'care', 'nothing known'); eq(rd({ patient: { ...good().patient, a1c: 9.4, hypo: 'x', missed: true } }).who.hypo, '', 'an unknown word is not used');
  console.log(n - f, 'of', n, 'passed, with the suggested choices');
}

// ---- the visit summary
{
  const day = s => new Date(s + 'T12:00').getTime(), T = day('2027-02-10'), base = { t: day('2027-01-20'), d: [22, 8, 10, 9], drug: ['Lantus', 'NovoRapid'] };
  const p = { pv: 7, mode: 'corr', start: [24, 8, 10, 9], drug: ['Lantus', 'NovoRapid'], base }, H = (k, s, e, all, avg, ok, o = {}) => ({ k, s, e, all, sum: avg * all, ok, dose: [22, 8, 10, 9], ...o });
  const st = { ...State.fresh(p), dose: [24, 8, 10, 10], hist: [H('up', '2027-01-01', '2027-01-07', 28, 300, 0), H('doc', undefined, '2027-01-20', undefined, 0, undefined), H('up', '2027-01-20', '2027-01-26', 28, 200, 7), H('down', '2027-01-27', '2027-01-30', 13, 150, 9), H('ok', '2027-01-31', '2027-02-06', 20, 140, 16, { xh: 2 })],
    lows: [{ t: day('2027-01-05'), v: 40 }, { t: day('2027-01-30'), v: 52 }, { t: day('2027-01-31'), v: null }, { t: day('2027-02-01'), v: 66 }], wk: { s: '2027-02-08', r: { '0-0': { v: 100, t: day('2027-02-08') }, '1-0': { v: 120, t: day('2027-02-09') }, '2-0': { v: 110, t: T }, '2-1': { v: null, t: T } }, low: [] } };
  let v = Rule.visit(p, st, T);
  eq([v.from, v.start, v.now], ['2027-01-20', [22, 8, 10, 9], [24, 8, 10, 10]], 'from the last plan the doctor wrote');
  eq([v.a, v.b], [{ s: '2027-01-20', avg: 200, pct: 25, n: 28 }, { s: '2027-01-31', avg: 140, pct: 70, n: 20 }], 'first and latest full week, a high on an unusual day is not in target');
  eq(v.lows, { n: 3, very: 1, blank: 1, min: 52, last: '2027-02-01' }, 'lows of this period only'); eq([v.got, v.want, v.last], [64, 28 + 13 + 28 + 9, '2027-02-10'], 'readings kept against planned, today counted only as far as it went');
  v = Rule.visit(p, { ...st, pv: 6 }, T); eq([v.now, v.last], [[24, 8, 10, 9], '2027-02-06'], 'a new plan the patient has not opened: the doses of the plan');
  v = Rule.visit(p, null, T); eq([v.got, v.want, v.a, v.b, v.lows.n, v.now], [0, 0, null, null, 0, [24, 8, 10, 9]], 'never opened');
  v = Rule.visit({ ...p, base: undefined }, { ...st, hist: st.hist.slice(2), wk: null }, T); eq([v.from, v.start, v.a.avg], ['2027-01-20', [22, 8, 10, 9], 200], 'a patient from before this version starts at the first record');
  v = Rule.visit(p, { ...st, hist: [], lows: [], wk: { s: '2027-02-09', r: { '0-0': { v: 180, t: T, x: 'food' } }, low: [] } }, T); eq([v.a, v.b, v.want], [null, { s: '2027-02-09', avg: 180, pct: 0, n: 1 }, 4], 'a few readings: one line');
  console.log(n - f, 'of', n, 'passed, with the visit summary');
}
