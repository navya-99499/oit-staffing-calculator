/* Chat-only scenario engine: no Phone code or inputs modified. */
(function(root){'use strict';
const D=root.CHAT_COLAB_DATA, HH=root.CHAT_HISTORICAL_HOURLY;
if(!D||!HH)throw Error('Chat data files missing');
const N=x=>Number(x)||0, key=x=>String(x).slice(0,10);
const byDate=new Map(), historical=new Map(D.historical.daily_backtest.map(r=>[r.Date,r]));
const histScenario=new Map(D.historical.student_25pct_daily.map(r=>[r.Date,r]));
const future=new Map(D.forecast_2027.daily.map(r=>[r.Date,r]));
const weeklyRef=D.forecast_2027.weekly;
const historicSem=new Map(D.historical.semester_comparison.map(r=>[r.Semester,r]));
const historicAssumptions=new Map(D.historical.model_assumptions.map(r=>[r.Semester,r]));
const hourly=[...HH.map(r=>({...r,period:'historical'})),...D.forecast_2027.hourly.map(r=>({...r,period:'forecast'}))];
for(const r of hourly){let date=key(r.Date);if(!byDate.has(date))byDate.set(date,[]);byDate.get(date).push(r)}
const dates=[...new Set([...historical.keys(),...future.keys()])].sort();
const semesters=[...new Set([...D.historical.semester_comparison.map(r=>r.Semester),...D.forecast_2027.summary.map(r=>r.Semester)])];
const cache=new Map();
function integer(arrivals,aht,servers,patience){
 if(arrivals<=0)return {asa:0,ab:0};if(servers<=0)return {asa:NaN,ab:1};
 const mu=60/aht,theta=60/patience;let w=[1],sum=1;
 for(let n=1;n<20000;n++){
  const dep=Math.min(n,servers)*mu+Math.max(0,n-servers)*theta;
  const next=w[w.length-1]*arrivals/dep;w.push(next);sum+=next;
  if(sum>1e100){w=w.map(x=>x/1e100);sum/=1e100}
  if(n>servers+20&&next<sum*1e-13)break;
 }
 let prevA=1,prevW=0,ans=0,wait=0;
 for(let n=0;n<w.length;n++){
  let pa=1,wc=0;
  if(n>=servers){const k=n-servers,rate=servers*mu+(k+1)*theta,num=servers*mu+k*theta;
   pa=num/rate*prevA;wc=pa/rate+num/rate*prevW;prevA=pa;prevW=wc;
  }
  const p=w[n]/sum;ans+=p*pa;wait+=p*wc;
 }
 return {asa:ans>0?3600*wait/ans:NaN,ab:Math.max(0,Math.min(1,1-ans))};
}
function evaluate(arrivals,aht,agents,patience){
 if(arrivals<=0)return {asa:0,ab:0,answered:0};if(agents<=0)return {asa:NaN,ab:1,answered:0};
 const lo=Math.floor(agents),fr=agents-lo;let answered=0,wait=0,abandoned=0;
 for(const [c,weight] of [[lo,1-fr],[lo+1,fr]]){
  if(weight<=1e-12)continue;
  const m=integer(arrivals,aht,c,patience),ans=arrivals*weight*(1-m.ab);
  answered+=ans;abandoned+=arrivals*weight*m.ab;if(ans>0&&Number.isFinite(m.asa))wait+=ans*m.asa;
 }
 return {asa:answered>0?wait/answered:NaN,ab:abandoned/arrivals,answered};
}
const defaults={aht:15,effectiveness:.7,patience:60,asaTarget:30,abandonTarget:5,step:.25,hoursPerStudent:15,arrivalMultiplier:1,staffMultiplier:1,custom:false};
let cfg={...defaults};
function settings(){return {...cfg}}
function setSettings(patch){cfg={...cfg,...patch};cache.clear()}
function settingsKey(){return [cfg.aht,cfg.effectiveness,cfg.patience,cfg.asaTarget,cfg.abandonTarget,cfg.step,cfg.hoursPerStudent,cfg.arrivalMultiplier,cfg.staffMultiplier,cfg.custom].join('|')}
const close=(a,b)=>Math.abs(Number(a)-Number(b))<=1e-9;
// Capacity inputs determine baseline; service targets determine optimized staffing.
// Changing ONLY the ASA or abandonment target must not change baseline ASA.
function capacityReference(){return close(cfg.aht,15)&&close(cfg.effectiveness,.7)&&close(cfg.patience,60)&&close(cfg.arrivalMultiplier,1)&&close(cfg.staffMultiplier,1)}
function optimizationReference(){return capacityReference()&&close(cfg.asaTarget,30)&&close(cfg.abandonTarget,5)&&close(cfg.step,.25)}
function original(r){return capacityReference()}
function params(r){
 const h=r.period==='historical',baseAht=h?N(r['AHT Minutes']):15;
 return {aht:h&&capacityReference()?baseAht:cfg.aht,effectiveness:h&&capacityReference()?N(r['Effective Staffing %'])/100:cfg.effectiveness,patience:h&&capacityReference()?N(r['Patience (min)']):cfg.patience};
}
function base(r){
 const p=params(r),arrivals=N(r['Forecast Arrivals'])*cfg.arrivalMultiplier,scheduled=N(r['Baseline Scheduled Agents'])*cfg.staffMultiplier;
 const m=evaluate(arrivals,p.aht,scheduled*p.effectiveness,p.patience);
 return {r,arrivals,scheduled,...p,asa:m.asa,ab:m.ab,answered:m.answered};
}
function feasible(m){return (m.answered===0 && m.ab===0) || (Number.isFinite(m.asa)&&m.asa<=cfg.asaTarget+1e-9&&m.ab*100<=cfg.abandonTarget+1e-9)}
function optimize(b){
 if(b.arrivals<=0)return {...b,extra:0,opt:{asa:0,ab:0,answered:0},met:true};
 const first={asa:b.asa,ab:b.ab,answered:b.answered};if(feasible(first))return {...b,extra:0,opt:first,met:true};
 const step=cfg.step;let last=first;
 for(let i=1;i<=Math.ceil(150/step);i++){
  const extra=i*step;
  last=evaluate(b.arrivals,b.aht,(b.scheduled+extra)*b.effectiveness,b.patience);
  if(feasible(last))return {...b,extra,opt:last,met:true};
 }
 return {...b,extra:null,opt:last,met:false};
}
function row(r,doOptimize=false){
 const cacheKey=settingsKey()+'|'+r.period+'|'+r.Date+'|'+r.Hour+'|'+doOptimize;
 if(cache.has(cacheKey))return cache.get(cacheKey);
 let b=base(r);
 // Exact saved Colab hourly outputs take precedence at reference capacity inputs.
 if(r.period==='forecast'&&capacityReference()){
  b.asa=r['Baseline ASA'];b.ab=N(r['Baseline Abandonment']);
  b.answered=N(r['Baseline Predicted Answered']);
 }
 let z=doOptimize?optimize(b):b;
 if(doOptimize&&r.period==='forecast'&&optimizationReference()){
  z={...b,extra:N(r['Extra Students']),opt:{asa:r['Optimized ASA'],ab:N(r['Optimized Abandonment']),answered:N(r['Optimized Predicted Answered'])},met:!!r['Target Met']};
 }
 cache.set(cacheKey,z);return z;
}
function aggregate(items,mode){
 const offered=items.reduce((s,x)=>s+x.arrivals,0);
 const answer=items.reduce((s,x)=>s+(mode==='opt'?x.opt.answered:x.answered),0);
 const weighted=items.reduce((s,x)=>{let m=mode==='opt'?x.opt:x;return s+(Number.isFinite(m.asa)?m.asa*m.answered:0)},0);
 const abandoned=items.reduce((s,x)=>s+x.arrivals*(mode==='opt'?x.opt.ab:x.ab),0);
 return {arrivals:offered,asa:answer>0?weighted/answer:NaN,ab:offered>0?100*abandoned/offered:0,answered:answer};
}
function getDay(date,doOptimize=true){
 date=key(date);const hrs=byDate.get(date);if(!hrs)return null;
 const items=hrs.map(r=>row(r,doOptimize));const historicalDay=historical.get(date),futureDay=future.get(date);
 const baseline=aggregate(items),optimized=doOptimize?aggregate(items,'opt'):null;
 const studentShare=N(histScenario.get(date)?.['Student Share']);
 const scenario=historicalDay?aggregate(items.map(x=>{const m=evaluate(x.arrivals,x.aht,x.scheduled*(1+.25*studentShare)*x.effectiveness,x.patience);return {...x,asa:m.asa,ab:m.ab,answered:m.answered}})):null;
 const exact=original(hrs[0]),optExact=optimizationReference();
 if(exact){
  if(historicalDay){baseline.asa=N(historicalDay['Predicted ASA']);baseline.ab=N(historicalDay['Predicted Abandonment %']);if(histScenario.has(date))scenario.asa=N(histScenario.get(date)['+25% Student ASA (sec)']);}
  if(futureDay){baseline.asa=futureDay['Baseline ASA Answered Weighted'];baseline.ab=N(futureDay['Baseline Abandonment %']);if(optimized&&optExact){optimized.asa=futureDay['Optimized ASA Answered Weighted'];optimized.ab=N(futureDay['Optimized Abandonment %']);}}
 }
 return {date,semester:hrs[0].Semester,period:hrs[0].period,actual:historicalDay?N(historicalDay['Actual ASA']):null,baseline,optimized,scenario,studentShare,items,exact,reference:futureDay};
}
function getForecast25Day(date){
 const z=getDay(date,true);
 if(!z || z.period!=='forecast')return null;
 const scenario=aggregate(z.items.map(x=>{
  const m=evaluate(x.arrivals,x.aht,x.scheduled*1.25*x.effectiveness,x.patience);
  return {...x,asa:m.asa,ab:m.ab,answered:m.answered};
 }));
 const improvement=Number.isFinite(z.baseline.asa)&&Number.isFinite(scenario.asa)?z.baseline.asa-scenario.asa:null;
 const improvementPct=improvement!==null&&z.baseline.asa>0?100*improvement/z.baseline.asa:null;
 const extra=z.items.reduce((a,x)=>a+(x.extra||0),0);
 const met=z.items.every(x=>x.met!==false);
 return {date,semester:z.semester,arrivals:z.baseline.arrivals,
  baseline:z.baseline.asa,plus25:scenario.asa,improvement,improvementPct,
  asaTarget:cfg.asaTarget,extra,optimized:z.optimized?.asa,
  targetMet:met?'Yes':'No',plus25Abandon:scenario.ab};
}
function getWeek(semester,week){
 const ref=weeklyRef.find(x=>x.Semester===semester&&N(x.Week)===N(week));
 if(!ref)return null;
 const hrs=hourly.filter(r=>r.period==='forecast'&&r.Semester===semester&&N(r.Week)===N(week));
 const items=hrs.map(r=>row(r,true));const dates=[...new Set(hrs.map(r=>r.Date))].sort();
 const total=items.reduce((s,x)=>s+(x.extra||0),0),peak=Math.max(0,...items.map(x=>x.extra||0));
 const exact=optimizationReference();
 const finalTotal=exact?N(ref['Additional_Student_Hours']):total;
 const finalPeak=exact?N(ref['Peak_Concurrent_Students']):peak;
 const headcount=exact&&close(cfg.hoursPerStudent,15)?N(ref['Estimated_Headcount']):Math.max(Math.ceil(finalTotal/cfg.hoursPerStudent),Math.ceil(finalPeak));
 return {semester,week,dates,items,total:finalTotal,peak:finalPeak,headcount,baseline:aggregate(items),optimized:aggregate(items,'opt'),exact,ref};
}
function getSemester(semester){
 const hs=hourly.filter(r=>r.Semester===semester);if(!hs.length)return null;
 const forecast=hs[0].period==='forecast';const items=hs.map(r=>row(r,forecast));
 const b=aggregate(items),o=forecast?aggregate(items,'opt'):null;
 const originalSemester=forecast?D.forecast_2027.summary.find(r=>r.Semester===semester):historicSem.get(semester);
 const exact=original(hs[0]);
 if(exact&&originalSemester){b.asa=forecast?originalSemester['Baseline ASA Answered Weighted']:originalSemester['Predicted ASA'];if(forecast){b.ab=originalSemester['Baseline Abandonment %'];if(optimizationReference()){o.asa=originalSemester['Optimized ASA Answered Weighted'];o.ab=originalSemester['Optimized Abandonment %'];}}}
 const extra=forecast?(optimizationReference()?N(originalSemester['Total_Additional_Student_Hours']):items.reduce((s,x)=>s+(x.extra||0),0)):null;
 const peak=forecast?(optimizationReference()?N(originalSemester['Peak_Concurrent_Students']):Math.max(0,...items.map(x=>x.extra||0))):null;
 const weekHeadcount=forecast?(optimizationReference()&&close(cfg.hoursPerStudent,15)?N(originalSemester['Estimated_Additional_Headcount']):Math.max(...[1,2,3,4,5].map(w=>{const z=getWeek(semester,w);return z?z.headcount:0}))):null;
 return {semester,forecast,baseline:b,optimized:o,actual:forecast?null:originalSemester['Actual ASA'],extra,peak,headcount:weekHeadcount,exact,reference:originalSemester};
}
root.ChatDynamic={dates,semesters,historical,weeklyRef,byDate,defaults,settings,setSettings,evaluate,base,row,getDay,getForecast25Day,getWeek,getSemester,original,capacityReference,optimizationReference};
})(window);
