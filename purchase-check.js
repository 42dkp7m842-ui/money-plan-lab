function monthEnd(year,month){return new Date(year,month,0).getDate()}
function ymd(year,month,date){return [year,String(month).padStart(2,'0'),String(date).padStart(2,'0')].join('-')}
const monthLabel=value=>value||'';
(() => {
 let plans=s?.settings&&Array.isArray(s.cards)?forecast(s):[];
 for(const row of plans)$('month-select').add(new Option(row.month,row.month));
 if(plans.some(x=>x.month===month))$('month-select').value=month;
 $('calc').addEventListener('click',()=>{
 const date=$('impact-date').value,price=Number($('price').value);
 if(!date||!$('price').value||!Number.isSafeInteger(price)||price<0)return;
 const ix=plans.findIndex(p=>p.month===date.slice(0,7));if(ix<0){$('result').append('\n指定日の残高予測は未取得');return}
 const plan=plans[ix],opening=plan.opening+plan.events.filter(e=>e.date<=date).reduce((n,e)=>n+e.delta,0)-price;
 let balance=opening,lowest=opening;
 for(const row of plans.slice(ix))for(const e of row.events)if(e.date>date){balance+=e.delta;lowest=Math.min(lowest,balance)}
 $('result').append('\n追加購入後の引落日末予測 '+yen(opening)+' ／ 予測期間の最低残高 '+yen(lowest)+(lowest<0?'（資金不足）':''));
 });
 const configKey='money-life-scenarios-v1',config=()=>read(configKey)||{};
 $('limit').value=config().limit??'';
 function review(){
 const plan=plans.find(x=>x.month===$('month-select').value);
 if(!plan){put('daily','家計データ未取得');put('week-review','予測未取得');put('available','未取得');return}
 const [y,m]=plan.month.split('-').map(Number);let balance=plan.opening,min=balance;
 const daily=[],week=[];const start=new Date(today+'T12:00');start.setDate(start.getDate()-(start.getDay()+6)%7);const end=new Date(start);end.setDate(end.getDate()+6);
 for(let d=1;d<=monthEnd(y,m);d++){
 const date=ymd(y,m,d),events=plan.events.filter(e=>e.date===date);
 balance+=events.reduce((n,e)=>n+e.delta,0);
 daily.push(date+'　'+yen(balance)+(balance<0?'　資金不足':'')+'　'+events.map(e=>e.label).join('・'));
 if(date>=today)min=Math.min(d===1||date===today?balance:min,balance);
 if(date>=day(start)&&date<=day(end))week.push(date+'　'+yen(balance)+(events.length?'　'+events.map(e=>e.label).join('・'):''));
 }
 put('daily',daily.join('\n'));put('week-review','月初計画残高 '+yen(plan.opening)+' ／ 月末予測 '+yen(plan.cash)+'\n今週の資金繰り（選択月内）\n'+(week.join('\n')||'対象日なし'));
 const weekTx=(s.transactions||[]).filter(t=>t.date>=day(start)&&t.date<=today);
 const actual=weekTx.filter(t=>t.type==='expense'&&t.countable!==false&&!t.moveKind&&!cashMovement(t));
 $('week-review').append('\n今週の取込実績　'+(weekTx.length?'対象支出 '+yen(actual.reduce((n,t)=>n+(Number(t.amount)||0),0))+'（'+actual.length+'件・振替等を除外）':'明細未取得'));
 const outstanding=s.settings.balanceSheet?.cardOutstanding;
 const raw=$('limit').value,remaining=raw!==''&&outstanding!=null&&outstanding!==''?Math.max(0,+raw-Number(outstanding)):null;
 put('available',remaining===null?'カード枠の余りは未取得。利用枠と未払残高を登録してください。':'登録利用枠の余り '+yen(remaining)+(plan.month>=month?' ／ この月の予測最低残高も考慮した上限 '+yen(Math.max(0,Math.min(remaining,min))):''));
 }
 const futureKey='money-life-future-v1';
 function refreshFuture(){
 const selected=$('month-select').value;plans=s?.settings&&Array.isArray(s.cards)?forecast(s):[];
 $('month-select').replaceChildren(...plans.map(row=>new Option(row.month,row.month)));
 if(plans.some(x=>x.month===selected))$('month-select').value=selected;
 $('future-list').replaceChildren();
 for(const row of read(futureKey)||[]){const p=document.createElement('p'),edit=document.createElement('button'),remove=document.createElement('button');
 p.textContent=row.date+'　'+row.name+'　'+yen(row.amount)+'　';
 edit.textContent='編集';edit.onclick=()=>{$('future-name').value=row.name;$('future-date').value=row.date;$('future-amount').value=row.amount;$('future-add').dataset.id=row.id};
 remove.textContent='削除';remove.onclick=()=>{if(!confirm('この予定支出を削除しますか？'))return;localStorage.setItem(futureKey,JSON.stringify((read(futureKey)||[]).filter(x=>x.id!==row.id)));refreshFuture()};p.append(edit,remove);$('future-list').append(p)}
 review()}
 $('future-add').onclick=()=>{const amount=+$('future-amount').value,date=$('future-date').value,name=$('future-name').value.trim();
 if(!date||!name||!Number.isSafeInteger(amount)||amount<1){put('future-status','用途・日付・正の整数金額を入力してください。');return}
 const id=$('future-add').dataset.id||crypto.randomUUID(),next=(read(futureKey)||[]).filter(x=>x.id!==id);next.push({id,date,amount,name});localStorage.setItem(futureKey,JSON.stringify(next));delete $('future-add').dataset.id;
 for(const field of ['future-name','future-date','future-amount'])$(field).value='';refreshFuture();put('future-status',plans.some(x=>x.month===date.slice(0,7))?'日次予測に反映しました。':'保存しました。日付は現在の予測範囲外です。')};refreshFuture();
 $('month-select').onchange=review;$('limit').oninput=review;$('limit').onchange=()=>localStorage.setItem(configKey,JSON.stringify({...config(),limit:$('limit').value}));review();
 function goal(){const need=$('cost').value,secured=+$('secured').value,extra=+$('living').value;
 const rate=$('saving').value===''?null:+$('saving').value-extra, gap=Math.max(0,+need-secured);
 put('goal-result',need===''||[+need,secured,extra].some(n=>n<0)?'試算条件を入力してください。':'不足 '+yen(gap)+' ／ '+(!gap?'目標達成':rate>0?'毎月 '+yen(rate)+' で約 '+Math.ceil(gap/rate)+'か月':'月々の積立可能額を確認してください。'))}
 function load(){const g=config()[$('scenario').value]||{};for(const id of ['cost','secured','living'])$(id).value=g[id]??(id==='cost'?'':'0');goal()}
 $('scenario').onchange=load;for(const id of ['cost','secured','living','saving'])$(id).addEventListener('input',goal);
 $('save-goal').onclick=()=>{if(!$('cost').value||['cost','secured','living'].some(id=>!$(id).checkValidity()))return;
 localStorage.setItem(configKey,JSON.stringify({...config(),[$('scenario').value]:Object.fromEntries(['cost','secured','living'].map(id=>[id,$(id).value]))}));goal();$('goal-result').append(' ／ 保存済み')};load();
})();

{
 const b=document.createElement('button');b.textContent='LIFE OS用の集計JSONを保存';document.body.append(b);
 b.onclick=()=>{const summary={format:'life-os-summary-v1',app:'Money Plan Lab',date:today,lines:[s?.settings?.cash==null?'登録手元資金 未取得':'登録手元資金 '+yen(s.settings.cash)]};
 const u=URL.createObjectURL(new Blob([JSON.stringify(summary)],{type:'application/json'})),a=document.createElement('a');a.href=u;a.download='life-os-summary-'+today+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(u),5000)};
}
