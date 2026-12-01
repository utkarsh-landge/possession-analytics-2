const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.join(__dirname,'../public'),read=f=>JSON.parse(fs.readFileSync(path.join(root,f),'utf8'));
const evidence=read('data/beta-review.json'),source=read('data/beta-source.json'),survey=read('data/beta-survey.json');
const levels=new Set(['Tutorial','Level_01','Level_02','Level_03','Level_03_Warehouse']);
test('Beta baseline uses the fixed feedback window without live/default-duration filters',()=>{
  assert.equal(source.sessions.length,405);assert.equal(source.timings.length,675);
  for(const [kind,key] of [['sessions','timestamp'],['timings','startedUtc']])for(const r of source[kind])assert.ok(Date.parse(r[key])>=Date.parse('2026-11-10T08:00:00Z')&&Date.parse(r[key])<Date.parse('2026-11-18T08:00:00Z'));
  const t=source.timings.filter(r=>levels.has(r.levelName));assert.equal(t.length,658);assert.equal(t.filter(r=>r.elapsedSeconds<1).length,262);
  assert.equal(evidence.summary.retainedSessions,363);assert.equal(evidence.meta.frozen,true);
});
test('B1 and B2 use individual typed possession flags and reproduce the source',()=>{
  const p=source.sessions.filter(r=>levels.has(r.levelName)).flatMap(r=>(r.possessions||[]).map(p=>({...p,level:r.levelName}))).filter(p=>['Guard','Heavy'].includes(p.enemyType)&&typeof p.duration==='number'&&Number.isFinite(p.duration)&&p.duration>=0&&typeof p.forcedEject==='boolean');
  assert.equal(p.length,664);assert.equal(p.filter(p=>p.forcedEject).length,78);
  assert.deepEqual(evidence.graphs.B1.map(r=>r.n),[290,44,296,34]);
  assert.deepEqual(evidence.graphs.B2.map(r=>[r.forced,r.possessions]),[[11,130],[0,11],[12,180],[40,229],[15,114]]);
  for(const r of evidence.graphs.B1){const values=p.filter(p=>p.enemyType===r.host&&p.forcedEject===(r.ending==='Forced')).map(p=>p.duration);assert.ok(Math.abs(r.mean-values.reduce((a,n)=>a+n,0)/values.length)<1e-10);}
});
test('B3 outcomes and B4 contamination counts retain the full reported denominator',()=>{
  assert.deepEqual(evidence.summary.outcomes,{Abandoned:315,Completed:200,Died:134,Failed:9});
  assert.equal(evidence.graphs.B3.reduce((n,r)=>n+r.n,0),658);
  assert.equal(evidence.graphs.B4.reduce((n,r)=>n+r.n,0),200);assert.equal(evidence.graphs.B4.reduce((n,r)=>n+r.subsecond,0),28);
  assert.equal(evidence.graphs.B4.find(r=>r.level==='Level_01').subsecond,8);
});
test('survey exclusion, item denominators and exact original response excerpts are auditable',()=>{
  assert.equal(survey.responses.length,53);assert.ok(!survey.responses.some(r=>r.source_csv_row===2));
  assert.deepEqual(evidence.graphs.S1.map(r=>r.count),[3,6,11,16,14]);assert.deepEqual(evidence.graphs.S2.map(r=>r.count),[25,15,1,9]);assert.deepEqual(evidence.graphs.S3.map(r=>r.count),[16,13,18,4]);
  assert.deepEqual(evidence.survey.sampleSizes,{S1:50,S2:50,S3:51});
  for(const i of evidence.issues)for(const q of i.feedback){const original=survey.responses.find(r=>r.source_csv_row===q.row);assert.equal(original.Timestamp,q.timestamp);assert.ok(original[q.question].includes(q.quote));}
});
test('all four issues include every required rubric element, two viable options and unchanged image assets',()=>{
  assert.equal(evidence.issues.length,4);
  for(const i of evidence.issues){for(const key of ['description','significance','analytics','implemented','reason','visualLimit'])assert.ok(i[key].length>15);assert.ok(i.charts.some(id=>id.startsWith('B')));assert.ok(i.feedback.length>=1);assert.ok(i.solutions.length>=2);assert.ok(i.solutions.some(s=>s.id===i.chosen));assert.ok(i.commits.length);for(const image of [i.before,i.after])assert.ok(fs.statSync(path.join(root,'beta-assets',image)).size>1000);}
});
