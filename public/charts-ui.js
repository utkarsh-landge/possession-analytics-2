(function(root){
  'use strict';
  const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const palette=['#507eaf','#b57179','#d2a44e','#879b7d','#9299a1'];
  const count=n=>Number(n).toLocaleString('en-US');
  const empty=()=>'<p class="empty">No matching observations.</p>';
  const svg=(label,body,height=240)=>'<svg viewBox="0 0 500 '+height+'" role="img" aria-label="'+esc(label)+'">'+body+'</svg>';
  function donut(rows,label){
    rows=rows.filter(r=>Number.isFinite(r.count)&&r.count>=0);
    const total=rows.reduce((a,r)=>a+r.count,0);if(!total)return empty();
    let offset=0;
    const rings=rows.map((r,i)=>{const part=r.count/total*100;const ring='<circle cx="100" cy="100" r="65" pathLength="100" fill="none" stroke="'+palette[i%palette.length]+'" stroke-width="23" stroke-dasharray="'+part+' '+(100-part)+'" stroke-dashoffset="'+(-offset)+'" transform="rotate(-90 100 100)" tabindex="0"><title>'+esc(r.name)+': '+count(r.count)+' ('+part.toFixed(1)+'%)</title></circle>';offset+=part;return ring;}).join('');
    const plot='<svg viewBox="0 0 200 200" role="img" aria-label="'+esc(label)+', '+count(total)+' observations">'+rings+'<text x="100" y="98" text-anchor="middle" style="font-size:23px;fill:var(--ink)">'+count(total)+'</text><text x="100" y="119" text-anchor="middle" style="font-size:11px">records</text></svg>';
    return '<div class="donut">'+plot+'<ul class="legend">'+rows.map((r,i)=>'<li><i style="background:'+palette[i%palette.length]+'"></i><span>'+esc(r.name)+'</span><strong>'+count(r.count)+' <small>'+ (r.count/total*100).toFixed(1)+'%</small></strong></li>').join('')+'</ul></div>';
  }
  function activity(input){
    if(!input.length)return empty();
    const lookup=new Map(input.map(r=>[r.date,r.total]));
    const first=Date.parse(input[0].date+'T00:00:00Z'),last=Date.parse(input.at(-1).date+'T00:00:00Z');
    const rows=[];
    if((last-first)/86400000>3660)return empty();
    for(let time=first;time<=last;time+=86400000){const date=new Date(time).toISOString().slice(0,10);rows.push({date,count:lookup.get(date)||0});}
    const max=Math.max(1,...rows.map(r=>r.count)),left=40,top=16,w=440,h=170;
    const x=i=>left+(rows.length===1?w/2:i/(rows.length-1)*w),y=v=>top+h-v/max*h;
    let body='';
    for(let step=0;step<=4;step++){const value=max*step/4,py=y(value);body+='<line class="grid" x1="'+left+'" x2="480" y1="'+py+'" y2="'+py+'"/><text x="31" y="'+(py+4)+'" text-anchor="end">'+Math.round(value)+'</text>';}
    const points=rows.map((r,i)=>x(i)+','+y(r.count)).join(' ');
    body+='<polygon class="data-area" points="'+x(0)+','+(top+h)+' '+points+' '+x(rows.length-1)+','+(top+h)+'"/><polyline class="data-line" points="'+points+'"/>';
    for(const [i,r] of rows.entries())body+='<circle class="dot" cx="'+x(i)+'" cy="'+y(r.count)+'" r="4" tabindex="0"><title>'+r.date+': '+count(r.count)+' attempts</title></circle>';
    for(const i of [...new Set([0,Math.floor((rows.length-1)/2),rows.length-1])])body+='<text x="'+x(i)+'" y="211" text-anchor="middle">'+rows[i].date.slice(5)+'</text>';
    return svg('Timing attempts by UTC day',body,230);
  }
  function histogram(rows,label){
    const total=rows.reduce((s,r)=>s+r.count,0);if(!total)return empty();
    const max=Math.max(1,...rows.map(r=>r.count)),w=425/rows.length;
    let body='';
    for(let i=0;i<=4;i++){const value=max*i/4,y=185-value/max*155;body+='<line class="grid" x1="42" x2="485" y1="'+y+'" y2="'+y+'"/><text x="34" y="'+(y+4)+'" text-anchor="end">'+Math.round(value)+'</text>';}
    rows.forEach((r,i)=>{const x=48+i*w,h=r.count/max*155;body+='<rect x="'+x+'" y="'+(185-h)+'" width="'+Math.max(8,w-14)+'" height="'+h+'" fill="var(--blue)" rx="1" tabindex="0"><title>'+esc(r.label)+': '+count(r.count)+'</title></rect><text x="'+(x+(w-14)/2)+'" y="'+(177-h)+'" text-anchor="middle">'+count(r.count)+'</text><text x="'+(x+(w-14)/2)+'" y="209" text-anchor="middle">'+esc(r.label.replace(' s',''))+'</text>';});
    return svg(label,body,235);
  }
  function range(rows,format){
    const max=Math.max(1,...rows.map(r=>r.p75||0));const height=rows.length*43+35;
    let body='';
    rows.forEach((r,i)=>{const y=22+i*43;body+='<text x="0" y="'+(y+4)+'">'+esc(r.label.replace(/ ·.*/,''))+'</text>';
      if(r.median===null){body+='<text x="160" y="'+(y+4)+'">No data</text>';return;}
      const x=v=>125+v/max*270;
      body+='<line x1="125" x2="395" y1="'+y+'" y2="'+y+'" class="grid"/><line x1="'+x(r.p25)+'" x2="'+x(r.p75)+'" y1="'+y+'" y2="'+y+'" stroke="var(--blue)" stroke-width="9" opacity=".4"/><circle cx="'+x(r.median)+'" cy="'+y+'" r="5" fill="var(--blue)" tabindex="0"><title>'+esc(r.label)+': p25 '+esc(format(r.p25))+', median '+esc(format(r.median))+', p75 '+esc(format(r.p75))+', n='+r.clearN+'</title></circle><text x="410" y="'+(y+4)+'">'+esc(format(r.median))+' · n='+r.clearN+'</text>';
    });
    body+='<text x="125" y="'+(height-5)+'">0s</text><text x="395" y="'+(height-5)+'" text-anchor="end">'+esc(format(max))+'</text>';
    return svg('Completed attempt duration: 25th, 50th and 75th percentiles',body,height);
  }
  const api={donut,activity,histogram,range};root.PossessionChartViews=api;if(typeof module!=='undefined'&&module.exports)module.exports=api;
})(typeof globalThis!=='undefined'?globalThis:this);
