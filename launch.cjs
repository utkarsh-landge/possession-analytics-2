'use strict';
const {execFile}=require('node:child_process');
const {createApp}=require('./server.cjs');
const port=Number(process.env.POSSESSION_ANALYTICS_PORT||8910),url='http://127.0.0.1:'+port+'/';
const open=()=>execFile('open',[url],()=>{});
(async()=>{
  try{const response=await fetch(url+'api/status',{signal:AbortSignal.timeout(700)});if((await response.json()).service==='possession-analytics-local'){console.log('Dashboard already running: '+url);open();return;}}catch{}
  const {server}=createApp();server.on('error',error=>{console.error('Could not start the local dashboard: '+error.message);process.exitCode=1;});
  server.listen(port,'127.0.0.1',()=>{console.log('POSSESSION Analytics: '+url);open();});
})();
