import React from 'react';
const fmt=(v,digits=1)=>v==null?'–':v.toLocaleString('de-DE',{minimumFractionDigits:digits,maximumFractionDigits:digits});
const signed=v=>v==null?'–':(v>0?'+':'')+fmt(v)+' %';
const short=d=>d.split('-').slice(1).reverse().join('.')+'.';
const date=d=>d.split('-').reverse().join('.');
const range=(a,b)=>short(a)+'–'+short(b);
function ComparisonTile({label,value,unit='km',comparison,extra}) {
  return <article className="panel load-tile">
    <small>{label}</small>
    <strong>{fmt(value)} {value!=null&&unit}</strong>
    <div className="load-secondary">
      {comparison.delta!=null?<span className="load-delta">{signed(comparison.delta)}</span>:<span>Kein Prozentvergleich</span>}
      <span>Vorperiode: {comparison.previous==null?'–':fmt(comparison.previous)+' '+unit}</span>
    </div>
    <span className="load-dates" title={'Vorperiode: '+date(comparison.previousStart)+' bis '+date(comparison.previousEnd)}>{range(comparison.start,comparison.end)} · zuvor {range(comparison.previousStart,comparison.previousEnd)}</span>
    {extra&&<span className="load-dates">{extra}</span>}
  </article>;
}
export default function LoadTiles({metrics,loading}) {
  return <section className="load-section" aria-label="Belastungssteuerung">
    <div className="load-heading">
      <h2>Belastungssteuerung</h2>
      {metrics&&<span>Stichtag: {date(metrics.asOf)}</span>}
    </div>
    <p className="load-explanation">Rollierende Zeiträume inkl. Stichtag („Bis“), unabhängig von „Von“. Vergleich jeweils mit der unmittelbar vorherigen, nicht überlappenden Periode.</p>
    {!metrics?<p className="hint">{loading?'Trainingsdaten werden geladen…':'Keine belastbaren Daten bis zum gewählten Stichtag.'}</p>:<>
      <div className="stats load-grid">
        {metrics.rolling.map(m=><ComparisonTile key={m.days} label={'Rollierende '+m.days+' Tage'} value={m.current} comparison={m}/>)}
        <ComparisonTile label="Längster Lauf · 30 Tage" value={metrics.longest.current} comparison={metrics.longest}/>
        <article className="panel load-tile">
          <small>Long-Run-Anteil · 7 Tage</small>
          <strong>{fmt(metrics.lrShare.current)} {metrics.lrShare.current!=null&&'%'}</strong>
          <div className="load-secondary"><span>{fmt(metrics.lrShare.longest)} / {fmt(metrics.lrShare.total)} km</span><span>Vorperiode: {metrics.lrShare.previous==null?'–':fmt(metrics.lrShare.previous)+' %'}</span></div>
          <span className="load-dates">Längster Lauf / Gesamtumfang</span>
        </article>
        <ComparisonTile label="Kalenderwoche bis Stichtag" value={metrics.week.current} comparison={metrics.week}/>
        <ComparisonTile label="Kalendermonat bis Stichtag" value={metrics.month.current} comparison={metrics.month}/>
        <article className="panel load-tile">
          <small>Wochenplanung · Ist / Soll</small>
          <strong>{fmt(metrics.plan.actual)} / {fmt(metrics.plan.current)} km</strong>
          <div className="load-secondary"><span>Ist: {signed(metrics.week.delta)} zur Vorwoche</span><span>Soll: {signed(metrics.plan.delta)} zur Vorwoche</span></div>
          <span className="load-dates">{metrics.plan.current==null?'Keine Planung hinterlegt':'Soll für die ganze Kalenderwoche'}{metrics.plan.elapsedPlan!=null?' · bis Stichtag: '+fmt(metrics.plan.elapsedPlan)+' km':''}</span>
        </article>
      </div>
      <p className="load-explanation">Kalenderwoche/-monat werden bis zum Stichtag mit denselben Tagen der Vorperiode verglichen (kürzerer Vormonat ggf. bis Monatsende). Veränderungen sind keine pauschalen Risikobewertungen. Intensive Kilometer sind ohne verlässliche Ist-Intensitätsklassifikation nicht ausweisbar.</p>
    </>}
  </section>;
}
