/* Money Plan Lab · dashboard and guided navigation. Calculations read the same book as the other views. */
'use strict';
const Office=(()=>{
 const q=id=>document.getElementById(id);
 const icons={
  home:'M3 10 12 3l9 7v10h-6v-7H9v7H3Z',
  bank:'M2 9h20L12 3 2 9Zm3 3v6m4.6-6v6m4.8-6v6m4.6-6v6M2 21h20',
  cards:'M2 6a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2zM2 9h20M6 15h4',
  chart:'M3 3v18h18M8 16v-5m5 5V5m5 11V8',
  plan:'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5m-5 0 8-8m-4 4V4l4-2v2h2l-2 4z',
  book:'M12 6Q8 3 2 5v14q5-2 10 1 5-3 10-1V5q-6-2-10 1v14',
  settings:'m9 4 1-2h4l1 2 2 1 2.4-.1 2 3.4L20 10v4l1.4 1.7-2 3.4L17 19l-2 1-1 2h-4l-1-2-2-1-2.4.1-2-3.4L4 14v-4L2.6 8.3l2-3.4L7 5ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0Z',
  sun:'M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  moon:'M21 14A9.6 9.6 0 0 1 10 3a9.4 9.4 0 1 0 11 11Z',
  pen:'m4 16-1 5 5-1 13-13-4-4L4 16Zm10-10 4 4M13 21h8',
  review:'M8 5H4v16h16V5h-4M8 3h8v4H8zM8 14l3 3 5-6',
  wallet:'M20 7H5a2 2 0 0 1 0-4h13v4M3 5v14a2 2 0 0 0 2 2h15V7m0 5h-5v4h5',
  close:'m6 6 12 12M18 6 6 18',
  check:'m5 12 5 5 9-10',
  trash:'M3 6h18m-14 0 1 15h8l1-15M10 3h4M11 10v7m2-7v7',
  date:'M4 5h16v16H4ZM8 3v5m8-5v5M4 11h16',
  info:'M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0ZM12 11v5m0-9v.5',
  money:'M2 6h20v13H2zM15 12.5a3 3 0 1 0-6 0 3 3 0 1 0 6 0ZM6 12v1m12-1v1',
  csv:'M14 2H5v20h14V7Zm0 0v5h5M8 11h8m-8 4h8m-8 4h4'
 };
 const icon=id=>`<svg class="desk-icon" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="none" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[id]||icons.info}"/></svg>`;
 const md=v=>v?String(v).slice(5).replace('-','/'):'';
 const yenText=n=>n==null?'未確認':yenSigned(n);
 const amt=n=>n==null?'未確認':(n<0?'−':'')+'¥'+Math.abs(Math.round(n)).toLocaleString('ja-JP');
 const diff=n=>(n>0?'+':'')+yenText(n);
 const link=(dest,text,ico='',classes='')=>`<button type="button" class="desk-action ${classes}" data-jump="${dest}">${ico?icon(ico):''}${text}</button>`;
 const heading=(title,side='')=>`<div class="desk-heading"><h2>${title}</h2>${side}</div>`;
 let period=12,sampleOpen=false;
 function introduction(){
  return `<section class="account-start" aria-labelledby="account-title">
    <div class="account-intro">
     <div>${icon('bank')} MONEY PLAN LAB</div>
     <h1 id="account-title">生活に使うお金と、<br>残しておく貯金。</h1>
     <p>まずは銀行と財布の残高を分けて整理します。次に引き落としや予備資金を確認すると、今後60日の支出余力がわかります。</p>
     <button type="button" data-jump="seeSample">${icon('chart')} 架空のデータで画面を見る</button>
    </div>
    <div class="account-choice">
      <h2>残高の入力方法を選ぶ</h2>
      <p>どちらも保存前に内訳を確認できます。</p>
      <button type="button" data-jump="startCash">${icon('wallet')}<span><b>合計だけ入力</b><small>合計額と、そのうち貯金に回す額がわかる方に</small></span><span aria-hidden="true">›</span></button>
      <button type="button" data-jump="startAccounts">${icon('bank')}<span><b>口座・財布ごとに入力</b><small>生活口座と貯金口座が分かれている方に</small></span><span aria-hidden="true">›</span></button>
      <button class="account-help" type="button" data-jump="guide">${icon('book')} はじめての方へ</button>
    </div>
   </section>`
 }
 function sample(today){
  // Isolated illustration only. Never passed to a form, localStorage or an export.
  const x={settings:{cash:582000,savingsBalance:332000,salary:304000,salaryDay:24,debt:169000,
   debtPay:22000,debtDay:27,scholarship:8000,scholarshipDay:18,cashLiving:56000,saving:82000,
   balanceSheet:{cashSource:'cash',savingSource:'included',studentPrincipal:0,otherAssets:176000,asOf:today},
   cfo:{asOf:today,assumptionsConfirmed:true,reserve:45000,futureCard:78000,cardDay:27,cardLimit:96000,
    cardUsed:34800,cardAsOf:today,cardMonth:today.slice(0,7),cashRemaining:0,savingRemaining:0}},
   goals:[],accounts:[],monthlyPlans:[],cards:[],transactions:[]};
  const dt=new Date(today+'T12:00:00');
  for(let i=0;i<12;i++){
   const month=CFO.day(new Date(dt.getFullYear(),dt.getMonth()+i,1)).slice(0,7);
   if(i<3)x.cards.push({month,due:month+'-27',amount:[76300,86400,62900][i],status:i<2?'confirmed':'estimated'});
   x.monthlyPlans.push({month,extraExpense:[0,0,25000,84000,0,35000,0,75000,0,14000,0,24000][i],extraIncome:i===5?64000:0});
  }
  x.settings.cfo.balanceSignature=CFO.signature(x);
  return {x,future:[['交通費',6,7600],['雑費',12,13900],['会費',35,20000],['旅行代',46,31000]].map(([name,days,amount])=>({date:CFO.shift(today,days),name,amount}))};
 }
 function hasBook(data){
  const s=data.settings,b=s.balanceSheet||{};
  return !!(b.asOf||b.reviewedOn||s.cfo?.asOf||s.cash||s.savingsBalance||s.debt||b.otherAssets||b.otherDebts||b.studentPrincipal||b.cardOutstanding||data.accounts?.length);
 }
 function taskList(data,m,today){
  const s=data.settings,p=s.cfo||{},month=today.slice(0,7);
  const ready=!!(s.budgetReviewed||s.salary||(data.monthlyPlans||[]).some(pl=>pl.month===month&&pl.income!=null));
  const has=hasBook(data),checked=!!(has&&p.asOf&&p.balanceSignature===CFO.signature(data)&&p.asOf>=CFO.shift(today,-7)&&p.asOf<=today&&p.asOf.slice(0,7)===month);
  const fresh=has&&CFO.validDate(s.balanceSheet?.asOf)&&s.balanceSheet.asOf>=CFO.shift(today,-7)&&s.balanceSheet.asOf.slice(0,7)===month;
  return [
   ['budget','給与・返済・月間予算',ready?'通常額または今月の給与を登録済み':'毎月の手取り、返済額、貯金目標を確認',ready],
   ['balance','現金・預金の入力',fresh||checked?'残高を登録済み':'口座や財布の残高と貯金を確認',!!(fresh||checked)],
   [m.cardKnown?'bill':'usage','カード利用・引落予定',m.cardKnown?'次の引落日と請求総額を確認':'今月の利用額と次回の請求を分けて登録',!!(m.cardKnown&&(data.cards.some(c=>c.due>today)||(p.futureCard===0&&p.cardUsed===0)))],
   ['forecast','資金予測の確認',m.reasons[0]||'確認済み。月替わりや残高変更時に更新',m.available!=null]
  ];
 }
 function reviewPanel(tasks,m,expanded=false){
  const pending=tasks.filter(t=>!t[3]),first=pending[0],count=tasks.length-pending.length;
  const reasons=m.reasons.map((message,i)=>{
   const destination=m.reviewTargets?.[i]||'forecast';
   return `<button type="button" data-jump="${esc(destination)}"><span>${esc(message)}</span><span aria-hidden="true">›</span></button>`;
  }).join('');
  return `<section class="review-progress" aria-label="今月の入力状況">
    <details ${expanded?'open':''}>
     <summary><span><strong>今月の確認</strong><small>${first?'残り '+pending.length+' 項目':'全項目を確認済み'}</small></span><span class="review-count">${count} / ${tasks.length}</span>
      <span class="review-track" aria-hidden="true">${tasks.map(t=>'<i class="'+(t[3]?'checked':'')+'"></i>').join('')}</span></summary>
     <div class="review-list">
       ${tasks.map(([dest,label,hint,ok])=>`<button type="button" data-jump="${dest}"><span class="review-state ${ok?'checked':''}">${ok?'確認済':'要確認'}</span><span><b>${esc(label)}</b><small>${esc(dest==='forecast'&&reasons?'下の理由を選ぶと対応する入力欄が開きます。':hint)}</small></span><span aria-hidden="true">›</span></button>`).join('')}
     </div>
     ${reasons?`<div class="review-why"><h3>支出余力を算定できない理由</h3>${reasons}</div>`:''}
     <p>保存済みの内容をもとに表示しています。金額の正しさは通帳や請求明細で確認してください。</p>
    </details>
    ${first?`<button type="button" class="review-next" data-jump="${first[0]}"><span>次に確認　<b>${esc(first[1])}</b></span><span aria-hidden="true">→</span></button>`:''}
   </section>`
 }
 function guide(){
  const host=q('guideProgress');if(!host)return;
  const today=CFO.day(new Date()),m=CFO.calculate(state,today);
  const tasks=taskList(state,m,today);
  host.innerHTML=reviewPanel(tasks,m,true);
 }
 function jump(dest){
  if(dest==='howBalance'){const el=q(dest);el.hidden=!el.hidden;if(!el.hidden)el.scrollIntoView({block:'nearest'});return}
  if(dest==='seeSample'||dest==='endSample'){
   sampleOpen=dest==='seeSample';renderAll();
   const focus=q('cfoHome').querySelector('h1');
   if(focus){focus.tabIndex=-1;focus.focus({preventScroll:true})}
   return
  }
  if(dest==='startCash'||dest==='startAccounts'){
   if(goto('balance'))BalanceBook.begin(dest==='startCash'?'cash':'accounts');
   return
  }
  if(dest==='income'){if(!q('simpleIncome').hidden){if(goto('dashboard'))q('simpleIncome').scrollIntoView({block:'start'});return}document.querySelector('[data-simple-go="income"]')?.click();return}
  const targets={
   basis:['balance','#cfoAsOf'],reserve:['balance','#cfoReserve'],futureCard:['balance','#cfoFutureCard'],
   cashLeft:['balance','#cfoCashRemaining'],saveLeft:['balance','#cfoSavingRemaining'],confirmPolicy:['balance','#cfoConfirm'],
   budget:['settings','#settingsForm'],forecast:['balance','#forecastInputs'],bill:['cards','#cardForm'],usage:['cards','#cardUsageEdit'],
   goals:['ai','[data-strategy-group="goals"]'],scenario:['ai','[data-strategy-group="scenario"]'],
   purchase:['cards','#cfoPurchaseCalc'],history:['review','#cfoSnapshot'],backup:['settings','#exportBackup'],
   bridge:['dashboard','#deskBridge'],debts:['ai','[data-strategy-group="debt"]']
  };
  const [view,query]=targets[dest]||[dest];
  if(!goto(view)||!query)return;
  const el=document.querySelector(query);if(!el)return;
  let top=el;
  for(let node=el;node&&node.id!==view;node=node.parentElement){
   if(node.tagName==='DETAILS'){node.open=true;top=node}
  }
  if(el.tagName==='INPUT'){
   el.focus({preventScroll:true});
   (el.closest('label')||el).scrollIntoView({block:'center'});
  }else top.scrollIntoView({block:'start'});
 }
 function init(){
  q('guideSearch').addEventListener('input',e=>{
   const search=e.target.value.trim().normalize('NFKC').toLowerCase();
   const chapters=[...document.querySelectorAll('#guide .guide-chapter')];
   let num=0;
   for(const box of chapters){
    box.hidden=!box.textContent.normalize('NFKC').toLowerCase().includes(search);
    if(!box.hidden){num++;box.open=!!search&&num===1}
   }
   q('guideFound').textContent=!search?'':num?num+'項目が見つかりました。':'該当する項目がありません。短い言葉でもう一度検索してください。';
  });
  document.querySelectorAll('.tab').forEach((b,i)=>b.insertAdjacentHTML('afterbegin',icon(['home','bank','cards','chart','plan'][i])));
  document.querySelectorAll('[data-symbol]').forEach(b=>{
   if(b.matches('[data-palette],[data-go="settings"]'))b.textContent='';
   b.insertAdjacentHTML('afterbegin',icon(b.dataset.symbol));
  });
  document.querySelector('.hero>div:first-child').insertAdjacentHTML('afterbegin',
   '<svg class="office-mark" aria-hidden="true" viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linejoin="miter"><path d="M4 37V22L21 5v32M11 37V25l4-4v16M28 37V17l10-10v30M3 40h37"/></svg>');
  document.addEventListener('click',e=>{const b=e.target.closest('[data-jump]');if(b)jump(b.dataset.jump)});
 }
 function distribution(b,s){
  const total=b.assets,bank=b.cash+b.overdraft+b.savings,saved=Math.min(bank,Math.max(0,CFO.num(s.savingsBalance)));
  const slices=[['生活資金',bank-saved,'var(--pine)'],['貯金',saved,'var(--mint)'],['投資・その他',CFO.num(b.bs.otherAssets),'var(--gold)']];
  let offset=0;
  const rings=slices.map(([,value,color])=>{
   if(!total||!value)return '';
   const part=value/total*100,at=offset;offset+=part;
   return `<circle cx="60" cy="60" r="51" pathLength="100" stroke="${color}" stroke-dasharray="${Math.max(part*.82,part-(part===100?0:.65))} 100" stroke-dashoffset="${-at}"/>`;
  }).join('');
  return `<section class="desk-panel mix-panel">${heading('資産の内訳',link('analysis','財務分析'))}
   <div class="asset-ring"><svg viewBox="0 0 120 120" fill="none" stroke-width="9" aria-hidden="true"><circle cx="60" cy="60" r="51" stroke="${total?'var(--paper)':'var(--line)'}"/>${rings}</svg>
   <div><small>資産合計</small><strong>${amt(total)}</strong></div></div>
   <div class="asset-list">${slices.map(([label,n,color])=>`<div><i style="background:${color}"></i>${label}<b>${amt(n)}</b><span>${total?(n/total*100).toFixed(1)+'%':'—'}</span></div>`).join('')}</div>
   ${b.overdraft?'<p class="explain">マイナス残高は負債に計上しています。</p>':''}
   </section>`;
 }
 function chartSeries(m,n,separate){
  const monthly=n===12;
  const rows=monthly?m.rows.slice(0,12):(m.near||[]).filter(d=>d.date<=CFO.shift(CFO.day(new Date()),n));
  return rows.map(r=>({label:monthly?r.month:r.date,cash:r.cash+separate,free:r.free,low:monthly?r.minFree:r.low,date:monthly?r.minFreeDate:r.date,events:r.events}));
 }
 const labelY=v=>Math.abs(v)>=1e8?Number((v/1e8).toFixed(3))+'億':Math.abs(v)>=10000&&v%1000===0?Number((v/10000).toFixed(1))+'万':v.toLocaleString('ja-JP');
 function lineChart(rows,options={}){
  if(!rows.length)return '';
  const {reserve=null,monthly=false,compare=false,reference=false}=options;
  const vals=rows.flatMap(r=>[r.cash,r.free,r.low]).filter(Number.isFinite);
  if(Number.isFinite(reserve))vals.push(reserve);
  const {lo,hi,step}=FinancialViz.bounds(vals);
  const y=n=>(hi-n)/(hi-lo)*100,x=i=>rows.length===1?50:100*i/(rows.length-1);
  const lowest=rows.reduce((n,r,i)=>r.low<rows[n].low?i:n,0);
  let grid='';
  for(let v=lo;v<=hi+step*.001;v+=step){
   grid+=`<div class="gridmark${v===0?' zero':''}" style="top:${y(v)}%"><span>${labelY(Number(v.toFixed(3)))}</span></div>`;
  }
  const line=(key,tone)=>FinancialViz.trend(rows.map((r,i)=>[x(i),y(r[key])]),y(0),tone,tone==='main');
  const labels=monthly?rows.map((_,i)=>i):Array.from(new Set(Array.from({length:5},(_,i)=>Math.round(i*(rows.length-1)/4))));
  const displayIndex=compare||monthly?rows.length-1:lowest;
  const current=rows[displayIndex],warning=reserve!=null&&rows[lowest].low<reserve;
  const arrow=(step,title)=>`<button type="button" class="trace-step" data-move="${step}" aria-label="${title}" ${!rows[displayIndex+step]?'disabled':''}><svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="${step<0?'M10 3 5 8l5 5':'M6 3l5 5-5 5'}"/></svg></button>`;
  return `<div class="projection-block" data-comp="${compare}" data-series="${esc(JSON.stringify(rows.map(({events,...point})=>point)))}">
   <div class="trace-head">
    <div class="trace-values" aria-live="polite" aria-atomic="true">${traceText(current,compare)}</div>
    <div class="trace-nav">
     <span>${reference?'参考値 · ':''}${monthly?'月末予測':'日末予測'}</span>
     <div>${arrow(-1,monthly?'前の月':'前の日')}<time>${esc(current.label.replaceAll('-','/'))}</time>${arrow(1,monthly?'次の月':'次の日')}</div>
    </div>
   </div>
   <div class="plot-wrap"><div class="desk-plot">
   ${grid}
   ${Number.isFinite(reserve)?`<div class="limit-line" style="top:${y(reserve)}%"></div>`:''}
   <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">
   ${line('cash','main')}${line('free','secondary')}</svg>
   ${!compare?`<i aria-hidden="true" class="lowest-dot${warning?' risk':''}" style="left:${x(lowest)}%;top:${y(rows[lowest].low)}%"></i>`:''}
   <div class="trace-line" style="left:${x(displayIndex)}%"></div>
   ${['cash','free'].map(key=>`<i class="end-dot ${key}" style="left:${x(displayIndex)}%;top:${y(current[key])}%"></i>`).join('')}
   ${labels.map(i=>`<span class="x-tick${monthly&&i%3!==0&&i!==rows.length-1?' minor':''}" style="left:${x(i)}%">${monthly?Number(rows[i].label.slice(-2))+'月':md(rows[i].label)}</span>`).join('')}
   <input type="range" class="trace-select" aria-label="${monthly?'月':'日付'}を選択" aria-valuetext="${esc(traceLabel(current,compare))}" min="0" max="${rows.length-1}" value="${displayIndex}" data-lo="${lo}" data-hi="${hi}">
   </div></div>
  </div>`;
 }
 function traceLabel(row,compare){
  return `${row.label.replaceAll('-','/')}、${compare?'標準計画':'現預金合計'} ${amt(row.cash)}、${compare?'変更案':'自由残高'} ${amt(row.free)}`;
 }
 function traceText(row,compare){
  return `<time class="fv-sr">${esc(row.label.replaceAll('-','/'))}</time><div><span>${compare?'標準計画':'現預金合計'}</span><b>${amt(row.cash)}</b></div><div><span>${compare?'変更案':'自由残高'}</span><b>${amt(row.free)}</b></div>`;
 }
 function paintTrace(input,i){
  const panel=input.closest('.projection-block'),rows=JSON.parse(panel.dataset.series);
  if(!rows[i])return;
  const row=rows[i],lo=+input.dataset.lo,hi=+input.dataset.hi,left=(rows.length===1?50:100*i/(rows.length-1))+'%';
  panel.querySelector('.trace-line').style.left=left;
  for(const k of ['free','cash']){
   const d=panel.querySelector('.end-dot.'+k);
   d.style.left=left;d.style.top=100*(hi-row[k])/(hi-lo)+'%';
  }
  const compare=panel.dataset.comp==='true';
  panel.querySelector('.trace-values').innerHTML=traceText(row,compare);
  panel.querySelector('.trace-nav time').textContent=row.label.replaceAll('-','/');
  for(const b of panel.querySelectorAll('[data-move]'))b.disabled=!rows[i+Number(b.dataset.move)];
  input.value=i;input.setAttribute('aria-valuetext',traceLabel(row,compare));
 }

 function forecastPanel(m,b,holder){
  const data=chartSeries(m,period,b.savings);
  const bar=`<div class="switch" role="group" aria-label="予測期間">${[[30,'30日'],[60,'60日'],[12,'12か月']].map(([n,t])=>`<button type="button" data-term="${n}" aria-pressed="${n===period}">${t}</button>`).join('')}</div>`;
  const header=heading('資金繰り予測',bar);
  if(!data.length){holder.innerHTML=header+`<div class="desk-empty">${icon('chart')}<strong>まず、残高と月末までの予定を確認</strong><p>残高管理で確認日を設定すると、今後の推移が表示されます。</p>${link('forecast','予測の前提を入力','pen','outline')}</div>`}
  else{
   const low=data.reduce((a,r)=>a.low<=r.low?a:r);
   const reserve=CFO.known(state.settings.cfo?.reserve)||m.available!=null?m.reserve:null;
   const deficit=reserve==null?null:reserve-low.low;
   const note=deficit>0?`不足 ${amt(deficit)}`:deficit==null?'未設定':deficit===0?'差額 ¥0':`余裕 ${amt(-deficit)}`;
   const date=period===12?low.date.replaceAll('-','/'):md(low.date);
   const minimum=`<div class="trace-info ${deficit>0?'loss':''}"><div><i aria-hidden="true"></i>最低自由残高 <time>${date}</time><strong>${amt(low.low)}</strong></div>
    <div><i aria-hidden="true"></i>予備資金 ${reserve!=null?amt(reserve):''}<span>${note}</span></div></div>`;
   holder.innerHTML=header+lineChart(data,{monthly:period===12,reserve,reference:!!m.reasons.length})+minimum+
    `<div class="trace-foot"><span>最低額は日中の支払いも反映</span>${period===12?link('ai','36か月の見通し'):link('bridge','増減の内訳')}</div>`;
  }
  holder.querySelectorAll('[data-term]').forEach(el=>el.onclick=()=>{
   period=Number(el.dataset.term);forecastPanel(m,b,holder);
   holder.querySelector('[aria-pressed=true]').focus({preventScroll:true});
  });
 }
 function compare(base,alt){
  if(!base.rows.length)return '<p>残高の確認日を設定してください。</p>'+link('forecast','資金予測を確認');
  const rows=base.rows.slice(0,12).map((r,i)=>({label:r.month,cash:r.free,free:alt.rows[i].free,low:alt.rows[i].minFree}));
  const low=Math.min(...rows.map(r=>r.low)),last=rows.at(-1),when=rows.find(r=>r.low<alt.reserve);
  return `<div class="scenario-view">${heading('自由残高の比較')}<p>${base.reasons.length?'前提未確認の参考値。':''}${last.label} 末の変更案は <strong>${yenText(last.free)}</strong>。標準との差は ${diff(last.free-last.cash)} です。</p>${lineChart(rows,{monthly:true,compare:true})}
   <p>変更案の期間内最低額は ${yenText(low)}。${base.reasons.length?'予備資金との比較には前提の確認が必要です。':when?'最初に予備資金を下回るのは '+when.label+' です。':'登録した予備資金を維持する見込みです。'}</p>
   <p class="explain">給与の減少は次の入金から、追加支出は翌月から反映。試算は保存されません。</p></div>`;
 }

 function notes(data,m,b,today,example){
  const s=data.settings,p=s.cfo||{},notes=[];
  const add=(dest,title,body,cta,risk=false)=>notes.push(`<div class="attention ${risk?'loss':''}"><div><strong>${esc(title)}</strong><p>${esc(body)}</p></div>${link(dest,cta)}</div>`);
  if(m.reasons.length){
   const t=taskList(data,m,today).find(t=>!t[3]&&!['bill','usage'].includes(t[0]));
   if(t)add(t[0],t[1],t[2],'入力する');
  }
  if(m.available!=null&&m.lowest){
   const gap=m.lowest.low-m.reserve,first=m.near.find(d=>d.low<m.reserve);
   if(first)add('bridge',md(first.date)+' に予備資金を下回る見込み',md(m.lowest.date)+' に不足額が最大 '+yen(-gap)+' になります。引落予定と支払順を確認してください。','内訳',true);
   else add('bridge','60日間の資金繰り',md(m.lowest.date)+' の最低自由残高から予備資金 '+yen(m.reserve)+' を除くと、追加支出の目安は '+yen(gap)+' です。','内訳');
  }
  if(!m.cardKnown)add('usage','カード利用額を更新','購入上限の計算には、今月の新規利用額と予算が必要です。','更新');
  else if(m.cardRemaining<0)add('usage','今月のカード予算を超過',yen(-m.cardRemaining)+' の超過です。今後の引落見込みも見直してください。','確認',true);
  if(!b.nextDate&&!(p.cardUsed===0&&p.futureCard===0))add('bill','次の請求が未登録','引落総額が決まったら、見込みを実際の請求額に置き換えます。','登録');
  if(m.rows.length&&m.available!=null){
   const year=m.rows.slice(0,12),last=year.at(-1),risk=year.find(r=>r.minFree<m.reserve);
   if(risk&&!m.near.some(r=>r.low<m.reserve))add('ai',risk.month+' に予備資金を下回る見込み','その月の最低自由残高は '+yenText(risk.minFree)+' です。','見通し',true);
   else add('scenario',last.month+' 末の見通し','今の計画では自由残高 '+yenText(last.free)+'、借入残元本 '+yen(last.loan)+' の見込みです。','条件比較');
  }
  if(!example){
   if(b.bs.studentPrincipal==null&&s.scholarship>0)add('balance','奨学金の元本が未登録','純資産に反映するには、奨学金の残元本を入力します。','入力');
   if(!p.lastWeekly||p.lastWeekly<CFO.shift(today,-7))add('review','週次レビュー','カードや支払予定、残高をまとめて確認します。','開く');
   const latest=(data.transactions||[]).map(t=>String(t.importedAt||'').slice(0,10)).filter(CFO.validDate).sort().at(-1);
   if(!latest||latest<CFO.shift(today,-7))add('zaim','収支の実績を更新','Zaimの明細を取り込むと、予算と実績を比べられます。','CSV取込');
  }
  return heading('確認ポイント')+notes.slice(0,2).join('')+
   (notes.length>2?`<details class="subdetail"><summary>その他の確認事項（${notes.length-2}件）</summary>${notes.slice(2).join('')}</details>`:'')+
   (m.reasons.length?`<details class="subdetail"><summary>予測の未確認項目（${m.reasons.length}件）</summary><ul>${m.reasons.map(t=>`<li>${esc(t)}</li>`).join('')}</ul></details>`:'');
 }
 function home(data,today,future,income,showIncome){
  let example=false;
  try{example=!showIncome&&!localStorage.getItem(KEY)&&!future.length&&!hasBook(data)&&!data.cards.length&&!data.transactions?.length&&!data.goals?.length&&!data.monthlyPlans?.length&&!data.settings.salary}catch{}
  if(example&&!sampleOpen){
   q('cfoHome').innerHTML=introduction()+'<div id="simpleIncome" hidden>'+income+'</div>';
   return
  }
  if(example){const preview=sample(today);data=preview.x;future=preview.future}
  const s=data.settings,p=s.cfo||{},b=balancePosition(data,today),m=CFO.calculate(data,today,future);
  const ready=hasBook(data),asOf=b.bs.asOf||p.asOf||b.bs.reviewedOn;
  const readableDate=new Date(today+'T12:00:00').toLocaleDateString('ja-JP',{year:'numeric',month:'long',day:'numeric',weekday:'short'});
  const start=`<div class="desk-title"><div class="desk-name"><h1>財務概況</h1><span>${esc(readableDate)}${!example&&asOf&&asOf!==today?`　残高確認 ${esc(asOf.replaceAll("-","/"))}`:""}</span></div>
   <div class="desk-tools"><button type="button" class="desk-action" data-simple-go="income">${icon('money')}給与を登録</button>${link('balance','残高を更新','pen','solid')}</div></div>`;
  const tasks=taskList(data,m,today);
  const guide=example?`<div class="sample-banner">${icon('info')}<span><b>表示例</b>　架空のデータです。<span class="sample-extra">登録後に切り替わります。</span></span>${link('balance','自分の残高を入力') }${link('endSample','入力方法に戻る','close','close-sample sample-return')}</div>`:
   reviewPanel(tasks,m,!!q('cfoHome').querySelector('.review-progress details[open]'));
  const metric=(title,val,sub,dest)=>`<button class="key-cell" type="button" data-jump="${dest}"><span>${title}</span><strong>${val}</strong><small>${esc(sub)}</small></button>`;
  const lowPoint=m.available!=null&&m.lowest&&Number.isFinite(m.lowest.low)&&Number.isFinite(m.reserve)?m.lowest:null;
  const calculation=lowPoint?`<details class="fund-detail"><summary><span>${md(lowPoint.date)} に自由残高が最低</span><b>計算の内訳</b></summary>
   <dl><div><dt>最低自由残高</dt><dd>${amt(lowPoint.low)}</dd></div><div><dt>確保する予備資金</dt><dd>${amt(m.reserve)}</dd></div><div><dt>${lowPoint.low<m.reserve?'予備資金の不足':'予備資金を除く残額'}</dt><dd>${amt(Math.abs(lowPoint.low-m.reserve))}</dd></div></dl><p>日中の支払い順を含む予測です。カード購入上限は別に計算します。</p></details>`:'';
  const summary=`<section class="capital-decision" aria-label="60日間の資金判断"><div><p class="decision-label">${example?'表示例 · ':''}追加支出余力 <span>今後60日</span></p><strong class="decision-amount">${m.available==null?'未算定':amt(m.available)}</strong><p>${m.available==null?'残高・支払予定などの未確認項目を確認してください。':m.cardAvailable==null?'カード購入上限は未確認です。':'カード購入上限：'+amt(m.cardAvailable)}</p>${calculation}</div>${link(m.available==null?'forecast':'purchase',m.available==null?'資金予測を確認':'追加支出の判断','chart','solid')}</section><div class="key-strip capital-secondary">
   ${metric('現預金合計',ready?amt(b.cash+b.savings):'未登録',ready?'うち貯金 '+amt(s.savingsBalance||0):'銀行・現金を登録','balance')}
   ${metric('純資産',ready?amt(b.net):'未登録',b.bs.studentPrincipal==null?'奨学金元本は未登録':b.estimate?'カード未払は推定':'登録資産 − 登録負債','analysis')}
   ${metric('次回カード引落',b.nextDate?amt(b.nextAmount):'未登録',b.nextDate?b.nextDate.replaceAll('-','/')+'　'+(b.nextEstimated?'見積':'確定'):'引落日と請求額を登録','bill')}
  </div>`;
  const next=(m.near||[]).flatMap(d=>d.events).filter(e=>e.delta!==0);
  const event=(e,i)=>{
   const line=`<time>${md(e.date)}</time><span>${esc(e.label.split('（')[0])}${e.estimated?'<small>見込</small>':''}</span><b class="${e.delta>0?'gain':''}">${e.delta>0?'+':''}${amt(e.delta)}</b>`;
   if(example||!e.source)return `<div class="money-event">${line}</div>`;
   return `<details class="event-editor"><summary class="money-event">${line}<span class="event-pencil" aria-label="編集">${icon('pen')}</span></summary><form data-event-edit="${i}" class="event-form"><label class="field">${esc(e.date)} の予定金額（円）<input name="amount" type="number" min="0" max="100000000" step="1" required inputmode="numeric" value="${Math.abs(e.delta)}"></label><p class="explain">${e.source.type==='card'?'登録したカード請求が対象です。実際の請求を確認してください。':e.source.type==='future'?'この登録済み予定だけを変更します。':'この月の資金繰り見込みだけを変更します。'}${e.kind==='cashLiving'?' カード請求に含む分は0円にしてください。':''}</p><div class="form-actions"><button class="btn teal" type="submit">保存</button><button class="btn alt event-delete" type="button">この予定を削除</button></div></form></details>`;
  };
  const upcoming=heading('今後の入出金',link('bill','請求を登録'))+
   (m.reasons.length&&next.length?'<p class="explain">前提未確認の参考値です。</p>':'')+
   (next.length?next.slice(0,4).map(event).join('')+(next.length>4?`<details class="subdetail"><summary>残りの予定（${next.length-4}件）</summary>${next.slice(4).map((e,i)=>event(e,i+4)).join('')}</details>`:''):'<p class="explain">今後60日間に表示できる入出金はありません。残高の確認日と支払予定を確認してください。</p>')+
   (example?'':`<div class="cash-mode"><div><strong>生活費の支払方法</strong><p class="explain">${s.cashLivingMode==='cardOnly'?'カード払いのみ：カード外生活費の見込は全期間0円。':'現金・口座払いも含む：カード請求に含まれない生活費だけを計上。'}</p></div><button type="button" class="desk-action" data-cash-mode>${s.cashLivingMode==='cardOnly'?'現金・口座払いも含む':'カード払いのみにする'}</button>${s.cashLivingMode==='cardOnly'?'':`<details class="subdetail"><summary>カード外生活費の金額設定</summary><form id="homeCashForm" class="event-form"><label class="field">基準月（${esc(p.asOf?.slice(0,7)||'未登録')}）の残り<input name="remaining" type="number" min="0" max="100000000" step="1" inputmode="numeric" required value="${esc(p.cashRemaining??'')}" ${CFO.validDate(p.asOf)?'':'disabled'}></label><label class="field">翌月以降の通常月額（円）<input name="monthly" type="number" min="0" max="100000000" step="1" inputmode="numeric" required value="${esc(s.cashLiving??'')}"></label><p class="explain">カード請求に入っていない分だけ入力してください。月別計画に個別の金額がある場合はその月の設定が優先されます。</p><button type="submit" class="btn teal">金額を保存</button></form></details>`}</div>`)+
   '<a class="desk-action" href="./purchase-check.html#future-section">予定支出の登録</a>';
  const goals=(data.goals||[]).filter(g=>g.type==='savings'&&+g.targetAmount>0);
  const goalBlock=goals.length?`<section class="desk-panel">${heading('貯金目標の達成度',link('goals','配分を編集'))}
    ${goals.map(g=>{const n=Number(g.currentAmount||0),pct=100*n/g.targetAmount;
     return `<div class="goal-progress"><div class="book-line"><span>${esc(g.title)}</span><strong>${pct.toFixed(1)}%</strong></div><progress max="100" value="${Math.min(100,pct)}"></progress><small>${yen(n)} / ${yen(g.targetAmount)}　残り ${yen(Math.max(0,g.targetAmount-n))}</small></div>`}).join('')}</section>`:'';
  const rec=`<div class="desk-utilities">${link('usage','カードを更新','cards')}${link('zaim','Zaim取込','csv')}${link('goals','貯金目標','plan')}${link('review','週次・月次レビュー','review')}</div>`;
  const bridge=(m.near||[]).length?`<details id="deskBridge" class="desk-panel"><summary>資金の増減と日別明細</summary>
   <p class="explain">日別の残高と増減要因を確認できます。別口座扱いの貯金はこの内訳の現預金に含みません。</p>${FinancialViz.markup({kind:'liquidity',rows:m.near,reserve:CFO.known(p.reserve)?m.reserve:null,reference:!!m.reasons.length})}</details>`:'';
  const source=example?'架空の入力例・端末には保存されません':asOf?'残高の確認日 '+asOf.replaceAll('-','/')+'　手入力':'残高の確認日が未登録です';
  q('cfoHome').innerHTML=`${start}${guide}<div id="simpleIncome" ${showIncome?'':'hidden'}>${income}</div>${summary}
   <div class="desk-grid">
   <section class="desk-panel trace-panel" id="forecastDesk"></section>${distribution(b,s)}
   <section class="desk-panel">${upcoming}</section><section class="desk-panel">${notes(data,m,b,today,example)}</section>
   </div>${bridge}${goalBlock}${rec}<div class="desk-data">${esc(source)}　${link('guide','金額の読み方','book')}</div>`;
  const incomeBtn=q('cfoHome').querySelector('[data-simple-go="income"]');
  incomeBtn.setAttribute('aria-expanded',String(showIncome));
  incomeBtn.setAttribute('aria-controls','simpleIncome');
  if(showIncome)incomeBtn.innerHTML=icon('close')+'入力を閉じる';
  const close=document.querySelector('.close-sample');if(close)close.setAttribute('aria-label','表示例を閉じて入力方法に戻る');
  forecastPanel(m,b,q('forecastDesk'));
 }
 if(typeof document!=='undefined'){
  document.addEventListener('click',e=>{
   const b=e.target.closest('.trace-step');if(!b)return;
   const input=b.closest('.projection-block').querySelector('.trace-select');
   paintTrace(input,Number(input.value)+Number(b.dataset.move));
  });
  document.addEventListener('input',e=>{if(e.target.matches('.trace-select'))paintTrace(e.target,+e.target.value)});
  document.addEventListener('pointermove',e=>{
   if(!e.target.matches('.trace-select')||e.pointerType!=='mouse'||e.buttons)return;
   const input=e.target,r=input.getBoundingClientRect(),ix=Math.round((e.clientX-r.left)/r.width*Number(input.max));
   if(ix>=0&&ix<=+input.max&&ix!==+input.value)paintTrace(input,ix);
  });
 }
 return {init,home,reviewPanel,introduction,icon,compare,guide,distribution,lineChart,sample,taskList};
})();
if(typeof window!=='undefined')window.Office=Office;
if(typeof module==='object'&&module.exports)module.exports=Office;
