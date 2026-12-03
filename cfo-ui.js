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
 function chart(rows,field='free',reserve=null){
  if(!rows.length)return '<p class="note">残高基準日を登録すると表示します。</p>';
  const values=rows.map(r=>r[field]),lo=Math.min(0,...values,...(reserve==null?[]:[reserve])),hi=Math.max(lo+1,...values,...(reserve==null?[]:[reserve]));
  const x=i=>42+i* (546/Math.max(1,rows.length-1)), y=v=>12+(hi-v)*132/(hi-lo);
  const ticks=[hi,(hi+lo)/2,lo].map(v=>'<line x1="42" x2="588" y1="'+y(v)+'" y2="'+y(v)+'" stroke="currentColor" opacity=".13"/><text x="38" y="'+(y(v)+4)+'" text-anchor="end" font-size="10" fill="currentColor">'+Math.round(v/10000)+'万</text>').join('');
  const path=values.map((v,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(v).toFixed(1)).join(' ');
  return '<svg class="cfo-chart" viewBox="0 0 600 169" role="img" aria-label="予測残高の推移">'+ticks+(reserve==null?'':'<line x1="42" x2="588" y1="'+y(reserve)+'" y2="'+y(reserve)+'" stroke="#b68143" stroke-dasharray="5 4"/>')+'<path d="'+path+'" fill="none" stroke="var(--accent)" stroke-width="2.5" stroke-linejoin="round"/><text x="42" y="164" font-size="11" fill="currentColor">'+esc(rows[0].date||rows[0].month)+'</text><text x="588" y="164" font-size="11" fill="currentColor" text-anchor="end">'+esc(rows.at(-1).date||rows.at(-1).month)+'</text></svg>';
 }
 function liquidityForecast(m){
  const rows=(m.near||[]).filter(r=>Number.isFinite(r.free)&&Number.isFinite(r.low));
  if(!rows.length)return '<p class="note">残高基準日を登録すると表示します。</p>';
  const reserve=CFO.known(p().reserve)&&Number.isFinite(m.reserve)?m.reserve:null;
  const min=rows.reduce((a,r)=>r.low<a.low?r:a,rows[0]),last=rows.at(-1);
  const vals=rows.flatMap(r=>[r.free,r.low]),rawLo=Math.min(0,...vals,...(reserve===null?[]:[reserve])),rawHi=Math.max(0,...vals,...(reserve===null?[]:[reserve]));
  const rough=Math.max(1,(rawHi-rawLo)/4),power=10**Math.floor(Math.log10(rough)),step=([1,2,2.5,5,10].find(n=>n*power>=rough)||10)*power;
  const lo=Math.floor(rawLo/step)*step,hi=Math.max(lo+step,Math.ceil(rawHi/step)*step);
  const L=58,R=388,T=19,B=160,x=i=>L+i*(R-L)/Math.max(1,rows.length-1),y=v=>B-(v-lo)*(B-T)/(hi-lo);
  const point=(v,i)=>x(i).toFixed(2)+' '+y(v).toFixed(2),line=rows.map((r,i)=>(i?'L':'M')+point(r.free,i)).join(' ');
  const area=line+' L'+x(rows.length-1)+' '+y(0)+' L'+L+' '+y(0)+' Z';
  const tickLabel=v=>new Intl.NumberFormat('ja-JP',{maximumFractionDigits:4}).format(v/10000);
  const ticks=Array.from({length:Math.round((hi-lo)/step)+1},(_,i)=>lo+i*step).map(v=>'<line class="liq-grid'+(v===0?' liq-zero':'')+'" x1="'+L+'" x2="'+R+'" y1="'+y(v)+'" y2="'+y(v)+'"/><text x="'+(L-8)+'" y="'+(y(v)+3.5)+'" text-anchor="end">'+tickLabel(v)+'</text>').join('');
  const dates=[...new Set([0,Math.round((rows.length-1)/3),Math.round((rows.length-1)*2/3),rows.length-1])].map((i,j,a)=>'<text x="'+x(i)+'" y="179" text-anchor="'+(j===0?'start':j===a.length-1?'end':'middle')+'">'+esc(rows[i].date.slice(5).replace('-','/'))+'</text>').join('');
  const risk=reserve!==null&&min.low<reserve,idx=rows.indexOf(min);
  return '<div class="liq-report"><div class="liq-caption"><span>PROJECTED FREE CASH · JPY</span><span>'+esc(rows[0].date)+' – '+esc(last.date)+'</span></div><div class="liq-kpis"><div><small>期間内最低自由残高</small><strong class="'+(risk?'liq-risk':'')+'">'+esc(fmt(min.low))+'</strong><small>'+esc(min.date)+' · 日中最低</small></div><div><small>期間末自由残高</small><strong>'+esc(fmt(last.free))+'</strong><small>日末時点</small></div></div><div class="liq-chart-wrap"><svg class="liq-chart" viewBox="0 0 400 190" role="img" aria-label="60日間の日末自由残高、日中最低残高、最低確保資金の推移"><text x="7" y="10">万円</text>'+ticks+'<path class="liq-area" d="'+area+'"/>'+(reserve===null?'':'<line class="liq-reserve" x1="'+L+'" x2="'+R+'" y1="'+y(reserve)+'" y2="'+y(reserve)+'"/>')+'<path class="liq-line" d="'+line+'"/><circle class="liq-last" cx="'+x(rows.length-1)+'" cy="'+y(last.free)+'" r="3"/><line class="liq-low-guide" x1="'+x(idx)+'" x2="'+x(idx)+'" y1="'+y(min.free)+'" y2="'+y(min.low)+'"/><circle class="liq-low'+(risk?' liq-risk-dot':'')+'" cx="'+x(idx)+'" cy="'+y(min.low)+'" r="4"><title>'+esc(min.date+' 日中最低 '+fmt(min.low))+'</title></circle>'+dates+'</svg></div><div class="liq-legend"><span><i class="liq-key-line"></i>日末自由残高</span>'+(reserve===null?'':'<span><i class="liq-key-reserve"></i>最低確保資金 '+esc(fmt(reserve))+'</span>')+'<span><i class="liq-key-low'+(risk?' liq-risk-dot':'')+'"></i>期間内最低（日中）</span></div>'+(m.reasons.length?'<p class="liq-status">前提未確認 · 参考値</p>':'')+'<details class="liq-details"><summary>日別明細 · 円</summary><div class="scroll-x"><table class="projection liq-table"><thead><tr><th scope="col">日付</th><th scope="col">日末自由残高</th><th scope="col">日中最低</th></tr></thead><tbody>'+rows.map(r=>'<tr'+(r===min?' class="liq-min-row"':'')+'><td>'+esc(r.date.slice(5).replace('-','/'))+'</td><td>'+esc(fmt(r.free))+'</td><td class="'+(reserve!==null&&r.low<reserve?'liq-risk':'')+'">'+esc(fmt(r.low))+'</td></tr>').join('')+'</tbody></table></div></details></div>';
 }
 function home(){
  const m=model(),b=balancePosition(state,now()),alerts=[...m.reasons];
  if(!m.cardKnown)alerts.push('今月の新規カード利用額・予算を更新');
  const newest=(state.transactions||[]).map(t=>String(t.importedAt||'').slice(0,10)).filter(CFO.validDate).sort().at(-1);
  if(!newest||newest<CFO.shift(now(),-7))alerts.push('Zaim CSVの最新取込日を確認');
  if(!p().lastWeekly||p().lastWeekly<CFO.shift(now(),-7))alerts.push('週次財務レビューを実施');
  if(m.lowest&&m.lowest.low<m.reserve)alerts.unshift(m.lowest.date+'：最低確保資金に '+yen(m.reserve-m.lowest.low)+' 不足する見込み');
  if(m.cardRemaining!==null&&m.cardRemaining<0)alerts.unshift('新規カード利用予算を '+yen(-m.cardRemaining)+' 超過');
  const next=m.near?.flatMap(d=>d.events).filter(e=>e.delta!==0).slice(0,4)||[];
  q('cfoHome').innerHTML='<div class="cfo-kicker">COMMAND CENTER / '+dateMonth()+'</div><h1 class="cfo-title">Financial Overview.</h1><div class="cfo-hero"><small>AVAILABLE TO SPEND / 資金繰り上の追加支出余力</small><div class="cfo-big">'+fmt(m.available)+'</div><p>'+ (m.available==null?'必要な前提を確認してください。': '今後60日間・貯金確保後・最低確保資金控除後の試算')+'</p>'+row('カード購入の追加上限',fmt(m.cardAvailable))+'</div><div class="cfo-grid">'+metric('登録現預金（生活口座）',fmt(b.cash),'残高基準 '+(p().asOf||'未確認'))+metric('純資産（登録分）',fmt(b.net),b.bs.studentPrincipal==null?'奨学金元本未登録':'登録資産・負債から算出')+metric('次回カード請求',b.nextDate?yen(b.nextAmount):'未登録',b.nextDate||'')+metric('60日間の最低自由残高',m.reasons.length?'未確認':fmt(m.lowest?.low),'貯金確保後')+'</div>'+'<section class="section cfo-panel liq-panel"><h2>Liquidity Forecast <span>60日間</span></h2>'+liquidityForecast(m)+'<p class="hint">推定値。支払・貯金確保を先に反映し、同日入金より支払いを先に評価します。'+(m.reasons.length?' 前提未確認のため参考表示。':'')+'</p></section>'+section('CFO Briefing',alerts.length?alerts.slice(0,3).map(a=>'<div class="cfo-alert">'+esc(a)+'</div>').join('')+'<div class="form-actions">'+btn('settings','財務方針・残高確認')+btn('cards','カード更新')+btn('review','週次確認')+'</div>':'<p class="note">登録済み前提の範囲で、直近の追加確認事項はありません。</p>')+section('Upcoming / 次の入出金',next.length?next.map(e=>row(e.date.slice(5)+' '+e.label+(e.estimated?'（推定）':''),(e.delta>0?'+':'')+fmt(e.delta))).join(''):'<p class="note">予測予定なし、または基準日未確認。</p>')+'<div class="form-actions">'+btn('balance','残高更新')+btn('zaim','Zaim取込')+btn('review','週次レビュー')+'</div>';
 }
 function control(){
  const m=model(),pol=p(),plan=state.monthlyPlans.find(x=>x.month===dateMonth())||{},limit=plan.cardBudget??pol.cardLimit, used=m.cardKnown?Number(pol.cardUsed):null;
  q('cfoControlSummary').innerHTML='<div class="cfo-kicker">CONTROL</div><h1 class="cfo-title">Spending Control.</h1><div class="section"><h2>新規カード利用予算</h2><div class="cfo-big">'+fmt(used)+'</div>'+ (m.cardKnown?'<progress max="'+Math.max(1,Number(limit))+'" value="'+Math.min(Math.max(1,Number(limit)),used)+'"></progress>':'')+row('今月の設定上限',CFO.known(limit)?yen(limit):'未設定')+row('予算残額',fmt(m.cardRemaining))+'<p class="hint">新規利用額（未確定含む）と既存請求・分割支払いを区別します。月別計画のカード予算があれば優先します。</p><form id="cfoCardForm"><div class="input-grid">'+input('cfoCardLimit','月間新規カード利用上限')+input('cfoCardUsed','今月の新規利用累計（未確定含む）')+input('cfoCardAsOf','確認日','date')+'</div><button class="btn teal">利用額を更新</button></form></div>';
  q('cfoCardLimit').value=value(pol.cardLimit);q('cfoCardUsed').value=pol.cardMonth===dateMonth()?value(pol.cardUsed):'';q('cfoCardAsOf').value=pol.cardMonth===dateMonth()?value(pol.cardAsOf):now();
  q('cfoCardForm').onsubmit=e=>{e.preventDefault();const fields=['cfoCardLimit','cfoCardUsed'];if(!fields.every(id=>CFO.known(q(id).value))||!CFO.validDate(q('cfoCardAsOf').value)||q('cfoCardAsOf').value.slice(0,7)!==dateMonth()||q('cfoCardAsOf').value>now())return notice('今月の利用上限・累計・確認日を確認してください');state.settings.cfo={...p(),cardLimit:+q('cfoCardLimit').value,cardUsed:+q('cfoCardUsed').value,cardMonth:dateMonth(),cardAsOf:q('cfoCardAsOf').value};save();renderAll();notice('カード利用状況を更新しました')};
 }
 function policy(){
  const pol=p();
  for(const [id,key] of [['cfoAsOf','asOf'],['cfoReserve','reserve'],['cfoFutureCard','futureCard'],['cfoCardDay','cardDay'],['cfoCashRemaining','cashRemaining'],['cfoSavingRemaining','savingRemaining']])q(id).value=value(pol[key])||(key==='cardDay'?'27':'');
  for(const [id,key] of [['cfoReserve','reserve'],['cfoFutureCard','futureCard'],['cfoCashRemaining','cashRemaining'],['cfoSavingRemaining','savingRemaining']])if(pol[key]===0)q(id).value='0';
  q('cfoConfirm').checked=false;
  q('cfoBalanceSource').textContent='現在の登録残高 '+fmt(CFO.balance(state).cash)+' ／ 確保済み貯金（現預金内） '+yen(CFO.balance(state).secured)+'。基準日は当日の入出金を反映済みの残高として登録してください。';
 }
 function strategy(){
  const m=model(),pol=p(),s=state.settings,month=dateMonth(),plan=state.monthlyPlans.find(x=>x.month===month)||{},income=Number(plan.income??s.salary)||0;
  const spending=Number(plan.cashLiving??s.cashLiving)||0,card=Number(pol.futureCard)||0,debt=Math.min(Number(s.debt)||0,Number(plan.debtPayment??s.debtPay)||0),sch=Number(s.scholarship)||0,saving=Number(plan.savingTarget??s.saving)||0;
  const allocation=income-spending-card-debt-sch-saving;
  const goals=state.goals||[],allocated=goals.filter(g=>g.type==='savings'&&CFO.known(g.currentAmount)).reduce((a,g)=>a+Number(g.currentAmount),0);
  q('cfoStrategy').innerHTML='<div class="cfo-kicker">STRATEGY</div><h1 class="cfo-title">Capital Strategy.</h1>'+section('標準月の資金配分（参考）',row('給与・通常収入',yen(income))+row('カード引落（見積総額）',CFO.known(pol.futureCard)?yen(card):'未設定')+row('カード外の生活支出',yen(spending))+row('奨学金・借入返済',yen(sch+debt))+row('貯金目標',yen(saving))+row('未配分（参考）',CFO.known(pol.futureCard)?fmt(allocation):'未確認')+'<p class="hint">月の資金配分は標準月の目安。臨時支出・確定カード請求は下の予測で確認。</p>'+btn('settings','財務方針を変更'))+section('目的別の貯金確保',row('実際の貯金残高',yen(s.savingsBalance))+row('目標別の登録確保額',yen(allocated))+(allocated>Number(s.savingsBalance)?'<p class="cfo-alert">登録確保額が実際の貯金残高を超えています。</p>':'<p class="hint">未配分の貯金 '+yen(Math.max(0,Number(s.savingsBalance)-allocated))+'。各目標の確保額を明示し、貯金残高を重複して割り当てません。</p>')+goals.map((g,i)=>g.type==='savings'?'<label class="field">'+esc(g.title)+' / 目標 '+yen(g.targetAmount)+'<input data-cfo-goal="'+i+'" type="number" min="0" step="1" value="'+esc(value(g.currentAmount))+'" placeholder="未配分"></label>':'').join('')+(goals.some(g=>g.type==='savings')?'<button class="btn teal" id="cfoSaveGoals">確保額を保存</button>':'<p class="hint">下の目標追加から登録してください。</p>'))+section('36か月の資金見通し',chart(m.rows,'free',m.reserve)+'<p class="hint">確保済み貯金を差し引いた自由残高の予測。借入利息・未知の支出は含みません。</p><details><summary>月別明細</summary><div class="scroll-x"><table class="projection"><thead><tr><th>月</th><th>月末現預金</th><th>自由残高</th><th>借入残元本</th></tr></thead><tbody>'+m.rows.map(r=>'<tr><td>'+esc(r.month)+'</td><td>'+fmt(r.cash)+'</td><td>'+fmt(r.free)+'</td><td>'+fmt(r.loan)+'</td></tr>').join('')+'</tbody></table></div></details>');
  let legacy;try{legacy=JSON.parse(localStorage.getItem('money-life-scenarios-v1')||'null')}catch{}
  const old=legacy&&Object.entries(legacy).filter(([k,v])=>v&&typeof v==='object'&&!Array.isArray(v)&&CFO.known(v.cost));
  if(old?.length)q('cfoStrategy').innerHTML+='<details class="section"><summary>以前保存した目標試算（参考）</summary>'+old.map(([k,v])=>'<div class="list-row"><strong>'+esc(k)+'</strong><p class="hint">必要額 '+yen(v.cost)+' ／ 確保額 '+(CFO.known(v.secured)?yen(v.secured):'未設定')+' ／ 追加月額 '+(CFO.known(v.living)?yen(v.living):'未設定')+'</p></div>').join('')+'</details>';
  if(q('cfoSaveGoals'))q('cfoSaveGoals').onclick=()=>{const fields=[...document.querySelectorAll('[data-cfo-goal]')];if(fields.some(f=>f.value!==''&&!CFO.known(f.value)))return notice('確保額は0以上の整数を入力してください');const total=fields.reduce((n,f)=>n+(+f.value||0),0);if(total>Number(state.settings.savingsBalance))return notice('貯金残高を超える配分はできません');for(const f of fields){const g=state.goals[+f.dataset.cfoGoal];if(f.value==='')delete g.currentAmount;else g.currentAmount=+f.value}save();renderAll();notice('目標別の確保額を保存しました')};
 }
 function actual(){
  const month=q('analysisMonth').value||dateMonth(),tx=(state.transactions||[]).filter(t=>t.date?.startsWith(month)&&t.countable!==false&&!t.moveKind&&!cashMovement(t)),income=tx.filter(t=>t.type==='income').reduce((a,t)=>a+Number(t.amount||0),0),expenses=tx.filter(t=>t.type==='expense'),repay=expenses.filter(t=>/借入|奨学金|ローン|元本|返済/.test([t.category,t.detail,t.name].join(' '))),spend=expenses.filter(t=>!repay.includes(t)).reduce((a,t)=>a+Number(t.amount||0),0);
  const m=model(),b=balancePosition(state,now()),snaps=Object.values(p().snapshots||{}).filter(x=>x&&CFO.validDate(x.date)).sort((a,b)=>a.date.localeCompare(b.date)),last=snaps.at(-1);
  q('cfoStatements').innerHTML='<div class="cfo-kicker">ANALYTICS</div><h1 class="cfo-title">Financial Statements.</h1>'+section('B/S / 貸借対照表',row('資産合計（登録分）',fmt(b.assets))+row('負債合計（登録分）',fmt(b.liabilities))+row('純資産（登録分）',fmt(b.net))+(b.bs.studentPrincipal==null?'<p class="hint">奨学金の残元本が未登録です。実際の純資産とは異なります。</p>':'')+btn('balance','貸借対照表・残高更新'))+section('P/L / '+esc(month)+' 取込明細の収支',tx.length?row('取込収入',yen(income))+row('消費支出（分類上の概算）',yen(spend))+row('収支余剰（概算）',fmt(income-spend))+row('返済関連・要分類',yen(repay.reduce((a,t)=>a+Number(t.amount||0),0)))+'<p class="hint">CSV取込分のみ。返済関連明細は元本・利息内訳未確認のため別掲。貯蓄額・現金増減とは異なります。</p>':'<p class="note">選択月の明細未取得。</p>')+section('C/F / 実績と資金予測',snaps.length>=2?row('直近2回の実残高差',fmt(last.cash-snaps.at(-2).cash))+'<p class="hint">実残高の差額。入出金内訳の完全な照合は未実施。</p>':'<p class="note">実績の現金増減には2回以上の残高スナップショットが必要です。</p>'+row('60日間の予測最低自由残高',m.reasons.length?'未確認':fmt(m.lowest?.low)))+section('Net worth / 実績スナップショット',snaps.length?chart(snaps,'net')+'<details><summary>記録一覧</summary>'+snaps.map(r=>row(r.date,fmt(r.net)+(r.partial?'（登録分）':''))).join('')+'</details>':'<p class="note">過去の実残高は推定しません。月次レビューから記録を開始できます。</p>')+btn('review','月次レビュー');
 }
 function review(){
  const pol=p(),m=model(),week=now(),checks=['Zaim CSVの取込範囲を確認','現預金・貯金・借入残高を確認','カード利用累計・請求予定を確認','予定支出と資金不足リスクを確認'];
  q('cfoReview').innerHTML='<div class="cfo-kicker">CFO REVIEW</div><h1 class="cfo-title">Weekly & Monthly Close.</h1>'+section('週次レビュー',row('前回完了日',pol.lastWeekly||'未実施')+checks.map((v,i)=>'<label class="cfo-check"><input type="checkbox" data-cfo-check="'+i+'">'+esc(v)+'</label>').join('')+'<div class="form-actions">'+btn('zaim','CSV取込')+btn('balance','残高')+btn('cards','カード')+'</div><button class="btn teal" id="cfoWeekly">レビューを完了</button>')+section('残高スナップショット・月次決算',row('基準日',pol.asOf||'未設定')+'<p class="hint">確認済み残高を日付付きで記録。月末日を基準日として登録した記録は月次決算として扱います。日中の値は月末実績とみなしません。</p><button class="btn teal" id="cfoSnapshot">確認済み残高を記録</button>');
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
 const oldRender=renderAll;function refresh(){home();control();policy();strategy();actual();review();renderHold();renderInstallments();if(!q('cardMonth').value)q('cardMonth').value=dateMonth();if(!q('cardDue').value)q('cardDue').value=CFO.shift(now(),1)}
 renderAll=function(){oldRender();refresh()};refresh();
 window.addEventListener('pageshow',()=>{try{const updated=JSON.parse(localStorage.getItem(KEY)||'null');if(updated?.settings&&Array.isArray(updated.cards)&&Array.isArray(updated.fixed))state=updated;renderAll()}catch{}});
})();