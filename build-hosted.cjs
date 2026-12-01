'use strict';
const fs=require('node:fs/promises'),path=require('node:path'),esbuild=require('esbuild');
(async()=>{
  const out=path.join(__dirname,'docs');await fs.rm(out,{recursive:true,force:true});await fs.cp(path.join(__dirname,'public'),out,{recursive:true});
  const index=path.join(out,'index.html');let html=await fs.readFile(index,'utf8');
  html=html.replace('data-theme="light"','data-theme="light" data-mode="hosted"').replace('<script defer src="app.js"></script>','<script defer src="hosted-live.js"></script><script defer src="app.js"></script>');
  await fs.writeFile(index,html);await fs.writeFile(path.join(out,'.nojekyll'),'');
  await esbuild.build({entryPoints:[path.join(__dirname,'hosting/entry.js')],bundle:true,minify:true,platform:'browser',format:'iife',target:['es2022'],outfile:path.join(out,'hosted-live.js'),legalComments:'eof'});
  console.log('Independent live website prepared in docs/');
})().catch(error=>{console.error(error.message);process.exitCode=1;});
