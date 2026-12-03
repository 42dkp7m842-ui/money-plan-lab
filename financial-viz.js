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
 function plot(c,rows,mode,selected){
  const series=seriesFor(c,mode),reserve=finite(c.reserve)&&mode==='free'&&(c.kind==='liquidity'||c.kind==='strategy')?c.reserve:null;
  const values=rows.flatMap(r=>series.map(s=>r[s.key]));if(reserve!==null)values.push(reserve);
  const {lo,hi,step}=bounds(values),L=60,R=392,T=18,B=165,H=199,n=rows.length;
  const y=v=>B-(v-lo)*(B-T)/(hi-lo);
  const dates=rows.map(dateNum),span=dates.at(-1)-dates[0],calendar=c.kind!=='monthly'&&span>0&&dates.every(finite);
  const x=i=>c.kind==='monthly'?L+(i+.5)*(R-L)/Math.max(1,n):n===1?(L+R)/2:calendar?L+(dates[i]-dates[0])*(R-L)/span:L+i*(R-L)/(n-1);
  const ticks=Array.from({length:Math.round((hi-lo)/step)+1},(_,i)=>lo+i*step).map(v=>'<line class="fv-grid'+(v===0?' fv-zero':'')+'" x1="'+L+'" x2="'+R+'" y1="'+y(v)+'" y2="'+y(v)+'"/><text x="'+(L-7)+'" y="'+(y(v)+4)+'" text-anchor="end">'+esc(new Intl.NumberFormat('ja-JP',{maximumFractionDigits:4}).format(v/10000))+'</text>').join('');
  const tickIds=[...new Set([0,Math.round((n-1)/3),Math.round((n-1)*2/3),n-1])];
  const axes=tickIds.map((i,j)=>'<text x="'+x(i)+'" y="184" text-anchor="'+(n===1?'middle':j===0?'start':j===tickIds.length-1?'end':'middle')+'">'+esc(short(rows[i]))+'</text>').join('');
  const path=s=>{let started=false;return rows.map((r,i)=>{if(!finite(r[s.key])){started=false;return ''}const p=(started?'L':'M')+x(i).toFixed(2)+' '+y(r[s.key]).toFixed(2);started=true;return p}).join(' ')};
  let marks='';
  if(c.kind==='monthly'){
   const bw=Math.min(19,(R-L)/Math.max(n,1)*.31);
   marks=rows.map((r,i)=>series.map((s,j)=>finite(r[s.key])?'<rect class="fv-bar fv-'+s.tone+'" x="'+(x(i)+(j?1:-bw-1))+'" y="'+Math.min(y(0),y(r[s.key]))+'" width="'+bw+'" height="'+Math.abs(y(0)-y(r[s.key]))+'" rx="1"/>':'').join('')).join('');
  }else{
   marks=series.map(s=>'<path class="fv-line fv-'+s.tone+'" d="'+path(s)+'"/>').join('');
   if(c.kind==='liquidity'&&mode==='free'&&reserve!==null)marks+=rows.map((r,i)=>finite(r.low)&&r.low<reserve?'<circle class="fv-risk-dot" cx="'+x(i)+'" cy="'+y(r.low)+'" r="2.7"/>':'').join('');
  }
  const active=rows[selected]||rows[0],points=series.map(s=>finite(active?.[s.key])?'<circle class="fv-selected fv-'+s.tone+'" cx="'+x(selected)+'" cy="'+y(active[s.key])+'" r="3.5"/>':'').join('');
  const zone=reserve===null?'':'<rect class="fv-risk-zone" x="'+L+'" y="'+y(reserve)+'" width="'+(R-L)+'" height="'+(B-y(reserve))+'"/><line class="fv-reserve" x1="'+L+'" x2="'+R+'" y1="'+y(reserve)+'" y2="'+y(reserve)+'"/>';
  const targets=rows.map((r,i)=>{const left=i===0?L:(x(i-1)+x(i))/2,right=i===n-1?R:(x(i)+x(i+1))/2;return '<rect class="fv-hit" data-fv-point="'+i+'" x="'+left+'" y="'+T+'" width="'+Math.max(0,right-left)+'" height="'+(B-T)+'"><title>'+esc(label(r))+'</title></rect>'}).join('');
  return '<svg class="fv-plot" viewBox="0 0 410 '+H+'" role="img" aria-label="'+esc(series.map(s=>s.name).join('・')+'の推移。下のスライダーでも日付を選択できます。')+'"><text x="8" y="11">万円</text>'+zone+ticks+marks+'<line class="fv-cursor" x1="'+x(selected)+'" x2="'+x(selected)+'" y1="'+T+'" y2="'+B+'"/>'+points+axes+targets+'</svg><div class="fv-legend">'+series.map(s=>'<span><i class="fv-key fv-'+s.tone+'"></i>'+esc(s.name)+'</span>').join('')+(reserve===null?'':'<span><i class="fv-key fv-threshold"></i>最低確保資金 '+money(reserve)+'</span>')+'</div>';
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
  const selected=Math.min(rows.length-1,Math.max(0,Number.isInteger(index)?index:defaultIndex(c,rows,mode)));
  const periods=c.kind==='liquidity'?[[30,'30日'],[60,'60日']]:c.kind==='strategy'?[[12,'12か月'],[24,'24か月'],[36,'36か月']]:c.kind==='monthly'?[[3,'3か月'],[6,'6か月'],[12,'12か月']]:[];
  const modes=c.kind==='liquidity'?[['free','自由残高'],['cash','現預金']]:c.kind==='strategy'?[['free','自由残高'],['cash','現預金'],['loan','借入残元本']]:[];
  const warning=c.reference?'<p class="fv-reference">前提未確認 · 参考値</p>':'';
  return '<div class="fv-toolbar"><span class="fv-eyebrow">'+esc(label(rows[0]))+' — '+esc(label(rows.at(-1)))+'</span><div class="fv-controls">'+(periods.length?'<label><span>期間</span><select data-fv-period>'+options(periods,period)+'</select></label>':'')+(modes.length?'<label><span>指標</span><select data-fv-mode>'+options(modes,mode)+'</select></label>':'')+'</div></div>'+warning+summary(c,rows,mode)+'<div class="fv-graph">'+plot(c,rows,mode,selected)+'</div><div class="fv-scrub"><button type="button" data-fv-shift="-1" aria-label="前の日付"'+(selected===0?' disabled':'')+'>‹</button><label><span>日付を選択 · '+esc(label(rows[selected]))+'</span><input type="range" data-fv-index min="0" max="'+(rows.length-1)+'" value="'+selected+'" aria-label="表示する日付" aria-valuetext="'+esc(label(rows[selected]))+'"'+(rows.length===1?' disabled':'')+'></label><button type="button" data-fv-shift="1" aria-label="次の日付"'+(selected===rows.length-1?' disabled':'')+'>›</button></div><div class="fv-detail" aria-live="polite">'+detail(c,rows[selected],mode)+'</div><details class="fv-details"'+(open?' open':'')+'><summary>'+ (c.kind==='liquidity'?'日別明細':c.kind==='net'?'記録一覧':'月別明細')+' · 円</summary>'+table(c,rows)+'</details>';
 }
 function initial(c){return {period:c.kind==='liquidity'?60:c.kind==='strategy'?36:12,mode:'free'}}
 function markup(c){const {period,mode}=initial(c);return '<div class="fv-report" data-fv-config="'+esc(JSON.stringify(c))+'" data-period="'+period+'" data-mode="'+mode+'">'+render(c,period,mode)+'</div>'}
 function redraw(el,changes={}){
  const c=JSON.parse(el.dataset.fvConfig),period=changes.period??Number(el.dataset.period),mode=changes.mode??el.dataset.mode,rows=rowsFor(c,period);
  const index=changes.index??defaultIndex(c,rows,mode);
  const open=!!el.querySelector('.fv-details')?.open;
  el.dataset.period=period;el.dataset.mode=mode;el.dataset.index=index;
  el.innerHTML=render(c,period,mode,index,open);
 }
 function updatePoint(el,index){
  const c=JSON.parse(el.dataset.fvConfig),mode=el.dataset.mode,rows=rowsFor(c,Number(el.dataset.period));
  if(!rows.length)return;
  index=Math.max(0,Math.min(rows.length-1,index));el.dataset.index=index;
  el.querySelector('.fv-graph').innerHTML=plot(c,rows,mode,index);
  const range=el.querySelector('[data-fv-index]');range.value=index;range.setAttribute('aria-valuetext',label(rows[index]));
  range.parentElement.querySelector('span').textContent='日付を選択 · '+label(rows[index]);
  el.querySelector('[data-fv-shift="-1"]').disabled=index===0;el.querySelector('[data-fv-shift="1"]').disabled=index===rows.length-1;
  el.querySelector('.fv-detail').innerHTML=detail(c,rows[index],mode);
 }
 if(typeof document!=='undefined'){
  document.addEventListener('input',e=>{const t=e.target;if(t.matches('[data-fv-index]'))updatePoint(t.closest('.fv-report'),Number(t.value))});
  document.addEventListener('change',e=>{const t=e.target;if(t.matches('[data-fv-period],[data-fv-mode]')){const el=t.closest('.fv-report'),period=t.matches('[data-fv-period]');redraw(el,period?{period:Number(t.value)}:{mode:t.value});el.querySelector(period?'[data-fv-period]':'[data-fv-mode]')?.focus()}});
  document.addEventListener('click',e=>{const t=e.target.closest('[data-fv-point],[data-fv-shift]');if(!t)return;const el=t.closest('.fv-report');if(t.hasAttribute('data-fv-point'))updatePoint(el,Number(t.dataset.fvPoint));else updatePoint(el,Number(el.querySelector('[data-fv-index]').value)+Number(t.dataset.fvShift))});
 }
 function balance(p){
  const {assets,liabilities,net}=p,scale=Math.max(0,assets,liabilities);
  if(!scale)return '<p class="note">登録資産・負債ともに0円です。残高を更新すると図に反映されます。</p>';
  const bar=(name,value,tone)=>'<div class="fv-bs-row"><div><span>'+name+'</span><strong>'+money(value)+'</strong></div><div class="fv-bs-track"><span class="fv-bs-'+tone+'" style="width:'+Math.max(0,Math.min(100,value/scale*100))+'%"></span></div></div>';
  return '<div class="fv-balance"><div class="fv-bs-total"><small>NET ASSETS / 純資産（登録分）</small><strong class="'+(net<0?'fv-risk':'')+'">'+money(net)+'</strong><span>'+ (net<0?'登録負債が登録資産を上回っています。':'登録資産から登録負債を控除した金額です。')+'</span></div>'+bar('資産合計',assets,'assets')+bar('負債合計',liabilities,'liabilities')+'<div class="fv-bs-ratio"><span>負債 ÷ 資産</span><strong>'+(assets>0?(liabilities/assets*100).toFixed(1)+'%':'算出不可')+'</strong></div><p class="hint">2本の棒は同じ金額尺度。'+(p.estimate?'カード未払額は推定。':'')+(p.bs?.studentPrincipal==null?'奨学金元本未登録。':'')+'登録値のみを表示しています。</p></div>';
 }
 return {markup,render,plot,rowsFor,defaultIndex,balance,bounds};
})();
if(typeof module==='object'&&module.exports)module.exports=FinancialViz;
