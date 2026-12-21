/* Chat-only adapter. Existing Phone functions and DATA remain untouched.
   Requires chat_data.json from Step 3. For exact historical/2027 dates,
   returns authoritative exported Colab results, not reconstructed estimates. */
(function (root) {
  'use strict';
  function build(data) {
    if (!data || data.channel !== 'chat') throw Error('Expected Step 3 Chat data');
    const h = data.historical, f = data.forecast_2027;
    const index = (rows, key) => new Map(rows.map(r => [key(r), r]));
    const backtest = index(h.daily_backtest, r => r.Date);
    const staffing = index(h.daily_staffing, r => r.Date);
    const scenario = index(h.student_25pct_daily, r => r.Date);
    const daily = index(f.daily, r => r.Date);
    const hourly = index(f.hourly, r => `${r.Date}|${r.Hour}`);
    const weekly = index(f.weekly, r => `${r.Semester}|${r.Week}`);
    const semesters = index(f.summary, r => r.Semester);
    const assumptions = index(h.model_assumptions, r => r.Semester);
    const excluded = index(h.excluded_dates, r => r.Date);
    const dates = Array.from(new Set([...backtest.keys(), ...daily.keys()])).sort();
    function byDate(date) {
      const d = String(date).slice(0, 10);
      if (daily.has(d)) return {source:'2027-final', daily:daily.get(d), hours:f.hourly.filter(r=>r.Date===d), assumptions:{ahtMinutes:15, effectiveness:0.7, patienceMinutes:60, asaTargetSeconds:30, abandonmentTargetPct:5, studentHoursPerWeek:15}};
      if (backtest.has(d)) {
        const b = backtest.get(d);
        return {source:'historical', backtest:b, staffing:staffing.get(d)||null, student25:scenario.get(d)||null, assumptions:assumptions.get(b.Semester)||null, hourlyAvailable:false};
      }
      return {source:'unavailable', excluded:excluded.get(d)||null, message:'No finalized Chat result for this date; do not use Phone data.'};
    }
    function byHour(date, hour) {
      const d=String(date).slice(0,10), r=hourly.get(`${d}|${Number(hour)}`);
      if(r) return {source:'2027-final', result:r};
      return {source:'unavailable', message:'No finalized hourly Chat result for this date/hour.'};
    }
    function byWeek(semester, week) {
      const r=weekly.get(`${semester}|${Number(week)}`);
      return r ? {source:'2027-final', result:r} : {source:'unavailable',message:'No finalized Chat weekly optimization for this selection.'};
    }
    function bySemester(semester) {
      return {forecast:semesters.get(semester)||null, historical:h.semester_comparison.find(r=>r.Semester===semester)||null, assumption:assumptions.get(semester)||null};
    }
    // One-interval what-if calculations reuse the existing site's Erlang A
    // evaluator via an injected function; NEVER alter Phone's implementation.
    // A = offered interactions per hour * handle time in hours.
    function interval({arrivals, ahtMinutes=15, scheduledAgents=0, effectiveness=0.7, patienceMinutes=60, evaluate}) {
      if (![arrivals,ahtMinutes,scheduledAgents,effectiveness,patienceMinutes].every(Number.isFinite) || arrivals<0 || ahtMinutes<=0 || scheduledAgents<0 || effectiveness<=0 || effectiveness>1 || patienceMinutes<=0) throw Error('Invalid Chat interval inputs');
      if(typeof evaluate !== 'function') throw Error('Provide Erlang A evaluator (effectiveAgents, trafficErlangs, ahtSeconds, targetSeconds, patienceSeconds)');
      const effectiveAgents=scheduledAgents*effectiveness;
      const m=evaluate(effectiveAgents,arrivals*ahtMinutes/60,ahtMinutes*60,30,patienceMinutes*60);
      return {arrivals,scheduledAgents,effectiveAgents,asaSeconds:m.asa,abandonmentPct:m.abandon*100,serviceLevelPct:m.sl*100,meetsTargets:Number.isFinite(m.asa)&&m.asa<=30&&m.abandon<=0.05};
    }
    function optimizeInterval({arrivals,baselineScheduledAgents=0,evaluate,maxExtraStudents=300}) {
      if(!Number.isFinite(arrivals)||arrivals<0||!Number.isFinite(baselineScheduledAgents)||baselineScheduledAgents<0)throw Error('Invalid inputs');
      const baseline=interval({arrivals,scheduledAgents:baselineScheduledAgents,evaluate});
      if(arrivals===0||baseline.meetsTargets)return {baseline,optimized:baseline,extraStudents:0};
      for(let quarter=1;quarter<=maxExtraStudents*4;quarter++){
        const extraStudents=quarter/4;
        const optimized=interval({arrivals,scheduledAgents:baselineScheduledAgents+extraStudents,evaluate});
        if(optimized.meetsTargets)return {baseline,optimized,extraStudents};
      }
      return {baseline,optimized:null,extraStudents:null,message:'No feasible solution within staffing search limit'};
    }
    return Object.freeze({byDate,byHour,byWeek,bySemester,interval,optimizeInterval,dates, historical25:h.student_25pct_daily, forecastSummary:f.summary, forecastWeekly:f.weekly});
  }
  root.ChatStaffingEngine = Object.freeze({build});
  if(typeof module!=='undefined' && module.exports)module.exports={build};
})(typeof globalThis!=='undefined'?globalThis:this);
