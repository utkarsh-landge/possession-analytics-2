'use strict';

// Firebase's end-user client respects the existing public read rules. No admin
// credential is used and this module never calls a write method.
function connectLive({onReady,onError,onConnection=()=>{},subscribe,cleanup}={}) {
  let stopSDK=cleanup||(()=>{}),closed=false;
  const stops=[],latest={},ready=new Set();
  function stop(){if(closed)return;closed=true;for(const unsubscribe of stops)unsubscribe();Promise.resolve(stopSDK()).catch(()=>{});}
  function fail(error){if(closed)return;onError(error);stop();}
  if(!subscribe){
    const {initializeApp,deleteApp}=require('firebase/app');
    const {getFirestore,collection,query,limit,onSnapshot,terminate}=require('firebase/firestore');
    const app=initializeApp({projectId:'possession-analytics'},'possession-local-'+Date.now());
    const db=getFirestore(app);
    subscribe=(name,next,error)=>onSnapshot(query(collection(db,name),limit(8001)),{includeMetadataChanges:true},next,error);
    stopSDK=async()=>{await terminate(db);await deleteApp(app);};
  }
  function normalize(value){
    if(value&&typeof value.toDate==='function')return value.toDate().toISOString();
    if(Array.isArray(value))return value.map(normalize);
    if(value&&typeof value==='object')return Object.fromEntries(Object.entries(value).map(([k,v])=>[k,normalize(v)]));
    return value;
  }
  for(const name of ['sessions','timings']){
    if(closed)break;
    const unsubscribe=subscribe(name,snapshot=>{
      if(closed)return;
      if(snapshot.metadata?.fromCache){ready.delete(name);onConnection({state:'reconnecting'});return;}
      if(!Array.isArray(snapshot.docs)){fail(Error('Invalid live snapshot.'));return;}
      latest[name]=snapshot.docs.map(doc=>({...normalize(doc.data()),_id:doc.ref.path}));ready.add(name);
      if(Object.values(latest).reduce((n,rows)=>n+rows.length,0)>8000){fail(Error('Live snapshot exceeds the 8,000-record safety limit.'));return;}
      if(ready.size===2)onReady({sessions:latest.sessions,timings:latest.timings});
    },fail);
    stops.push(unsubscribe);
    if(closed)unsubscribe();
  }
  return stop;
}
module.exports={connectLive};
