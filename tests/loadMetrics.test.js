import test from 'node:test';
import assert from 'node:assert/strict';
import {calculateLoadMetrics,localDay} from '../src/loadMetrics.js';
const run=(d,km)=>({started_at:d+'T12:00:00',distance_m:km*1000});
const today=localDay('2026-11-01T12:00:00');
test('rolling windows are inclusive, non-overlapping and survive DST',()=>{
  const runs=[run('2026-10-01',1),run('2026-10-18',99),run('2026-10-19',5),run('2026-10-25',10),run('2026-10-26',7),run('2026-11-01',14),run('2026-11-02',100)];
  const m=calculateLoadMetrics(runs,[],'2026-11-01',today);
  assert.equal(m.rolling[0].current,21);
  assert.equal(m.rolling[0].previous,15);
  assert.ok(Math.abs(m.rolling[0].delta-40)<1e-8);
  assert.equal(m.rolling[0].start,'2026-10-26');
  assert.equal(m.rolling[0].previousEnd,'2026-10-25');
  assert.equal(m.rolling[1].current,36);
  assert.equal(m.lrShare.current,14/21*100);
});
test('no percentage for unavailable or zero baseline; future end is clamped',()=>{
  const m=calculateLoadMetrics([run('2026-09-01',1),run('2026-11-01',8)],[],'2026-12-01',today);
  assert.equal(m.asOf,'2026-11-01');
  assert.equal(m.rolling[0].previous,0);
  assert.equal(m.rolling[0].delta,null);
  assert.equal(m.rolling[3].previous,null);
  assert.equal(m.plan.current,null);
});
test('calendar period compares matching elapsed days, and plan excludes cancelled',()=>{
  const end=localDay('2026-11-03T12:00:00');
  const runs=[run('2026-08-01',1),run('2026-10-01',8),run('2026-10-04',20),run('2026-10-26',6),run('2026-10-28',12),run('2026-11-01',9),run('2026-11-02',10)];
  const plans=[{planned_date:'2026-10-26',distance_km:10,status:'completed'},{planned_date:'2026-11-02',distance_km:10,status:'completed'},{planned_date:'2026-11-04',distance_km:5,status:'planned'},{planned_date:'2026-11-05',distance_km:20,status:'cancelled'},{planned_date:'2026-11-06',distance_km:3,status:'skipped'}];
  const m=calculateLoadMetrics(runs,plans,'2026-11-03',end);
  assert.equal(m.week.current,10);
  assert.equal(m.week.previous,6);
  assert.equal(m.month.current,19);
  assert.equal(m.month.previous,8);
  assert.equal(m.plan.current,18);
  assert.equal(m.plan.elapsedPlan,10);
  assert.equal(m.plan.previous,10);
  assert.equal(m.plan.delta,80);
});
test('historical end excludes later runs and missing data returns null',()=>{
  assert.equal(calculateLoadMetrics([],[],'2026-11-01',today),null);
  assert.equal(calculateLoadMetrics([run('2026-10-31',20)],[],'2026-10-10',today),null);
  assert.equal(calculateLoadMetrics([run('2026-10-01',5)],[],'invalid',today),null);
});
