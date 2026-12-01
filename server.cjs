'use strict';
const http=require('node:http');
const fs=require('node:fs/promises');
const path=require('node:path');
const {parse}=require('./public/analytics.js');
const ROOT=path.join(__dirname,'public');
const FIRESTORE='https://firestore.googleapis.com/v1/projects/possession-analytics/databases/(default)/documents/';
const SIX_HOURS=6*60*60*1000;
function retryDelay(header, now=Date.now()) {
  const parsed=header && /^\d+$/.test(header) ? Number(header)*1000 : header ? Date.parse(header)-now : 600000;
  return Math.min(SIX_HOURS,Math.max(60000,Number.isFinite(parsed)?parsed:600000));
}
function createApp({root=ROOT,fetcher=fetch,now=Date.now,liveConnector}={}) {
  const snapshotPath=path.join(root,'data/snapshot.json');
  const statePath=path.join(root,'../refresh-state.json');
  let state={nextAllowedAt:0,lastResult:null},inflight=null;
  let live={state:'off',message:'Saved snapshot loaded. Start live to listen for new captures.'};
  let stopWatch=null,liveGeneration=0,networkEpoch=0,writeQueue=Promise.resolve(),idleTimer=null,connectionTimer=null;
  const clients=new Set();
  const ready=fs.readFile(statePath,'utf8').then(raw=>{const s=JSON.parse(raw);if(Number.isFinite(s.nextAllowedAt)&&s.nextAllowedAt>=0){state=s;if(s.nextAllowedAt>now()&&['quota-exhausted','unavailable'].includes(s.lastResult))live={state:'paused',message:s.lastResult==='quota-exhausted'?'Firebase quota exhausted. Saved records are available; live will retry after cooldown.':'Live connection is cooling down. Showing saved records.'};}}).catch(()=>{});
  async function writeState(){await fs.writeFile(statePath,JSON.stringify(state,null,2)+'\n');}
  function status(){return {service:'possession-analytics-local',...state,busy:!!inflight,live};}
  function broadcast(event,data){for(const client of clients)client.write('event: '+event+'\ndata: '+JSON.stringify(data)+'\n\n');}
  function changed(){broadcast('state',status());}
  function stopLive(message='Live paused. Saved records remain available.',userPaused=false){
    clearTimeout(connectionTimer);
    liveGeneration++;if(stopWatch){stopWatch();stopWatch=null;}
    live={state:'off',message,userPaused};changed();
  }
  async function saveSnapshot(snapshot){
    const write=writeQueue.then(async()=>{const temp=snapshotPath+'.tmp';await fs.writeFile(temp,JSON.stringify(snapshot));await fs.rename(temp,snapshotPath);broadcast('snapshot',{savedAt:snapshot.meta.capturedAt});});
    writeQueue=write.catch(()=>{});return write;
  }
  async function pauseLive(error){
    clearTimeout(connectionTimer);
    const quota=error.status===429||String(error.code||'').includes('resource-exhausted');
    if(stopWatch){stopWatch();stopWatch=null;}liveGeneration++;
    state={nextAllowedAt:now()+retryDelay(error.retryAfter,now()),lastResult:quota?'quota-exhausted':'unavailable'};
    live={state:'paused',message:quota?'Firebase quota exhausted. Showing saved records; live check will retry after cooldown.':'Live connection unavailable. Showing saved records; retry after cooldown.'};
    try{await writeState();}catch{}changed();
  }
  async function startLive(){
    await ready;
    if(inflight)return {status:409,message:'A snapshot refresh is already running.'};
    if(['connecting','connected','reconnecting'].includes(live.state))return {status:202,message:'Live listener already active.'};
    if(state.nextAllowedAt>now()&&state.lastResult!=='success')return {status:429,message:'Live refresh is cooling down. Saved records remain available.'};
    const generation=++liveGeneration;
    live={state:'connecting',message:'Connecting to Firebase. Saved graphs remain visible.'};changed();
    try{
      // One bounded preflight detects quota exhaustion before the SDK can retry.
      const preflight=await fetcher(FIRESTORE+'sessions?pageSize=1',{signal:AbortSignal.timeout(20000)});
      if(!preflight.ok){const error=Error('Firebase is unavailable.');error.status=preflight.status;error.retryAfter=preflight.headers.get('Retry-After');throw error;}
      await preflight.arrayBuffer();
      if(generation!==liveGeneration)return {status:200,message:'Live connection canceled.'};
      const connector=liveConnector||require('./realtime.cjs').connectLive;
      connectionTimer=setTimeout(()=>{if(generation===liveGeneration)pauseLive(Error('Live connection timed out.'));},45000);
      connectionTimer.unref();
      const stop=connector({onReady:async data=>{
        if(generation!==liveGeneration)return;
        const epoch=networkEpoch;
        clearTimeout(connectionTimer);
        try{
          await saveSnapshot({meta:{source:'Firebase realtime listeners: possession-analytics',capturedAt:new Date(now()).toISOString(),recordScope:'Unfiltered live collection snapshot; builds and automation may be mixed.'},...data});
          if(generation!==liveGeneration||epoch!==networkEpoch)return;
          state={nextAllowedAt:0,lastResult:'live'};
          live={state:'connected',message:'Listening for new captures.',updatedAt:new Date(now()).toISOString()};changed();
        }catch(error){if(generation===liveGeneration)await pauseLive(error);}
      },onConnection:()=>{
        if(generation!==liveGeneration)return;
        networkEpoch++;
        live={state:'reconnecting',message:'Firebase is reconnecting. Showing the last saved records.'};changed();
        clearTimeout(connectionTimer);
        connectionTimer=setTimeout(()=>{if(generation===liveGeneration)pauseLive(Error('Live connection timed out.'));},45000);connectionTimer.unref();
      },onError:error=>{if(generation===liveGeneration)pauseLive(error);}});
      if(generation!==liveGeneration)stop();else stopWatch=stop;
      return {status:202,message:'Live connection started.'};
    }catch(error){if(generation===liveGeneration)await pauseLive(error);return {status:error.status===429?429:502,message:live.message};}
  }
  async function collection(name,budget) {
    const result=[],seen=new Set();let token='';
    do {
      if(seen.has(token)||seen.size>=40)throw Error('Pagination stopped safely; the previous snapshot is retained.');
      seen.add(token);
      const pageSize=Math.min(300,budget.remaining);
      if(pageSize<1)throw Error('Refresh reached the 8,000-record safety limit. The previous snapshot is retained.');
      const response=await fetcher(FIRESTORE+name+'?pageSize='+pageSize+(token?'&pageToken='+encodeURIComponent(token):''),{signal:AbortSignal.timeout(20000)});
      if(!response.ok){const error=Error(response.status===429?'Firebase quota is exhausted. Saved records are still available.':'Firebase returned '+response.status+'. Saved records are still available.');error.status=response.status;error.retryAfter=response.headers.get('Retry-After');throw error;}
      const body=await response.json();
      if(!body||typeof body!=='object'||(body.documents!==undefined&&!Array.isArray(body.documents)))throw Error('Firebase returned an invalid collection.');
      const docs=body.documents||[];budget.remaining-=docs.length;
      if(budget.remaining<0)throw Error('Refresh exceeded the record safety limit.');
      for(const doc of docs){if(!doc||typeof doc!=='object'||!doc.fields||!doc.name)throw Error('Firebase returned an invalid record.');result.push(parse(doc));}
      token=body.nextPageToken||'';
      if(typeof token!=='string')throw Error('Invalid pagination token.');
    }while(token);
    return result;
  }
  async function refresh() {
    await ready;
    if(['connecting','connected','reconnecting'].includes(live.state))return {status:409,message:'Live updates are active. Pause live before a one-time refresh.'};
    if(inflight)return inflight;
    if(state.nextAllowedAt>now())return {status:429,message:'Refresh is paused to protect Firebase quota. Saved records remain available.'};
    inflight=(async()=>{
      changed();
      try {
        const budget={remaining:8000};
        const sessions=await collection('sessions',budget),timings=await collection('timings',budget);
        const snapshot={meta:{source:'Public Firebase REST collections: possession-analytics',capturedAt:new Date(now()).toISOString(),recordScope:'Unfiltered collection snapshot; mixed builds and automation may be present.'},sessions,timings};
        // Only replace a complete two-collection snapshot. No writes are sent to Firebase.
        await saveSnapshot(snapshot);
        state={nextAllowedAt:now()+SIX_HOURS,lastResult:'success'};await writeState();
        return {status:200,message:'Snapshot refreshed.',sessions:sessions.length,timings:timings.length};
      } catch(error) {
        state={nextAllowedAt:now()+retryDelay(error.retryAfter,now()),lastResult:error.status===429?'quota-exhausted':'unavailable'};
        try{await writeState();}catch{/* The in-memory cooldown still protects this process. */}
        return {status:error.status===429?429:502,message:error.status?error.message:'Live data could not be refreshed. The previous saved snapshot remains available.'};
      }
    })();
    try{return await inflight;}finally{inflight=null;changed();}
  }
  const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.json':'application/json; charset=utf-8','.png':'image/png','.jpg':'image/jpeg','.gif':'image/gif','.zip':'application/zip','.md':'text/markdown; charset=utf-8'};
  const allowed=new Set(['/','/index.html','/style.css','/app.js','/analytics.js','/charts-model.js','/charts-ui.js','/beta-review.js','/icon.svg','/data/snapshot.json','/data/beta-source.json','/data/beta-survey.json','/data/beta-review.json','/beta-evidence.zip','/Beta_Gold_Analytics_Review.md']);
  for(const file of ['tutorial-before.jpg','tutorial-after.jpg','body-before.png','body-after.png','door-before.png','door-after.png','warehouse-beta.png','vault-gold.jpg','blink-guard.gif','B1-possession-duration.png','B2-forced-ejection.png','B3-attempt-outcomes.png','B4-completion-time.png','S1-S3-beta-survey.png'])allowed.add('/beta-assets/'+file);
  const server=http.createServer(async(req,res)=>{
    const json=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});res.end(JSON.stringify(data));};
    try {
      const address=server.address(),host='127.0.0.1:'+address.port,local='localhost:'+address.port;
      if(![host,local].includes(req.headers.host))return json(403,{message:'Local requests only.'});
      const url=new URL(req.url,'http://'+req.headers.host);
      if(url.pathname.startsWith('/api/')){
        if(req.headers.origin&&!['http://'+host,'http://'+local].includes(req.headers.origin))return json(403,{message:'Cross-origin refresh is not allowed.'});
        await ready;
        if(url.pathname==='/api/status'&&req.method==='GET')return json(200,status());
        if(url.pathname==='/api/events'&&req.method==='GET'){
          clearTimeout(idleTimer);res.writeHead(200,{'Content-Type':'text/event-stream','Cache-Control':'no-store','Connection':'keep-alive','X-Content-Type-Options':'nosniff'});
          clients.add(res);res.write('event: state\ndata: '+JSON.stringify(status())+'\n\n');
          const heartbeat=setInterval(()=>res.write(': keepalive\n\n'),15000);
          res.on('close',()=>{clearInterval(heartbeat);clients.delete(res);if(!clients.size){idleTimer=setTimeout(()=>stopLive('Live paused because no dashboard is open.'),30000);idleTimer.unref();}});
          return;
        }
        if(url.pathname==='/api/live/start'&&req.method==='POST'){const result=await startLive();return json(result.status,result);}
        if(url.pathname==='/api/live/stop'&&req.method==='POST'){stopLive(undefined,true);return json(200,{message:'Live paused.'});}
        if(url.pathname==='/api/refresh'&&req.method==='POST'){const result=await refresh();return json(result.status,result);}
        return json(405,{message:'Unsupported request.'});
      }
      if(req.method!=='GET'&&req.method!=='HEAD')return json(405,{message:'Read-only files.'});
      if(!allowed.has(url.pathname))return json(404,{message:'Not found.'});
      const file=path.join(root,url.pathname==='/'?'index.html':url.pathname.slice(1));
      const body=await fs.readFile(file);
      res.writeHead(200,{'Content-Type':types[path.extname(file)]||'application/octet-stream','Cache-Control':'no-store','X-Content-Type-Options':'nosniff','Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'none'; frame-ancestors 'none'"});
      res.end(req.method==='HEAD'?undefined:body);
    }catch{if(!res.headersSent)json(500,{message:'Local file could not be read.'});else res.end();}
  });
  server.on('close',()=>{clearTimeout(idleTimer);stopLive();for(const client of clients)client.end();clients.clear();});
  return {server,refresh,startLive,stopLive,status};
}
if(require.main===module){const port=Number(process.env.POSSESSION_ANALYTICS_PORT||8910);createApp().server.listen(port,'127.0.0.1',()=>console.log('POSSESSION Analytics Lab: http://127.0.0.1:'+port));}
module.exports={createApp,retryDelay};
