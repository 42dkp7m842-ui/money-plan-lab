/* One edit transaction for the balance sheet and its optional forecast. */
'use strict';
const BalanceBook=(()=>{
 const q=id=>document.getElementById(id), day=()=>CFO.day(new Date());
 const types={daily:'生活口座',saving:'貯金口座',wallet:'財布・現金'};
 const extra=['cardOutstanding','otherAssets','studentPrincipal','otherDebts'];
 const fields={cfoReserve:'reserve',cfoFutureCard:'futureCard',cfoCardDay:'cardDay',cfoCashRemaining:'cashRemaining',cfoSavingRemaining:'savingRemaining'};
 const fullDate=(s)=>s.balanceSheet?.asOf||s.cfo?.asOf||s.balanceSheet?.reviewedOn;
 const validAmount=v=>v!=null&&String(v).trim()!==''&&Number.isSafeInteger(+v)&&Math.abs(+v)<=1e12;
 function accountsDraft(data){
  const s=data.settings,bs=s.balanceSheet||{},fromAccounts=bs.cashSource==='accounts'&&data.accounts?.length>0;
  const list=(data.accounts||[]).map(a=>({...a,use:Object.hasOwn(types,a.use)?a.use:'daily'}));
  const saved=Number(s.savingsBalance)||0;
  let pooled=Number(bs.pooled)||0,converted=false;
  if(fromAccounts&&!bs.bookVersion){
   if(bs.savingSource==='separate'&&saved){
    list.push({name:'別口座の貯金',balance:saved,use:'saving'});converted=true;
   }else pooled=saved;
  }
  if(!list.length){
   const has=!!(s.cash||saved||fullDate(s));
   list.push({name:has?'生活口座':'',balance:has?s.cash:'',use:'daily'});
   if(bs.savingSource==='separate'&&saved)list.push({name:'別口座の貯金',balance:saved,use:'saving'});
   else pooled=saved;
  }
  return {list,pooled,converted,fromAccounts};
 }
 function tally(list,pooled){
  let cash=0,savings=0,overdraft=0;
  for(const a of list){
   if(!validAmount(a.balance))throw Error('各口座の残高を円単位の整数で入力してください。');
   if(a.use==='saving'&&+a.balance<0)throw Error('貯金口座の残高は0円以上で入力してください。');
   cash+=+a.balance;overdraft+=Math.max(0,-a.balance);
   if(a.use==='saving')savings+=+a.balance;
  }
  if(!validAmount(pooled)||+pooled<0||+pooled>cash+overdraft-savings)throw Error('生活口座で確保する貯金が、生活口座と財布のプラス残高の合計を超えています。');
  if(!Number.isSafeInteger(cash)||!Number.isSafeInteger(savings))throw Error('残高の合計が大きすぎます。');
  return {cash,savings:savings+(+pooled)};
 }
 function withBook(data,edit,asOf,today,policy=null){
  const s={...data.settings},bs={...s.balanceSheet,bookVersion:1,asOf,reviewedOn:today,cashSource:edit.mode};
  const next={...data,settings:s};
  s.balanceSheet=bs;
  if(!validAmount(edit.loan)||+edit.loan<0||extra.some(k=>edit[k]!=null&&edit[k]!==''&&(!validAmount(edit[k])||+edit[k]<0)))throw Error('借入・カード・その他の金額は0円以上の整数で入力してください。');
  if(edit.mode==='accounts'){
   if(!edit.accounts.length)throw Error('生活口座や財布を1件以上入力してください。');
   const totals=tally(edit.accounts,edit.pooled);
   next.accounts=edit.accounts.map(a=>({...a,balance:+a.balance}));
   bs.pooled=+edit.pooled;bs.savingSource='included';s.savingsBalance=totals.savings;
  }else{
   if(!validAmount(edit.cash)||!validAmount(edit.savings)||+edit.savings<0)throw Error('預金と貯金を円単位の整数で入力してください。');
   if(edit.source==='included'&&+edit.savings>Math.max(0,+edit.cash))throw Error('「うち貯金」が現預金合計を超えています。別口座なら「含めていない」を選んでください。');
   s.cash=+edit.cash;s.savingsBalance=+edit.savings;bs.savingSource=edit.source;
  }
  s.debt=+edit.loan;
  for(const k of extra){
   if(edit[k]==null||edit[k]==='')delete bs[k];else bs[k]=+edit[k];
  }
  const prev=s.cfo||{},signature=CFO.signature(next);
  if(policy)s.cfo={...prev,...policy,asOf,balanceSignature:signature,assumptionsConfirmed:true};
  else if(prev.balanceSignature!==signature||prev.asOf!==asOf||extra.some(k=>data.settings.balanceSheet?.[k]!==bs[k])){
   s.cfo={...prev,balanceSignature:'',assumptionsConfirmed:false};
  }
  return next;
 }
 let mode,changed=false,policyDirty=false,seenMonth='',baseline,seq=0;
 const parts=()=>Array.from(q('bsAccountInputs').children);
 function append(a={}){
  const node=document.createElement('div'),i=++seq;
  node.className='book-row';node.account={...a,id:a.id||'acc-'+Date.now()+'-'+i};
  node.innerHTML=`<label class="field">口座名<input aria-label="口座名 ${i}" placeholder="例　給与口座" autocomplete="off" required></label>
   <label class="field">種類<select aria-label="口座の種類 ${i}">${Object.entries(types).map(([v,t])=>`<option value="${v}">${t}</option>`).join('')}</select></label>
   <label class="field">残高（円）<input type="number" aria-label="残高（円） ${i}" inputmode="numeric" step="1" placeholder="0" required></label>
   <button type="button" class="remove-account" aria-label="口座を削除 ${i}" title="この行を削除">${Office.icon('trash')}</button>`;
  const [name,use,amount,del]=node.querySelectorAll('input,select,button');
  name.value=a.name||'';use.value=a.use||'daily';amount.value=a.balance??'';
  del.onclick=()=>{
   if((name.value||amount.value)&&!confirm('この行を入力欄から外しますか？ 保存するまで登録内容は変わりません。'))return;
   node.remove();if(!parts().length)append();touch();
  };
  q('bsAccountInputs').append(node);
  return name;
 }
 function readRows(){
  return parts().map(node=>{
   const [name,use,amount]=node.querySelectorAll('input,select');
   return {...node.account,name:name.value.trim(),balance:amount.value,use:use.value};
  });
 }
 function readDraft(){
  return {mode,accounts:readRows(),pooled:q('pooled').value||0,cash:q('bsCash').value,
   savings:q('bsSavings').value,source:q('savingSource').value,loan:q('bsLoan').value,
   ...Object.fromEntries(extra.map(k=>[k,q(k).value]))};
 }
 function showMode(next){
  mode=next;
  document.querySelectorAll('[data-source]').forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.source===mode));
  q('byTotal').hidden=mode!=='cash';q('byAccounts').hidden=mode!=='accounts';
  q('byTotal').querySelectorAll('input,select').forEach(n=>n.disabled=mode!=='cash');
  q('byAccounts').querySelectorAll('input,select').forEach(n=>n.disabled=mode!=='accounts');
 }
 function begin(next){
  if(changed||!['cash','accounts'].includes(next))return;
  showMode(next);update();
  const target=next==='cash'?q('bsCash'):q('bsAccountInputs').querySelector('input');
  target?.focus({preventScroll:true});
 }
 function splitGraphic(total,saved){
  if(!Number.isFinite(total)||!Number.isFinite(saved)||total<=0||saved<0||saved>total)return '';
  const share=saved/total*100;
  const percent=new Intl.NumberFormat('ja-JP',{maximumFractionDigits:1}).format(share);
  return `<div class="split-snapshot"><div aria-hidden="true"><i style="width:${share}%"></i></div><span>生活資金　${yenSigned(total-saved)}</span><span>貯金　${yenSigned(saved)}（${percent}%）</span></div>`;
 }
 function guideText(){
  const incl=q('savingSource').value==='included';
  q('cashPrompt').textContent=incl?'現金・全預金の合計（貯金込み・円）':'生活口座・財布の合計（貯金を除く・円）';
  q('savingsPrompt').textContent=incl?'うち貯金（円）':'別口座の貯金（円）';
  q('savingNote').textContent=incl?'貯金は合計の内訳です。再加算しません。':'別口座の貯金を資産に一度だけ足します。生活資金には含めません。';
  if(state.accounts?.length)q('savingNote').textContent+=' 「口座ごと」の明細は保持し、合算しません。';
 }
 function update(){
  const edit=readDraft();guideText();
  q('draftStatus').textContent=changed?'未保存':'保存前の試算';
  const host=q('reconcileBody'),subtotal=q('cashSubtotal');
  const line=(a,n)=>`<div class="book-line"><span>${a}</span><strong>${yenSigned(n)}</strong></div>`;
  let next;
  try{next=withBook(state,edit,q('cfoAsOf').value,day())}
  catch(e){
   host.innerHTML='<p class="explain">入力した現預金の合計と、貯金を除いた生活資金がここに表示されます。</p>';
   q('cashChart').replaceChildren();subtotal.textContent=changed?e.message:mode==='cash'?'合計金額を入力すると内訳が表示されます。':'口座名と金額を入力すると合計が表示されます。';subtotal.classList.toggle('desk-warn',changed);return
  }
  subtotal.classList.remove('desk-warn');
  const b=balancePosition(next,day()),s=next.settings,total=b.cash+b.savings;
  subtotal.textContent='現預金合計 '+yenSigned(total)+'　うち貯金 '+yen(s.savingsBalance);
  q('cashChart').innerHTML=splitGraphic(total,s.savingsBalance);
  const allocations=(state.goals||[]).filter(g=>g.type==='savings').reduce((sum,g)=>sum+CFO.num(g.currentAmount),0);
  host.innerHTML=`<div class="book-key">生活資金<strong>${yenSigned(total-s.savingsBalance)}</strong></div>
   <p class="explain">現預金から貯金を除いた額。今後の引落・予備資金の控除前です。</p>
   ${line('現預金合計',total)}${line('うち貯金',s.savingsBalance)}
   ${line('資産合計',b.assets)}${line('負債合計',b.liabilities)}${line('純資産',b.net)}
   <p class="explain">${b.estimate?'カード未払は登録請求から推定 '+yen(b.card)+'。':''}${b.bs.studentPrincipal==null?'奨学金元本は未登録。':''}${b.overdraft?'マイナス残高 '+yen(b.overdraft)+' は負債に計上。':''}</p>
   ${allocations>s.savingsBalance?'<p class="desk-warn">目標への配分が貯金を超えています。資金戦略で配分を見直してください。</p>':''}`;
 }
 function touch(){
  changed=true;
  q('balanceError').hidden=q('policyError').hidden=true;
  q('cfoConfirm').checked=false;update();
 }
 function reset(){
  const s=state.settings,p=s.cfo||{},bs=s.balanceSheet||{},draft=accountsDraft(state);
  const asOf=fullDate(s)||day();
  seq=0;changed=false;policyDirty=false;
  try{baseline=localStorage.getItem(KEY)}catch{baseline=undefined}
  q('cfoAsOf').max=day();q('cfoAsOf').value=asOf;
  q('bsAccountInputs').replaceChildren();draft.list.forEach(append);
  const isNew=!fullDate(s)&&!s.cash&&!s.savingsBalance&&!state.accounts?.length&&bs.cashSource==null;
  const total=CFO.balance(state);
  q('bsCash').value=isNew?'':total.cash;
  q('bsSavings').value=s.savingsBalance??0;
  q('savingSource').value=bs.savingSource==='separate'?'separate':'included';
  q('pooled').value=draft.pooled||'';q('pooledSaving').open=!!draft.pooled;
  q('oldSource').textContent=draft.converted?'従来の別口座の貯金を1行に表示しています。保存後は現預金に含め、生活資金から除外します。重複がないか確認してください。':
    !draft.fromAccounts&&state.accounts?.length?'以前の口座メモを表示しています。保存すると、入力した口座の合計を採用し、合計入力の金額は足しません。':'';
  q('bsLoan').value=s.debt??0;
  for(const k of extra)q(k).value=bs[k]??'';
  for(const [id,k] of Object.entries(fields))q(id).value=p[k]??(k==='cardDay'?27:'');
  q('cfoCashRemaining').disabled=s.cashLivingMode==='cardOnly';
  q('cfoCashRemaining').closest('label').querySelector('small').textContent=s.cashLivingMode==='cardOnly'?'カード払いのみ：資金予測には0円を使用します。設定はホームから変更できます。':'カード、返済、別に登録した予定支出を除く。';
  seenMonth=asOf.slice(0,7);
  if(p.asOf&&p.asOf.slice(0,7)!==seenMonth)q('cfoCashRemaining').value=q('cfoSavingRemaining').value='';
  q('cfoConfirm').checked=false;
  q('forecastInputs').open=false;q('normalForecast').open=!CFO.known(p.reserve)||!CFO.known(p.futureCard);
  q('balanceError').hidden=q('policyError').hidden=true;
  showMode(draft.fromAccounts||isNew?'accounts':'cash');policySummary();update();
 }
 function policySummary(){
  const s=state.settings,month=q('cfoAsOf').value.slice(0,7),plan=(state.monthlyPlans||[]).find(x=>x.month===month)||{};
  q('policyIntro').innerHTML=`<div class="desk-callout"><b>${esc(month)} の計画</b><p>給与 ${yen(plan.income??s.salary)} ／ 月の貯金目標 ${yen(plan.savingTarget??s.saving)} ／ 借入返済 ${yen(plan.debtPayment??s.debtPay)} ／ 奨学金 ${yen(plan.scholarshipPayment??s.scholarship)}</p><p>変更は「設定」の「通常の給与・返済・月間予算」から行えます。月別の登録額が優先されます。</p></div>`;
 }
 function fail(el,msg,policy=false){
  const note=q(policy?'policyError':'balanceError');
  note.hidden=false;note.textContent=msg;
  let target=el||note;
  for(let a=target.parentElement;a;a=a.parentElement)if(a.tagName==='DETAILS')a.open=true;
  target.focus({preventScroll:true});target.scrollIntoView({block:'center'});
  if(el&&!policy&&el.closest('.book-fields')){note.hidden=true;notice(msg)}
 }
 function validBook(){
  const date=q('cfoAsOf').value;
  if(!CFO.validDate(date)||date>day())return fail(q('cfoAsOf'),'残高の確認日は今日以前を選んでください。');
  for(const el of q('bsForm').querySelectorAll('.book-fields input:not(:disabled)')){
   if(!el.checkValidity()||el.type==='number'&&el.value!==''&&!validAmount(el.value)||el.required&&!el.value.trim())
    return fail(el,el.type==='text'?'口座名を入力してください。':'金額は円単位の整数で入力してください。未入力やマイナスの指定も確認してください。');
  }
  const edit=readDraft();
  if(mode==='accounts'){
   const seen=new Set();
   for(const [i,a] of edit.accounts.entries()){
    const key=a.name.normalize('NFKC').toLowerCase();
    if(seen.has(key))return fail(parts()[i].querySelector('input'),'同じ口座名があります。別の口座は区別できる名前にしてください。');
    seen.add(key);
   }
  }
  try{withBook(state,edit,date,day());return true}catch(e){const sub=q('cashSubtotal');sub.tabIndex=-1;sub.focus();sub.scrollIntoView({block:'center'});return false}
 }
 function commit(complete){
  if(!validBook())return;
  const date=q('cfoAsOf').value;
  let policy=null;
  if(complete){
   policy={};
   for(const [id,k] of Object.entries(fields)){
    const el=q(id);
    if(k==='cashRemaining'&&state.settings.cashLivingMode==='cardOnly'){
     const old=state.settings.cfo||{};
     policy[k]=old.asOf?.slice(0,7)===date.slice(0,7)&&CFO.known(old.cashRemaining)?+old.cashRemaining:0;
     continue;
    }
    if(!el.checkValidity()||!validAmount(el.value))return fail(el,'予備資金・引落日・今月の残りを確認してください。予定なしは0円です。',true);
    policy[k]=+el.value;
   }
   if(CFO.shift(date,1).slice(0,7)!==date.slice(0,7)&&((state.settings.cashLivingMode!=='cardOnly'&&policy.cashRemaining)||policy.savingRemaining))return fail(q('cfoCashRemaining'),'月末の入出金反映後は、今月の残りを両方0円にしてください。',true);
   if(!q('cfoConfirm').checked)return fail(q('cfoConfirm'),'登録した前提を確認し、チェックを入れてください。',true);
  }else if(policyDirty&&!confirm('予測欄の変更は保存されません。残高だけ保存しますか？'))return;
  const next=withBook(state,readDraft(),date,day(),policy);
  try{
   if(baseline!==localStorage.getItem(KEY))return fail(null,'別画面でデータが更新されました。再読み込み後に登録し直してください。');
   localStorage.setItem(KEY,JSON.stringify(next));
  }catch{return fail(null,'保存できませんでした。端末の空き容量とブラウザの保存設定を確認してください。')}
  state=next;changed=false;window.dispatchEvent(new Event('money-saved'));renderAll();goto('dashboard');
  const ref=complete&&(date.slice(0,7)!==day().slice(0,7)||date<CFO.shift(day(),-7));
  notice(complete?(ref?'保存しました。基準日が古いため予測は参考値です。':'残高と資金予測を更新しました。'):'残高を保存しました。');
 }
 function init(){
  const f=q('bsForm');
  for(const b of f.querySelectorAll('[data-step-to]'))b.onclick=()=>{
   const id=b.dataset.stepTo;
   if(id!=='cfoAsOf'&&!validBook())return;
   if(id==='forecastInputs')q(id).open=true;
   const dest=q(id);
   dest.focus({preventScroll:true});dest.scrollIntoView({block:'start',behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
  };
  f.addEventListener('input',e=>{
   if(e.target.id==='cfoConfirm')return;
   if(e.target.closest('#forecastInputs'))policyDirty=true;
   if(e.target.id==='cfoAsOf'){
    const key=e.target.value.slice(0,7);
    if(key&&seenMonth!==key){q('cfoCashRemaining').value=q('cfoSavingRemaining').value='';seenMonth=key}
    policySummary();
   }
   touch();
  });
  f.addEventListener('change',e=>{if(e.target.tagName==='SELECT')touch()});
  q('addAccount').onclick=()=>{append().focus();touch()};
  q('todayBalance').onclick=()=>{q('cfoAsOf').value=day();q('cfoAsOf').dispatchEvent(new Event('input',{bubbles:true}))};
  document.querySelectorAll('[data-source]').forEach(b=>b.onclick=()=>{
   if(b.dataset.source===mode)return;
   if(mode==='accounts'&&changed){
    try{const totals=tally(readRows(),q('pooled').value||0);q('bsCash').value=totals.cash;q('bsSavings').value=totals.savings;q('savingSource').value='included'}catch{}
   }
   if(mode==='cash'&&!state.accounts?.length&&parts().length===1&&!readRows()[0].name&&q('bsCash').value!==''){
    const row=parts()[0];row.querySelector('input').value='生活口座';row.querySelector('input[type=number]').value=q('bsCash').value;
    if(q('savingSource').value==='separate'&&+q('bsSavings').value>0)append({name:'別口座の貯金',use:'saving',balance:q('bsSavings').value});
    else {q('pooled').value=q('bsSavings').value;q('pooledSaving').open=+q('pooled').value>0}
   }
   showMode(b.dataset.source);touch();
  });
  q('saveBalances').onclick=()=>commit(false);
  q('prepareForecast').onclick=()=>{
   if(!validBook())return;
   q('forecastInputs').open=true;q('forecastInputs').scrollIntoView({block:'start',behavior:'smooth'});
  };
  f.onsubmit=e=>{e.preventDefault();if(!q('forecastInputs').open)return q('prepareForecast').click();commit(true)};
 }
 function leave(){
  if(!changed)return true;
  if(!confirm('残高の入力内容はまだ保存されていません。変更を破棄して移動しますか？'))return false;
  reset();return true;
 }
 return {init,begin,splitGraphic,reset,leave,dirty:()=>changed,withBook,tally,accountsDraft};
})();
if(typeof module==='object'&&module.exports)module.exports=BalanceBook;
