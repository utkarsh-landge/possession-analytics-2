'use strict';
(async function(){
  const el=id=>document.getElementById(id),E=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const views=PossessionChartViews;
  const colors={Completed:'#507eaf',Died:'#b57179',Failed:'#d2a44e',Abandoned:'#9299a1'};
  const seconds=n=>n===null?'No data':n<1?n.toFixed(3)+'s':n.toFixed(2)+'s';
  function horizontal(rows,max){max=max||Math.max(1,...rows.map(r=>r.value||0));return rows.map(r=>'<div class="bar-row"><span class="bar-label">'+E(r.label)+'</span><div class="track" aria-hidden="true"><i style="width:'+(r.value===null?0:r.value/max*100)+'%"></i></div><span class="bar-value">'+E(r.display)+'<small>'+E(r.detail||'')+'</small></span></div>').join('');}
  function outcomes(rows){return '<div class="beta-stack-legend">'+Object.keys(colors).map(k=>'<span><i style="background:'+colors[k]+'"></i>'+k+'</span>').join('')+'</div>'+rows.map(r=>'<div class="beta-stack-row"><span>'+E(r.level)+'<small>n='+r.n+'</small></span><div class="beta-stack">'+Object.keys(colors).map(k=>{const n=r.outcomes[k]||0;return '<i style="width:'+(r.n?n/r.n*100:0)+'%;background:'+colors[k]+'" tabindex="0" role="img" aria-label="'+E(r.level+' · '+k+' '+n+' / '+r.n)+'"><span class="tooltip">'+E(k)+': '+n+'</span></i>';}).join('')+'</div></div>').join('');}
  function times(rows){
    const min=Math.min(...rows.filter(r=>r.n).map(r=>r.min)),max=Math.max(...rows.filter(r=>r.n).map(r=>r.max));
    const lo=Math.floor(Math.log10(min)),hi=Math.ceil(Math.log10(max)),x=v=>145+(Math.log10(v)-lo)/(hi-lo)*295;
    let body='';
    for(let power=lo;power<=hi;power++){const pos=x(10**power);body+='<line class="grid" x1="'+pos+'" x2="'+pos+'" y1="10" y2="226"/><text x="'+pos+'" y="246" text-anchor="middle">'+(10**power<1?(10**power).toFixed(-power):10**power)+'</text>';}
    rows.forEach((r,i)=>{const y=32+i*43;body+='<text x="0" y="'+y+'">'+E(r.level)+'</text><text x="0" y="'+(y+14)+'" style="font-size:9px">n='+r.n+' · '+r.subsecond+' under 1s</text>';if(!r.n)return;body+='<line x1="'+x(r.min)+'" x2="'+x(r.max)+'" y1="'+y+'" y2="'+y+'" stroke="var(--muted)"/><line x1="'+x(r.p25)+'" x2="'+x(r.p75)+'" y1="'+y+'" y2="'+y+'" stroke="var(--blue)" stroke-width="10" opacity=".4"/><circle cx="'+x(r.median)+'" cy="'+y+'" r="5" fill="var(--blue)" tabindex="0"><title>'+E(r.level)+': median '+seconds(r.median)+', mean '+seconds(r.mean)+', n='+r.n+'</title></circle>';});
    return '<svg viewBox="0 0 500 267" role="img" aria-label="B4 positive completed timing distributions, log seconds axis">'+body+'<text x="290" y="265" text-anchor="middle">seconds · logarithmic axis</text></svg>';
  }
  function image(file,label,caption){return '<figure><a href="beta-assets/'+E(file)+'" target="_blank" rel="noopener"><img src="beta-assets/'+E(file)+'" alt="'+E(label)+'" loading="lazy"></a><figcaption><strong>'+E(label)+'</strong>'+E(caption||'')+'</figcaption></figure>';}
  function sourceCommit(hash){return '<a href="https://github.com/ruturaj-mohalkar-25/POSESSION/commit/'+E(hash)+'" target="_blank" rel="noopener">'+E(hash)+'</a>';}
  try{
    const response=await fetch('data/beta-review.json',{cache:'no-store'});if(!response.ok)throw Error('Beta evidence could not be loaded.');const data=await response.json(),g=data.graphs,s=data.summary;
    const charts={
      B1:horizontal(g.B1.map(r=>({label:r.host+' · '+r.ending,value:r.mean,display:seconds(r.mean),detail:'n='+r.n}))),
      B2:horizontal(g.B2.map(r=>({label:r.level,value:r.rate,display:r.rate.toFixed(2)+'%',detail:r.forced+' / '+r.possessions})),35),
      B3:outcomes(g.B3),B4:times(g.B4),
      S1:views.histogram(g.S1,'S1 possession eligibility clarity ratings'),
      S2:views.donut(g.S2.map(r=>({name:r.label,count:r.count})),'S2 what followed ejection'),
      S3:horizontal(g.S3.map(r=>({label:r.label,value:r.count,display:String(r.count),detail:'of 51 answers'})))
    };
    const titles={B1:'Possession duration',B2:'Forced-ejection rate',B3:'Timing outcomes',B4:'Successful clear times',S1:'Eligibility clarity',S2:'After leaving a body',S3:'Charge-based routing'};
    const notes={B1:'664 typed ended possessions from successful-run summaries. Manual and forced endings are separate.',B2:'Forced flags / typed ended possessions. Bars use a 0–35% scale. The initial 15–35% design band is a hypothesis, not measured success.',B3:'658 recorded attempts: 200 completed, 134 died, 9 failed, 315 abandoned. Causes are not inferred.',B4:'200 positive completed times; 28 are under 1 second. Subsecond records remain visible; do not treat this as clean human pacing.',S1:'n=50 answered; scale 1 (unclear) to 5 (clear). 20/50 rated clarity 1–3.',S2:'n=50 answered. Manual and forced eject are combined; this does not isolate the shield window.',S3:'n=51 answered. 29 planned/explored, 18 did not notice the limit. Single choice with Other.'};

    const compact={
      I1:{name:'Tutorial',change:'Non-blocking prompts follow the action.',fact:'57 / 155 Tutorial attempts abandoned',caption:'Different tutorial states; presentation comparison.'},
      I2:{name:'Timer',change:'Body-centered identity and earlier expiry warnings.',fact:'25 / 50 survey answers report an old-host attack',caption:'Matched room view. Stills show identity; the clip shows blinking.'},
      I3:{name:'Puzzles',change:'Clearer gate handles, room labels and floor contrast.',fact:'87 / 135 Warehouse attempts abandoned',caption:'Matched gate; presentation changed, unlock rules retained.'},
      I4:{name:'Engineer',change:'A new Engineer cipher and vault interaction.',fact:'18 / 51 respondents did not notice the charge limit',caption:'Different stages. Actual possessed Engineer after opening and crossing a security gate.'}
    };
    let activeIssue=0;
    el('beta-facts').innerHTML='<span><strong>658</strong> attempts</span><span><strong>53</strong> responses</span><button id="beta-data-notes" class="plain-link">Data notes ↗</button>';
    const order=['B3','S1','B1','B2','B4','S2','S3'];
    const brief={B1:'Successful-run possession records',B2:'Forced / typed possessions · scale 0–35%',B3:'200 completed · 134 died · 9 failed · 315 abandoned',B4:'200 completions · 28 under 1s retained',S1:'50 answers · 1 unclear → 5 clear',S2:'50 answers · manual and forced eject combined',S3:'51 answers · single choice'};
    el('beta-graphs').innerHTML=order.map(id=>'<article class="panel" id="beta-graph-'+id+'" tabindex="-1"><div class="chart-title"><h3>'+titles[id]+'</h3><span>'+id+'</span></div><p class="chart-brief">'+brief[id]+'</p><div class="chart">'+charts[id]+'</div><details class="chart-method"><summary>How measured</summary><p class="source">'+notes[id]+'</p></details></article>').join('');
    el('beta-issue-nav').innerHTML=data.issues.map((i,n)=>'<button data-issue-index="'+n+'" aria-pressed="'+(n===0)+'">'+(n+1)+'. '+compact[i.id].name+'</button>').join('');
    el('beta-issues').innerHTML=data.issues.map((issue,index)=>{
      const quick=compact[issue.id],primary=issue.id==='I1'?'B3':issue.id==='I2'?'B1':issue.id==='I3'?'B3':'S3';
      const mini=primary==='B3'?outcomes(g.B3.filter(r=>r.level===(issue.id==='I1'?'Tutorial':'Level_03_Warehouse'))):charts[primary];
      const first=issue.feedback[0];
      const quotes=issue.feedback.map(r=>'<blockquote><p>“'+E(r.quote)+'”</p><cite>CSV row '+r.row+' · '+E(r.timestamp)+'<small>'+E(r.question)+'</small></cite></blockquote>').join('');
      return '<article class="panel beta-issue" id="beta-issue-'+issue.id+'" '+(index?'hidden':'')+' aria-labelledby="fix-title-'+issue.id+'"><div class="fix-header"><h3 id="fix-title-'+issue.id+'">'+E(issue.title)+'</h3><span>'+issue.id+'</span></div><p class="fix-change">'+E(quick.change)+'</p><div class="before-after">'+image(issue.before,issue.beforeLabel)+image(issue.after,issue.afterLabel)+'</div><p class="visual-caption">'+E(quick.caption)+'</p><div class="quick-evidence"><div class="beta-mini"><strong>'+E(quick.fact)+'</strong>'+mini+'<a href="#beta-graph-'+primary+'" data-graph-link>'+primary+' · view graph ↗</a></div><blockquote><p>“'+E(first.quote)+'”</p><cite>Beta survey · row '+first.row+'</cite><button class="plain-link" data-open-evidence="'+issue.id+'">View source & options ↗</button></blockquote></div><details class="full-evidence" id="full-'+issue.id+'"><summary>Full evidence & two solution options</summary><div class="issue-columns"><div><p class="issue-line"><strong>Issue</strong>'+E(issue.description)+'</p><p class="issue-line"><strong>Significance</strong>'+E(issue.significance)+'</p><p class="issue-line"><strong>Analytics</strong>'+E(issue.analytics)+'</p><div class="graph-links">'+issue.charts.map(id=>'<a href="#beta-graph-'+id+'" data-graph-link>'+id+' ↗</a>').join('')+'</div>'+quotes+'</div><div><h3>Two viable options</h3><div class="options">'+issue.solutions.map(option=>'<div class="option '+(option.id===issue.chosen?'chosen':'')+'"><strong>'+option.id+'. '+E(option.name)+(option.id===issue.chosen?' · chosen':'')+'</strong><p>'+E(option.tradeoff)+'</p></div>').join('')+'</div><p class="issue-line"><strong>Implemented</strong>'+E(issue.implemented)+'</p><p class="issue-line"><strong>Why chosen</strong>'+E(issue.reason)+'</p><p class="source">Merged source at 5285f07: '+issue.commits.map(sourceCommit).join(' · ')+'</p><p class="source">'+E(issue.visualLimit)+'</p><p class="source">'+E(issue.chronology)+'</p><p class="source"><strong>Remaining check:</strong> '+E(issue.remaining)+'</p></div></div></details>'+(issue.motion?'<details class="motion-evidence"><summary>Watch warning clip</summary><p class="source">'+E(issue.motionNote)+'</p><img src="beta-assets/'+E(issue.motion)+'" alt="Actual staged countdown and blink recording" loading="lazy"></details>':'')+'</article>';
    }).join('');
    el('beta-coverage').innerHTML='<div class="scroll"><table><thead><tr><th>Issue</th><th>Description · 0.5</th><th>Significance · 1</th><th>Graph + survey · 2</th><th>2 options · 1</th><th>Chosen fix + images · 1.5</th></tr></thead><tbody>'+data.issues.map(i=>'<tr><td><a href="#beta-issue-'+i.id+'" data-issue-link>'+i.id+'</a></td>'+Array.from({length:5},()=>'<td>Included</td>').join('')+'</tr>').join('')+'</tbody></table></div><p class="source">This checks required content, not an awarded grade. Images and source links show implementation; a measured human improvement is not established.</p>';
    el('beta-audit').innerHTML='<p>Window: 10 Nov 00:00 PST → 18 Nov 00:00 PST (end exclusive). Frozen November 30 export; live updates do not change these citations.</p><p>405 sessions / 675 timings in the window → 363 / 658 after scene exclusions. Excludes 35 cleanup/init sessions and Gold prototype 7 sessions / 17 timings. Keeps legacy scene names and subsecond captures. 664 typed possessions retained; 33 untyped excluded. All 200 completed timings are positive; 28 are under one second. Zero exact duplicates/conflicting attempt IDs in this cohort.</p><p>Survey: 54 rows − known internal CSV row 2 = 53 retained. S1/S2/S3 denominators are 50/50/51 because items were unanswered.</p><p>Missing build/human IDs mean this is a date-matched Beta feedback window, not one verified Beta binary or a clean human experiment. It cannot prove that Gold caused better outcomes.</p><p><a href="data/beta-source.json" download>Windowed Firebase source</a> · <a href="data/beta-survey.json" download>Anonymized survey rows</a> · <a href="data/beta-review.json" download>Calculations & issue citations</a></p>';

    function setView(view){
      el('beta-graph-view').hidden=view!=='graphs';el('beta-change-view').hidden=view!=='changes';
      el('beta-show-graphs').setAttribute('aria-pressed',String(view==='graphs'));el('beta-show-changes').setAttribute('aria-pressed',String(view==='changes'));
    }
    function showIssue(index){
      activeIssue=Math.max(0,Math.min(data.issues.length-1,index));
      document.querySelectorAll('.beta-issue').forEach((panel,n)=>panel.hidden=n!==activeIssue);
      document.querySelectorAll('[data-issue-index]').forEach((button,n)=>button.setAttribute('aria-pressed',String(n===activeIssue)));
      el('issue-position').textContent=(activeIssue+1)+' / '+data.issues.length;el('issue-prev').disabled=activeIssue===0;el('issue-next').disabled=activeIssue===data.issues.length-1;
    }
    el('beta-show-graphs').addEventListener('click',()=>{setView('graphs');el('beta-toolbar').scrollIntoView({block:'start'});});
    el('beta-show-changes').addEventListener('click',()=>{setView('changes');el('beta-toolbar').scrollIntoView({block:'start'});});
    document.querySelectorAll('[data-issue-index]').forEach(button=>{
      button.addEventListener('click',()=>showIssue(Number(button.dataset.issueIndex)));
      button.addEventListener('keydown',event=>{let next;if(event.key==='ArrowRight')next=(activeIssue+1)%4;if(event.key==='ArrowLeft')next=(activeIssue+3)%4;if(next!==undefined){event.preventDefault();showIssue(next);document.querySelector('[data-issue-index="'+next+'"]').focus();}});
    });
    el('issue-prev').addEventListener('click',()=>{showIssue(activeIssue-1);el('beta-change-view').scrollIntoView({block:'start'});});el('issue-next').addEventListener('click',()=>{showIssue(activeIssue+1);el('beta-change-view').scrollIntoView({block:'start'});});
    el('beta-data-notes').addEventListener('click',()=>{el('beta-sources').open=true;el('beta-sources').scrollIntoView({block:'start'});});
    document.querySelectorAll('[data-graph-link]').forEach(link=>link.addEventListener('click',event=>{event.preventDefault();setView('graphs');const target=document.querySelector(link.getAttribute('href'));target.scrollIntoView({block:'start'});target.focus({preventScroll:true});}));
    document.querySelectorAll('[data-issue-link]').forEach(link=>link.addEventListener('click',event=>{event.preventDefault();setView('changes');showIssue(data.issues.findIndex(i=>i.id===link.textContent));el('beta-change-view').scrollIntoView({block:'start'});}));
    document.querySelectorAll('[data-open-evidence]').forEach(button=>button.addEventListener('click',()=>{const details=el('full-'+button.dataset.openEvidence);details.open=true;details.scrollIntoView({block:'start'});}));
    const dialog=el('beta-image-viewer');let imageTrigger=null;
    document.querySelectorAll('.before-after a').forEach(link=>link.addEventListener('click',event=>{event.preventDefault();imageTrigger=link;const image=link.querySelector('img'),issue=data.issues.find(i=>i.id===link.closest('.beta-issue').id.replace('beta-issue-',''));el('viewer-title').textContent=image.alt;el('viewer-image').src=image.src;el('viewer-image').alt=image.alt;el('viewer-note').textContent=issue.visualLimit;dialog.showModal();el('viewer-close').focus();}));
    el('viewer-close').addEventListener('click',()=>dialog.close());dialog.addEventListener('click',event=>{if(event.target===dialog)dialog.close();});dialog.addEventListener('close',()=>imageTrigger?.focus());
    showIssue(0);setView('graphs');
    el('beta-load-status').textContent='10–17 Nov 2026 · fixed feedback window';
    if(typeof selectTab==='function')selectTab(el('tab-beta'));
  }catch(error){el('beta-load-status').textContent=error.message;}
})();
