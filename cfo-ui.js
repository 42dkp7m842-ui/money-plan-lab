/* Money Plan Lab 2.0 — local-only CFO workspace */
'use strict';
(()=>{
 const q=id=>document.getElementById(id), now=()=>CFO.day(new Date()), readFuture=()=>{try{const a=JSON.parse(localStorage.getItem('money-life-future-v1')||'[]');return Array.isArray(a)?a:[]}catch{return []}};
 const p=()=>state.settings.cfo||{}, model=(opts={})=>CFO.calculate(state,now(),readFuture(),opts), fmt=v=>v==null?'未確認':yenSigned(v), value=v=>v===null||v===undefined?'':v;
 const btn=(id,label)=>'<button class="btn alt" type="button" data-cfo-go="'+id+'">'+label+'</button>';
 const row=(label,v)=>'<div class="cfo-ledger"><span>'+esc(label)+'</span><strong>'+esc(v)+'</strong></div>';
 const metric=(label,v,note='')=>'<div class="cfo-metric"><small>'+esc(label)+'</small><strong>'+esc(v)+'</strong><small>'+esc(note)+'</small></div>';
 const section=(title,body)=>'<section class="section cfo-panel"><h2>'+title+'</h2>'+body+'</section>';
 const input=(id,label,type='number',min=0)=>'<label class="field">'+label+'<input id="'+id+'" type="'+type+'" '+(type==='number'?'min="'+min+'" step="1" max="100000000"':'')+'></label>';
 const dateMonth=()=>now().slice(0,7);
 function liquidityForecast(m){
  return FinancialViz.markup({kind:'liquidity',rows:m.near||[],reserve:CFO.known(p().reserve)&&Number.isFinite(m.reserve)?m.reserve:null,reference:!!m.reasons.length});
 }
 let incomeMonth='';
 function incomePanel(){
  const m=incomeMonth||dateMonth(), plans=state.monthlyPlans||[], plan=plans.find(x=>x.month===m)||{}, has=plan.income!=null, normal=Number(state.settings.salary)||0;
  return section('月別の手取り収入','<form id="cfoMonthlyIncomeForm"><div class="input-grid"><label class="field">対象月<input id="cfoIncomeMonth" type="month" required value="'+esc(m)+'"></label><label class="field">手取り給与（円）<input id="cfoMonthlyIncome" type="number" inputmode="numeric" min="0" max="100000000" step="1" required value="'+esc(has?String(plan.income):String(normal))+'"></label></div><p class="note">'+(has?'月別登録済み：'+yen(plan.income)+' ／ 通常給与との差 '+fmt(Number(plan.income)-normal):'未登録：通常給与 '+yen(normal)+' を試算に使用')+'</p><div class="form-actions"><button class="btn" type="submit">この月の給与を保存</button><button class="btn alt" id="cfoIncomeReset" type="button" '+(has?'':'disabled')+'>通常給与に戻す</button></div></form><p class="hint">残業代・手当を含む実際の振込額（入金前は見込額）を入力。臨時収入は別枠なので二重登録しないでください。月別給与は資金繰り予測に反映し、登録済みの口座残高・Zaim明細は変更しません。入金後は残高も更新してください。</p>'+ (plans.some(x=>x.income!=null)?'<details><summary>登録済みの月別給与</summary>'+plans.filter(x=>x.income!=null).slice().sort((a,b)=>b.month.localeCompare(a.month)).map(x=>row(x.month,yen(x.income))).join('')+'</details>':''));
 }
 function bindIncomePanel(){
  const field=q('cfoIncomeMonth'), amount=q('cfoMonthlyIncome');
  if(!field||!amount)return;
  field.onchange=()=>{if(/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(field.value)){incomeMonth=field.value;home()}};
  function write(remove){
   const month=field.value, n=Number(amount.value);
   if(!/^[0-9]{4}-(0[1-9]|1[0-2])$/.test(month)||(!remove&&(amount.value.trim()===''||!Number.isSafeInteger(n)||n<0||n>100000000)))return notice('対象月と0以上の整数の手取り額を確認してください');
   const plans=(state.monthlyPlans||[]).slice(), idx=plans.findIndex(x=>x.month===month);
   if(remove){if(idx>=0){const item={...plans[idx]};delete item.income;if(Object.keys(item).length===1)plans.splice(idx,1);else plans[idx]=item}}
   else if(idx>=0)plans[idx]={...plans[idx],income:n};else plans.push({month,income:n});
   try{localStorage.setItem(KEY,JSON.stringify({...state,monthlyPlans:plans}))}catch(e){return notice('保存できませんでした。空き容量を確認してください')}
   state.monthlyPlans=plans;incomeMonth=month;renderAll();notice(remove?'通常給与に戻しました':'月別の手取り給与を保存しました');
  }
  q('cfoMonthlyIncomeForm').onsubmit=e=>{e.preventDefault();write(false)};
  q('cfoIncomeReset').onclick=()=>{if(confirm('この月の給与だけを通常給与に戻しますか？'))write(true)};
 }
 function home(){
  const m=model(), b=balancePosition(state,now()), pol=p(), plan=(state.monthlyPlans||[]).find(x=>x.month===dateMonth())||{}, income=plan.income??state.settings.salary;
  const next=m.near?.flatMap(d=>d.events).filter(e=>e.delta!==0).slice(0,4)||[];
  const alerts=[...m.reasons];
  if(!m.cardKnown)alerts.push('今月の新規カード利用額・予算を更新');
  const newest=(state.transactions||[]).map(t=>String(t.importedAt||'').slice(0,10)).filter(CFO.validDate).sort().at(-1);
  if(!newest||newest<CFO.shift(now(),-7))alerts.push('Zaim CSVの最新取込日を確認');
  if(!pol.lastWeekly||pol.lastWeekly<CFO.shift(now(),-7))alerts.push('週次財務レビューを実施');
  if(m.lowest&&m.lowest.low<m.reserve)alerts.unshift(m.lowest.date+'：必要な予備資金に '+yen(m.reserve-m.lowest.low)+' 不足する見込み');
  if(m.cardRemaining!==null&&m.cardRemaining<0)alerts.unshift('カード利用予算を '+yen(-m.cardRemaining)+' 超過');
  const action=(n,id,title,sub)=>'<button type="button" class="simple-action" data-simple-go="'+id+'"><span class="simple-num">'+n+'</span><span><strong>'+title+'</strong><small>'+sub+'</small></span><span aria-hidden="true">›</span></button>';
  const goals=(state.goals||[]).filter(g=>g.type==='savings'&&Number(g.targetAmount)>0);
  const progress=goals.length?goals.slice(0,3).map(g=>{const current=Number(g.currentAmount)||0,target=Number(g.targetAmount),pct=Math.max(0,Math.min(100,current/target*100));return '<div class="simple-goal">'+row(g.title,yen(current)+' / '+yen(target))+'<progress max="100" value="'+pct+'"></progress><small>'+Math.round(pct)+'%・目標に配分済みの金額</small></div>'}).join(''):'<p class="note">資金目標は「資金戦略」から登録できます。</p>';
  q('cfoHome').innerHTML='<div class="cfo-kicker">'+dateMonth()+' / CFO DASHBOARD</div><h1 class="cfo-title">Financial Overview <span class="cfo-jp">財務概況</span></h1><div class="cfo-hero"><small>AVAILABLE TO SPEND / 追加支出余力</small><div class="cfo-big">'+fmt(m.available)+'</div><p>'+(m.available==null?'残高と資金繰りの前提を確認してください。':'60日間の支払・貯金確保・最低確保資金を反映した試算')+'</p>'+row('カード購入の追加上限',fmt(m.cardAvailable))+'</div><div class="cfo-grid cfo-key-grid">'+metric('現預金（生活口座）',fmt(b.cash),pol.asOf?'残高基準 '+pol.asOf:'基準日未確認')+metric('純資産 / Net worth',fmt(b.net),b.bs.studentPrincipal==null?'奨学金元本未登録':'登録資産 − 登録負債')+metric('60日間の最低自由残高',m.reasons.length?'未確認':fmt(m.lowest?.low),'貯金確保後')+metric('次回カード引落',b.nextDate?yen(b.nextAmount):'未登録',b.nextDate||'')+'</div>'+section('CFO Briefing / 優先確認事項',alerts.length?alerts.slice(0,4).map(a=>'<div class="cfo-alert">'+esc(a)+'</div>').join('')+(alerts.length>4?'<details class="strategy-sub"><summary>その他の確認事項 '+(alerts.length-4)+'件</summary>'+alerts.slice(4).map(a=>'<div class="cfo-alert">'+esc(a)+'</div>').join('')+'</details>':'')+'<div class="form-actions">'+btn('balance','財務方針・残高確認')+btn('review','週次レビュー')+'</div>':'<p class="note">登録済みの前提では直近の追加確認事項はありません。</p>')+section('Quick Actions / データ更新','<div class="simple-actions">'+action('01','income','給与を登録','今月 '+fmt(income))+action('02','balance','残高を更新','現預金・負債')+action('03','cards','カードを更新','利用額・請求予定')+action('04','zaim','Zaim取込','収支の実績')+'</div>')+'<div id="simpleIncome" hidden>'+incomePanel()+'</div><section class="section cfo-panel liq-panel"><h2>Liquidity Forecast <span>資金繰り予測・60日</span></h2>'+liquidityForecast(m)+'<p class="hint">同日の支払・貯金確保を入金より先に評価。'+(m.reasons.length?' 前提未確認のため参考表示。':'')+'</p></section>'+section('Capital Allocation / 資金配分・目標',row('登録貯金残高',yen(state.settings.savingsBalance))+progress+btn('ai','資金戦略を見る'))+section('Upcoming / 次の入出金',next.length?next.map(e=>row(e.date.slice(5)+' '+e.label+(e.estimated?'（推定）':''),(e.delta>0?'+':'')+fmt(e.delta))).join(''):'<p class="note">残高基準日と支払予定を登録してください。</p>')+'<div class="form-actions">'+btn('analysis','財務諸表を見る')+btn('review','週次・月次レビュー')+'</div>';
  if(incomeMonth)q('simpleIncome').hidden=false;
  bindIncomePanel();
 }
 function control(){
  const m=model(),pol=p(),plan=state.monthlyPlans.find(x=>x.month===dateMonth())||{},limit=plan.cardBudget??pol.cardLimit, used=m.cardKnown?Number(pol.cardUsed):null,b=balancePosition(state,now()),oldEdit=q('cardUsageEdit'),editOpen=oldEdit?oldEdit.open:!m.cardKnown;
  q('cfoControlSummary').innerHTML='<div class="cfo-kicker">CONTROL</div><h1 class="cfo-title">Spending Control <span class="cfo-jp">支出管理</span></h1><div class="section"><h2>新規カード利用予算</h2><div class="cfo-big">'+fmt(used)+'</div>'+ (m.cardKnown?'<progress max="'+Math.max(1,Number(limit))+'" value="'+Math.min(Math.max(1,Number(limit)),used)+'"></progress>':'')+row('今月の設定上限',CFO.known(limit)?yen(limit):'未設定')+row('予算残額',fmt(m.cardRemaining))+row('次回カード引落',b.nextDate?yen(b.nextAmount)+' / '+b.nextDate:'未登録')+(m.cardRemaining!==null&&m.cardRemaining<0?'<p class="cfo-alert">新規カード利用予算を超過しています。</p>':'')+(!m.cardKnown?'<p class="cfo-alert">今月のカード利用額・確認日を更新してください。</p>':'')+'<p class="hint">新規利用額（未確定含む）と既存請求・分割支払いを区別します。月別計画のカード予算があれば優先します。</p><details id="cardUsageEdit" class="strategy-sub" '+(editOpen?'open':'')+'><summary>利用額・予算を更新</summary><form id="cfoCardForm"><div class="input-grid">'+input('cfoCardLimit','月間新規カード利用上限')+input('cfoCardUsed','今月の新規利用累計（未確定含む）')+input('cfoCardAsOf','確認日','date')+'</div><button class="btn teal">利用額を更新</button></form></details></div>';
  q('cfoCardLimit').value=value(pol.cardLimit);q('cfoCardUsed').value=pol.cardMonth===dateMonth()?value(pol.cardUsed):'';q('cfoCardAsOf').value=pol.cardMonth===dateMonth()?value(pol.cardAsOf):now();
  q('cfoCardForm').onsubmit=e=>{e.preventDefault();const fields=['cfoCardLimit','cfoCardUsed'];if(!fields.every(id=>CFO.known(q(id).value))||!CFO.validDate(q('cfoCardAsOf').value)||q('cfoCardAsOf').value.slice(0,7)!==dateMonth()||q('cfoCardAsOf').value>now())return notice('今月の利用上限・累計・確認日を確認してください');state.settings.cfo={...p(),cardLimit:+q('cfoCardLimit').value,cardUsed:+q('cfoCardUsed').value,cardMonth:dateMonth(),cardAsOf:q('cfoCardAsOf').value};save();renderAll();notice('カード利用状況を更新しました')};
 }
 function policy(){
  const pol=p();
  for(const [id,key] of [['cfoAsOf','asOf'],['cfoReserve','reserve'],['cfoFutureCard','futureCard'],['cfoCardDay','cardDay'],['cfoCashRemaining','cashRemaining'],['cfoSavingRemaining','savingRemaining']])q(id).value=value(pol[key])||(key==='cardDay'?'27':'');
  for(const [id,key] of [['cfoReserve','reserve'],['cfoFutureCard','futureCard'],['cfoCashRemaining','cashRemaining'],['cfoSavingRemaining','savingRemaining']])if(pol[key]===0)q(id).value='0';
  if(!CFO.validDate(pol.asOf))q('cfoAsOf').value=now();
  if(CFO.validDate(pol.asOf)&&pol.asOf.slice(0,7)!==dateMonth()){q('cfoCashRemaining').value='';q('cfoSavingRemaining').value=''}
  q('cfoConfirm').checked=false;
  q('cfoBalanceSource').textContent='現在の登録残高 '+fmt(CFO.balance(state).cash)+' ／ 確保済み貯金（現預金内） '+yen(CFO.balance(state).secured)+'。基準日は当日の入出金を反映済みの残高として登録してください。';
 }
 
 function scholarshipMonths(from,to){
  const valid=v=>/^20[0-9]{2}-(0[1-9]|1[0-2])$/.test(v);
  if(!valid(from)||!valid(to)||from>to)return [];
  const [y,m]=from.split('-').map(Number),[ey,em]=to.split('-').map(Number),n=(ey-y)*12+em-m+1;
  if(n>120)return [];
  return Array.from({length:n},(_,i)=>{const t=y*12+m-1+i;return Math.floor(t/12)+'-'+String(t%12+1).padStart(2,'0')});
 }
 function scholarshipPlanUpdate(plans,months,amount,remove){
  const next=plans.map(x=>({...x}));
  for(const month of months){const i=next.findIndex(x=>x.month===month);
   if(remove){if(i>=0){delete next[i].scholarshipPayment;if(Object.keys(next[i]).length===1)next.splice(i,1)}}
   else if(i>=0)next[i].scholarshipPayment=amount;else next.push({month,scholarshipPayment:amount});
  }return next;
 }
 let scholarshipDraft=null;
 function scholarshipPanel(){
  const normal=Number(state.settings.scholarship)||0,plans=(state.monthlyPlans||[]).filter(x=>CFO.known(x.scholarshipPayment)).slice().sort((a,b)=>a.month.localeCompare(b.month));
  const groups=[];for(const item of plans){const last=groups.at(-1);if(last&&last.amount===Number(item.scholarshipPayment)&&scholarshipMonths(last.to,item.month).length===2)last.to=item.month;else groups.push({from:item.month,to:item.month,amount:Number(item.scholarshipPayment)})}
  const start=CFO.day(new Date(new Date().getFullYear(),new Date().getMonth()+1,1)).slice(0,7),end=CFO.day(new Date(new Date().getFullYear(),new Date().getMonth()+12,1)).slice(0,7),draft=scholarshipDraft||{from:start,to:end,amount:normal};
  return section('Debt Management / 奨学金返済計画',row('通常の月額返済',yen(normal))+'<p class="note">減額返還・猶予など、期間限定の返済額を登録。期間外は通常返済額を使います。</p><form id="scholarshipPeriodForm"><div class="input-grid"><label class="field">開始月<input id="scholarshipFrom" type="month" required value="'+esc(draft.from)+'"></label><label class="field">終了月（含む）<input id="scholarshipTo" type="month" required value="'+esc(draft.to)+'"></label><label class="field">期間中の月額（円）<input id="scholarshipAmount" type="number" inputmode="numeric" required min="0" max="100000000" step="1" value="'+esc(String(draft.amount))+'"></label></div><div class="form-actions"><button class="btn teal" type="submit">期間を保存</button><button class="btn alt" type="button" id="scholarshipReset">指定期間を通常額に戻す</button></div></form><p class="hint">重なる期間は指定月の返済額だけ更新。他の月別給与・予算は維持します。実際の残元本や取込明細は変更しません。</p>'+ (groups.length?'<h3>登録済みの変更期間</h3>'+groups.map((g,i)=>'<div class="list-row"><div class="ai-split"><div><strong>'+esc(g.from)+' ～ '+esc(g.to)+'</strong><small>'+yen(g.amount)+' / 月</small></div><button class="btn alt" type="button" data-sch-edit="'+i+'">編集</button></div></div>').join(''):'<p class="note">変更期間は未登録です。</p>')+'<button class="btn alt" type="button" data-cfo-go="settings">通常返済額の設定</button>');
 }
 function bindScholarship(){
  const form=q('scholarshipPeriodForm');if(!form)return;
  const from=q('scholarshipFrom'),to=q('scholarshipTo'),amount=q('scholarshipAmount');
  function write(remove){const months=scholarshipMonths(from.value,to.value),n=Number(amount.value);if(!months.length||!remove&&(!CFO.known(amount.value)||n>100000000))return notice('期間（最大120か月）と月額を確認してください');
   if(!confirm(months[0]+' ～ '+months.at(-1)+' の奨学金を'+(remove?'通常額に戻しますか？':yen(n)+'/月に変更しますか？')))return;
   const plans=scholarshipPlanUpdate(state.monthlyPlans||[],months,n,remove);
   try{localStorage.setItem(KEY,JSON.stringify({...state,monthlyPlans:plans}))}catch(e){return notice('保存できませんでした。空き容量を確認してください')}
   state.monthlyPlans=plans;scholarshipDraft={from:from.value,to:to.value,amount:remove?Number(state.settings.scholarship)||0:n};renderAll();notice(remove?'通常返済額に戻しました':'奨学金の返済計画を保存しました');
  }
  form.onsubmit=e=>{e.preventDefault();write(false)};q('scholarshipReset').onclick=()=>write(true);
  const plans=(state.monthlyPlans||[]).filter(x=>CFO.known(x.scholarshipPayment)).slice().sort((a,b)=>a.month.localeCompare(b.month)),groups=[];
  for(const item of plans){const last=groups.at(-1);if(last&&last.amount===Number(item.scholarshipPayment)&&scholarshipMonths(last.to,item.month).length===2)last.to=item.month;else groups.push({from:item.month,to:item.month,amount:Number(item.scholarshipPayment)})}
  document.querySelectorAll('[data-sch-edit]').forEach(btn=>btn.onclick=()=>{const g=groups[Number(btn.dataset.schEdit)];if(g){from.value=g.from;to.value=g.to;amount.value=g.amount;from.focus()}});
 }
 const strategyStatic={};
 function strategy(){
  const m=model(),pol=p(),s=state.settings,month=dateMonth(),plans=state.monthlyPlans||[],plan=plans.find(x=>x.month===month)||{},income=Number(plan.income??s.salary)||0;
  const spending=Number(plan.cashLiving??s.cashLiving)||0,card=Number(pol.futureCard)||0,debt=Math.min(Number(s.debt)||0,Number(plan.debtPayment??s.debtPay)||0),sch=Number(plan.scholarshipPayment??s.scholarship)||0,saving=Number(plan.savingTarget??s.saving)||0;
  const allocation=income-spending-card-debt-sch-saving,goals=state.goals||[],savingGoals=goals.filter(g=>g.type==='savings'),allocated=savingGoals.filter(g=>CFO.known(g.currentAmount)).reduce((a,g)=>a+Number(g.currentAmount),0);
  const host=q('cfoStrategy'),opened=new Set([...host.querySelectorAll('details[data-strategy-group][open]')].map(e=>e.dataset.strategyGroup));
  const group=(id,n,title,sub,body)=>'<details class="section strategy-group" data-strategy-group="'+id+'" '+(opened.has(id)?'open':'')+'><summary><span class="strategy-number">'+n+'</span><span class="strategy-label"><strong>'+esc(title)+'</strong><small>'+esc(sub)+'</small></span></summary><div class="strategy-body">'+body+'</div></details>';
  const slot=id=>'<div id="strategySlot-'+id+'"></div>';
  const next12=m.rows[11],remaining=CFO.known(pol.futureCard)?fmt(allocation):'未確認';
  const forecastStatus=next12?(m.reasons.length?'参考値・前提未確認':next12.month+' 月末の自由残高'):'残高基準日を登録';
  const schCount=plans.filter(x=>CFO.known(x.scholarshipPayment)).length;
  const savingsAlert=allocated>Number(s.savingsBalance);
  const allocationBody=row('給与・通常収入',yen(income))+row('カード引落（見積総額）',CFO.known(pol.futureCard)?yen(card):'未設定')+row('カード外の生活支出',yen(spending))+row('奨学金返済',yen(sch))+row('借入返済',yen(debt))+row('貯金目標',yen(saving))+row('未配分（参考）',remaining)+'<p class="hint">当月の標準配分。確定請求・臨時支出は資金予測で確認。</p>'+btn('balance','資金繰りの条件を変更')+slot('months')+'<div class="form-actions">'+btn('settings','通常設定・ChatGPT計画取込')+'</div>';
  const goalBody=row('登録貯金残高',yen(s.savingsBalance))+row('目標別の登録確保額',yen(allocated))+(savingsAlert?'<p class="cfo-alert">登録確保額が実際の貯金残高を超えています。</p>':'<p class="hint">未配分の貯金 '+yen(Math.max(0,Number(s.savingsBalance)-allocated))+'。確保額の重複配分を避けます。</p>')+slot('goals')+slot('goalNew')+(savingGoals.length?'<details class="section strategy-sub"><summary>目標別の確保額を編集</summary>'+goals.map((g,i)=>g.type==='savings'?'<label class="field">'+esc(g.title)+' / 目標 '+yen(g.targetAmount)+'<input data-cfo-goal="'+i+'" type="number" min="0" step="1" value="'+esc(value(g.currentAmount))+'" placeholder="未配分"></label>':'').join('')+'<button class="btn teal" id="cfoSaveGoals">確保額を保存</button></details>':'')+slot('future');
  let legacy;try{legacy=JSON.parse(localStorage.getItem('money-life-scenarios-v1')||'null')}catch{}
  const old=legacy&&Object.entries(legacy).filter(([k,v])=>v&&typeof v==='object'&&!Array.isArray(v)&&CFO.known(v.cost));
  const legacyBody=old?.length?'<details class="section strategy-sub"><summary>以前保存した目標試算（参考）</summary>'+old.map(([k,v])=>'<div class="list-row"><strong>'+esc(k)+'</strong><p class="hint">必要額 '+yen(v.cost)+' ／ 確保額 '+(CFO.known(v.secured)?yen(v.secured):'未設定')+' ／ 追加月額 '+(CFO.known(v.living)?yen(v.living):'未設定')+'</p></div>').join('')+'</details>':'';
  host.innerHTML='<div class="cfo-kicker">STRATEGY</div><h1 class="cfo-title">Capital Strategy <span class="cfo-jp">資金戦略</span></h1><div class="section strategy-overview"><h2>Strategic Overview / 戦略概況</h2><div class="strategy-kpis">'+metric('12か月目の自由残高（予測）',next12?fmt(next12.free):'未確認',forecastStatus)+metric('登録貯金残高',yen(s.savingsBalance),'実績')+metric('借入金残元本',yen(s.debt),'登録分・奨学金を除く')+'</div><div class="strategy-month-summary">'+row('今月の貯金目標',yen(saving))+row('当月の未配分（参考）',remaining)+'</div>'+(m.reasons.length?'<p class="cfo-alert">資金予測の前提に未確認事項があります。 '+btn('balance','前提を確認')+'</p>':'')+(savingsAlert?'<p class="cfo-alert">目標への確保額が貯金残高を超えています。</p>':'')+'</div><p class="strategy-intro">資金見通しは常時表示。変更や詳細確認が必要な項目だけ開いてください。</p>'+
   section('01 Liquidity Outlook / 資金見通し',FinancialViz.markup({kind:'strategy',rows:m.rows,reserve:CFO.known(pol.reserve)&&Number.isFinite(m.reserve)?m.reserve:null,reference:!!m.reasons.length})+'<p class="hint">確保済み貯金を差し引いた自由残高の予測。借入利息・未知の支出は含みません。</p>')+
   group('allocation','02','Capital Allocation / 資金配分','当月の未配分（参考） '+remaining+' ・ 月別計画 '+plans.length+'か月',allocationBody)+
   group('goals','03','Financial Goals / 目標・予定支出','登録目標 '+goals.length+'件 ・ 貯金の目的別配分',goalBody)+
   group('debt','04','Debt Management / 返済計画','当月の奨学金 '+yen(sch)+' ・ 変更登録 '+schCount+'か月',scholarshipPanel())+
   group('scenario','05','Scenario Analysis / シナリオ分析','給与減少・家賃増加などの比較',slot('scenario')+legacyBody);
  for(const [key,node] of Object.entries(strategyStatic)){const target=q('strategySlot-'+key);if(node&&target)target.append(node)}
  bindScholarship();
  if(q('cfoSaveGoals'))q('cfoSaveGoals').onclick=()=>{const fields=[...document.querySelectorAll('[data-cfo-goal]')];if(fields.some(f=>f.value!==''&&!CFO.known(f.value)))return notice('確保額は0以上の整数を入力してください');const total=fields.reduce((n,f)=>n+(+f.value||0),0);if(total>Number(state.settings.savingsBalance))return notice('貯金残高を超える配分はできません');for(const f of fields){const g=state.goals[+f.dataset.cfoGoal];if(f.value==='')delete g.currentAmount;else g.currentAmount=+f.value}save();renderAll();notice('目標別の確保額を保存しました')};
 }
 function actual(){
  const month=q('analysisMonth').value||dateMonth(),tx=(state.transactions||[]).filter(t=>t.date?.startsWith(month)&&t.countable!==false&&!t.moveKind&&!cashMovement(t)),income=tx.filter(t=>t.type==='income').reduce((a,t)=>a+Number(t.amount||0),0),expenses=tx.filter(t=>t.type==='expense'),repay=expenses.filter(t=>/借入|奨学金|ローン|元本|返済/.test([t.category,t.detail,t.name].join(' '))),spend=expenses.filter(t=>!repay.includes(t)).reduce((a,t)=>a+Number(t.amount||0),0);
  const m=model(),b=balancePosition(state,now()),snaps=Object.values(p().snapshots||{}).filter(x=>x&&CFO.validDate(x.date)).sort((a,b)=>a.date.localeCompare(b.date)),last=snaps.at(-1);
  q('cfoStatements').innerHTML='<div class="cfo-kicker">ANALYTICS</div><h1 class="cfo-title">Financial Statements <span class="cfo-jp">財務分析</span></h1>'+section('B/S / 貸借対照表',FinancialViz.balance(b)+(b.bs.studentPrincipal==null?'<p class="hint">奨学金の残元本が未登録です。実際の純資産とは異なります。</p>':'')+btn('balance','貸借対照表・残高更新'))+section('P/L / '+esc(month)+' 取込明細の収支',tx.length?row('取込収入',yen(income))+row('消費支出（分類上の概算）',yen(spend))+row('収支余剰（概算）',fmt(income-spend))+row('返済関連・要分類',yen(repay.reduce((a,t)=>a+Number(t.amount||0),0)))+'<p class="hint">CSV取込分のみ。返済関連明細は元本・利息内訳未確認のため別掲。貯蓄額・現金増減とは異なります。</p>':'<p class="note">選択月の明細未取得。</p>')+section('C/F / 実績と資金予測',snaps.length>=2?row('直近2回の実残高差',fmt(last.cash-snaps.at(-2).cash))+'<p class="hint">実残高の差額。入出金内訳の完全な照合は未実施。</p>':'<p class="note">実績の現金増減には2回以上の残高スナップショットが必要です。</p>'+row('60日間の予測最低自由残高',m.reasons.length?'未確認':fmt(m.lowest?.low)))+section('Net worth / 実績スナップショット',snaps.length?FinancialViz.markup({kind:'net',rows:snaps}):'<p class="note">過去の実残高は推定しません。月次レビューから記録を開始できます。</p>')+btn('review','月次レビュー');
 }
 function review(){
  const pol=p(),m=model(),week=now(),checks=['Zaim CSVの取込範囲を確認','現預金・貯金・借入残高を確認','カード利用累計・請求予定を確認','予定支出と資金不足リスクを確認'];
  q('cfoReview').innerHTML='<div class="cfo-kicker">CFO REVIEW</div><h1 class="cfo-title">Weekly & Monthly Close <span class="cfo-jp">週次・月次決算</span></h1>'+section('週次レビュー',row('前回完了日',pol.lastWeekly||'未実施')+checks.map((v,i)=>'<label class="cfo-check"><input type="checkbox" data-cfo-check="'+i+'">'+esc(v)+'</label>').join('')+'<div class="form-actions">'+btn('zaim','CSV取込')+btn('balance','残高')+btn('cards','カード')+'</div><button class="btn teal" id="cfoWeekly">レビューを完了</button>')+section('残高スナップショット・月次決算',row('基準日',pol.asOf||'未設定')+'<p class="hint">確認済み残高を日付付きで記録。月末日を基準日として登録した記録は月次決算として扱います。日中の値は月末実績とみなしません。</p><button class="btn teal" id="cfoSnapshot">確認済み残高を記録</button>');
  q('cfoWeekly').onclick=()=>{if(![...document.querySelectorAll('[data-cfo-check]')].every(e=>e.checked))return notice('確認項目をすべてチェックしてください');state.settings.cfo={...p(),lastWeekly:week};save();renderAll();notice('週次レビューを記録しました')};
  q('cfoSnapshot').onclick=()=>{if(!CFO.validDate(p().asOf)||p().balanceSignature!==CFO.signature(state)||p().asOf>now())return notice('財務方針で残高基準日を確認してください');const b=balancePosition(state,p().asOf),date=p().asOf,entry={date,cash:b.cash+b.savings,net:b.net,partial:b.bs.studentPrincipal==null||b.estimate};const snaps={...(p().snapshots||{})};if(snaps[date]&&!confirm('同日のスナップショットを更新しますか？'))return;snaps[date]=entry;state.settings.cfo={...p(),snapshots:snaps};save();renderAll();notice('残高を記録しました')};
 }
 function purchase(){
  const m=model(),date=q('cfoPurchaseDate').value,amount=q('cfoPurchaseAmount').value,method=q('cfoPurchaseMethod').value;
  if(!CFO.known(amount)||!CFO.validDate(date)||date<p().asOf||date<now()||m.available===null){q('cfoPurchaseResult').textContent='金額・引落日・確認済みの予測前提が必要です。';return}
  const calc=model({purchase:{date,amount:+amount}}),nextDate=CFO.shift(date,30),later=model({purchase:{date:nextDate,amount:+amount}}),minAfter=(result,d)=>{const rows=result.daily.filter(x=>x.date>=d&&x.date<=CFO.shift(d,60));return rows.length?Math.min(...rows.map(x=>x.low))-result.reserve:null};
  const current=minAfter(calc,date),delayed=minAfter(later,nextDate),cap=method==='card'?m.cardAvailable:m.available;
  q('cfoPurchaseResult').textContent='今の購入：'+(cap==null||current==null?'判定不可':+amount>cap||current<0?'設定した余力を超過':'設定した余力の範囲内（試算）')+'\n引落後60日間の最低余力：'+fmt(current)+'\n30日延期した場合：'+fmt(delayed)+'\n延期時のカード利用予算は改めて確認してください。購入金額は新規支出として加算し、既存請求に含むものは登録しないでください。';
 }
 function scenario(){
  const income=q('cfoIncomeReduction').value,extra=q('cfoExtraMonthly').value;if(!CFO.known(income)||!CFO.known(extra))return notice('試算金額を確認してください');
  const m=model(),s=model({incomeReduction:+income,extraMonthly:+extra});
  q('cfoScenarioResult').textContent=!m.rows.length?'残高基準日を設定してください。':'12か月後の自由残高　標準 '+fmt(m.rows[11]?.free)+' ／ 変更案 '+fmt(s.rows[11]?.free)+'\n変更案の予測最低自由残高（12か月） '+fmt(Math.min(...s.rows.slice(0,12).map(r=>r.minFree)))+'\n試算のみ。現在の設定は変更しません。';
 }
 q('cfoPolicyForm').onsubmit=e=>{e.preventDefault();const ids=['cfoReserve','cfoFutureCard','cfoCashRemaining','cfoSavingRemaining'],asOf=q('cfoAsOf').value,cardDay=Number(q('cfoCardDay').value);if(!ids.every(id=>CFO.known(q(id).value))||!CFO.validDate(asOf)||asOf>now()||cardDay<1||cardDay>31||!Number.isInteger(cardDay)||!q('cfoConfirm').checked)return notice('基準日・金額・前提確認を入力してください');state.settings.cfo={...p(),asOf,reserve:+q('cfoReserve').value,futureCard:+q('cfoFutureCard').value,cardDay,cashRemaining:+q('cfoCashRemaining').value,savingRemaining:+q('cfoSavingRemaining').value,balanceSignature:CFO.signature(state),assumptionsConfirmed:true};save();renderAll();notice('財務方針と残高基準を保存しました')};
 
 function renderHold(){
  let h;try{h=JSON.parse(localStorage.getItem('money-plan-lab-hold-v1')||'null')}catch{}
  q('cfoHoldStatus').textContent=h&&Number.isFinite(h.until)?h.item+' / '+yen(h.price)+' ／ '+(Date.now()>=h.until?'48時間経過：再検討できます':'再検討 '+new Date(h.until).toLocaleString('ja-JP')):'保留中の購入候補はありません。';
 }
 q('cfoHoldForm').onsubmit=e=>{e.preventDefault();const item=q('cfoHoldName').value.trim(),amount=q('cfoHoldAmount').value;if(!item||!CFO.known(amount))return notice('候補名と購入額を確認してください');if(localStorage.getItem('money-plan-lab-hold-v1')&&!confirm('現在の候補を置き換えますか？'))return;try{localStorage.setItem('money-plan-lab-hold-v1',JSON.stringify({item,price:+amount,until:Date.now()+48*3600000}));e.target.reset();renderHold();notice('購入候補を保留しました')}catch{notice('保存できませんでした')}};
 q('cfoHoldClear').onclick=()=>{if(confirm('保留候補を解除しますか？')){localStorage.removeItem('money-plan-lab-hold-v1');renderHold()}};
 let editInst=null;
 function renderInstallments(){
  const items=Array.isArray(p().installments)?p().installments:[];
  q('cfoInstallments').innerHTML=row('登録した分割残元本',yen(items.reduce((n,r)=>n+CFO.num(r.principal),0)))+items.map((r,i)=>'<div class="list-row"><strong>'+esc(r.name)+'</strong><p class="hint">残元本 '+yen(r.principal)+' ／ 残り手数料 '+(r.fee==null?'未確認':yen(r.fee))+' ／ 月額 '+yen(r.monthly)+' ／ 次回 '+esc(r.next)+'</p>'+ (r.fee==null?'':'<p class="hint">残支払総額 '+yen(r.principal+r.fee)+' ／ 単純完済目安 '+Math.ceil((r.principal+r.fee)/r.monthly)+'回</p>')+'<button type="button" class="btn alt" data-inst-edit="'+i+'">編集</button><button type="button" class="btn danger" data-inst-delete="'+i+'">削除</button></div>').join('');
  document.querySelectorAll('[data-inst-edit]').forEach(b=>b.onclick=()=>{const r=items[+b.dataset.instEdit];editInst=r.id;for(const [id,k] of [['cfoInstName','name'],['cfoInstPrincipal','principal'],['cfoInstFee','fee'],['cfoInstMonthly','monthly'],['cfoInstNext','next']])q(id).value=value(r[k]);q('cfoInstName').focus()});
  document.querySelectorAll('[data-inst-delete]').forEach(b=>b.onclick=()=>{if(!confirm('分割払いの参考記録を削除しますか？ カード請求は変更しません。'))return;state.settings.cfo={...p(),installments:items.filter((_,i)=>i!==+b.dataset.instDelete)};editInst=null;save();renderAll()});
 }
 q('cfoInstallmentForm').onsubmit=e=>{e.preventDefault();const name=q('cfoInstName').value.trim(),principal=q('cfoInstPrincipal').value,fee=q('cfoInstFee').value,monthly=q('cfoInstMonthly').value,next=q('cfoInstNext').value;if(!name||!CFO.known(principal)||fee!==''&&!CFO.known(fee)||!CFO.known(monthly)||+monthly<1||!CFO.validDate(next))return notice('分割払いの条件を確認してください');const items=Array.isArray(p().installments)?p().installments:[],r={id:editInst||'inst-'+Date.now(),name,principal:+principal,fee:fee===''?null:+fee,monthly:+monthly,next};state.settings.cfo={...p(),installments:[...items.filter(x=>x.id!==r.id),r]};editInst=null;save();e.target.reset();renderAll();notice('分割払いの参考記録を保存しました')};

 q('cfoGoalNew').onsubmit=e=>{e.preventDefault();const title=q('cfoGoalName').value.trim(),target=q('cfoGoalTarget').value,type=q('cfoGoalType').value,deadline=q('cfoGoalDeadline').value;if(!title||!CFO.known(target)||+target<=0||deadline&&!CFO.validDate(deadline))return notice('目標名・金額・期限を確認してください');state.goals.push({id:'goal-'+Date.now(),title,type,targetAmount:+target,deadline});save();e.target.reset();renderAll();notice('目標を登録しました')};
 q('cfoPurchaseCalc').onclick=purchase;q('cfoScenarioCalc').onclick=scenario;
 q('cfoPurchaseDate').value=now();
 document.addEventListener('click',e=>{const b=e.target.closest('[data-cfo-go]');if(b)goto(b.dataset.cfoGo)});
 q('analysisMonth').addEventListener('change',actual);
 
 function simplifyLayout(){
  const d=document, style=d.createElement('style');
  style.textContent=`
:root{--bg:#f4f4f1;--paper:#fff;--ink:#242a2a;--muted:#606b69;--line:#dedfda;--accent:#42675b;--report-line:#42675b;--report-inset:#f1f3ef;--office-hero:#293632}
html[data-palette=dark]{--bg:#25292a;--paper:#303536;--ink:#f0f1ec;--muted:#b6bfbb;--line:#454c4b;--accent:#a7c0ae;--report-line:#a7c0ae;--report-inset:#282d2e;--office-hero:#303c37;--navy:#303536;--report-selected:#394441;--report-fill:#353e3b;--dark-track:#454c4b}
.app .section,.app .cfo-panel,.app .metric,.app .cfo-hero,#cfoHome>.cfo-grid{border-radius:14px;box-shadow:none}
.app .section{padding:16px;margin-block:12px}.app .cfo-title{font-size:26px;font-weight:700;margin:4px 0 16px;letter-spacing:-.025em}.app .cfo-kicker{font-size:11px}.app .section h2{font-size:17px;font-weight:700}.app .note,.app .hint{font-size:12px;line-height:1.6}
.app .input-grid{grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start}.app .input-grid>*{min-width:0}.app .field{min-width:0;overflow-wrap:anywhere;font-size:12px}.app .field input,.app .field select,.app .field textarea{width:100%;min-width:0;max-width:100%;box-sizing:border-box;font-size:16px;border-radius:9px;min-height:46px}.app input[type=date],.app input[type=month]{display:block;appearance:none;-webkit-appearance:none;text-align:left}.app input::-webkit-date-and-time-value{min-height:1.2em;text-align:left}
.app .btn,.app .btn.alt,.app .btn.teal{border-radius:9px;min-height:44px;font-weight:650}.app .form-actions{gap:8px;flex-wrap:wrap}.app .form-actions .btn{flex:1 1 auto}.app .cfo-hero .cfo-big{font-size:clamp(34px,8vw,48px);font-weight:650}.app .cfo-metric strong{font-weight:650}.app .cfo-hero{padding:20px}.app .cfo-grid{gap:0}.app .cfo-metric{min-width:0}.app .cfo-metric strong{overflow-wrap:anywhere}.app details.section>summary,.app .simple-fold>summary{font-size:15px;font-weight:650;cursor:pointer;min-height:44px;display:flex;align-items:center;gap:8px;list-style:none}.app details.section>summary::-webkit-details-marker,.app .simple-fold>summary::-webkit-details-marker{display:none}.app details.section>summary:before,.app .simple-fold>summary:before{content:'+';font-weight:600;color:var(--muted)}.app details.section[open]>summary:before,.app .simple-fold[open]>summary:before{content:'−'}.simple-fold{margin:12px 0;border-top:1px solid var(--line);padding:6px 0}.simple-fold>.input-grid{padding-top:6px}
.simple-actions{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}.simple-action{min-width:0;display:flex;align-items:center;gap:9px;text-align:left;padding:13px 10px;border:1px solid var(--line);border-radius:11px;background:var(--report-inset);color:var(--ink);min-height:72px}.simple-action>span:nth-child(2){flex:1;min-width:0}.simple-action strong,.simple-action small{display:block}.simple-action strong{font-size:13px}.simple-action small{font-size:10px;color:var(--muted);font-weight:400;line-height:1.5;margin-top:3px}.simple-num{font-size:10px;color:var(--muted);font-variant-numeric:tabular-nums}.simple-goal{margin:12px 0}.simple-goal progress{width:100%;height:8px;accent-color:var(--report-line)}.simple-goal small{font-size:11px;color:var(--muted)}#simpleIncome[hidden]{display:none!important}
.app .tabs .tab{border-radius:8px}.app .tabs .tab.active{font-weight:750}.app .hero .hero-subtitle{font-size:10px}.app .hero .hero-title{font-weight:700}.app .cfo-alert{font-size:12px}.app .guide-entry{font-size:12px}.app .cfo-legacy{display:none!important}
@media(min-width:1150px){#cfoHome{display:block}#cfoHome>.section,#cfoHome>.cfo-grid,#cfoHome>.form-actions{margin:12px 0}#cfoHome>.cfo-title{margin:4px 0 16px}}
@media(max-width:600px){.app>.content{padding:16px 14px 100px}.app .input-grid{grid-template-columns:minmax(0,1fr)}.app .section{padding:14px}.app .cfo-grid>.cfo-metric{padding:13px!important}.app .cfo-metric strong{font-size:20px}.app .cfo-metric small{font-size:11px}.app .simple-action{gap:6px}.app .simple-action small{font-size:10px}.app .section-h{flex-wrap:wrap}.app .hero .hero-title{font-size:18px}.app .tabs .tab{padding:12px 4px;font-size:12px}}
`;
  style.textContent+=`
.app .cfo-title{font-size:clamp(26px,4vw,36px);font-weight:650;line-height:1.15}.cfo-jp{display:block;font-size:12px;letter-spacing:.04em;font-weight:500;color:var(--muted);margin-top:7px}.app .section h2{font-weight:650;letter-spacing:-.015em}.app .cfo-hero .cfo-big{font-weight:550;letter-spacing:-.035em}.app .cfo-metric strong{font-weight:550}.app .section,.app .cfo-panel,.app .cfo-hero,#cfoHome>.cfo-grid{border-radius:12px}.app .simple-action{background:var(--paper)}.app .cfo-alert{border-left:2px solid var(--report-reserve)}.app .liq-panel h2{font-size:clamp(20px,3.5vw,27px)}
@media(min-width:1150px){#cfoHome{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:14px}#cfoHome>.cfo-kicker,#cfoHome>.cfo-title,#cfoHome>.cfo-hero,#cfoHome>.cfo-grid,#cfoHome>.liq-panel,#cfoHome>#simpleIncome,#cfoHome>.form-actions{grid-column:1/-1}#cfoHome>.section,#cfoHome>.cfo-grid{margin:0}#cfoHome>.cfo-title{margin:0 0 4px}}
`;
  style.textContent+=`
#ai .strategy-overview{padding:16px}#ai .strategy-overview h2{margin-bottom:12px}#ai .strategy-kpis{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}#ai .strategy-kpis>.cfo-metric{padding:12px;border:1px solid var(--line);border-radius:9px;background:var(--report-inset);min-width:0}#ai .strategy-kpis strong{font-size:clamp(17px,3.3vw,27px);letter-spacing:-.04em}#ai .strategy-kpis small{font-size:11px}#ai .strategy-intro{font-size:12px;color:var(--muted);margin:18px 2px 8px}#ai .strategy-group{padding:0!important;overflow:hidden;margin:9px 0}#ai .strategy-group>summary{padding:14px 15px;min-height:72px;display:flex;align-items:center;gap:12px}#ai .strategy-group>summary:before{content:none}#ai .strategy-group>summary:after{content:'+';margin-left:auto;color:var(--muted);font-size:21px;font-weight:400}#ai .strategy-group[open]>summary:after{content:'−'}#ai .strategy-number{font-size:12px;font-variant-numeric:tabular-nums;color:var(--muted);font-weight:500}#ai .strategy-label{flex:1;min-width:0}#ai .strategy-label strong,#ai .strategy-label small{display:block;overflow-wrap:anywhere}#ai .strategy-label strong{font-size:15px;font-weight:650}#ai .strategy-label small{font-size:11px;line-height:1.5;margin-top:4px;color:var(--muted);font-weight:400}#ai .strategy-body{padding:14px 15px;border-top:1px solid var(--line);min-width:0}#ai .strategy-body>.section,#ai .strategy-body>div>.section{box-shadow:none;margin:12px 0;padding:12px;border-radius:9px}#ai .strategy-body .strategy-sub{border-radius:8px}#ai .strategy-overview .cfo-alert .btn{margin:6px 0 0;min-height:36px}#ai .strategy-body .ai-tags{flex-wrap:wrap}
@media(max-width:600px){#ai .strategy-kpis{grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}#ai .strategy-kpis>.cfo-metric:first-child{grid-column:1/-1}#ai .strategy-kpis>.cfo-metric:first-child strong{font-size:28px}#ai .strategy-group>summary{padding:12px}#ai .strategy-body{padding:12px}#ai .strategy-label strong{font-size:14px}}
`;
  style.textContent+=`
.app .strategy-sub>summary{cursor:pointer;min-height:44px;padding:10px 0;font-size:14px;font-weight:650;color:var(--ink)}.app .strategy-sub{border-top:1px solid var(--line);margin-top:12px}.app .simple-fold>.section{margin:10px 0;box-shadow:none}.app .simple-fold>.section:last-child{margin-bottom:0}#analysis>.section:first-child{padding:12px 16px}#analysis>.section:first-child .field{margin:0}#cards .simple-fold summary,#analysis .simple-fold summary{line-height:1.5}#cards #cardList{max-height:420px;overflow:auto}#ai .strategy-overview+.strategy-intro{margin-bottom:10px}#ai .strategy-month-summary{margin-top:12px;border-top:1px solid var(--line)}
`;
  d.head.append(style);
  const text=(el,v)=>{if(el)el.textContent=v};
  const heading=el=>el?.querySelector('h2');
  function fold(el,title,open=false){if(!el||!el.parentNode)return;const f=d.createElement('details');f.className='section simple-fold';f.open=open;const summary=d.createElement('summary');summary.textContent=title;el.before(f);f.append(summary,el);el.classList.remove('section');return f}
  const tabs=d.querySelectorAll('.tabs .tab');['ホーム','支出管理','財務分析','資金戦略'].forEach((v,i)=>text(tabs[i],v));
  text(d.querySelector('.hero-subtitle'),'PRIVATE FINANCIAL OFFICE');
  const settings=q('settings'), balance=q('balance'), cards=q('cards'), ai=q('ai');
  const policyBox=q('cfoPolicyForm').closest('.section'), bsBox=q('bsForm').closest('.section'), career=q('career-bridge');
  if(career){career.querySelector('details').open=false;settings.append(career);career.style.margin='';career.style.padding=''}
  text(heading(policyBox),'02 財務方針・残高基準');
  const kicker=policyBox.querySelector('.cfo-kicker');if(kicker)kicker.textContent='FINANCIAL POLICY';
  const bsHeading=heading(bsBox);text(bsHeading,'01 実残高の更新');
  const bsHint=d.createElement('p');bsHint.className='note';bsHint.textContent='銀行・貯金・借入の実際の残高を入力。保存後、下の02で確認日と今月の残りを確認します。';bsHeading.after(bsHint);
  const bsForm=q('bsForm'), advanced=bsForm.querySelectorAll('.input-grid')[2];fold(advanced,'詳細：口座の集計方法・奨学金・その他の資産負債',false);
  const after=balance.querySelector('.back-link');after.after(bsBox,policyBox);
  const labels={cfoAsOf:'残高を確認した日（当日分の入出金反映後）',cfoReserve:'使わず残しておきたい予備資金（円）',cfoFutureCard:'未登録月のカード引落見込額（円）',cfoCardDay:'カード引落日（毎月）',cfoCashRemaining:'今月、これから払う現金・口座支出（円）',cfoSavingRemaining:'今月、これから確保する貯金（円）'};
  for(const [id,label] of Object.entries(labels)){const el=q(id);if(el?.parentElement?.firstChild?.nodeType===3)el.parentElement.firstChild.nodeValue=label}
  const pf=q('cfoPolicyForm'), grid=pf.querySelector('.input-grid'), sub=d.createElement('div');sub.className='input-grid';
  for(const id of ['cfoReserve','cfoFutureCard','cfoCardDay'])sub.append(q(id).parentElement);
  grid.after(sub);fold(sub,'通常の設定：予備資金・カード引落見込み',!CFO.known(p().reserve)||!CFO.known(p().futureCard));
  const todayBtn=d.createElement('button');todayBtn.type='button';todayBtn.className='btn alt';todayBtn.textContent='確認日を今日にする';todayBtn.onclick=()=>{q('cfoAsOf').value=now();q('cfoConfirm').checked=false};q('cfoAsOf').parentElement.append(todayBtn);
  d.addEventListener('invalid',e=>{for(let el=e.target.parentElement;el;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true},true);
  const short=d.createElement('p');short.className='note';short.textContent='残高の日付と今月の残りだけ確認。支払済み・貯金済みの金額は含めません。通常の設定は変更があるときだけ開きます。';pf.prepend(short);
  text(pf.querySelector('button[type=submit],button.btn'),'確認して資金繰りを更新');
  const go=d.createElement('div');go.className='section';go.innerHTML='<h2>日常の更新</h2><p class="note">残高・予備資金・今月の残りは同じ画面で確認できます。</p><button class="btn alt" type="button" data-simple-go="balance">残高と資金繰りの設定 ›</button>';settings.prepend(go);
  for(const id of ['settingsForm','accountForm','exportBackup']){const el=q(id);if(el)fold(el.closest('.section'),id==='settingsForm'?'通常の給与・返済・月間予算':id==='accountForm'?'口座別の残高管理':'バックアップ・復元')}
  const analysis=q('analysis');
  const cat=q('analysisMonth').closest('.section'), monthLabelNode=q('analysisMonth').parentElement, advice=q('analysisAdvice').closest('.section');
  const monthPanel=d.createElement('div');monthPanel.className='section';monthPanel.append(monthLabelNode);analysis.prepend(monthPanel);q('cfoStatements').after(advice);
  const trend=q('analysisTrend').closest('.section');advice.after(trend);
  const expenseGroup=d.createElement('details');expenseGroup.className='section simple-fold';const expenseTitle=d.createElement('summary');expenseTitle.textContent='支出の詳細 / カテゴリ・固定費・高額支出';expenseGroup.append(expenseTitle);trend.after(expenseGroup);
  for(const node of [cat,q('analysisSpendingMix').closest('.section'),q('analysisBigItems').closest('.section')])expenseGroup.append(node);
  const moreGroup=d.createElement('details');moreGroup.className='section simple-fold';const moreTitle=d.createElement('summary');moreTitle.textContent='補足分析 / 目標シミュレーション・データ品質';moreGroup.append(moreTitle);expenseGroup.after(moreGroup);
  for(const id of ['analysisMetrics','analysisProjection','analysisQuality'])moreGroup.append(q(id).closest('.section'));
  const cardForm=q('cardForm').closest('.section'),cardList=q('cardList').closest('.section');q('cfoControlSummary').after(cardForm,cardList);
  const purchasePanel=q('cfoPurchaseCalc').closest('.section'), holdPanel=q('cfoHoldForm').closest('details'), installments=q('cfoInstallmentForm').closest('details');
  text(heading(purchasePanel),'Purchase Decision / 購入判断');
  const cardFormFold=fold(cardForm,'請求額の追加・修正',!state.cards.length),cardListFold=fold(cardList,'登録済みカード請求の一覧');
  const purchaseFold=fold(purchasePanel,'Purchase Decision / 購入判断');purchaseFold.append(holdPanel);
  q('cfoControlSummary').after(cardFormFold,cardListFold,purchaseFold,installments);
  d.addEventListener('click',e=>{if(e.target.closest('[data-edit-card]'))cardFormFold.open=true},true);
  const cardNav=cards.querySelector('[data-go="recurring"]')?.closest('.section');if(cardNav)fold(cardNav,'固定費・カテゴリ予算');
  strategyStatic.scenario=q('cfoScenarioCalc').closest('.section');
  strategyStatic.future=Array.from(ai.children).find(el=>el.querySelector('a[href="./purchase-check.html#future-section"]'));
  strategyStatic.goalNew=q('cfoGoalNew').closest('details');
  strategyStatic.goals=q('aiGoalList').closest('.section');
  strategyStatic.months=q('aiMonthList').closest('.section');
  const importEl=q('cfoAiImport');if(importEl)fold(importEl,'ChatGPTの計画を取り込む');
  const reviewLink=d.createElement('div');reviewLink.className='section';reviewLink.innerHTML='<h2>定期チェック</h2><button type="button" class="btn alt" data-simple-go="review">週次・月次の確認 ›</button>';settings.append(reviewLink);
  // The user guide is maintained directly in index.html.
  d.addEventListener('click',e=>{const b=e.target.closest('[data-simple-go]');if(!b)return;const dest=b.dataset.simpleGo;if(dest==='income'){incomeMonth=incomeMonth||dateMonth();home();q('simpleIncome').scrollIntoView({behavior:'smooth',block:'start'});return}goto(dest)});
 }

 simplifyLayout();
 const oldRender=renderAll;function refresh(){home();control();policy();strategy();actual();review();renderHold();renderInstallments();if(!q('cardMonth').value)q('cardMonth').value=dateMonth();if(!q('cardDue').value)q('cardDue').value=CFO.shift(now(),1)}
 renderAll=function(){oldRender();refresh()};refresh();
 window.addEventListener('pageshow',()=>{try{const updated=JSON.parse(localStorage.getItem(KEY)||'null');if(updated?.settings&&Array.isArray(updated.cards)&&Array.isArray(updated.fixed))state=updated;renderAll()}catch{}});
})();