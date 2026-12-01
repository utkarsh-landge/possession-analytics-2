// Isolated browser QA only. This never opens Firebase or modifies public/data.
const {createApp}=require('../server.cjs'),fs=require('node:fs/promises'),path=require('node:path'),os=require('node:os'),readline=require('node:readline');
(async()=>{
 const dir=await fs.mkdtemp(path.join(os.tmpdir(),'possession-browser-qa-')),root=path.join(dir,'public');
 await fs.cp(path.join(__dirname,'../public'),root,{recursive:true});
 const index=path.join(root,'index.html');await fs.writeFile(index,(await fs.readFile(index,'utf8')).replace('<title>','<title>QA FIXTURE — ').replace('<body>','<body><p style="padding:10px;text-align:center;background:#fff2bf;color:#333">QA ONLY — synthetic test fixtures, not real playtest data</p>'));
 const completed={attemptId:'qa-one',levelName:'Tutorial',outcome:'Completed',elapsedSeconds:20,firstPossessionSeconds:2,startedUtc:'2026-11-30T10:00:00Z'};
 const died={attemptId:'qa-two',levelName:'Tutorial',outcome:'Died',elapsedSeconds:25,firstPossessionSeconds:4,startedUtc:'2026-11-30T11:00:00Z'};
 let data={meta:{source:'SYNTHETIC TEST FIXTURE',retrievedDate:'2026-11-30'},sessions:[],timings:[completed,died]},hooks;
 await fs.writeFile(path.join(root,'data/snapshot.json'),JSON.stringify(data));
 const app=createApp({root,fetcher:async()=>new Response('{}'),liveConnector:callbacks=>{hooks=callbacks;setTimeout(()=>hooks.onReady(data),10);return()=>{};}});
 app.server.listen(8911,'127.0.0.1',()=>console.log('QA http://127.0.0.1:8911/ — synthetic fixtures only'));
 const input=readline.createInterface({input:process.stdin});
 input.on('line',async line=>{
  if(line==='emit') {data={sessions:[],timings:[completed,died,{...completed,attemptId:'qa-three',elapsedSeconds:60,startedUtc:'2026-11-30T12:00:00Z'}]};if(hooks){await hooks.onReady(data);console.log('EMITTED fixture attempt 3');}else console.log('No live listener');}
  if(line==='quit'){app.stopLive();app.server.closeAllConnections();app.server.close(async()=>{await fs.rm(dir,{recursive:true,force:true});process.exit(0);});}
 });
})();
