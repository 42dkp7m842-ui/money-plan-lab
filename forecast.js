function cashMovement(t){
 const d=String(t.detail||'').replace(/\s|　/g,'');
 const category=String(t.category||'');
 if(/現金の引出|現金引出|現金引き出し|ATM出金|ATM引出/.test(d))return '現金引出';
 if(/電子マネーにチャージ|電子マネーチャージ|チャージ/.test(d) && /その他|支払|振替/.test(category))return '電子マネーチャージ';
 if(/カードの引落|カード引落|カード支払/.test(d))return 'カード引落';
 return '';
}
function forecast(state){
 let upcoming=[];
 try{const parsed=JSON.parse(localStorage.getItem('money-life-future-v1')||'[]');if(Array.isArray(parsed))upcoming=parsed}catch{}
 const s=state.settings;let cash=Number(s.cash)||0,debt=Number(s.debt)||0,start=s.startMonth||'2026-11';let year=Number(start.slice(0,4)),month=Number(start.slice(5));
 const maxDue=[...state.cards].map(x=>x.due?.slice(0,7)).filter(Boolean).sort().pop()||start;
 const maxPlan=(state.monthlyPlans||[]).map(x=>x.month).filter(Boolean).sort().pop()||start;
 const maxFuture=upcoming.map(x=>String(x.date).slice(0,7)).sort().pop()||start;
 const lastMonth=[maxDue,maxPlan,maxFuture].sort().pop();
 const months=Math.max(6,Math.min(24,(Number(lastMonth.slice(0,4))-year)*12+Number(lastMonth.slice(5))-month+1));
 const out=[];for(let i=0;i<months;i++){
  const m=ymd(year,month,1).slice(0,7), opening=cash, last=monthEnd(year,month), events=[], planned=(state.monthlyPlans||[]).find(p=>p.month===m)||{};
  const add=(day,label,delta,kind='other')=>events.push({date:ymd(year,month,Math.min(Math.max(1,Number(day)||1),last)),label,delta,kind});
  add(s.salaryDay||25,'給与入金',planned.income===undefined?(Number(s.salary)||0):Number(planned.income),'salary');
  if(Number(planned.extraIncome)>0)add(s.salaryDay||25,'臨時収入（AI計画）',Number(planned.extraIncome),'other');
  const dues=state.cards.filter(c=>c.due?.slice(0,7)===m);
  for(const c of dues){const dueDay=Number(c.due.slice(8));add(dueDay,'カード請求 '+monthLabel(c.month),-Number(c.amount||0),'card')}
  if(Number(s.scholarship)>0)add(s.scholarshipDay||27,'奨学金（引落日未確認）',-Number(s.scholarship),'scholarship');
  const repayment=Math.min(Math.max(0,debt),Math.max(0,planned.debtPayment===undefined?(Number(s.debtPay)||0):Number(planned.debtPayment)));
  if(repayment>0){add(s.debtDay||27,'借入金返済',-repayment,'debt');debt-=repayment}
  const nonCard=planned.cashLiving===undefined?Number(s.cashLiving):Number(planned.cashLiving);
  if(nonCard>0)add(last,'カード以外の予定支出（月末仮置き）',-nonCard,'cashLiving');
  if(Number(planned.extraExpense)>0)add(last,'臨時支出（AI計画・月末仮置き）',-Number(planned.extraExpense),'other');
  for(const x of upcoming.filter(x=>typeof x.date==='string'&&x.date.slice(0,7)===m&&Number.isSafeInteger(x.amount)&&x.amount>0))add(Number(x.date.slice(8)),String(x.name),-x.amount,'future');
  events.sort((a,b)=>a.date.localeCompare(b.date)||(b.delta-a.delta));
  let minCash=cash,minDate='';
  for(const event of events){cash+=event.delta;event.balance=cash;if(cash<minCash){minCash=cash;minDate=event.date}}
  out.push({month:m,opening,amount:dues.reduce((a,c)=>a+Number(c.amount||0),0),cash,minCash,minDate,dues,events,loan:debt,plan:planned});
  month++;if(month>12){year++;month=1}
 }
 return out;
}
