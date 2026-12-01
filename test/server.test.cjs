const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os');
const {createApp,retryDelay}=require('../server.cjs');
async function fixture(t,fetcher,options={}){
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'possession-analytics-'));
  const root=path.join(dir,'public');await fs.mkdir(path.join(root,'data'),{recursive:true});
  const old=JSON.stringify({meta:{retrievedDate:'2026-11-30'},sessions:[{levelName:'Tutorial'}],timings:[]});
  await fs.writeFile(path.join(root,'data/snapshot.json'),old);
  const app=createApp({root,fetcher,now:()=>1800000000000,...options});
  t.after(async()=>{app.stopLive();app.server.closeAllConnections();if(app.server.listening)await new Promise(r=>app.server.close(r));await fs.rm(dir,{recursive:true,force:true});});
  return {...app,root,old};
}
test('quota exhaustion preserves the complete saved export and survives process restart',async t=>{
  let calls=0;const fetcher=async()=>{calls++;return new Response('{}',{status:429,headers:{'Retry-After':'120'}});};
  const app=await fixture(t,fetcher);
  assert.equal((await app.refresh()).status,429);
  assert.equal(await fs.readFile(path.join(app.root,'data/snapshot.json'),'utf8'),app.old);
  const restarted=createApp({root:app.root,fetcher,now:()=>1800000000000});
  assert.equal((await restarted.refresh()).status,429);assert.equal(calls,1);
});
test('second collection failure never publishes a partial export',async t=>{
  let calls=0;const app=await fixture(t,async()=>++calls===1?new Response('{"documents":[]}'):new Response('{}',{status:429}));
  assert.equal((await app.refresh()).status,429);
  assert.equal(calls,2);assert.equal(await fs.readFile(path.join(app.root,'data/snapshot.json'),'utf8'),app.old);
});
test('simultaneous refreshes share one paginated read and successful snapshots have six-hour cooldown',async t=>{
  const urls=[];
  const app=await fixture(t,async url=>{
    urls.push(url);await new Promise(r=>setTimeout(r,10));
    return new Response(JSON.stringify(url.includes('sessions')?{documents:[{name:'sessions/one',fields:{levelName:{stringValue:'Tutorial'}}}]}:{documents:[]}));
  });
  const results=await Promise.all([app.refresh(),app.refresh()]);
  assert.equal(results[0].status,200);assert.equal(results[1].status,200);assert.equal(urls.length,2);
  const data=JSON.parse(await fs.readFile(path.join(app.root,'data/snapshot.json'),'utf8'));
  assert.equal(data.sessions[0]._id,'sessions/one');assert.equal(data.timings.length,0);
  assert.equal((await app.refresh()).status,429);assert.equal(urls.length,2);
});
test('pagination cycles stop without replacing the saved export',async t=>{
  let calls=0;const app=await fixture(t,async()=>{calls++;return new Response('{"documents":[],"nextPageToken":"same"}');});
  assert.equal((await app.refresh()).status,502);assert.equal(calls,2);
  assert.equal(await fs.readFile(path.join(app.root,'data/snapshot.json'),'utf8'),app.old);
});
test('Retry-After dates and malformed values have bounded delays',()=>{
  assert.equal(retryDelay('180'),180000);assert.equal(retryDelay('bad'),600000);
  assert.equal(retryDelay('99999999999'),21600000);assert.equal(retryDelay('0'),60000);
  assert.equal(retryDelay(new Date(1800000180000).toUTCString(),1800000000000),180000);
});
test('HTTP serves saved data without contacting Firebase and rejects foreign origins and hosts',async t=>{
  let calls=0;const app=await fixture(t,async()=>{calls++;throw Error('Unexpected external request');});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+app.server.address().port;
  assert.equal((await fetch(base+'/data/snapshot.json')).status,200);
  const status=await(await fetch(base+'/api/status')).json();assert.equal(status.service,'possession-analytics-local');assert.equal(calls,0);
  assert.equal((await fetch(base+'/api/refresh',{method:'POST',headers:{Origin:'https://unrelated.example'}})).status,403);
  const hostStatus=await new Promise((resolve,reject)=>require('node:http').get(base+'/api/status',{headers:{Host:'evil.example'}},res=>{res.resume();resolve(res.statusCode);}).on('error',reject));
  assert.equal(hostStatus,403);
  assert.equal((await fetch(base+'/server.cjs')).status,404);
  assert.equal((await fetch(base+'/data/snapshot.json',{method:'PUT',body:'{}'})).status,405);assert.equal(calls,0);
});
test('live quota preflight pauses without opening listeners or replacing saved records',async t=>{
  let connections=0,calls=0;
  const app=await fixture(t,async()=>{calls++;return new Response('{}',{status:429});},{liveConnector:()=>{connections++;return()=>{};}});
  assert.equal((await app.startLive()).status,429);assert.equal(connections,0);assert.equal(calls,1);
  assert.equal(app.status().live.state,'paused');assert.equal(app.status().lastResult,'quota-exhausted');
  assert.equal((await app.startLive()).status,429);assert.equal(calls,1);
  assert.equal(await fs.readFile(path.join(app.root,'data/snapshot.json'),'utf8'),app.old);
});
test('live updates publish fresh records, notify the browser, preserve data after errors, and share one listener',async t=>{
  let callbacks,connections=0,stops=0;
  const app=await fixture(t,async()=>new Response('{}'),{liveConnector:hooks=>{connections++;callbacks=hooks;return()=>stops++;}});
  await new Promise(r=>app.server.listen(0,'127.0.0.1',r));
  const base='http://127.0.0.1:'+app.server.address().port,abort=new AbortController();
  const response=await fetch(base+'/api/events',{signal:abort.signal}),reader=response.body.getReader();
  const initial=new TextDecoder().decode((await reader.read()).value);assert.match(initial,/event: state/);
  assert.equal((await app.startLive()).status,202);assert.equal((await app.startLive()).status,202);assert.equal(connections,1);
  await callbacks.onReady({sessions:[{levelName:'Tutorial',possessionCount:2}],timings:[{attemptId:'new-live-record',levelName:'Tutorial',outcome:'Completed',elapsedSeconds:32}]});
  assert.equal(app.status().live.state,'connected');
  let events='';while(!events.includes('event: snapshot'))events+=new TextDecoder().decode((await reader.read()).value);
  assert.match(events,/event: snapshot/);
  const fresh=JSON.parse(await fs.readFile(path.join(app.root,'data/snapshot.json'),'utf8'));assert.equal(fresh.timings[0].attemptId,'new-live-record');
  assert.equal((await app.refresh()).status,409);
  callbacks.onError({code:'resource-exhausted'});
  for(let i=0;i<10&&app.status().live.state!=='paused';i++)await new Promise(r=>setTimeout(r,5));
  assert.equal(app.status().live.state,'paused');assert.equal(stops,1);
  const saved=JSON.parse(await fs.readFile(path.join(app.root,'data/snapshot.json'),'utf8'));assert.equal(saved.timings[0].attemptId,'new-live-record');
  await fetch(base+'/api/live/stop',{method:'POST'});assert.equal(app.status().live.userPaused,true);
  abort.abort();await reader.cancel().catch(()=>{});
});
