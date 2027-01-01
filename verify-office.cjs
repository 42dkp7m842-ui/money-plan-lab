'use strict';
const fs=require('node:fs'), assert=require('node:assert/strict'),vm=require('node:vm');
const read=file=>fs.readFileSync(file,'utf8');
const CFO=require('./cfo-engine.js'),FinancialViz=require('./financial-viz.js');
const ctx=vm.createContext({CFO,FinancialViz,document:{addEventListener(){}},esc:s=>String(s).replaceAll('<','&lt;'),yen:n=>String(n)+'円',yenSigned:n=>String(n)+'円'});
for(const file of ['position.js','balance-book.js','office.js'])vm.runInContext(read(file),ctx);
const {Book,Office,position}=vm.runInContext('({Book:BalanceBook,Office,position:balancePosition})',ctx);
const day='2028-02-03',policy={reserve:9000,cardDay:27,futureCard:12000,cashRemaining:1200,savingRemaining:5000};
const data={settings:{salary:0,scholarship:0,debt:0,debtPay:0,cashLiving:0,saving:0,cash:300,
 cfo:{cardMonth:'2028-02',cardAsOf:day,cardUsed:3000,cardLimit:5000,snapshots:{'2028-01-31':{date:'2028-01-31',net:7,cash:10}}}},
 accounts:[],cards:[],fixed:[],transactions:[{name:'sample'}],goals:[{currentAmount:11}],monthlyPlans:[]};
const original=JSON.stringify(data);
const accounts=[{id:'a',name:'A',balance:80000,use:'daily'},{id:'b',name:'B',balance:30000,use:'saving'},{id:'c',name:'C',balance:5000,use:'wallet'}];
const edit={mode:'accounts',accounts,pooled:0,loan:0};
const write=(d,e=edit,p=policy)=>Book.withBook(d,e,day,day,p);
const saved=write(data),whole=write(data,{mode:'cash',cash:115000,savings:30000,source:'included',loan:0});
const separate=write(data,{mode:'cash',cash:85000,savings:30000,source:'separate',loan:0});
for(const entry of [saved,whole,separate]){
 const b=position(entry,day),m=CFO.calculate(entry,day);
 assert.equal(b.cash+b.savings,115000);assert.equal(b.net,115000);assert.equal(m.rows[0].openingFree,85000);
 assert.equal(m.available,45800);assert.equal(m.cardAvailable,2000);
 assert.equal(entry.settings.cfo.snapshots['2028-01-31'].net,7);
 assert.equal(entry.transactions[0].name,'sample');assert.equal(entry.goals[0].currentAmount,11);
}
assert.equal(JSON.stringify(data),original);
assert.equal(write(data,{...edit,pooled:10000}).settings.savingsBalance,40000);
assert.throws(()=>write(data,{...edit,pooled:85001}),/合計を超え/);
assert.throws(()=>write(data,{...edit,accounts:[]}),/1件/);
assert.throws(()=>write(data,{...edit,accounts:[{balance:1.5}]}),/円単位/);
assert.throws(()=>write(data,{...edit,accounts:[{balance:-4,use:'saving'}]}),/貯金口座/);
assert.throws(()=>write(data,{mode:'cash',cash:200,savings:201,source:'included',loan:0}),/現預金合計/);
const changed=write(saved,{...edit,pooled:5000},null);
assert.equal(CFO.calculate(changed,day).available,null);
assert.equal(CFO.calculate(changed,day).cardKnown,true);
assert.equal(CFO.calculate(changed,day).near,undefined);
assert.equal(CFO.calculate(saved,'2028-02-11').available,null);
assert.equal(CFO.calculate(saved,'2028-03-01').cardAvailable,null);
const overdraft=write(saved,{...edit,accounts:[...accounts,{balance:-9500,use:'daily'}]});
const debit=position(overdraft,day);
assert.equal(debit.assets,115000);assert.equal(debit.overdraft,9500);assert.equal(debit.net,105500);
const cards={...saved,cards:[{due:day,amount:8000},{due:'2028-02-10',amount:9000}]};
assert.equal(position(cards,day).card,9000);assert.equal(position(cards,day).nextAmount,9000);
assert.equal(position(write(cards,{...edit,cardOutstanding:0}),day).card,0);
assert.equal(CFO.calculate(cards,day).rows[0].amount,9000);
for(const source of ['included','separate']){
 const old={...data,accounts:[{id:'legacy',name:'旧口座',balance:90000}],settings:{...data.settings,savingsBalance:30000,balanceSheet:{cashSource:'accounts',savingSource:source}}};
 const draft=Book.accountsDraft(old);
 const after=write(old,{...edit,accounts:draft.list,pooled:draft.pooled});
 assert.equal(position(old,day).net,position(after,day).net);
 assert.equal(CFO.balance(old).cash-CFO.balance(old).secured,CFO.balance(after).cash-CFO.balance(after).secured);
 assert.equal(after.accounts[0].id,'legacy');
 const restored=Book.accountsDraft(JSON.parse(JSON.stringify(after)));
 assert.equal(restored.list.length,draft.list.length);assert.equal(restored.pooled,draft.pooled);
}
const {x,future}=Office.sample(day),standard=CFO.calculate(x,day,future);
const altered=CFO.calculate(x,day,future,{extraMonthly:3000});
assert.equal(standard.rows[11].free-altered.rows[11].free,33000);
assert.ok(Office.compare(standard,altered).includes('変更案'));
for(const value of [0,0.1,-30000,100000000,1350]){
 const markup=Office.lineChart([{cash:value,free:value,low:value,label:day},{cash:0,free:-1,low:-5,label:'2028-02-04'}],{reserve:0});
 assert.ok(!/NaN|Infinity|undefined/.test(markup));
}
const a=read('analysis.js');
const selected=vm.runInContext('('+a.slice(a.indexOf('function previousMonth'),a.indexOf('function monthInsight'))+')',ctx);
const list=[{month:'2027-12'},{month:'2028-02'}];
assert.equal(selected(list,'2028-01').month,'2027-12');
assert.equal(selected(list,'2028-02'),null);
const html=read('index.html'),sw=read('sw.js');
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
for(const id of ['bsForm','bsSavings','cfoConfirm','guideProgress','guideSearch','guideTitle','monthInsight','cfoScenarioResult','analysisTrend','settingsForm','cardForm','aiJson','aiPreviewButton','aiImportPreview','aiMonthList','aiGoalList'])assert.equal(ids.filter(key=>key===id).length,1,id);
for(const [,src] of html.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g))new Function(src);
const cached=vm.runInNewContext(sw.match(/const files=(\[.*\]);/)[1]);
for(const path of cached)assert.ok(fs.existsSync(path.split('?')[0]),path);
for(const [,path] of html.matchAll(/<script\b[^>]*src="([^"]+)"/g))assert.ok(cached.includes(path),path);
assert.ok(html.includes('money_plan_lab_v1')&&html.includes('2026年12月30日')&&html.includes('CFO 4.2'));
assert.equal(JSON.parse(read('manifest.webmanifest')).start_url,'./index.html');

