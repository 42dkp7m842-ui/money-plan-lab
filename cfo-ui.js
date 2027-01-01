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
   try{localStorage.setItem(KEY,JSON.stringify({...state,monthlyPlans:plans}));window.dispatchEvent(new Event('money-saved'));}catch(e){return notice('保存できませんでした。空き容量を確認してください')}
   state.monthlyPlans=plans;incomeMonth='';renderAll();notice(remove?'通常給与に戻しました':'月別の手取り給与を保存しました');
  }
  q('cfoMonthlyIncomeForm').onsubmit=e=>{e.preventDefault();write(false)};
  q('cfoIncomeReset').onclick=()=>{if(confirm('この月の給与だけを通常給与に戻しますか？'))write(true)};
 }
 function home(){
  Office.home(state,now(),readFuture(),incomePanel(),!!incomeMonth);
  bindIncomePanel();
  bindUpcoming();
 }
 function bindUpcoming(){
  const current=localStorage.getItem(KEY),currentFuture=localStorage.getItem('money-life-future-v1'),future=readFuture();
  const events=(CFO.calculate(state,now(),future).near||[]).flatMap(d=>d.events).filter(e=>e.delta!==0);
  function persist(next,nextFuture=future){
   try{
    if(localStorage.getItem(KEY)!==current||localStorage.getItem('money-life-future-v1')!==currentFuture)return notice('別の画面で更新されました。再読み込みしてください');
    if(nextFuture!==future)localStorage.setItem('money-life-future-v1',JSON.stringify(nextFuture));
    else localStorage.setItem(KEY,JSON.stringify(next));
   }catch{return notice('保存できませんでした。空き容量を確認してください')}
   state=next;window.dispatchEvent(new Event('money-saved'));renderAll();notice('予定を更新しました');
  }
  for(const form of q('cfoHome').querySelectorAll('[data-event-edit]')){
   const event=events[Number(form.dataset.eventEdit)];if(!event?.source)continue;
   function write(remove){
    const val=form.elements.amount.value;
    if(!remove&&(!CFO.known(val)||+val>100000000))return notice('0円以上の整数を入力してください');
    if((remove||+val===0)&&!confirm(event.label+' のこの予定を0円にして予測から除きますか？'))return;
    try{const updated=CFO.updateUpcoming(state,future,event,remove?0:+val,remove);persist(updated.state,updated.future)}catch(e){notice(e.message)}
   }
   form.onsubmit=e=>{e.preventDefault();write(false)};
   form.querySelector('.event-delete').onclick=()=>write(true);
  }
  const cashForm=q('homeCashForm');
  if(cashForm)cashForm.onsubmit=e=>{
   e.preventDefault();
   const remain=cashForm.elements.remaining,monthly=cashForm.elements.monthly;
   if(!CFO.known(monthly.value)||+monthly.value>100000000||(!remain.disabled&&(!CFO.known(remain.value)||+remain.value>100000000)))return notice('金額を確認してください');
   if(!remain.disabled&&CFO.shift(p().asOf,1).slice(0,7)!==p().asOf.slice(0,7)&&+remain.value!==0)return notice('月末基準日の残りは0円にしてください');
   const settings={...state.settings,cashLiving:+monthly.value};
   if(!remain.disabled)settings.cfo={...p(),cashRemaining:+remain.value};
   persist({...state,settings});
  };
  const toggle=q('cfoHome').querySelector('[data-cash-mode]');
  if(toggle)toggle.onclick=()=>{
   const cardOnly=state.settings.cashLivingMode==='cardOnly';
   if(!confirm(cardOnly?'保存済みのカード外生活費の見込を再び計上します。金額を確認してください。':'毎月の通常生活費はカード払いのみですか？ 当月残り・翌月以降のカード外生活費見込をすべて除外します。別の予定支出や返済は残ります。'))return;
   persist({...state,settings:{...state.settings,cashLivingMode:cardOnly?'mixed':'cardOnly'}});
  };
 }
 function control(){
  const m=model(),pol=p(),plan=state.monthlyPlans.find(x=>x.month===dateMonth())||{},limit=plan.cardBudget??pol.cardLimit, used=m.cardKnown?Number(pol.cardUsed):null,b=balancePosition(state,now()),oldEdit=q('cardUsageEdit'),editOpen=oldEdit?oldEdit.open:!m.cardKnown;
  q('cfoControlSummary').innerHTML='<div class="cfo-kicker">CONTROL</div><h1 class="cfo-title">Spending Control <span class="cfo-jp">支出管理</span></h1><div class="section"><h2>新規カード利用予算</h2><div class="cfo-big">'+fmt(used)+'</div>'+ (m.cardKnown?'<progress max="'+Math.max(1,Number(limit))+'" value="'+Math.min(Math.max(1,Number(limit)),used)+'"></progress>':'')+row('今月の設定上限',CFO.known(limit)?yen(limit):'未設定')+row('予算残額',fmt(m.cardRemaining))+row('次回カード引落',b.nextDate?yen(b.nextAmount)+' / '+b.nextDate:'未登録')+(m.cardRemaining!==null&&m.cardRemaining<0?'<p class="cfo-alert">新規カード利用予算を超過しています。</p>':'')+(!m.cardKnown?'<p class="cfo-alert">今月のカード利用額・確認日を更新してください。</p>':'')+'<p class="hint">新規利用額（未確定含む）と既存請求・分割支払いを区別します。月別計画のカード予算があれば優先します。</p><details id="cardUsageEdit" class="strategy-sub" '+(editOpen?'open':'')+'><summary>利用額・予算を更新</summary><form id="cfoCardForm"><div class="input-grid">'+input('cfoCardLimit','月間新規カード利用上限')+input('cfoCardUsed','今月の新規利用累計（未確定含む）')+input('cfoCardAsOf','確認日','date')+'</div><button class="btn teal">利用額を更新</button></form></details></div>';
  q('cfoCardLimit').value=value(pol.cardLimit??plan.cardBudget);q('cfoCardUsed').value=pol.cardMonth===dateMonth()?value(pol.cardUsed):'';q('cfoCardAsOf').value=pol.cardMonth===dateMonth()?value(pol.cardAsOf):now();
  q('cfoCardForm').onsubmit=e=>{e.preventDefault();const fields=['cfoCardLimit','cfoCardUsed'];if(!fields.every(id=>CFO.known(q(id).value))||!CFO.validDate(q('cfoCardAsOf').value)||q('cfoCardAsOf').value.slice(0,7)!==dateMonth()||q('cfoCardAsOf').value>now())return notice('今月の利用上限・累計・確認日を確認してください');state.settings.cfo={...p(),cardLimit:+q('cfoCardLimit').value,cardUsed:+q('cfoCardUsed').value,cardMonth:dateMonth(),cardAsOf:q('cfoCardAsOf').value};save();renderAll();notice('カード利用状況を更新しました')};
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
   try{localStorage.setItem(KEY,JSON.stringify({...state,monthlyPlans:plans}));window.dispatchEvent(new Event('money-saved'));}catch(e){return notice('保存できませんでした。空き容量を確認してください')}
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
  const spending=CFO.cashLivingAmount(state,month),card=Number(plan.cardForecast??pol.futureCard)||0,debt=Math.min(Number(s.debt)||0,Number(plan.debtPayment??s.debtPay)||0),sch=Number(plan.scholarshipPayment??s.scholarship)||0,saving=Number(plan.savingTarget??s.saving)||0;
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
  q('cfoStatements').innerHTML=section('B/S / 貸借対照表',FinancialViz.balance(b)+(b.bs.studentPrincipal==null?'<p class="hint">奨学金の残元本が未登録です。実際の純資産とは異なります。</p>':'')+btn('balance','貸借対照表・残高更新'))+section('P/L / '+esc(month)+' 取込明細の収支',tx.length?row('取込収入',yen(income))+row('消費支出（分類上の概算）',yen(spend))+row('収支余剰（概算）',fmt(income-spend))+row('返済関連・要分類',yen(repay.reduce((a,t)=>a+Number(t.amount||0),0)))+'<p class="hint">CSV取込分のみ。返済関連明細は元本・利息内訳未確認のため別掲。貯蓄額・現金増減とは異なります。</p>':'<p class="note">選択月の明細未取得。</p>')+section('C/F / 実績と資金予測',(snaps.length>=2?row('直近2回の実残高差',fmt(last.cash-snaps.at(-2).cash))+'<p class="hint">実残高の差額。入出金内訳の完全な照合は未実施。</p>':'<p class="note">実績の現金増減には2回以上の残高スナップショットが必要です。</p>')+row('60日間の予測最低自由残高',m.reasons.length?'未確認':fmt(m.lowest?.low)))+section('Net worth / 実績スナップショット',snaps.length?FinancialViz.markup({kind:'net',rows:snaps}):'<p class="note">過去の実残高は推定しません。月次レビューから記録を開始できます。</p>')+btn('review','月次レビュー');
 }
 function review(){
  const pol=p(),m=model(),week=now(),checks=['Zaim CSVの取込範囲を確認','現預金・貯金・借入残高を確認','カード利用累計・請求予定を確認','予定支出と資金不足リスクを確認'];
  q('cfoReview').innerHTML='<div class="cfo-kicker">CFO REVIEW</div><h1 class="cfo-title">Weekly & Monthly Close <span class="cfo-jp">週次・月次決算</span></h1>'+section('週次レビュー',row('前回完了日',pol.lastWeekly||'未実施')+checks.map((v,i)=>'<label class="cfo-check"><input type="checkbox" data-cfo-check="'+i+'">'+esc(v)+'</label>').join('')+'<div class="form-actions">'+btn('zaim','CSV取込')+btn('balance','残高')+btn('cards','カード')+'</div><button class="btn teal" id="cfoWeekly">レビューを完了</button>')+section('残高スナップショット・月次決算',row('基準日',pol.asOf||'未設定')+'<p class="hint">確認済み残高を日付付きで記録。月末日を基準日として登録した記録は月次決算として扱います。日中の値は月末実績とみなしません。</p><button class="btn teal" id="cfoSnapshot">確認済み残高を記録</button>');
  q('cfoWeekly').onclick=()=>{if(![...document.querySelectorAll('[data-cfo-check]')].every(e=>e.checked))return notice('確認項目をすべてチェックしてください');state.settings.cfo={...p(),lastWeekly:week};save();renderAll();notice('週次レビューを記録しました')};
  q('cfoSnapshot').onclick=()=>{if(!CFO.validDate(p().asOf)||p().balanceSignature!==CFO.signature(state)||p().asOf>now())return notice('残高管理で資金予測を確認してください');const b=balancePosition(state,p().asOf),date=p().asOf,entry={date,cash:b.cash+b.savings,net:b.net,partial:b.bs.studentPrincipal==null||b.estimate};const snaps={...(p().snapshots||{})};if(snaps[date]&&!confirm('同日のスナップショットを更新しますか？'))return;snaps[date]=entry;state.settings.cfo={...p(),snapshots:snaps};save();renderAll();notice('残高を記録しました')};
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
  q('cfoScenarioResult').innerHTML=Office.compare(m,s);q('cfoScenarioResult').scrollIntoView({block:'nearest'});
 }
 function renderHold(){
  let h;try{h=JSON.parse(localStorage.getItem('money-plan-lab-hold-v1')||'null')}catch{}
  q('cfoHoldStatus').textContent=h&&Number.isFinite(h.until)?h.item+' / '+yen(h.price)+' ／ '+(Date.now()>=h.until?'48時間経過：再検討できます':'再検討 '+new Date(h.until).toLocaleString('ja-JP')):'保留中の購入候補はありません。';
 }
 q('cfoHoldForm').onsubmit=e=>{e.preventDefault();const item=q('cfoHoldName').value.trim(),amount=q('cfoHoldAmount').value;if(!item||!CFO.known(amount))return notice('候補名と購入額を確認してください');if(localStorage.getItem('money-plan-lab-hold-v1')&&!confirm('現在の候補を置き換えますか？'))return;try{localStorage.setItem('money-plan-lab-hold-v1',JSON.stringify({item,price:+amount,until:Date.now()+48*3600000}));window.dispatchEvent(new Event('money-saved'));e.target.reset();renderHold();notice('購入候補を保留しました')}catch{notice('保存できませんでした')}};
 q('cfoHoldClear').onclick=()=>{if(confirm('保留候補を解除しますか？')){localStorage.removeItem('money-plan-lab-hold-v1');window.dispatchEvent(new Event('money-saved'));renderHold()}};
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
 for(const id of ['cfoIncomeReduction','cfoExtraMonthly'])q(id).addEventListener('input',()=>q('cfoScenarioResult').replaceChildren());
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
  d.head.insertBefore(style,d.querySelector('link[href*="cfo.css"]'));
  const text=(el,v)=>{if(el)el.textContent=v};
  const heading=el=>el?.querySelector('h2');
  function fold(el,title,open=false){if(!el||!el.parentNode)return;const f=d.createElement('details');f.className='section simple-fold';f.open=open;const summary=d.createElement('summary');summary.textContent=title;el.before(f);f.append(summary,el);el.classList.remove('section');return f}
  const settings=q('settings'), cards=q('cards'), ai=q('ai');
  const career=q('career-bridge');
  if(career){career.querySelector('details').open=false;settings.append(career);career.style.margin='';career.style.padding=''}
  d.addEventListener('invalid',e=>{for(let el=e.target.parentElement;el;el=el.parentElement)if(el.tagName==='DETAILS')el.open=true},true);
  const go=d.createElement('div');go.className='section';go.innerHTML='<h2>設定</h2><p class="note">銀行・財布・貯金・借入は「残高管理」でまとめて更新できます。</p><button class="btn alt" type="button" data-simple-go="balance">残高管理を開く</button>';settings.prepend(go);
  for(const id of ['settingsForm','exportBackup']){const el=q(id);if(el)fold(el.closest('.section'),id==='settingsForm'?'通常の給与・返済・月間予算':'バックアップ・復元')}
  const analysis=q('analysis');
  const cat=q('analysisMonth').closest('.section'), monthLabelNode=q('analysisMonth').parentElement, advice=q('analysisAdvice').closest('.section');
  const monthPanel=d.createElement('div');monthPanel.className='section';monthPanel.append(monthLabelNode);analysis.prepend(monthPanel);
  analysis.insertAdjacentHTML('afterbegin','<div class="cfo-kicker">ANALYTICS</div><h1 class="cfo-title">Financial Statements <span class="cfo-jp">財務分析</span></h1>');q('cfoStatements').after(advice);
  const trend=q('analysisTrend').closest('.section');advice.after(trend);
  const expenseGroup=d.createElement('details');expenseGroup.className='section simple-fold';const expenseTitle=d.createElement('summary');expenseTitle.textContent='支出の詳細 / カテゴリ・固定費・高額支出';expenseGroup.append(expenseTitle);trend.after(expenseGroup);
  for(const node of [cat,q('analysisSpendingMix').closest('.section'),q('analysisBigItems').closest('.section')])expenseGroup.append(node);
  const moreGroup=d.createElement('details');moreGroup.className='section simple-fold';const moreTitle=d.createElement('summary');moreTitle.textContent='補足分析 / 目標シミュレーション・データ品質';moreGroup.append(moreTitle);expenseGroup.after(moreGroup);
  for(const id of ['analysisMetrics','analysisProjection','analysisQuality'])moreGroup.append(q(id).closest('.section'));
  const cardForm=q('cardForm').closest('.section'),cardList=q('cardList').closest('.section');q('cfoControlSummary').after(cardForm,cardList);
  const purchasePanel=q('cfoPurchaseCalc').closest('.section'), holdPanel=q('cfoHoldForm').closest('details'), installments=q('cfoInstallmentForm').closest('details');
  text(heading(purchasePanel),'購入と延期の比較');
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
  d.addEventListener('click',e=>{const b=e.target.closest('[data-simple-go]');if(!b)return;const dest=b.dataset.simpleGo;if(dest==='income'){if(!goto('dashboard'))return;incomeMonth=incomeMonth?'':dateMonth();home();return}goto(dest)});
 }

 simplifyLayout();Office.init();BalanceBook.init();
 const oldRender=renderAll;function refresh(){home();control();BalanceBook.reset();strategy();actual();review();Office.guide();if(q('cfoScenarioResult'))q('cfoScenarioResult').replaceChildren();renderHold();renderInstallments();if(!q('cardMonth').value)q('cardMonth').value=dateMonth();if(!q('cardDue').value)q('cardDue').value=CFO.shift(now(),1)}
 renderAll=function(){oldRender();refresh()};refresh();
 window.addEventListener('pageshow',()=>{try{const updated=JSON.parse(localStorage.getItem(KEY)||'null');if(BalanceBook.dirty())return;if(updated?.settings&&Array.isArray(updated.cards)&&Array.isArray(updated.fixed))state=updated;renderAll()}catch{}});
})();