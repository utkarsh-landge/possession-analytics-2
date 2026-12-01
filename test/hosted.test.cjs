const test=require('node:test'),assert=require('node:assert/strict');
const {createHostedController}=require('../hosting/controller.cjs');
const A=require('../public/analytics.js');
const saved={meta:{retrievedDate:'2026-11-30'},sessions:[{levelName:'Tutorial'}],timings:[]};
function fixture(overrides={}){const values=new Map([['possession-analytics-2-snapshot',JSON.stringify(saved)]]),storage={getItem:k=>values.get(k)||null,setItem:(k,v)=>values.set(k,v)};return{values,controller:createHostedController({fetcher:async()=>new Response('{}'),connect:()=>()=>{},parse:A.parse,storage,setTimer:()=>1,clearTimer:()=>{},now:()=>1800000000000,...overrides})};}
test('hosted Beta review does not open Firebase until a live view is chosen',async()=>{
  let reads=0;const {controller}=fixture({fetcher:async()=>{reads++;return new Response('{}');}});
  assert.equal(controller.status().live.state,'idle');await controller.getSnapshot();await controller.start();assert.equal(reads,0);
});
test('hosted quota failure retains saved records and persists cooldown across reloads',async()=>{
  let connections=0,reads=0;const f=fixture({fetcher:async()=>{reads++;return new Response('{}',{status:429,headers:{'Retry-After':'120'}});},connect:()=>{connections++;return()=>{};}});
  f.controller.enable();assert.equal((await f.controller.start()).status,429);assert.equal(connections,0);assert.equal(reads,1);
  assert.equal(f.controller.status().live.state,'paused');assert.deepEqual(await f.controller.getSnapshot(),saved);assert.ok(JSON.parse(f.values.get('possession-analytics-2-state')).nextAllowedAt>1800000000000);
  await f.controller.start();assert.equal(reads,1);
});
test('hosted live source updates are atomic, shared and stop cleanly',async()=>{
  let callbacks,connections=0,stopped=0,notices=0;
  const {controller}=fixture({connect:hooks=>{callbacks=hooks;connections++;return()=>stopped++;}});
  controller.subscribe(()=>{},()=>notices++);controller.enable();await controller.start();await controller.start();assert.equal(connections,1);
  callbacks.onReady({sessions:[],timings:[{attemptId:'real-source-record',elapsedSeconds:25}]});assert.equal(controller.status().live.state,'connected');assert.equal(notices,1);assert.equal((await controller.getSnapshot()).timings.length,1);
  callbacks.onConnection();assert.equal(controller.status().live.state,'reconnecting');assert.equal((await controller.getSnapshot()).timings.length,1);
  controller.stop();assert.equal(stopped,1);assert.equal(controller.status().live.userPaused,true);
  callbacks.onReady({sessions:[],timings:[]});assert.equal((await controller.getSnapshot()).timings.length,1);
});
test('hosted manual refresh never replaces the saved data if its second collection fails',async()=>{
  let calls=0;const {controller}=fixture({fetcher:async()=>++calls===1?new Response('{"documents":[]}'):new Response('{}',{status:429})});
  assert.equal((await controller.refresh()).status,429);assert.equal(calls,2);assert.deepEqual(await controller.getSnapshot(),saved);
});
test('pausing during hosted preflight prevents a late network response from opening listeners',async()=>{
  let release,connections=0;const {controller}=fixture({fetcher:()=>new Promise(resolve=>{release=resolve;}),connect:()=>{connections++;return()=>{};}});
  controller.enable();const pending=controller.start();controller.stop();release(new Response('{}'));await pending;assert.equal(connections,0);assert.equal(controller.status().live.state,'off');
});