for(const monthly of [true,false]){
 const samples=monthly?standard.rows.slice(0,12).map(r=>({cash:r.cash,free:r.free,low:r.minFree,label:r.month})):standard.near.map(r=>({cash:r.cash,free:r.free,low:r.low,label:r.date}));
 const before=JSON.stringify(samples);
 const markup=Office.lineChart(samples,{reserve:standard.reserve,monthly});
 const paths=[...markup.matchAll(/class="fv-line fv-\w+" d="([^"]+)"/g)];
 assert.equal(paths.length,2);
 for(const [,path] of paths)assert.equal(path.split('C').length,samples.length);
 const input=markup.match(/class="trace-select" [^>]+/)[0];
 const active=monthly?11:standard.near.indexOf(standard.lowest);
 assert.ok(input.includes('value="'+active+'"'));
 assert.ok(input.includes(samples[active].label.replaceAll('-','/')));
 assert.ok(markup.includes('data-move="-1"')&&markup.includes('data-move="1"')&&markup.includes('lowest-dot'));
 assert.ok(markup.includes('fv-wash')&&!/NaN|Infinity|undefined/.test(markup));
 assert.equal(JSON.stringify(samples),before);
}
assert.ok(Office.lineChart([{cash:0,free:-10,low:-20,label:day}],{reserve:0}).includes('lowest-dot risk'));
assert.ok(!Office.compare(standard,altered).includes('lowest-dot'));
assert.ok(html.includes('グラフの読み方')&&html.includes('CFO 4.2（v34）')&&html.includes('CFO 4.8（v43）')&&html.includes('CFO 4.9（v44）')&&sw.includes('moneyplanlab-v45-event-edit')&&html.includes('CFO 4.10（v45）'));
assert.ok(cached.includes(html.match(/href="(\.\/cfo\.css[^"]+)"/)[1]));

console.log('PASS: balances, legacy accounts, cards, forecasts, calendar comparisons, guide and PWA assets');

const intro=Office.introduction();
for(const action of ['startCash','startAccounts','seeSample'])assert.ok(intro.includes('data-jump="'+action+'"'));
assert.ok(!intro.includes('¥'));
assert.equal(Book.splitGraphic(0,0),'');
assert.equal(Book.splitGraphic(100,130),'');
assert.match(Book.splitGraphic(100000,25000),/width:25%/);
assert.match(Book.splitGraphic(100000,25000),/75000円/);
console.log('First entry and allocation checks passed');

const incomplete=CFO.calculate(data,day);
assert.equal(incomplete.reasons.length,incomplete.reviewTargets.length);
const basePanel=Office.reviewPanel(Office.taskList(data,incomplete,day),incomplete);
for(const target of ['basis','reserve','futureCard','cashLeft','saveLeft','confirmPolicy']){
 assert.ok(basePanel.includes('data-jump="'+target+'"'),target);
}
assert.ok(!Office.reviewPanel(Office.taskList(x,standard,day),standard).includes('review-why'));
const verified=structuredClone(x);verified.settings.cfo.reserve=0;
const result=CFO.calculate(verified,day);
assert.ok(!result.reviewTargets.includes('reserve'));
assert.equal(result.reviewTargets.length,result.reasons.length);
assert.ok(Office.reviewPanel(Office.taskList(data,incomplete,day),incomplete,true).includes('<details open>'));
console.log('Monthly review and field destinations passed');
