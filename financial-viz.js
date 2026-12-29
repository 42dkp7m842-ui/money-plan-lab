/* Local-only financial visualization. No network or storage changes. */
'use strict';
const FinancialViz=(()=>{
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const finite=v=>typeof v==='number'&&Number.isFinite(v);
 const money=v=>finite(v)?(v<0?'−':'')+Math.round(Math.abs(v)).toLocaleString('ja-JP')+'円':'未確認';
 const signed=v=>finite(v)?(v>0?'+':'')+money(v):'未確認';
 const label=r=>String(r.date||r.month||'');
 const short=r=>r.date?label(r).slice(5).replace('-','/'):label(r).slice(2).replace('-','/');
 const dateNum=r=>Date.parse((r.date||r.month+'-01')+'T00:00:00Z');
 const bounds=(values)=>{
  const a=Math.min(0,...values.filter(finite)),b=Math.max(0,...values.filter(finite));
  const raw=Math.max(1,(b-a)/4),power=10**Math.floor(Math.log10(raw)),step=([1,2,2.5,5,10].find(n=>n*power>=raw)||10)*power;
  const lo=Math.floor(a/step)*step,hi=Math.max(lo+step,Math.ceil(b/step)*step);
  return {lo,hi,step};
 };

 // Connect samples with a shape-preserving cubic. Equal values and reversals
 // have horizontal tangents. Time intervals need not be evenly spaced.
 function curve(points){
  if(!points.length)return '';
  const widths=[],slopes=[];
  for(let i=1;i<points.length;i++){
   const dx=points[i][0]-points[i-1][0];
   widths.push(dx);
   slopes.push(dx>0?(points[i][1]-points[i-1][1])/dx:0);
  }
  const tangent=i=>{
   if(i===0)return slopes[0]||0;
   if(i===slopes.length)return slopes[i-1]||0;
   const a=slopes[i-1],b=slopes[i];
   if(a*b<=0)return 0;
   const w=2*widths[i]+widths[i-1],v=widths[i]+2*widths[i-1];
   return (w+v)/(w/a+v/b);
  };
  let d='M'+points[0].join(' ');
  for(let i=1;i<points.length;i++){
   const [x0,y0]=points[i-1],[x1,y1]=points[i],h=widths[i-1]/3;
   if(h<=0){d+='M'+x1+' '+y1;continue}
   d+='C'+[x0+h,y0+h*tangent(i-1),x1-h,y1-h*tangent(i),x1,y1].join(' ');
  }
  return d;
 }

 // Reuse the identical curve for the stroke and its wash. Never join a gap
 // or interpolate across two records with the same timestamp.
 let nextWash=0;
 function trend(points,baseline,tone='main',shade=true){
  const runs=[];
  let run=null;
  for(const point of points){
   if(!point||!finite(point[0])||!finite(point[1])){run=null;continue}
   if(!run||point[0]<=run.at(-1)[0]){run=[];runs.push(run)}
   run.push(point);
  }
  let paths='',area='',dots='',top=baseline,bottom=baseline;
  for(const part of runs){
   const [start,y]=part[0];
   if(part.length===1){
    dots+=`<circle class="fv-single fv-${tone}" cx="${start}" cy="${y}" r="2.8"/>`;
    continue;
   }
   const d=curve(part);
   paths+=d;
   if(shade){
    for(const [,v] of part){top=Math.min(top,v);bottom=Math.max(bottom,v)}
    area+=d+`L${part.at(-1)[0]} ${baseline}H${start}Z`;
   }
  }
  let wash='';
  if(area&&top<bottom){
   const id='mpl-wash-'+(++nextWash),zero=(baseline-top)/(bottom-top);
   const stop=(at,opacity)=>`<stop offset="${at}" stop-color="var(--report-line)" stop-opacity="${opacity}"/>`;
   wash=`<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" x2="0" y1="${top}" y2="${bottom}">${top<baseline?stop(0,.16):''}${stop(zero,.005)}${bottom>baseline?stop(1,.14):''}</linearGradient></defs><path class="fv-wash" d="${area}" fill="url(#${id})"/>`;
  }
  return wash+(paths?`<path class="fv-line fv-${tone}" d="${paths}"/>`:'')+dots;
 }

 function rowsFor(c,period){
  const rows=(c.rows||[]).filter(r=>r&&label(r));
  if(c.kind==='liquidity'&&period===30&&rows.length){const start=dateNum(rows[0]);return rows.filter(r=>dateNum(r)-start<=30*86400000)}
  if(c.kind==='strategy')return rows.slice(0,period);
  if(c.kind==='monthly')return rows.slice(-period);
  return rows;
 }
 function seriesFor(c,mode){
  if(c.kind==='liquidity')return mode==='cash'?[{key:'cash',name:'日末現預金',tone:'main'}]:[{key:'free',name:'日末自由残高',tone:'main'},{key:'low',name:'日中最低自由残高',tone:'secondary'}];
  if(c.kind==='strategy')return mode==='loan'?[{key:'loan',name:'借入残元本',tone:'main'}]:mode==='cash'?[{key:'cash',name:'月末現預金',tone:'main'}]:[{key:'free',name:'月末自由残高',tone:'main'}];
  if(c.kind==='monthly')return [{key:'income',name:'収入',tone:'main'},{key:'expense',name:'生活支出（概算）',tone:'secondary'}];
  return [{key:'net',name:'純資産（登録分）',tone:'main'}];
 }
 function defaultIndex(c,rows,mode){
  if(c.kind==='liquidity'&&mode!=='cash')return rows.reduce((i,r,j)=>finite(r.low)&&(!finite(rows[i]?.low)||r.low<rows[i].low)?j:i,0);
  return Math.max(0,rows.length-1);
 }

 // A financial bridge, grouped by cash-flow category (not a time-series).
 // Opening is the balance before the first day's events, closing is engine output.
 function bridge(c,rows,mode){
  const key=mode==='cash'?'cash':'free',valid=rows.filter(r=>finite(r[key]));
  if(!valid.length)return [];
  const first=valid[0],last=valid.at(-1),events=valid.flatMap(r=>(r.events||[]).map(e=>({...e,date:r.date})));
  const delta=e=>(finite(e.delta)?e.delta:0)-(mode==='cash'?0:(finite(e.reservation)?e.reservation:0));
  const opening=first[key]-(first.events||[]).reduce((n,e)=>n+delta(e),0);
  const groups=[{name:'収入',key:'income',events:[]},{name:'カード',key:'card',events:[]},{name:'支出・返済',key:'expense',events:[]},{name:'貯金確保',key:'saving',events:[]}];
  // Separate reservations even if a future event has a cash delta as well.
  for(const e of events){
   const d=finite(e.delta)?e.delta:0;
   if(d!==0)groups[d>0?0:e.kind==='card'?1:2].events.push({...e,change:d});
   if(mode!=='cash'&&finite(e.reservation)&&e.reservation!==0)groups[3].events.push({...e,change:-e.reservation});
  }
  let balance=opening;
  const bars=[{name:'期首',from:0,to:opening,amount:opening,key:'total',events:[],date:first.date}];
  for(const g of groups){if(!g.events.length)continue;const amount=g.events.reduce((n,e)=>n+e.change,0);bars.push({...g,from:balance,to:balance+amount,amount});balance+=amount}
  const gap=last[key]-balance;
  if(Math.abs(gap)>.0001){bars.push({name:'照合差額',from:balance,to:last[key],amount:gap,key:'reconcile',events:[]});balance=last[key]}
  bars.push({name:'期末',from:0,to:last[key],amount:last[key],key:'total',events:[],date:last.date});
  return bars;
 }
 function bridgePlot(c,rows,mode,selected=null){
  const bars=bridge(c,rows,mode);if(!bars.length)return '<p class="note">予測残高が未確認です。</p>';
  const {lo,hi,step}=bounds(bars.flatMap(b=>[b.from,b.to])),L=41,R=397,T=27,B=174,W=410,H=205;
  const y=v=>B-(v-lo)*(B-T)/(hi-lo),slot=(R-L)/bars.length,bw=Math.min(30,slot*.54),x=i=>L+slot*(i+.5);
  const unit=v=>new Intl.NumberFormat('ja-JP',{maximumFractionDigits:4}).format(v/10000);
  const tick=Array.from({length:Math.round((hi-lo)/step)+1},(_,i)=>lo+i*step).map(v=>'<line class="fv-grid'+(v===0?' fv-zero':'')+'" x1="'+L+'" x2="'+R+'" y1="'+y(v)+'" y2="'+y(v)+'"/><text x="'+(L-7)+'" y="'+(y(v)+3)+'" text-anchor="end">'+esc(unit(v))+'</text>').join('');
  const pieces=bars.map((b,i)=>{
   const top=y(Math.max(b.from,b.to)),height=Math.abs(y(b.from)-y(b.to)),tone=b.key==='total'?'total':b.amount>=0?'gain':'loss';
   const value=(b.key!=='total'&&b.amount>0?'+':'')+unit(b.amount);
   return (i<bars.length-1?'<line class="bridge-link" x1="'+(x(i)+bw/2)+'" x2="'+(x(i+1)-bw/2)+'" y1="'+y(b.to)+'" y2="'+y(b.to)+'"/>':'')+
   (height===0?'<line class="bridge-empty" x1="'+(x(i)-bw/2)+'" x2="'+(x(i)+bw/2)+'" y1="'+y(b.to)+'" y2="'+y(b.to)+'"/>':'<rect rx="1.7" class="bridge-bar bridge-'+tone+(selected===i?' bridge-active':'')+'" x="'+(x(i)-bw/2)+'" y="'+top+'" width="'+bw+'" height="'+height+'"/>')+
   '<text class="bridge-number" x="'+x(i)+'" y="'+(top-6)+'" text-anchor="middle">'+esc(value)+'</text><text class="bridge-label" x="'+x(i)+'" y="192" text-anchor="middle">'+esc(b.name)+'</text>';
  }).join('');
  const hits=bars.map((b,i)=>'<rect class="fv-hit" data-fv-bridge="'+i+'" x="'+(L+i*slot)+'" y="0" width="'+slot+'" height="'+H+'"><title>'+esc(b.name+' '+signed(b.amount))+'</title></rect>').join('');
  return '<svg class="fv-plot bridge-plot" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="資金増減のウォーターフォール。項目別集計、時系列ではありません。下の増減内訳でも確認できます。"><text x="4" y="11">万円</text>'+tick+pieces+hits+'</svg>';
 }
 function bridgeDetail(c,rows,mode,index){
  const b=bridge(c,rows,mode)[index];if(!b)return '';
  return '<div class="fv-detail-head"><span>'+esc(b.name)+'</span><strong>'+money(b.amount)+'</strong></div>'+
  (b.events.length?'<div class="fv-events">'+b.events.map(e=>'<div class="fv-event"><span>'+esc(e.date.slice(5).replace('-','/'))+'　'+esc(e.label)+(e.estimated?'（推定）':'')+'</span><strong>'+signed(e.change)+'</strong></div>').join('')+'</div>':b.key==='reconcile'?'<p class="hint">登録予測残高とイベント集計の差。日別明細を確認してください。</p>':'<p class="hint">'+esc(b.date||'')+' '+(b.name==='期首'?'当日の予定入出金前':'日末時点')+'</p>');
 }
 function bridgeRows(c,rows,mode){
  return '<div class="bridge-ledger">'+bridge(c,rows,mode).map((b,i)=>'<details><summary><span>'+esc(b.name)+'</span><strong>'+ (b.key==='total'?money(b.amount):signed(b.amount))+'</strong></summary>'+bridgeDetail(c,rows,mode,i)+'</details>').join('')+'</div>';
 }
 function plot(c,rows,mode,selected){
  if(c.kind==='liquidity')return bridgePlot(c,rows,mode,selected);
  const series=seriesFor(c,mode),reserve=finite(c.reserve)&&mode==='free'&&(c.kind==='liquidity'||c.kind==='strategy')?c.reserve:null;
  const values=rows.flatMap(r=>series.map(s=>r[s.key]));if(reserve!==null)values.push(reserve);
  const {lo,hi,step}=bounds(values),L=60,R=392,T=18,B=165,H=199,n=rows.length;
  const y=v=>B-(v-lo)*(B-T)/(hi-lo);
  const dates=rows.map(dateNum),span=dates.at(-1)-dates[0],calendar=c.kind!=='monthly'&&span>0&&dates.every(finite);
  const x=i=>c.kind==='monthly'?L+(i+.5)*(R-L)/Math.max(1,n):n===1?(L+R)/2:calendar?L+(dates[i]-dates[0])*(R-L)/span:L+i*(R-L)/(n-1);
  const ticks=Array.from({length:Math.round((hi-lo)/step)+1},(_,i)=>lo+i*step).map(v=>'<line class="fv-grid'+(v===0?' fv-zero':'')+'" x1="'+L+'" x2="'+R+'" y1="'+y(v)+'" y2="'+y(v)+'"/><text x="'+(L-7)+'" y="'+(y(v)+4)+'" text-anchor="end">'+esc(new Intl.NumberFormat('ja-JP',{maximumFractionDigits:4}).format(v/10000))+'</text>').join('');
  // Snapshot dates can cluster within a few days. Leave room for every label.
  const tickIds=[0];
  for(let j=1;j<3;j++){
   const i=Math.round((n-1)*j/3);
   if(x(i)-x(tickIds.at(-1))>54&&x(n-1)-x(i)>54)tickIds.push(i);
  }
  if(n>1)tickIds.push(n-1);
  const axes=tickIds.map((i,j)=>'<text x="'+x(i)+'" y="184" text-anchor="'+(n===1?'middle':j===0?'start':j===tickIds.length-1?'end':'middle')+'">'+esc(short(rows[i]))+'</text>').join('');
  const barWidth=Math.min(16,(R-L)/Math.max(n,1)*.30),barX=(i,j)=>x(i)+(j?1:-1)*(barWidth+2)/2;
  const bars=c.kind==='monthly';
  const marks=series.map((s,j)=>{
   if(!bars)return trend(rows.map((r,i)=>finite(r[s.key])?[x(i),y(r[s.key])]:null),y(0),s.tone);
   return rows.map((r,i)=>finite(r[s.key])?`<rect class="fv-bar fv-${s.tone}" x="${barX(i,j)-barWidth/2}" y="${Math.min(y(0),y(r[s.key]))}" width="${barWidth}" height="${Math.abs(y(0)-y(r[s.key]))}" rx="1.5"/>`:'').join('');
  }).join('');
  const active=Number.isInteger(selected)?rows[selected]:null;
  const points=series.map((s,j)=>{
   if(!finite(active?.[s.key]))return '';
   const cx=bars?barX(selected,j):x(selected);
   return `<circle class="fv-selected fv-${s.tone}" cx="${cx}" cy="${y(active[s.key])}" r="${bars?2.5:3.3}"/>`;
  }).join('');
  const zone=reserve===null?'':'<line class="fv-reserve" x1="'+L+'" x2="'+R+'" y1="'+y(reserve)+'" y2="'+y(reserve)+'"/>';
  const targets=rows.map((r,i)=>{const left=i===0?L:(x(i-1)+x(i))/2,right=i===n-1?R:(x(i)+x(i+1))/2;return '<rect class="fv-hit" data-fv-point="'+i+'" x="'+left+'" y="'+T+'" width="'+Math.max(0,right-left)+'" height="'+(B-T)+'"><title>'+esc(label(r))+'</title></rect>'}).join('');
  return '<svg class="fv-plot'+(bars?' fv-columns':'')+'" viewBox="0 0 410 '+H+'" role="img" aria-label="'+esc(series.map(s=>s.name).join('・')+'の推移。下の明細でも数値を確認できます。')+'"><text x="8" y="11">万円</text>'+ticks+marks+zone+(active?'<line class="fv-cursor" x1="'+x(selected)+'" x2="'+x(selected)+'" y1="'+T+'" y2="'+B+'"/>':'')+points+axes+targets+'</svg><div class="fv-legend">'+series.map(s=>'<span><i class="fv-key fv-'+s.tone+'"></i>'+esc(s.name)+'</span>').join('')+(reserve===null?'':'<span><i class="fv-key fv-threshold"></i>最低確保資金 '+money(reserve)+'</span>')+'</div>';
 }
 function options(items,value){return items.map(([v,l])=>'<option value="'+esc(v)+'"'+(String(v)===String(value)?' selected':'')+'>'+esc(l)+'</option>').join('')}
 function summary(c,rows,mode){
  const last=rows.at(-1),first=rows[0];let items=[];
  if(c.kind==='liquidity'){
   const lows=rows.filter(r=>finite(r.low)),min=lows.reduce((a,r)=>!a||r.low<a.low?r:a,null),known=finite(c.reserve),riskDays=known?lows.filter(r=>r.low<c.reserve).length:null;
   items=[['期間内最低自由残高',min?.low,min?label(min)+' · 日中最低':'',known&&min?.low<c.reserve],['期間末自由残高',last.free,label(last)+' · 日末時点',false]];
   if(known&&min)items.push(['最低確保資金との差',min.low-c.reserve,'基準を下回る日 '+riskDays+'日',min.low<c.reserve]);
  }else if(c.kind==='strategy'){
   const key=seriesFor(c,mode)[0].key;
   items=[['期間末 '+seriesFor(c,mode)[0].name,last[key],label(last),false],['初月末からの増減',last[key]-first[key],label(first)+' → '+label(last),false]];
   if(mode==='free'&&finite(c.reserve)){const mins=rows.filter(r=>finite(r.minFree));if(mins.length){const min=mins.reduce((a,r)=>r.minFree<a.minFree?r:a);items.push(['期間内最低自由残高',min.minFree,min.minFreeDate||min.month,min.minFree<c.reserve])}}
  }else if(c.kind==='net'){
   items=[['最新の純資産（登録分）',last.net,label(last)+(last.partial?' · 一部未登録':''),false],['初回記録からの増減',rows.length>1?last.net-first.net:null,rows.length>1?label(first)+' → '+label(last):'比較には2件以上必要',false]];
  }else{
   const total=k=>rows.reduce((a,r)=>a+(finite(r[k])?r[k]:0),0);
   items=[['対象月の収入合計',total('income'),'取込分のみ',false],['対象月の生活支出合計',total('expense'),'概算',false],['参考収支差額',total('net'),'貯金額とは異なる',total('net')<0]];
  }
  return '<div class="fv-kpis">'+items.map(([l,v,n,r])=>'<div><small>'+esc(l)+'</small><strong class="'+(r?'fv-risk':'')+'">'+money(v)+'</strong><small>'+esc(n)+'</small></div>').join('')+'</div>';
 }
 function detail(c,r,mode){
  if(!r)return '';
  let values=c.kind==='liquidity'?[['日末現預金',r.cash],['日末自由残高',r.free],['日中最低自由残高',r.low],...(finite(c.reserve)?[['最低確保資金との差（日中）',r.low-c.reserve]]:[])]:c.kind==='strategy'?[['月末現預金',r.cash],['月末自由残高',r.free],['月中最低自由残高',r.minFree],['借入残元本',r.loan]]:c.kind==='monthly'?[['収入',r.income],['生活支出（概算）',r.expense],['参考差額',r.net]]:[['純資産（登録分）',r.net],['登録現預金',r.cash]];
  const events=c.kind==='liquidity'?(r.events||[]):[];
  return '<div class="fv-detail-head"><span>SELECTED '+(c.kind==='liquidity'||c.kind==='net'?'DATE':'MONTH')+'</span><strong>'+esc(label(r))+'</strong></div><div class="fv-detail-values">'+values.map(([l,v])=>'<div><small>'+esc(l)+'</small><strong class="'+(l.includes('との差')&&v<0?'fv-risk':'')+'">'+money(v)+'</strong></div>').join('')+'</div>'+(c.kind==='liquidity'?'<div class="fv-events"><span class="fv-subtitle">入出金・貯金確保（予定）</span>'+(events.length?events.map(e=>'<div class="fv-event"><span>'+esc(e.label)+(e.estimated?'（推定）':'')+'</span><strong>'+esc(e.reservation?'確保 '+money(e.reservation):signed(e.delta))+'</strong></div>').join(''):'<p class="hint">登録された予定入出金なし</p>')+'</div>':'')+(r.partial?'<p class="hint">一部期間・項目のみの登録値です。</p>':'');
 }
 function table(c,rows){
  const heads=c.kind==='liquidity'?['日付','日末自由残高','日中最低']:c.kind==='strategy'?['月','月末現預金','自由残高','借入残元本']:c.kind==='monthly'?['月','収入','生活支出','参考差額']:['日付','純資産（登録分）','登録現預金'];
  const keys=c.kind==='liquidity'?['free','low']:c.kind==='strategy'?['cash','free','loan']:c.kind==='monthly'?['income','expense','net']:['net','cash'];
  return '<div class="scroll-x fv-table"><table class="projection"><thead><tr>'+heads.map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+rows.map(r=>'<tr><td>'+esc(label(r))+(r.partial?' *':'')+'</td>'+keys.map(k=>'<td class="'+(k==='low'&&finite(c.reserve)&&r[k]<c.reserve?'fv-risk':'')+'">'+money(r[k])+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>';
 }
 function render(c,period,mode,index,open=false){
  const rows=rowsFor(c,period);if(!rows.length)return '<p class="note">表示できるデータがありません。残高基準日または実績を登録してください。</p>';
  const periods=c.kind==='liquidity'?[[30,'30日'],[60,'60日']]:c.kind==='strategy'?[[12,'12か月'],[24,'24か月'],[36,'36か月']]:c.kind==='monthly'?[[3,'3か月'],[6,'6か月'],[12,'12か月']]:[];
  const modes=c.kind==='liquidity'?[['free','自由残高'],['cash','現預金']]:c.kind==='strategy'?[[ 'free','自由残高'],['cash','現預金'],['loan','借入残元本']]:[];
  const warning=c.reference?'<p class="fv-reference">前提未確認・参考値</p>':'';
  const liq=c.kind==='liquidity',last=rows.at(-1),lows=rows.filter(r=>finite(r.low)),min=lows.reduce((a,r)=>!a||r.low<a.low?r:a,null),key=mode==='cash'?'cash':'free';
  const kpis=liq?'<div class="bridge-heading"><small>期末予測'+(mode==='cash'?'現預金':'自由残高')+'</small><strong>'+money(last[key])+'</strong></div>':summary(c,rows,mode);
  const risk=liq&&finite(c.reserve)&&min&&min.low<c.reserve;
  const foot=liq?'<div class="bridge-footer"><div><span>期間最低自由残高（日中）</span><strong class="'+(risk?'fv-risk':'')+'">'+money(min?.low)+'</strong></div>'+(finite(c.reserve)&&min?'<div><span>最低確保資金との差</span><strong class="'+(risk?'fv-risk':'')+'">'+signed(min.low-c.reserve)+'</strong></div>':'')+'</div>'+(risk?'<p class="fv-reference">基準を下回る日 '+lows.filter(r=>r.low<c.reserve).length+'日・最低 '+esc(min.date)+'</p>':''):'';
  const toolbar='<div class="fv-toolbar"><span class="fv-eyebrow">'+esc(label(rows[0]))+' — '+esc(label(last))+'</span><div class="fv-controls">'+(periods.length?'<label><span class="fv-sr">期間</span><select aria-label="表示期間" data-fv-period>'+options(periods,period)+'</select></label>':'')+(modes.length?'<label><span class="fv-sr">指標</span><select aria-label="表示指標" data-fv-mode>'+options(modes,mode)+'</select></label>':'')+'</div></div>';
  const selected=Number.isInteger(index)?Math.max(0,Math.min((liq?bridge(c,rows,mode).length:rows.length)-1,index)):null;
  const showDetail=selected!==null?(liq?bridgeDetail(c,rows,mode,selected):detail(c,rows[selected],mode)):'';
  return toolbar+warning+kpis+'<div class="fv-graph">'+plot(c,rows,mode,selected)+'</div>'+(liq?'<p class="bridge-note">期間の増減を項目別に集計（時系列ではありません）。</p>':'')+foot+'<div class="fv-detail" aria-live="polite"'+(selected===null?' hidden':'')+'>'+showDetail+'</div>'+(liq?'<details class="fv-details"><summary>増減内訳</summary>'+bridgeRows(c,rows,mode)+'</details>':'')+'<details class="fv-details"'+(open?' open':'')+'><summary>'+(liq?'日別明細':c.kind==='net'?'記録一覧':'月別明細')+' · 円</summary>'+table(c,rows)+'</details>';
 }
 function initial(c){return {period:c.kind==='liquidity'?60:c.kind==='strategy'?36:12,mode:'free'}}
 function markup(c){const {period,mode}=initial(c);return '<div class="fv-report" data-fv-config="'+esc(JSON.stringify(c))+'" data-period="'+period+'" data-mode="'+mode+'">'+render(c,period,mode)+'</div>'}
 function redraw(el,changes={}){
  const c=JSON.parse(el.dataset.fvConfig),period=changes.period??Number(el.dataset.period),mode=changes.mode??el.dataset.mode,rows=rowsFor(c,period);
  const index=changes.index??null;
  const open=!!el.querySelector('.fv-details')?.open;
  el.dataset.period=period;el.dataset.mode=mode;el.dataset.index=index;
  el.innerHTML=render(c,period,mode,index,open);
 }
 function updatePoint(el,index){
  const c=JSON.parse(el.dataset.fvConfig),mode=el.dataset.mode,rows=rowsFor(c,Number(el.dataset.period)),liq=c.kind==='liquidity';
  const length=liq?bridge(c,rows,mode).length:rows.length;if(!length)return;
  index=Math.max(0,Math.min(length-1,index));el.dataset.index=index;
  el.querySelector('.fv-graph').innerHTML=plot(c,rows,mode,index);
  const pane=el.querySelector('.fv-detail');pane.hidden=false;
  pane.innerHTML=liq?bridgeDetail(c,rows,mode,index):detail(c,rows[index],mode);
 }
 if(typeof document!=='undefined'){
  document.addEventListener('change',e=>{const t=e.target;if(t.matches('[data-fv-period],[data-fv-mode]')){const el=t.closest('.fv-report'),period=t.matches('[data-fv-period]');redraw(el,period?{period:Number(t.value)}:{mode:t.value});el.querySelector(period?'[data-fv-period]':'[data-fv-mode]')?.focus()}});
  document.addEventListener('click',e=>{const t=e.target.closest('[data-fv-point],[data-fv-bridge]');if(!t)return;updatePoint(t.closest('.fv-report'),Number(t.dataset.fvPoint??t.dataset.fvBridge))});
 }
 function balance(p){
  const {assets,liabilities,net}=p,scale=Math.max(0,assets,liabilities);
  if(!scale)return '<p class="note">登録資産・負債ともに0円です。残高を更新すると図に反映されます。</p>';
  const bar=(name,value,tone)=>'<div class="fv-bs-row"><div><span>'+name+'</span><strong>'+money(value)+'</strong></div><div class="fv-bs-track"><span class="fv-bs-'+tone+'" style="width:'+Math.max(0,Math.min(100,value/scale*100))+'%"></span></div></div>';
  return '<div class="fv-balance"><div class="fv-bs-total"><small>NET ASSETS / 純資産（登録分）</small><strong class="'+(net<0?'fv-risk':'')+'">'+money(net)+'</strong><span>'+ (net<0?'登録負債が登録資産を上回っています。':'登録資産から登録負債を控除した金額です。')+'</span></div>'+bar('資産合計',assets,'assets')+bar('負債合計',liabilities,'liabilities')+'<div class="fv-bs-ratio"><span>負債 ÷ 資産</span><strong>'+(assets>0?(liabilities/assets*100).toFixed(1)+'%':'算出不可')+'</strong></div><p class="hint">2本の棒は同じ金額尺度。'+(p.estimate?'カード未払額は推定。':'')+(p.bs?.studentPrincipal==null?'奨学金元本未登録。':'')+'登録値のみを表示しています。</p></div>';
 }
 return {markup,render,plot,rowsFor,defaultIndex,balance,bounds,bridge,curve,trend};
})();
if(typeof module==='object'&&module.exports)module.exports=FinancialViz;
