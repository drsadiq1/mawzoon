// 60,000 random weeks: whatever the readings are, the decision must stay inside its own limits. Run: node fuzz.js
const C=require('../src/core.js'),{R,Rule,State,dayOf,dayNo,DAY}=C;
let seed=7; const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296};
const ri=(a,b)=>a+Math.floor(rnd()*(b-a+1));
const bad={}; const flag=(k,d)=>{bad[k]=bad[k]||[];if(bad[k].length<3)bad[k].push(d)};
for(let n=0;n<60000;n++){
  const mode=rnd()<.5?'corr':'basic';
  const start=[0,1,2,3].map(i=>rnd()<.08?0:ri(1,70));
  if(!start.some(Boolean))continue;
  const plan={pv:1,mode,start,lv:rnd()<.5?Rule.level(start):[0,.5,1,1.5,2,3][ri(0,5)],max:ri(1,3),kg:rnd()<.5?ri(30,140):0,cap:rnd()<.2?ri(10,150):0};
  const st=State.fresh(plan);
  st.dose=start.map((d,i)=>d?Math.max(0,d+ri(-4,8)):0);
  st.rebased=rnd()<.5; st.wk={s:'2026-03-01',r:{},low:[]};
  const nd=ri(0,7);
  for(let d=0;d<nd;d++)for(let c=0;c<4;c++){
    if(rnd()<.12)continue;
    const v=rnd()<.06?null:ri(35,520);
    const o={v,t:1e12+d*DAY};
    if(v===null)o.lo=rnd()<.5;
    if(rnd()<.15)o.x=R.tags[ri(0,3)];
    if(mode==='corr'&&rnd()<.8){const u=rnd()<.4?ri(0,6):0;o.d=Math.max(0,st.dose[(c+1)%4]+u-(rnd()<.1?ri(1,3):0));if(u)o.u=u;}
    st.wk.r[`${d}-${c}`]=o;
    if(v!==null&&v<R.low&&rnd()<.7)st.wk.low.push({t:1e12+d*DAY,c,v});
  }
  if(rnd()<.3)st.lows.push({t:Date.now()-ri(0,40)*DAY,c:ri(0,3),v:ri(35,69)});
  for(let h=ri(0,4);h>0;h--)st.hist.push({k:['ok','up','hold','near','few','keep','doc'][ri(0,6)],e:'2026-02-'+String(ri(10,28)),ch:[{i:ri(0,3),from:1,to:2}],hi:[0,0,0,0],all:ri(0,28),ok:ri(0,20),sum:ri(0,4000)});
  let x; try{x=Rule.decide(plan,st)}catch(e){flag('decide throws '+e.message,{plan,dose:st.dose});continue}
  const tdd=st.dose.reduce((a,b)=>a+b,0),cap=Rule.capTDD(plan);
  if(x.k==='up'){
    const lowInWeek=st.wk.low.length||Object.values(st.wk.r).some(y=>y.v!=null&&y.v<R.low);
    if(lowInWeek)flag('raise despite a low this week',{ch:x.ch});
    const add=x.ch.reduce((a,c)=>a+c.to-c.from,0);
    if(tdd+add>cap)flag('raise crosses the daily ceiling',{tdd,add,cap,kg:plan.kg,c:plan.cap});
    x.ch.forEach(c=>{
      if(!plan.start[c.i])flag('raises a dose the doctor did not write',{c});
      if(c.to<=c.from)flag('a raise that is not a raise',{c});
      if(c.to>Rule.ladder(c.i,plan.start[c.i]).at(-1))flag('above the ladder top',{c,top:Rule.ladder(c.i,plan.start[c.i]).at(-1)});
    });
    if(x.ch.length>Math.min(R.maxChanges,plan.max))flag('too many changes',{n:x.ch.length,max:plan.max});
  }
  // lows
  for(const cause of ['known','no','corr']){
    let q; try{q=Rule.low(plan,st,ri(0,3),rnd()<.1?null:ri(35,69),cause,1e12,rnd()<.2)}catch(e){flag('low throws '+e.message,{});continue}
    (q.ch||[]).forEach(c=>{
      if(c.to<0)flag('a dose below zero',{c});
      if(c.i===0&&c.to===0&&plan.start[0])flag('bedtime insulin lowered to zero',{c,start:plan.start[0],dose:st.dose[0]});
      if(c.to>c.from)flag('a low raised a dose',{c});
      if(plan.start[c.i]&&c.to<Math.min(Rule.floor(c.i,plan.start[c.i]),st.dose[c.i]))flag('below the floor of half the doctor dose',{i:c.i,start:plan.start[c.i],was:st.dose[c.i],to:c.to});
    });
  }
  // dose now
  for(let c=0;c<4;c++){
    let o; try{o=Rule.now(plan,st,c,ri(35,520),rnd()<.3,1e12,rnd()<.2?'sport':undefined)}catch(e){flag('now throws '+e.message,{});continue}
    if(o){const tot=o.fix+o.u-(o.cut||0);
      if(tot<0)flag('a negative dose',{o});
      if(o.u&&o.cut)flag('both added and cut',{o});
      if(o.cut>o.fix)flag('cut bigger than the dose',{o});}
  }
  try{Rule.progress(plan,st);Rule.stats(plan,st.wk);if(mode==='corr')Rule.rises(plan,st.wk,st.dose)}catch(e){flag('helper throws '+e.message,{})}
}
console.log(Object.keys(bad).length?JSON.stringify(bad,null,1):'no invariant broken');
