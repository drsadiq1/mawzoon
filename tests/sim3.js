// Why are patients told to contact the clinic, and would a narrower block get doses up faster without more lows?
const C=require('../src/core.js'),{R,Rule,State,dayOf}=C;let seed=11;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296},G=()=>Math.sqrt(-2*Math.log(rnd()+1e-9))*Math.cos(6.283*rnd());
// variant B: one mild low (54-70) with a clear cause blocks only the dose responsible, not the whole week
function decideB(plan,st,soft){const l=st.wk.low||[];if(soft&&l.length===1&&l[0].v>=R.veryLow){const keep=st.wk.low;st.wk.low=[];const x=Rule.decide(plan,st);st.wk.low=keep;if(x.k==='up'){const i=(l[0].c+1)%4,ch=x.ch.filter(q=>q.i!==i&&q.i!==0);return ch.length?{...x,ch}:{k:'hold'}}return x.k==='up'?x:{k:'hold'}}return Rule.decide(plan,st)}
function one(o){const need=[16+rnd()*26,6+rnd()*10,7+rnd()*11,7+rnd()*11].map(Math.round),tdd=need.reduce((a,b)=>a+b),start=need.map(n=>Math.max(2,Math.round(n*(1-.25*rnd())))),S0=1800/tdd,plan={pv:1,mode:'corr',start,lv:Rule.level(start),max:3};if(!plan.lv)return null;
 let st=State.fresh(plan),g=150+60*rnd(),w70=0,w54=0,call={},first=null,last=0,lastN=0,blocked=0;
 for(let wk=0;wk<o.weeks;wk++){st.wk={s:dayOf(Date.now()),r:{},low:[]};let low=false;const S=S0*(1+o.sens*G());
  for(let d=0;d<7;d++)for(let c=0;c<4;c++){const v=Math.round(Math.max(35,Math.min(600,g+o.noise*G()))),i=(c+1)%4,lt=(st.wk.low||[]).some(x=>x.d===d);const x=Rule.now(plan,{...st,lastDose:0},c,v,lt,0);let u=x?x.u:0;const skip=rnd()<o.miss,dose=skip?0:st.dose[i];if(skip)u=0;
   st.wk.r[`${d}-${c}`]={v,t:1,d:dose+u,...(u?{u}:{})};if(wk>=o.weeks-2){last+=v;lastN++}
   if(v<R.low){w70++;if(v<R.veryLow)w54++;low=true;const q=Rule.low(plan,st,c,v,rnd()<.5?'known':'no',Date.now());(q.ch||[]).forEach(z=>{st.dose[z.i]=z.to});if(q.call)call[q.call]=1;st.lows.push({t:Date.now(),c,v});st.wk.low.push({t:Date.now(),c,v,d});g=130;if(!o.soft)d=9;break}
   const miss=(i?need[i]-dose-u:0)+R.hours[i]/24*(need[0]-(c===3&&skip?0:st.dose[0]));g+=S*miss+o.noise*G()-(g-120)*.25;if(g>260)g-=(g-260)*.5}
  {const V=Object.values(st.wk.r).map(x=>x.v).sort((a,b)=>a-b);if(first==null&&V.length>20&&V[V.length>>1]<=R.hi.corr[0])first=wk+1}
  if(low&&!o.soft){blocked++;continue}
  const x=o.soft?decideB(plan,st,true):Rule.decide(plan,st);if(x.k==='call'||x.k==='hold')blocked++;if(x.k==='call')call[x.why]=1;
  if(x.k==='up'){x.ch.forEach(q=>{st.dose[q.i]=q.to});st.hist.push({k:'up',e:dayOf(Date.now()),ch:x.ch,hi:x.s.hi,all:0})}else st.hist.push({k:x.k,e:dayOf(Date.now()),all:0})}
 return{w70,w54,call,first,avg:lastN?last/lastN:0,blocked}}
function run(n,o){const N=1500;let A={w70:0,w54:0,first:0,fn:0,avg:0,b:0,k:0},W={};for(let p=0;p<N;p++){const r=one({weeks:8,noise:22,sens:.15,miss:.03,...o});if(!r)continue;A.k++;A.w70+=r.w70;A.w54+=r.w54;A.avg+=r.avg;A.b+=r.blocked;if(r.first){A.first+=r.first;A.fn++}for(const k in r.call)W[k]=(W[k]||0)+1}
 const k=A.k;console.log(n.padEnd(22),'| lows',(A.w70/k).toFixed(2),'| <54',(A.w54/k).toFixed(2),'| mean last 2wk',Math.round(A.avg/k),'| median in range by wk',A.fn?(A.first/A.fn).toFixed(1):'-',`(${Math.round(100*A.fn/k)}%)`,'| weeks with no raise',Math.round(100*A.b/(8*k))+'%','| call:',Object.entries(W).map(([a,b])=>`${a} ${Math.round(100*b/k)}%`).join(' '))}
run('now',{});run('narrower block',{soft:1});
run('now, noisy',{noise:34,sens:.28});run('narrower block, noisy',{soft:1,noise:34,sens:.28});
