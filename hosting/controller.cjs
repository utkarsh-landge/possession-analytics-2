'use strict';
const BASE='https://firestore.googleapis.com/v1/projects/possession-analytics/databases/(default)/documents/';
const CACHE='possession-analytics-2-snapshot',STATE='possession-analytics-2-state';
const SIX_HOURS=21600000;
function createHostedController({fetcher,connect,parse,storage,now=Date.now,setTimer=setTimeout,clearTimer=clearTimeout}){
  const read=key=>{try{return JSON.parse(storage?.getItem(key));}catch{return null;}};
  const write=(key,value)=>{try{storage?.setItem(key,JSON.stringify(value));}catch{/* In-memory saved records remain usable when storage is full. */}};
  const valid=d=>d&&Array.isArray(d.sessions)&&Array.isArray(d.timings);
  let snapshot=read(CACHE);if(!valid(snapshot))snapshot=null;
  const saved=read(STATE);
  let state={service:'possession-analytics-hosted',nextAllowedAt:Number.isFinite(saved?.nextAllowedAt)?saved.nextAllowedAt:0,lastResult:saved?.lastResult||null,live:{state:'idle',message:'Saved snapshot loaded. Choose a live graph tab to connect.'}};
  let enabled=false,generation=0,stopWatch=null,timer=null,refreshing=null;
  const observers=new Set();
  const status=()=>({...state,live:{...state.live},busy:!!refreshing});
  const emit=()=>{for(const o of observers)o.state(status());};
  function delay(header){const n=header&&/^\d+$/.test(header)?Number(header)*1000:header?Date.parse(header)-now():600000;return Math.min(SIX_HOURS,Math.max(60000,Number.isFinite(n)?n:600000));}
  function saveState(){write(STATE,{nextAllowedAt:state.nextAllowedAt,lastResult:state.lastResult});}
  function detach(){generation++;clearTimer(timer);if(stopWatch){stopWatch();stopWatch=null;}}
  function pause(error){
    detach();const quota=error.status===429||String(error.code||'').includes('resource-exhausted');
    state={...state,nextAllowedAt:now()+delay(error.retryAfter),lastResult:quota?'quota-exhausted':'unavailable',live:{state:'paused',message:quota?'Firebase quota reached. Saved records stay available; live will retry after cooldown.':'Live connection unavailable. Saved records stay available.'}};saveState();emit();
  }
  function save(data,source='Firebase browser realtime: possession-analytics'){
    if(!valid(data)||data.sessions.length+data.timings.length>8000)throw Error('Snapshot could not be completed safely.');
    snapshot={meta:{source,capturedAt:new Date(now()).toISOString(),recordScope:'Unfiltered recorded captures; builds and possible automation are mixed.'},sessions:data.sessions,timings:data.timings};
    write(CACHE,snapshot);for(const o of observers)o.snapshot();
  }
  function watchdog(version){clearTimer(timer);timer=setTimer(()=>{if(version===generation)pause(Error('Live connection timed out.'));},45000);}
  async function start(){
    if(!enabled)return{status:202,message:'Choose a live graph tab to connect.'};
    if(['connected','connecting','reconnecting'].includes(state.live.state))return{status:202,message:'Live already active.'};
    if(refreshing)return{status:409,message:'A refresh is already running.'};
    if(state.nextAllowedAt>now()&&state.lastResult!=='success')return{status:429,message:'Live is cooling down. Saved records remain available.'};
    const version=++generation;state={...state,live:{state:'connecting',message:'Connecting to Firebase…'}};emit();
    try{
      const response=await fetcher(BASE+'sessions?pageSize=1',{signal:AbortSignal.timeout(20000)});
      if(!response.ok){const error=Error('Firebase returned '+response.status);error.status=response.status;error.retryAfter=response.headers.get('Retry-After');throw error;}
      await response.arrayBuffer();if(version!==generation)return{status:200,message:'Connection canceled.'};
      watchdog(version);
      const stop=connect({onReady:data=>{
        if(version!==generation)return;
        try{save(data);clearTimer(timer);state={...state,nextAllowedAt:0,lastResult:'live',live:{state:'connected',message:'Listening for new captures.',updatedAt:new Date(now()).toISOString()}};saveState();emit();}catch(error){pause(error);}
      },onConnection:()=>{if(version!==generation)return;state={...state,live:{state:'reconnecting',message:'Reconnecting. Showing saved records.'}};watchdog(version);emit();},onError:error=>{if(version===generation)pause(error);}});
      if(version===generation)stopWatch=stop;else stop();
      return{status:202,message:'Live connection started.'};
    }catch(error){if(version===generation)pause(error);return{status:error.status===429?429:502,message:state.live.message};}
  }
  async function collection(name,budget){
    let token='';const seen=new Set(),rows=[];
    do{
      if(seen.has(token)||seen.size>=40||budget.remaining<1)throw Error('Refresh stopped safely; saved records retained.');seen.add(token);
      const response=await fetcher(BASE+name+'?pageSize='+Math.min(300,budget.remaining)+(token?'&pageToken='+encodeURIComponent(token):''),{signal:AbortSignal.timeout(20000)});
      if(!response.ok){const e=Error('Firebase returned '+response.status);e.status=response.status;e.retryAfter=response.headers.get('Retry-After');throw e;}
      const body=await response.json();if(body.documents!==undefined&&!Array.isArray(body.documents))throw Error('Invalid source collection.');
      const docs=body.documents||[];budget.remaining-=docs.length;if(budget.remaining<0)throw Error('Record safety limit reached.');
      for(const doc of docs){if(!doc?.fields||!doc.name)throw Error('Invalid source record.');rows.push(parse(doc));}
      token=body.nextPageToken||'';if(typeof token!=='string')throw Error('Invalid page token.');
    }while(token);
    return rows;
  }
  async function refresh(){
    if(refreshing)return refreshing;
    if(['connected','connecting','reconnecting'].includes(state.live.state))return{status:409,message:'Pause live before a one-time refresh.'};
    if(state.nextAllowedAt>now())return{status:429,message:'Refresh is cooling down. Saved records remain available.'};
    refreshing=(async()=>{try{const budget={remaining:8000};const sessions=await collection('sessions',budget),timings=await collection('timings',budget);save({sessions,timings},'Firebase public REST refresh: possession-analytics');state={...state,nextAllowedAt:now()+SIX_HOURS,lastResult:'success',live:{state:'off',message:'Fresh snapshot saved.'}};saveState();return{status:200,message:'Snapshot saved.'};}catch(error){pause(error);return{status:error.status===429?429:502,message:state.live.message};}})();
    try{return await refreshing;}finally{refreshing=null;emit();}
  }
  return{
    status,start,refresh,
    enable(){if(enabled)return;enabled=true;state={...state,live:state.nextAllowedAt>now()&&state.lastResult!=='success'?{state:'paused',message:'Live is cooling down. Saved records remain available.'}:{state:'off',message:'Saved records loaded. Live connection starting…'}};emit();},
    stop(){detach();state={...state,live:{state:'off',message:'Live paused. Saved records remain available.',userPaused:true}};emit();return{status:200,message:'Live paused.'};},
    subscribe(onState,onSnapshot){const observer={state:onState,snapshot:onSnapshot};observers.add(observer);onState(status());return()=>observers.delete(observer);},
    async getSnapshot(){if(snapshot)return snapshot;const response=await fetcher('data/snapshot.json',{cache:'no-store'});if(!response.ok)throw Error('Saved records unavailable.');const data=await response.json();if(!valid(data))throw Error('Invalid saved snapshot.');snapshot=data;return snapshot;}
  };
}
module.exports={createHostedController};
