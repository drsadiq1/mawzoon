// Hard patient types. Glucose model: each stretch of the day moves by (what the dose misses) x sensitivity, plus noise.
// It shares the tool's own assumptions, so it tests the arithmetic and the guards, not biology.
const {R,Rule,State,dayOf,DAY}=require('../src/core.js');let seed=11;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296},G=()=>Math.sqrt(-2*Math.log(rnd()+1e-9))*Math.cos(6.283*rnd());
function one(o){
 const need=[16+rnd()*26,6+rnd()*10,7+rnd()*11,7+rnd()*11].map(Math.round),tdd=need.reduce((a,b)=>a+b);
 let start=o.near?[...need]:need.map(n=>Math.max(2,Math.round(n*(1-(o.high?.3+.15*rnd():.25*rnd())))));                      // most start a bit under what they need
 if(o.ghost)start=need.map(n=>Math.round(n*(1.5+rnd()*.6)));                          // written doses high, patient was taking far less
 const S0=1800/tdd,plan={pv:1,mode:'corr',start,lv:Rule.level(start),max:3,kg:o.cap?Math.round(tdd/0.8):0};if(!plan.lv)return null;
 let st=State.fresh(plan);if(!o.real)st.rebased=true;let g=o.ghost?230:o.high?240+30*rnd():o.near?105+25*rnd():150+60*rnd(),w70=0,w54=0,hi=0,n=0,wk=0,call=0,first=null,sum=0,last=0,lastN=0;
 for(wk=0;wk<o.weeks;wk++){
  st.wk={s:dayOf(Date.now()),r:{},low:[]};let low=false;const S=S0*(1+o.sens*G()),sick=o.sick&&rnd()<o.sick?.5:0,sport=o.sport||0;
  for(let d=0;d<7&&!low;d++){const ex=sport&&rnd()<sport?1:0;
   for(let c=0;c<4;c++){
    const v=Math.round(Math.max(35,Math.min(600,g+o.noise*G()))),i=(c+1)%4,lt=Object.entries(st.wk.r).some(([k,x])=>+k[0]===d&&x.v<R.low);
    const x=Rule.now(plan,{...st,lastDose:0},c,v,lt,0);let u=x?x.u:0;const skip=rnd()<o.miss,hid=rnd()<(o.hideDose||0);const dose=skip?0:Math.round(st.dose[i]*(st.rebased?1:(o.take||1)));if(skip)u=0;const cut=skip?0:Math.min(dose,(x&&x.cut)||0);
    st.wk.r[`${d}-${c}`]={v,t:1,...(o.tagDays&&(ex||sick)?{x:ex?'sport':'ill'}:{}),...(hid?{}:{d:dose+u-cut,...(cut?{n:cut}:{})}),...(u?{u}:{})};n++;if(v>R.hi.corr[Math.min(c,3)])hi++;
    if(v<R.low){low=true;w70++;if(v<R.veryLow)w54++;const q=Rule.low(plan,st,c,v,'no',Date.now());(q.ch||[]).forEach(z=>{st.dose[z.i]=z.to});if(q.call)call++;st.lows.push({t:Date.now(),c,v});g=130;break}
    sum+=v;if(wk>=o.weeks-2){last+=v;lastN++}
    const miss=(i?need[i]-dose-u+cut:0)+R.hours[i]/24*(need[0]-(c===3&&skip?0:st.dose[0]));
    g+=S*(miss*(1+sick)-ex*(i===3?0:3))+o.noise*G()-(g-120)*.25;if(g>260)g-=(g-260)*.5}}
  {const V=Object.values(st.wk.r).map(x=>x.v).sort((a,b)=>a-b);if(first==null&&!low&&V.length>20&&V[V.length>>1]<=R.hi.corr[0])first=wk+1}
  if(low)continue;if(o.off){st.hist.push({k:"ok",e:dayOf(Date.now()),all:0});continue}const x=Rule.decide(plan,st);if(x.k==='call')call++;
  if(x.k==='real'){x.dose.forEach((q,z)=>{st.dose[z]=q});st.rebased=true;st.hist.push({k:'real',e:dayOf(Date.now()),ch:[],all:0})}
  else if(x.k==='up'){x.ch.forEach(q=>{st.dose[q.i]=q.to});st.hist.push({k:'up',e:dayOf(Date.now()),ch:x.ch,hi:x.s.hi,all:n,ok:0,sum:0})}else st.hist.push({k:x.k,e:dayOf(Date.now()),hi:x.s.hi,all:0})}
 return{w70,w54,hi:hi/n,first,call,over:st.dose.some((q,z)=>q>need[z]*1.25+1),avg:lastN?last/lastN:0}}

function run(name,o){const N=o.N||900;let A={w70:0,w54:0,hi:0,first:0,fn:0,call:0,over:0,k:0,avg:0};
 for(let p=0;p<N;p++){const r=one({weeks:8,noise:22,sens:.15,miss:.03,...o});if(!r)continue;A.k++;A.w70+=r.w70;A.w54+=r.w54;A.hi+=r.hi;A.avg+=r.avg;A.call+=r.call?1:0;A.over+=r.over?1:0;if(r.first){A.first+=r.first;A.fn++}}
 const k=A.k;console.log(name.padEnd(30),'| lows',(A.w70/k).toFixed(2),'| <54',(A.w54/k).toFixed(2),'| mean last 2 wk',String(Math.round(A.avg/k)).padStart(3),'| high',Math.round(100*A.hi/k)+'%','| at target by wk',A.fn?(A.first/A.fn).toFixed(1):'-',`(${Math.round(100*A.fn/k)}%)`,'| over',Math.round(100*A.over/k)+'%')}
const TYPES={'near target already':{near:1},'typical':{},'carbs vary a lot':{noise:38,sens:.3},'exercise 2 days/wk':{sport:.28},'starts at 250, no lows':{high:1},'injects 60% of written':{take:.6}};
const ARMS={'the rules before today':{old:1,nb:1},'Mawzoon as it stands':{cap:1,real:1,tagDays:1},'  without the step down':{cap:1,real:1,tagDays:1,nb:1},'  transfer 0.30 after a low':{cap:1,real:1,tagDays:1,ml:.3}};
for(const [t,to] of Object.entries(TYPES)){console.log('\n== '+t);
 for(const [a,ao] of Object.entries(ARMS)){seed=11;const ml=R.moveLow,bk=R.back;if(ao.old)R.moveLow=R.move;if(ao.ml)R.moveLow=ao.ml;if(ao.nb)R.back=0;run(a,{...to,...ao});R.moveLow=ml;R.back=bk}}
