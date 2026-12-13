// Civil-day arithmetic uses UTC indices, so daylight-saving changes do not
// shorten or lengthen a rolling window. Activities follow the dashboard's
// local calendar dates; plan dates are already civil dates.
const DAY_MS = 86400000;
export const localDay = value => {
  const d = new Date(value);
  if (!Number.isFinite(d.getTime())) return null;
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
};
const dateDay = value => {
  if (!value || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const d = new Date(value + 'T00:00:00Z');
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0,10) === value
    ? d.getTime() / DAY_MS : null;
};
const utcDate = day => new Date(day * DAY_MS);
const dayISO = day => utcDate(day).toISOString().slice(0,10);
const firstOfMonth = day => {
  const d = utcDate(day);
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / DAY_MS;
};
const firstOfWeek = day => day - (utcDate(day).getUTCDay() + 6) % 7;
const change = (current, previous) =>
  previous != null && previous > 0 ? (current / previous - 1) * 100 : null;

export function calculateLoadMetrics(runs, plans, endDate, today = localDay(new Date())) {
  const requested = dateDay(endDate);
  if (requested == null || today == null) return null;
  const end = Math.min(requested, today);
  const activities = runs.flatMap(run => {
    const day = localDay(run.started_at);
    const km = Number(run.distance_m) / 1000;
    return day != null && day <= end && Number.isFinite(km) && km > 0
      ? [{day, km}] : [];
  });
  const earliest = activities.reduce((min, r) => Math.min(min, r.day), Infinity);
  if (!activities.length) return null;
  const values = (start, finish) => activities.filter(r => r.day >= start && r.day <= finish).map(r => r.km);
  const sum = (start, finish) => values(start, finish).reduce((a,b) => a+b,0);
  const max = (start, finish) => Math.max(0, ...values(start,finish));
  const compare = (start, finish, previousStart, previousEnd, reducer = sum) => {
    const current = reducer(start, finish);
    // No percentage for unavailable history or a zero baseline.
    const previous = earliest <= previousStart ? reducer(previousStart, previousEnd) : null;
    return {current, previous, delta: change(current, previous), start:dayISO(start), end:dayISO(finish),
      previousStart:dayISO(previousStart), previousEnd:dayISO(previousEnd)};
  };
  const rolling = [7,14,28,84].map(days => ({
    days, ...compare(end-days+1,end,end-2*days+1,end-days)
  }));
  const longest = compare(end-29,end,end-59,end-30,max);
  const share = (start, finish) => {
    const total = sum(start,finish);
    return total > 0 ? max(start,finish)/total*100 : null;
  };
  const lrShare = {
    current:share(end-6,end),
    previous:earliest <= end-13 ? share(end-13,end-7) : null,
    longest:max(end-6,end), total:sum(end-6,end)
  };
  const weekStart = firstOfWeek(end);
  const week = compare(weekStart,end,weekStart-7,end-7);
  const monthStart = firstOfMonth(end);
  const priorMonthStart = firstOfMonth(monthStart-1);
  const month = compare(monthStart,end,priorMonthStart,
    Math.min(priorMonthStart+end-monthStart,monthStart-1));
  const validPlans = plans.flatMap(p => {
    const day = dateDay(p.planned_date), km = Number(p.distance_km);
    // A skipped session still belonged to the plan; cancelled sessions do not.
    return day != null && Number.isFinite(km) && km>0 && p.status !== 'cancelled'
      ? [{day,km}] : [];
  });
  const planTotal = (start,finish) => {
    const matches=validPlans.filter(p=>p.day>=start && p.day<=finish);
    return matches.length ? matches.reduce((s,p)=>s+p.km,0) : null;
  };
  const currentPlan = planTotal(weekStart,weekStart+6);
  const priorPlan = planTotal(weekStart-7,weekStart-1);
  return {
    asOf:dayISO(end), rolling, longest, lrShare, week, month,
    plan:{current:currentPlan,previous:priorPlan,delta:currentPlan==null?null:change(currentPlan,priorPlan),
      actual:week.current, elapsedPlan:planTotal(weekStart,end)}
  };
}
