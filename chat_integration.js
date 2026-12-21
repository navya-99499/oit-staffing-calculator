/* Chat-only interactive UI. Original Phone source and calculations unchanged. */
(function(){'use strict';
const M=window.ChatDynamic, D=window.CHAT_COLAB_DATA;
const tabs=['date','calculator','day','week','wait','plan'];
let active=false,phoneSaved={},chatSettings={sModel:'A',sAht:'15',sTarget:'5',sT:'30',sPat:'60',sConc:'1',sShr:'30',sOcc:'100'};
let state={date:'2027-08-09',span:7,day:null,week:null,arrivals:17,agents:3,chosenHour:10,hoursPerStudent:15,arrivalsMultiplier:1,staffMultiplier:1,custom:false};
const $=id=>document.getElementById(id), n=x=>Number(x)||0, f=(v,p=2)=>v===null||v===undefined||!Number.isFinite(Number(v))?'—':Number(v).toLocaleString(undefined,{maximumFractionDigits:p}), e=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tile=(k,v)=>'<div class="tile"><span class="k">'+e(k)+'</span><span class="v">'+e(v)+'</span></div>';
const tiles=a=>'<div class="tiles">'+a.map(([k,v])=>tile(k,v)).join('')+'</div>';
const table=(rows,cols)=>'<div class="tablewrap"><table><thead><tr>'+cols.map(c=>'<th>'+e(c[0])+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr>'+cols.map(([title,key,precision])=>'<td>'+(precision==='text'?e(r[key]??'—'):f(r[key],precision??2))+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
const addDays=(s,d)=>{let t=new Date(s+'T12:00:00');t.setDate(t.getDate()+d);return t.toISOString().slice(0,10)};
const dateList=(start,span)=>Array.from({length:span},(_,i)=>addDays(start,i));
const note=s=>'<p class="note">'+s+'</p>';
const inp=(id,label,value,step='1')=>'<div class="f"><label for="'+id+'">'+e(label)+'</label><input id="'+id+'" type="number" min="0" step="'+step+'" value="'+e(value)+'"></div>';
const isChat=()=>$('sChannel')?.value==='chat';
const config=()=>M.settings();
const isReferenceSettings=()=>M.capacityReference()&&M.optimizationReference();
function modeText(){return !M.capacityReference()||!M.optimizationReference()?'Custom what-if: global AHT, availability and patience applied to historical and 2027 data.':'Reference mode: 2027 uses fixed 15-minute AHT; historical periods retain observed daily AHT and semester-specific staffing effectiveness and patience.'}
function summaryRow(z){return {Date:z.date,Semester:z.semester,Arrivals:z.baseline.arrivals,Actual:z.actual,Baseline:z.baseline.asa,Improved:z.scenario?.asa,Optimized:z.optimized?.asa,Abandon:z.optimized?.ab,Extra:z.period==='forecast'?z.items.reduce((s,x)=>s+(x.extra||0),0):null}}
function dateView(){
 const ds=dateList(state.date,state.span),found=ds.map(d=>M.getDay(d,true)).filter(Boolean),hist=found.filter(z=>z.period==='historical'),fut=found.filter(z=>z.period==='forecast');
 let html='<div class="grid-f"><div class="f"><label>Start date</label><input type="date" id="chatDate" value="'+e(state.date)+'"></div><div class="f"><label>Days</label><select id="chatSpan">'+[[1,'One day'],[7,'One week'],[35,'35 days']].map(([v,k])=>'<option value="'+v+'" '+(state.span===v?'selected':'')+'>'+k+'</option>').join('')+'</select></div></div>';
 html+=note(modeText()+' Only dates with Chat records appear; no Phone values are substituted.');
 html+=tiles([['Dates with Chat data',found.length+' / '+ds.length],['Historical dates',hist.length],['2027 dates',fut.length]]);
 if(hist.length)html+='<h3>Historical Chat dates</h3>'+table(hist.map(summaryRow),[['Date','Date','text'],['Semester','Semester','text'],['Offered','Arrivals',1],['Actual ASA (s)','Actual'],['Predicted ASA (s)','Baseline'],['+25% student ASA (s)','Improved']]);
 if(fut.length)html+='<h3>2027 Message forecast dates</h3>'+table(fut.map(summaryRow),[['Date','Date','text'],['Semester','Semester','text'],['Forecast arrivals','Arrivals',1],['Baseline ASA (s)','Baseline'],['Optimized ASA (s)','Optimized'],['Optimized abandon (%)','Abandon'],['Extra student-hours','Extra']]);
 if(!found.length)html+=note('No historical or 2027 Chat records in this selected range. Select a date from the available peak windows.');
 return html;
}
function intervalView(wait){
 const a=state.arrivals,b=state.agents,c=config();
 const baseline=M.evaluate(a*c.arrivalMultiplier,c.aht,b*c.staffMultiplier*c.effectiveness,c.patience);
 let result={extra:null,opt:null};
 if(a===0||Number.isFinite(baseline.asa)&&baseline.asa<=c.asaTarget&&baseline.ab*100<=c.abandonTarget)result={extra:0,opt:baseline};
 else for(let k=1;k<=600;k++){
  const extra=k*c.step;
  const z=M.evaluate(a*c.arrivalMultiplier,c.aht,(b*c.staffMultiplier+extra)*c.effectiveness,c.patience);
  if(Number.isFinite(z.asa)&&z.asa<=c.asaTarget&&z.ab*100<=c.abandonTarget){result={extra,opt:z};break}
 }
 let html='<div class="grid-f">'+inp('chatArrivals','Arrivals per hour',a,.1)+inp('chatAgents','Scheduled agents',b,.25)+'</div>';
 html+=note('Erlang A · AHT '+f(c.aht)+' min · effective staffing '+f(c.effectiveness*100)+'% · patience '+f(c.patience)+' min · ASA ≤ '+f(c.asaTarget)+' sec · abandonment ≤ '+f(c.abandonTarget)+'%.');
 html+=tiles([['Extra scheduled students',f(result.extra)],['Baseline ASA',f(baseline.asa)+' s'],['Optimized ASA',f(result.opt?.asa)+' s'],['Optimized abandonment',f(result.opt?.ab*100)+'%']]);
 if(wait){
  let upper=Math.min(20,Math.max(8,Math.ceil(result.extra||0)));let levels=Array.from({length:upper+1},(_,i)=>i);
  if(result.extra!==null&&!levels.includes(result.extra))levels.push(result.extra);
  levels.sort((a,b)=>a-b);
  html+=table(levels.map(extra=>{const m=M.evaluate(a*c.arrivalMultiplier,c.aht,(b*c.staffMultiplier+extra)*c.effectiveness,c.patience);return {Extra:extra,ASA:m.asa,Abandon:m.ab*100,Meets:Number.isFinite(m.asa)&&m.asa<=c.asaTarget&&m.ab*100<=c.abandonTarget?'Yes':'No'}}),[['Additional students','Extra'],['ASA (s)','ASA'],['Abandonment (%)','Abandon'],['Targets met','Meets','text']]);
  html+=note('Whole-student increments are shown for readability. The exact quarter-student optimum is included when different.');
 }
 return html;
}
function hourlyTable(z){return table(z.items.map(x=>({Hour:x.r.Hour,Arrivals:x.arrivals,Staff:x.scheduled,Effective:x.scheduled*x.effectiveness,ASA:x.asa,Abandon:x.ab*100,Extra:x.extra,Optimized:x.opt?.asa,OptAb:x.opt?.ab*100})),[['Hour','Hour',0],['Arrivals','Arrivals',2],['Scheduled','Staff'],['Effective','Effective'],['Baseline ASA (s)','ASA'],['Baseline abandon (%)','Abandon'],['Extra students','Extra'],['Optimized ASA (s)','Optimized'],['Optimized abandon (%)','OptAb']]);}
function dayView(){
 const date=state.day||addDays(state.date,1),z=M.getDay(date,true);
 let html='<div class="f"><label>Next-day selection</label><input type="date" id="chatDayDate" value="'+e(date)+'"></div>';
 if(!z)return html+note('No Chat records for '+e(date)+'. Change the date to a historical or 2027 semester-opening window.');
 html+=note(z.period==='historical'?'Historical actual ASA is observed and never modified by assumptions. Model ASA is recalculated from hourly arrivals and staffing.':'2027 forecast: hourly arrivals remain unchanged; ASA, abandonment and optimized staffing respond to assumptions.');
 // Each record represents one one-hour forecast bucket. Sum scheduled agent-equivalents
 // across the selected day to obtain scheduled agent-hours (not effective agent-hours).
 const baselineHours=z.items.reduce((sum,x)=>sum+x.scheduled,0);
 const additionalHours=z.items.reduce((sum,x)=>sum+(x.extra||0),0);
 const optimizedHours=baselineHours+additionalHours;
 html+=tiles([['Arrivals',f(z.baseline.arrivals,1)],['Actual ASA',z.actual===null?'Not applicable':f(z.actual)+' s'],['Baseline scheduled agent-hours',f(baselineHours)],['Baseline predicted ASA',f(z.baseline.asa)+' s'],['Baseline abandonment',f(z.baseline.ab)+'%'],['Additional student-hours',z.period==='forecast'?f(additionalHours):'—'],['Total optimized staffing hours',z.period==='forecast'?f(optimizedHours):'—'],['Optimized ASA',z.period==='forecast'?f(z.optimized.asa)+' s':'—'],['Optimized abandonment',z.period==='forecast'?f(z.optimized.ab)+'%':'—']]);
 html+=note('Scheduled agent-hours are the sum of baseline scheduled staffing across hourly records. Total optimized staffing hours = baseline scheduled agent-hours + additional student-hours. These are scheduled hours, before the staffing-effectiveness adjustment; they are not unique employee headcounts.');
 html+='<h3>Hourly staffing and demand</h3>'+hourlyTable(z);return html;
}
function weekView(){
 const selected=M.getDay(state.date,false);
 const isForecast=selected?.period==='forecast';
 let rows,period,sem,week,weekResult=null;
 if(isForecast){
  let candidate=M.weeklyRef.find(w=>w.Semester===selected.semester&&M.getWeek(w.Semester,w.Week)?.dates.includes(state.date));
  if(state.week){const [s,w]=state.week.split('|');candidate=M.weeklyRef.find(x=>x.Semester===s&&String(x.Week)===w)||candidate;}
  if(candidate){weekResult=M.getWeek(candidate.Semester,candidate.Week);rows=weekResult.dates.map(d=>M.getDay(d,true));period='forecast';sem=candidate.Semester;week=candidate.Week;}
 }
 if(!rows){const start=state.date;rows=dateList(start,7).map(d=>M.getDay(d,false)).filter(Boolean);period='historical';sem=rows[0]?.semester;}
 let html='';
 if(period==='forecast'){
  html+='<div class="f"><label>2027 forecast week</label><select id="chatWeekChoice">'+M.weeklyRef.map(w=>{const z=M.getWeek(w.Semester,w.Week);return '<option value="'+e(w.Semester+'|'+w.Week)+'" '+(sem===w.Semester&&week===w.Week?'selected':'')+'>'+e(w.Semester+' — week '+w.Week+' ('+z.dates[0]+' to '+z.dates[z.dates.length-1]+')')+'</option>'}).join('')+'</select></div>';
  html+=tiles([['Forecast arrivals',f(weekResult.baseline.arrivals,1)],['Additional student-hours',f(weekResult.total)],['Additional headcount',f(weekResult.headcount,0)],['Peak extra students',f(weekResult.peak)],['Baseline ASA',f(weekResult.baseline.asa)+' s'],['Optimized ASA',f(weekResult.optimized.asa)+' s']]);
  html+=note('Additional headcount = max(ceil(additional student-hours / '+f(config().hoursPerStudent)+' assumed hours per student/week), ceil(peak concurrent additional students)).');
 }else{
  html+=note('Historical rolling 7-day view, starting at the Plan by date selection. Only dates with historical Chat records are included. Historical staffing uses workforce-derived hourly estimates.');
  if(!rows.length)return html+note('No Chat historical records in this selected week.');
  const all=rows.flatMap(r=>r.items),agg={arrivals:all.reduce((s,x)=>s+x.arrivals,0),staff:all.reduce((s,x)=>s+x.scheduled,0)};
  html+=tiles([['Historical Chat arrivals',f(agg.arrivals,1)],['Recorded days',rows.length+' / 7'],['Scheduled agent-hours',f(agg.staff)]]);
 }
 html+='<h3>Daily breakdown</h3>'+table(rows.map(z=>({Date:z.date,Arrivals:z.baseline.arrivals,Actual:z.actual,ASA:z.baseline.asa,Optimized:z.optimized?.asa,Extra:z.items.reduce((s,x)=>s+(x.extra||0),0)})),[['Date','Date','text'],['Arrivals','Arrivals',1],['Actual ASA (s)','Actual'],['Predicted ASA (s)','ASA'],['Optimized ASA (s)','Optimized'],['Extra student-hours','Extra']]);
 const dates=rows.map(z=>z.date),lookup=new Map(rows.flatMap(z=>z.items.map(x=>[z.date+'|'+x.r.Hour,x])));
 html+='<h3>Hourly staffing matrix</h3><div class="tablewrap"><table><thead><tr><th>Hour</th>'+dates.map(d=>'<th>'+e(d)+'</th>').join('')+'</tr></thead><tbody>';
 for(let h=0;h<24;h++)html+='<tr><td>'+h+':00</td>'+dates.map(d=>{const x=lookup.get(d+'|'+h);return '<td>'+(x?f(period==='forecast'?x.extra:x.scheduled):'—')+'</td>'}).join('')+'</tr>';
 html+='</tbody></table></div>'+note(period==='forecast'?'Grid shows additional scheduled students, recalculated under the selected assumptions.':'Grid shows historical scheduled agent-hours (workforce estimates), not additional students.');
 return html;
}
function planView(){
 let html=note(modeText()+' Historical actual ASA remains observed; 2027 actual ASA is not available. All modeled values use the same Chat assumptions.');
 html+='<h3>Historical and 2027 — Actual vs. Predicted ASA</h3>';
 const semRows=M.semesters.map(s=>{
  const z=M.getSemester(s),future=z.forecast;
  const days=M.dates.filter(d=>M.byDate.get(d)?.[0]?.Semester===s).length;
  return {Semester:s,Actual:future?'N/A — forecast':z.actual,
   Baseline:z.baseline.asa,Optimized:future?z.optimized?.asa:null,
   Target:config().asaTarget,Extra:future?z.extra:null,Headcount:future?z.headcount:null,
   Error:future?null:z.baseline.asa-z.actual,Days:days};
 });
 html+=table(semRows,[['Semester','Semester','text'],['Actual ASA (s)','Actual','text'],['Baseline predicted ASA (s)','Baseline'],['Optimized ASA (s)','Optimized'],['ASA target (s)','Target'],['Additional student-hours (2027)','Extra'],['Additional headcount (2027)','Headcount',0],['Error vs actual (s)','Error'],['Days','Days',0]]);
 html+=note('Historical baseline predictions use the saved semester-specific settings in reference mode. In custom mode, all semesters use the selected global Chat assumptions. Optimized staffing and headcount columns apply to 2027 forecasts; historical observed ASA is never changed.');
 html+='<h3>2027 — Baseline vs. +25% total scheduled staffing</h3>';
 html+=note('The +25% scenario increases baseline scheduled agents by 25% in every hour, not student-only staffing. Baseline and +25% ASA respond to AHT, effectiveness, patience, demand and staffing settings. ASA/abandonment targets control the optimized columns.');
 const dates=M.dates.filter(d=>d.startsWith('2027-'));
 const rows=dates.map(d=>M.getForecast25Day(d)).filter(Boolean);
 html+=table(rows.map(z=>({Date:z.date,Semester:z.semester,Arrivals:z.arrivals,
  Baseline:z.baseline,Plus25:z.plus25,Improvement:z.improvement,
  ImprovementPct:z.improvementPct,Target:z.asaTarget,Extra:z.extra,
  Optimized:z.optimized,Met:z.targetMet})),
 [['Date','Date','text'],['Semester','Semester','text'],['Forecast arrivals','Arrivals',1],
 ['Baseline ASA (s)','Baseline'],['+25% staffing ASA (s)','Plus25'],
 ['ASA improvement (s)','Improvement'],['Improvement (%)','ImprovementPct'],
 ['ASA target (s)','Target'],['Optimized extra student-hours','Extra'],
 ['Optimized ASA (s)','Optimized'],['Hourly targets met','Met','text']]);
 html+=note('Showing '+rows.length+' forecast dates. Improvement = baseline ASA minus +25% ASA. An em dash means ASA is undefined because no messages were answered. Optimized staffing is searched in '+f(config().step)+'-student increments; no value is fabricated for a target that cannot be met.');
 html+='<h3>2027 staffing recommendations</h3>';
 html+=note('Optimization responds to both selected limits. If staffing remains unchanged after changing ASA target, the abandonment limit or quarter-student increment may still be the binding constraint. The target and margin columns make this visible.');
 html+=table(['Spring 2027','Fall 2027'].map(s=>{let z=M.getSemester(s);return {Semester:s,Arrivals:z.baseline.arrivals,Extra:z.extra,Peak:z.peak,Headcount:z.headcount,ASA:z.baseline.asa,Optimized:z.optimized.asa,Abandon:z.optimized.ab,Target:config().asaTarget,AbTarget:config().abandonTarget,Margin:config().asaTarget-z.optimized.asa,Status:Number.isFinite(z.optimized.asa)&&z.optimized.asa<=config().asaTarget+1e-7&&z.optimized.ab<=config().abandonTarget+1e-7?'Yes':'No'}}),[['Semester','Semester','text'],['Forecast arrivals','Arrivals',1],['Extra student-hours','Extra'],['Peak concurrent extra','Peak'],['Additional headcount','Headcount',0],['Baseline ASA (s)','ASA'],['Optimized ASA (s)','Optimized'],['Optimized abandon (%)','Abandon'],['Selected ASA target (s)','Target'],['Selected abandonment target (%)','AbTarget'],['ASA target margin (s)','Margin'],['Semester targets met','Status','text']]);
 return html;
}

const views={date:dateView,calculator:()=>intervalView(false),day:dayView,week:weekView,wait:()=>intervalView(true),plan:planView};
const titles={date:'Chat plan by date',calculator:'Chat one interval',day:'Chat next day',week:'Chat next week',wait:'Chat staffing versus wait',plan:'Historical and 2027 Chat answers'};
const settingsIds=['sModel','sAht','sTarget','sT','sPat','sConc','sShr','sOcc'];
const labelIds={sTarget:'Max abandonment (%)',sT:'ASA target (seconds)',sPat:'Mean patience (minutes)',sShr:'Unavailable staffing (%)',sOcc:'Max occupancy (%) — not used for Chat',sConc:'Concurrency — fixed at 1'};
const oldLabels={};
function savePhone(){settingsIds.forEach(id=>{phoneSaved[id]=$(id).value})}
function applyChatSettings(){Object.entries(chatSettings).forEach(([id,value])=>{$(id).value=value});Object.entries(labelIds).forEach(([id,value])=>{const l=document.querySelector('label[for="'+id+'"]');if(l)l.textContent=value});const option=[...$('sModel').options].find(o=>o.value==='A');if(option)option.textContent='Erlang A (with abandonment)';$('sConc').readOnly=true;$('sOcc').readOnly=true;}
function restorePhone(){settingsIds.forEach(id=>{$(id).value=phoneSaved[id];$(id).readOnly=false});Object.entries(oldLabels).forEach(([id,value])=>{const l=document.querySelector('label[for="'+id+'"]');if(l)l.textContent=value});const option=[...$('sModel').options].find(o=>o.value==='A');if(option)option.textContent='Erlang X (hang-ups)';}
function syncModel(){
 const aht=n($('sAht').value),pat=n($('sPat').value),shrink=n($('sShr').value),target=n($('sT').value),ab=n($('sTarget').value);
 if(aht<=0||pat<=0||target<=0||shrink<0||shrink>=100||ab<0||ab>=100){$('chatWarning').textContent='Enter valid positive AHT, patience and ASA target; unavailability and abandonment must be below 100%.';$('chatWarning').hidden=false;return false}
 $('chatWarning').textContent='';$('chatWarning').hidden=true;
 M.setSettings({aht,patience:pat,effectiveness:(100-shrink)/100,asaTarget:target,abandonTarget:ab,hoursPerStudent:state.hoursPerStudent,arrivalMultiplier:state.arrivalsMultiplier,staffMultiplier:state.staffMultiplier,custom:state.custom});return true;
}
function render(){if(!active||!isChat())return;if(!syncModel())return;
 const id=tabs.includes(location.hash.slice(1))?location.hash.slice(1):'date',node=document.querySelector('#p-'+id+' > .chat-content');if(!node)return;
 node.innerHTML='<div class="card stack"><h2>'+titles[id]+'</h2>'+views[id]()+'</div>';
 $('chanBanner').textContent='Chat / Message · '+(!M.capacityReference()||!M.optimizationReference()?'CUSTOM WHAT-IF — assumptions recalculated':'REFERENCE — exact saved Colab results')+'. Change assumptions above to update all six Chat tabs. Phone remains separate.';
 $('chatMode').textContent=!M.capacityReference()||!M.optimizationReference()?'Custom scenario active — modeled values recalculated':'Reference mode — exact saved historical and 2027 results';
}
function switchChannel(){const next=isChat();if(next===active)return;
 if(next){active=true;applyChatSettings()}else{active=false;restorePhone()}
 document.body.classList.toggle('chat-selected',next);$('chanBanner').hidden=!next;$('chatGlobal').hidden=!next;
 for(const id of tabs){const p=$('p-'+id);p.querySelector('.chat-phone-original').hidden=next;p.querySelector('.chat-content').hidden=!next}
 if(next)render();else{if(typeof window.refresh==='function')window.refresh()}
}
function settingChanged(){if(!active)return;
 settingsIds.forEach(id=>{chatSettings[id]=$(id).value});state.custom=true;
 render();}
function localChanged(id,v){
 if(id==='chatDate'){state.date=v;state.day=null;state.week=null}
 if(id==='chatSpan')state.span=n(v);
 if(id==='chatDayDate')state.day=v;
 if(id==='chatWeekChoice'){state.week=v;const [s,w]=v.split('|');let z=M.getWeek(s,n(w));if(z){state.date=z.dates[0];state.day=null}}
 if(id==='chatArrivals')state.arrivals=n(v);
 if(id==='chatAgents')state.agents=n(v);
 render();
}
function init(){
 savePhone();for(const id of Object.keys(labelIds)){const l=document.querySelector('label[for="'+id+'"]');if(l)oldLabels[id]=l.textContent}
 const style=document.createElement('style');style.textContent='body.chat-selected #chanBanner,body.chat-selected #chatGlobal{display:none!important}body.chat-selected .chat-phone-original{display:none!important}body.chat-selected .chat-content{display:block}body.chat-selected .settings .chips{display:none}body.chat-selected #ahtHint{display:none}body.chat-selected .chat-content .tablewrap{overflow-x:auto}body.chat-selected .chat-content .card{width:100%}#chatGlobal{padding:12px 14px;border:1px solid var(--line,#d8dee3);border-radius:10px;margin:12px 0}#chatGlobal .grid-f{margin-top:10px}#chatWarning{color:#b91c1c}#chatGlobal .chat-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}#chatGlobal button{padding:8px 12px;border-radius:7px;cursor:pointer}';document.head.appendChild(style);
 for(const id of tabs){const p=$('p-'+id),original=document.createElement('div'),content=document.createElement('div');original.className='chat-phone-original';content.className='chat-content';content.hidden=true;while(p.firstChild)original.appendChild(p.firstChild);p.appendChild(original);p.appendChild(content)}
 const global=document.createElement('div');global.id='chatGlobal';global.hidden=true;global.innerHTML='<strong>Chat scenario assumptions</strong><p id="chatMode" class="note"></p><div class="grid-f">'+inp('chatStudentHours','Planning hours per additional student / week',15,1)+inp('chatDemandMultiplier','Arrivals multiplier (1 = original)',1,.05)+inp('chatStaffMultiplier','Baseline staffing multiplier (1 = original)',1,.05)+'</div><div class="chat-actions"><button type="button" id="chatOriginal">Restore reference assumptions</button><button type="button" id="chatCustom">Apply current global settings to historical + 2027</button></div><p id="chatWarning" class="note"></p>'+note('Historical actual ASA and recorded arrivals are unchanged. Historical default AHT, effectiveness and patience are semester-specific; in custom mode the controls above override them. Headcount planning hours are an assumption, not historical observed hours.');
 const banner=$('chanBanner');banner.insertAdjacentElement('afterend',global);
 const warning=$('chatWarning');warning.hidden=true;document.querySelector('.settings .grid-f').insertAdjacentElement('afterend',warning);
 $('sChannel').addEventListener('change',()=>setTimeout(switchChannel,0));
 for(const id of settingsIds){$(id).addEventListener('input',()=>{if(active)settingChanged();else phoneSaved[id]=$(id).value})}
 $('chatOriginal').addEventListener('click',()=>{state.custom=false;state.hoursPerStudent=15;state.arrivalsMultiplier=1;state.staffMultiplier=1;chatSettings={sModel:'A',sAht:'15',sTarget:'5',sT:'30',sPat:'60',sConc:'1',sShr:'30',sOcc:'100'};applyChatSettings();$('chatStudentHours').value=15;$('chatDemandMultiplier').value=1;$('chatStaffMultiplier').value=1;render()});
 $('chatCustom').addEventListener('click',()=>{state.custom=true;render()});
 document.addEventListener('input',event=>{
  if(!active)return;const el=event.target;if(el.closest('#chatGlobal')&&['chatStudentHours','chatDemandMultiplier','chatStaffMultiplier'].includes(el.id)){
   const v=n(el.value);if(el.id==='chatStudentHours')state.hoursPerStudent=Math.max(1,v);if(el.id==='chatDemandMultiplier')state.arrivalsMultiplier=v;if(el.id==='chatStaffMultiplier')state.staffMultiplier=v;state.custom=true;render();
  }

 });
 document.addEventListener('change',event=>{const el=event.target;if(active&&el.closest('.chat-content')&&['chatDate','chatSpan','chatDayDate','chatWeekChoice','chatArrivals','chatAgents'].includes(el.id))localChanged(el.id,el.value)});
 window.addEventListener('hashchange',()=>setTimeout(render,0));
 switchChannel();
}
document.addEventListener('DOMContentLoaded',init);
})();
