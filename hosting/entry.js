import {initializeApp} from 'firebase/app';
import {initializeFirestore,persistentLocalCache,persistentMultipleTabManager,collection,query,limit,onSnapshot} from 'firebase/firestore';
import {connectLive} from '../realtime.cjs';
import {createHostedController} from './controller.cjs';

let database;
function connect(callbacks){
  if(!database){const app=initializeApp({projectId:'possession-analytics'},'possession-analytics-2-web');database=initializeFirestore(app,{localCache:persistentLocalCache({tabManager:persistentMultipleTabManager()})});}
  return connectLive({...callbacks,subscribe:(name,next,error)=>onSnapshot(query(collection(database,name),limit(8001)),{includeMetadataChanges:true},next,error),cleanup:()=>{}});
}
let storage;try{storage=window.localStorage;}catch{}
window.PossessionHostedLive=createHostedController({fetcher:window.fetch.bind(window),connect,parse:window.PossessionAnalytics.parse,storage});
