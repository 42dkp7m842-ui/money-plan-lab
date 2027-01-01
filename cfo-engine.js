/* Personal CFO — pure, date-based cash forecast. No network or storage access. */
'use strict';
const CFO=(()=>{
 const num=v=>Number.isFinite(Number(v))?Number(v):0;
 const known=v=>v!==null&&v!==undefined&&v!==''&&Number.isSafeInteger(Number(v))&&Number(v)>=0;
 const day=d=>[d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-');
 const shift=(d,n)=>{const x=new Date(d+'T12:00:00');x.setDate(x.getDate()+n);return day(x)};
 const validDate=v=>typeof v==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(v)&&Number.isFinite(Date.parse(v+'T12:00:00'))&&day(new Date(v+'T12:00:00'))===v;
 const monthDay=(m,d)=>{const [y,k]=m.split('-').map(Number);return m+'-'+String(Math.min(new Date(y,k,0).getDate(),Math.max(1,Number(d)||1))).padStart(2,'0')};
 const monthAt=(m,i)=>{const [y,k]=m.split('-').map(Number);return day(new Date(y,k-1+i,1)).slice(0,7)};
 function balance(s){const x=s.settings||{},bs=x.balanceSheet||{},accounts=Array.isArray(s.accounts)?s.accounts:[];const cash=bs.cashSource==='accounts'&&accounts.length?accounts.reduce((a,b)=>a+num(b.balance),0):num(x.cash);return {cash,secured:bs.savingSource==='separate'?0:Math.max(0,num(x.savingsBalance)),debt:Math.max(0,num(x.debt))}}
 function signature(s){const x=s.settings||{},b=x.balanceSheet||{};return JSON.stringify({...balance(s),savings:Math.max(0,num(x.savingsBalance)),cashSource:b.cashSource||'cash',savingSource:b.savingSource||'included'})}
 function cashLivingAmount(s,month,remaining=false){
  const x=s.settings||{},plan=(s.monthlyPlans||[]).find(v=>v.month===month)||{};
  return x.cashLivingMode==='cardOnly'?0:Math.max(0,num(remaining?x.cfo?.cashRemaining:plan.cashLiving??x.cashLiving));
 }
 function updateUpcoming(s,future,e,amount,remove=false){
  if(!e?.source||!known(amount)||Number(amount)>100000000)throw Error('金額を確認してください');
  const n=remove?0:Number(amount),src=e.source,month=e.date.slice(0,7);
  let next={...s},nextFuture=future;
  const monthValue=(key,v)=>{
   const plans=(next.monthlyPlans||[]).slice(),i=plans.findIndex(p=>p.month===month);
   if(i<0)plans.push({month,[key]:v});else plans[i]={...plans[i],[key]:v};
   next={...next,monthlyPlans:plans};
  };
  if(src.type==='month')monthValue(src.key,n);
  else if(src.type==='remaining')next={...next,settings:{...s.settings,cfo:{...s.settings.cfo,cashRemaining:n}}};
  else if(src.type==='card'){
   const i=(s.cards||[]).findIndex(c=>c.month===src.month&&c.due===e.date&&num(c.amount)===Math.abs(e.delta));
   if(i<0)throw Error('請求が変更されました。再読み込みしてください');
   const cards=s.cards.slice();
   if(remove||n===0){cards.splice(i,1);next={...next,cards};if(!cards.some(c=>c.due?.slice(0,7)===month))monthValue('cardForecast',0);}
   else {cards[i]={...cards[i],amount:n};next={...next,cards};}
  }else if(src.type==='future'){
   const i=future.findIndex(z=>z.id===src.id&&z.date===e.date&&num(z.amount)===Math.abs(e.delta));
   if(i<0)throw Error('予定が変更されました。再読み込みしてください');
   nextFuture=future.slice();if(remove||n===0)nextFuture.splice(i,1);else nextFuture[i]={...nextFuture[i],amount:n};
  }else throw Error('この予定は編集できません');
  return {state:next,future:nextFuture};
 }
 function calculate(s,today,future=[],options={}){
  const x=s.settings||{},p=x.cfo||{},b=balance(s),base=p.asOf;
  const cardPlan=(s.monthlyPlans||[]).find(v=>v.month===today.slice(0,7))||{},limit=cardPlan.cardBudget??p.cardLimit;
  const cardKnown=known(limit)&&known(p.cardUsed)&&p.cardMonth===today.slice(0,7)&&validDate(p.cardAsOf)&&p.cardAsOf>=shift(today,-7)&&p.cardAsOf<=today;
  const reasons=[],reviewTargets=[];
  const flag=(target,message)=>{reasons.push(message);reviewTargets.push(target)};
  if(!validDate(base)||base>today)flag('basis','残高基準日を確認');
  else if(p.balanceSignature!==signature(s))flag('basis','残高が変更されました。基準日を再確認');
  else if(base<shift(today,-7))flag('basis','残高更新から7日超');
  if(!known(p.reserve))flag('reserve','最低確保資金が未設定');
  if(!known(p.futureCard))flag('futureCard','将来のカード請求見積が未設定');
  if(x.cashLivingMode!=='cardOnly'&&!known(p.cashRemaining))flag('cashLeft','基準月の未払い現金支出が未設定');
  if(!known(p.savingRemaining))flag('saveLeft','基準月の未確保貯金が未設定');
  if(!p.assumptionsConfirmed)flag('confirmPolicy','入出金前提が未確認');
  if(!known(x.salary)||(x.cashLivingMode!=='cardOnly'&&!known(x.cashLiving))||!known(x.saving)||!known(x.scholarship)||!known(x.debtPay))flag('budget','給与・生活費・貯金・返済の前提を確認');
  if(validDate(base)&&base===monthDay(base.slice(0,7),31)&&(cashLivingAmount(s,base.slice(0,7),true)>0||num(p.savingRemaining)>0))flag('cashLeft','月末基準日の当月未払い・未確保額は0円にするか翌月の予定へ登録');
  if(validDate(base)&&base.slice(0,7)!==today.slice(0,7))flag('basis','月が変わりました。残高と当月残額を再確認');
  if(!validDate(base)||base>today||(x.balanceSheet?.asOf && p.balanceSignature!==signature(s)))return {rows:[],daily:[],reasons,reviewTargets,available:null,cardAvailable:null,cardKnown,cardRemaining:cardKnown?num(limit)-num(p.cardUsed):null,b};
  let cash=b.cash,protectedCash=b.secured,debt=b.debt;
  if(options.purchase?.date===base)cash-=Math.max(0,num(options.purchase.amount));
  const rows=[],daily=[],reserve=Math.max(0,num(p.reserve));
  const count=36, start=base.slice(0,7), cards=Array.isArray(s.cards)?s.cards:[], plans=Array.isArray(s.monthlyPlans)?s.monthlyPlans:[];
  for(let i=0;i<count;i++){
   const m=monthAt(start,i),last=monthDay(m,31),plan=plans.find(v=>v.month===m)||{},events=[],opening=cash,openingFree=cash-protectedCash;
   const add=(date,label,delta,kind,reservation=0,estimated=false,source=null)=>{if(date>base&&validDate(date)&&(delta||reservation))events.push({date,label,delta,kind,reservation,estimated,source})};
   const monthly=(key,fallback)=>Math.max(0,num(plan[key]??fallback));
   add(monthDay(m,x.salaryDay||25),'給与入金',Math.max(0,monthly('income',x.salary)-Math.max(0,num(options.incomeReduction))),'salary',0,true,{type:'month',key:'income'});
   add(monthDay(m,x.salaryDay||25),'臨時収入',monthly('extraIncome',0),'other',0,true,{type:'month',key:'extraIncome'});
   const dues=cards.filter(c=>validDate(c.due)&&c.due.slice(0,7)===m);
   for(const c of dues)add(c.due,'登録カード請求 '+String(c.month||''),-Math.max(0,num(c.amount)),'card',0,c.status!=='confirmed',{type:'card',month:c.month});
   if(!dues.length)add(monthDay(m,p.cardDay||27),'未登録カード請求（推定）',-monthly('cardForecast',p.futureCard),'card',0,true,{type:'month',key:'cardForecast'});
   add(monthDay(m,x.scholarshipDay||27),'奨学金',-monthly('scholarshipPayment',x.scholarship),'scholarship',0,true,{type:'month',key:'scholarshipPayment'});
   const repayDate=monthDay(m,x.debtDay||27),repay=Math.min(debt,monthly('debtPayment',x.debtPay));
   if(repayDate>base){add(repayDate,'借入返済（元本のみ仮定）',-repay,'debt',0,true,{type:'month',key:'debtPayment'});debt-=repay}
   add(i===0?shift(base,1):monthDay(m,1),'カード外生活費（先に確保）',-cashLivingAmount(s,m,i===0),'cashLiving',0,true,i===0?{type:'remaining'}:{type:'month',key:'cashLiving'});
   add(last,'臨時支出',-monthly('extraExpense',0),'other',0,true,{type:'month',key:'extraExpense'});
   add(i===0?shift(base,1):monthDay(m,x.salaryDay||25),'貯金確保（現預金内の配分）',0,'saving',i===0?Math.max(0,num(p.savingRemaining)):monthly('savingTarget',x.saving),true);
   if(i>0&&num(options.extraMonthly)>0)add(monthDay(m,1),'追加月額支出（シナリオ）',-num(options.extraMonthly),'scenario',0,true);
   for(const z of future)if(validDate(z.date)&&z.date.slice(0,7)===m&&known(z.amount))add(z.date,String(z.name||'予定支出'),-num(z.amount),'future',0,false,z.id?{type:'future',id:z.id}:null);
   if(options.purchase&&options.purchase.date?.slice(0,7)===m)add(options.purchase.date,'追加購入（試算）',-Math.max(0,num(options.purchase.amount)),'purchase');
   events.sort((a,b)=>a.date.localeCompare(b.date)||((a.delta-a.reservation)-(b.delta-b.reservation)));
   let minCash=cash,minDate=i===0?base:monthDay(m,1),minFree=cash-protectedCash,minFreeDate=minDate;
   const first=i===0?shift(base,1):monthDay(m,1);let j=0;
   for(let d=first;d<=last;d=shift(d,1)){
    let low=cash-protectedCash;
    while(j<events.length&&events[j].date===d){const e=events[j++];cash+=e.delta;protectedCash+=e.reservation;e.balance=cash;e.free=cash-protectedCash;low=Math.min(low,e.free);if(cash<minCash){minCash=cash;minDate=d}if(e.free<minFree){minFree=e.free;minFreeDate=d}}
    daily.push({date:d,cash,free:cash-protectedCash,low,events:events.filter(e=>e.date===d)});
   }
   rows.push({month:m,opening,openingFree,cash,minCash,minDate,free:cash-protectedCash,minFree,minFreeDate,secured:protectedCash,loan:debt,amount:events.filter(e=>e.kind==='card').reduce((a,e)=>a-e.delta,0),dues,events,plan});
  }
  const horizon=shift(today,60),near=daily.filter(d=>d.date>=today&&d.date<=horizon),lowest=near.length?near.reduce((a,d)=>d.low<a.low?d:a,near[0]):null;
  const available=!reasons.length&&lowest?Math.max(0,Math.floor(lowest.low-reserve)):null;
  return {rows,daily,near,lowest,available,cardAvailable:available!==null&&cardKnown?Math.max(0,Math.min(available,num(limit)-num(p.cardUsed))):null,cardRemaining:cardKnown?num(limit)-num(p.cardUsed):null,cardKnown,reasons,reviewTargets,b,reserve};
 }
 return {num,known,day,shift,validDate,balance,signature,calculate,cashLivingAmount,updateUpcoming};
})();
if(typeof module!=='undefined'&&module.exports)module.exports=CFO;
