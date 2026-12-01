const test=require('node:test'),assert=require('node:assert/strict');
const {connectLive}=require('../realtime.cjs');
const snapshot=(name,fromCache=false)=>({metadata:{fromCache},docs:[{data:()=>({levelName:'Tutorial'}),ref:{path:name+'/one'}}]});
test('realtime waits for both server collections and ignores cache-only snapshots',()=>{
  const handlers={},saved=[],unsubscribed=[];
  const stop=connectLive({subscribe:(name,next,error)=>{handlers[name]={next,error};return()=>unsubscribed.push(name);},onReady:data=>saved.push(data),onError:()=>assert.fail('unexpected error')});
  handlers.sessions.next(snapshot('sessions',true));handlers.timings.next(snapshot('timings'));assert.equal(saved.length,0);
  handlers.sessions.next(snapshot('sessions'));assert.equal(saved.length,1);assert.equal(saved[0].sessions[0]._id,'sessions/one');
  handlers.timings.next({...snapshot('timings'),docs:[]});assert.equal(saved.length,2);assert.equal(saved[1].timings.length,0);
  stop();handlers.sessions.next(snapshot('sessions'));assert.equal(saved.length,2);assert.equal(unsubscribed.length,2);
});
test('watch error stops both collections and cannot deliver a partial snapshot',()=>{
  const handlers={},saved=[],errors=[],stopped=[];
  connectLive({subscribe:(name,next,error)=>{handlers[name]={next,error};return()=>stopped.push(name);},onReady:x=>saved.push(x),onError:e=>errors.push(e)});
  handlers.sessions.next(snapshot('sessions'));handlers.timings.error({code:'resource-exhausted'});
  handlers.timings.next(snapshot('timings'));assert.equal(saved.length,0);assert.equal(errors.length,1);assert.equal(stopped.length,2);
});
test('cache fallback reports reconnection and waits for both fresh server collections',()=>{
  const handlers={},saved=[],states=[];
  const stop=connectLive({subscribe:(name,next)=>{handlers[name]=next;return()=>{};},onReady:x=>saved.push(x),onError:()=>assert.fail(),onConnection:s=>states.push(s.state)});
  handlers.sessions(snapshot('sessions'));handlers.timings(snapshot('timings'));assert.equal(saved.length,1);
  handlers.sessions(snapshot('sessions',true));assert.deepEqual(states,['reconnecting']);
  handlers.timings(snapshot('timings'));assert.equal(saved.length,1);
  handlers.sessions(snapshot('sessions'));assert.equal(saved.length,2);stop();
});
test('synchronous listener failure still detaches the returned listener',()=>{
  let stopped=0,errors=0;
  connectLive({subscribe:(name,next,error)=>{error(Error('Denied'));return()=>stopped++;},onReady:()=>assert.fail(),onError:()=>errors++});
  assert.equal(stopped,1);assert.equal(errors,1);
});
test('chart SVG labels escape untrusted record text and preserve no-data states',()=>{
  const V=require('../public/charts-ui.js');
  assert.match(V.donut([{name:'<script>',count:4}],'Outcome'),/&lt;script&gt;/);
  assert.doesNotMatch(V.donut([{name:'<script>',count:4}],'Outcome'),/<script>/);
  assert.match(V.histogram([{label:'<img>',count:2}],'Durations'),/&lt;img&gt;/);
  assert.match(V.activity([]),/No matching/);assert.match(V.donut([{name:'Empty',count:0}],'Empty'),/No matching/);
});
