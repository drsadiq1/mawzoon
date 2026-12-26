// made-up patients whose real needs are known, so the tool's finding can be checked. Glucose is simpler here than in life.
const {R,Rule,State}=require('../src/core.js');let seed=7;const rnd=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296},G=()=>Math.sqrt(-2*Math.log(rnd()+1e-9))*Math.cos(6.283*rnd());
function run(kind,o){const N=o.N||1500;let first=0,firstN=0,wrong=0,seen=0,lowB=0,lowA=0,gB=0,gA=0,cB=0,cA=0,over=0,dec={};
 for(let p=0;p<N;p++){const need=[16+rnd()*24,6+rnd()*10,7+rnd()*11,7+rnd()*11].map(Math.round),miss=[0,0,0,0];const i=Math.floor(rnd()*4);
  if(kind==='one')miss[i]=.35;else if(kind==='two'){miss[i]=.3;miss[(i+1+Math.floor(rnd()*3))%4]=.3}else if(kind==='all')miss.fill(.22);
  const start=need.map((n,q)=>Math.max(2,Math.round(n*(1-miss[q])))),tdd=need.reduce((a,b)=>a+b),S=1800/tdd*(1+o.sens*G()),plan={pv:1,mode:'corr',start,lv:Rule.level(start),max:3};if(!plan.lv)continue;let st=State.fresh(plan),g=170,done=false;const dawn=o.dawn*rnd();
  for(let w=0;w<10;w++){st.wk={s:'2026-01-01',r:{},low:[]};let low=0,sum=0,cu=0;for(let d=0;d<7&&!low;d++)for(let c=0;c<4;c++){const v=Math.round(Math.max(40,Math.min(500,g+8*G()))),i=(c+1)%4,lt=Object.entries(st.wk.r).some(([k,x])=>+k[0]===d&&x.v<70);const x=Rule.now(plan,{...st,lastDose:0},c,v,lt,0);const skip=rnd()<o.miss;let u=x?x.u:0;const dose=skip?0:st.dose[i];if(skip)u=0;
     st.wk.r[`${d}-${c}`]={v,t:1,d:dose+u,...(u?{u}:{})};sum+=v;cu+=u;if(v<70){low=1;st.wk.low.push({t:1,c,v});g=120;const q=Rule.low(plan,{...st,hist:[]},c,v,'no',1e12);(q.ch||[]).forEach(z=>{st.dose[z.i]=z.to});break}
     const h=R.hours[i]/24*(need[0]-(o._b=c===3&&skip?0:st.dose[0]));g+=S*(i?need[i]-dose-u+h:h)+(c===3?dawn:-dawn/3)+o.noise*G()-(g-125)*o.pull;if(g>250)g-=(g-250)*.4}
    const all=Object.keys(st.wk.r).length;if(w===0){gB+=sum/all;cB+=cu/7;lowB+=low}if(w===9){gA+=sum/all;cA+=cu/7;lowA+=low}
    if(low)continue;if(o.old)for(const y of Object.values(st.wk.r)){delete y.d}const x=Rule.decide(plan,st);if(w===0)dec[x.k]=(dec[x.k]||0)+1;if(x.k==='up'){if(!done&&kind==='one'){done=true;firstN++;const b=[...x.ch].sort((a,b)=>(b.w??1)-(a.w??1))[0];if(b.i===i)first++}
      if(w===0)x.ch.forEach(q=>{seen+=q.to-q.from;if(!miss[q.i])wrong+=q.to-q.from});x.ch.forEach(q=>{st.dose[q.i]=q.to})}}
  if(st.dose.some((q,z)=>q>need[z]*1.2+1))over++}
 const f=(x,n=N)=>(x/n).toFixed(1);console.log(kind,o.old?'OLD RULE':'',JSON.stringify({noise:o.noise,dawn:o.dawn,miss:o.miss}),'| main dose found',firstN?Math.round(100*first/firstN)+'%':'-','| week 1 units put on a dose that was right',seen?Math.round(100*wrong/seen)+'%':'-','| mean',f(gB),'->',f(gA),'| corr/day',f(cB),'->',f(cA),'| weeks with low',f(100*lowB)+'%','->',f(100*lowA)+'%','| ended >20% over need',f(100*over)+'%',JSON.stringify(dec))}
const A={sens:.2,noise:20,dawn:0,miss:0,pull:.3},B={...A,noise:32,dawn:20,miss:.05};for(const k of['one','two','all','none']){run(k,A);run(k,B);run(k,{...B,old:1})}
