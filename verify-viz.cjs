'use strict';
const assert=require('node:assert/strict'),V=require('./financial-viz.js');
const rows=Array.from({length:61},(_,i)=>({date:new Date(Date.UTC(2026,11,3+i)).toISOString().slice(0,10),cash:200000+i,free:100000+i,low:i===4?-10000:90000+i,events:i===4?[{label:'<script>予定',delta:-20000,estimated:true},{label:'貯金確保',reservation:1000}]:[]}));
const c={kind:'liquidity',rows,reserve:50000,reference:true};
assert.equal(V.rowsFor(c,30).length,31);
assert.equal(V.rowsFor(c,60).length,61);
assert.equal(V.defaultIndex(c,rows,'free'),4);
const h=V.render(c,60,'free');
assert.ok(h.includes('bridge-plot')&&h.includes('基準を下回る日 1日')&&h.includes('貯金確保')&&!h.includes('type="range"'));
assert.ok(h.includes('&lt;script&gt;')&&!h.includes('<script>'));
assert.ok(!V.render(c,30,'cash').includes('class="fv-reserve"'));
assert.ok(!V.render({...c,reserve:null},60,'free').includes('基準を下回る日'));
assert.ok(!V.render({...c,rows:[{date:'2026-12-03',free:0,low:0,cash:0}]},60,'free').match(/NaN|Infinity/));
assert.ok(V.render({...c,rows:[]},60,'free').includes('表示できるデータ'));
assert.ok(!V.balance({assets:0,liabilities:50000,net:-50000,bs:{}}).match(/NaN|Infinity/));
assert.ok(V.balance({assets:50000,liabilities:100000,net:-50000,bs:{}}).includes('200.0%'));
const months=Array.from({length:36},(_,i)=>({month:new Date(Date.UTC(2026,11+i,1)).toISOString().slice(0,7),free:i*1000,cash:i*2000,loan:50000-i*1000,minFree:i*1000-2000}));
assert.equal(V.rowsFor({kind:'strategy',rows:months},12).length,12);
assert.ok(V.render({kind:'strategy',rows:months,reserve:10000},24,'loan').includes('借入残元本'));
const monthly={kind:'monthly',rows:[{month:'2026-11',income:1000,expense:2000,net:-1000},{month:'2026-12',income:1000,expense:-200,net:1200,partial:true}]};
assert.ok(V.render(monthly,3,'free').includes('fv-bar'));
assert.ok(V.render({kind:'net',rows:[{date:'2026-12-03',net:-1000,cash:0,partial:true}]},12,'free').includes('比較には2件以上必要'));
assert.ok(!V.markup(c).includes('<script>'));

const consistent=[
 {date:'2026-12-03',cash:160000,free:150000,low:150000,events:[]},
 {date:'2026-12-25',cash:410000,free:390000,low:140000,events:[{kind:'salary',delta:250000,reservation:0,label:'給与'},{kind:'saving',delta:0,reservation:10000,label:'貯金確保'}]},
 {date:'2026-12-27',cash:140000,free:120000,low:120000,events:[{kind:'card',delta:-200000,label:'カード'},{kind:'debt',delta:-70000,label:'返済'}]}
];
const cb={kind:'liquidity',rows:consistent,reserve:100000};
const bs=V.bridge(cb,consistent,'free');
assert.equal(bs[0].amount,150000);assert.equal(bs.at(-1).amount,120000);assert.equal(bs.slice(1,-1).reduce((n,b)=>n+b.amount,bs[0].amount),120000);assert.ok(!bs.some(b=>b.key==='reconcile'));
assert.equal(bs.find(b=>b.key==='saving').amount,-10000);
const cash=V.bridge(cb,consistent,'cash');assert.equal(cash[0].amount,160000);assert.equal(cash.at(-1).amount,140000);assert.ok(!cash.some(b=>b.key==='saving'||b.key==='reconcile'));
const single=[{date:'2026-12-03',cash:-2000,free:-3000,low:-3000,events:[{kind:'card',delta:-5000}]}];
assert.equal(V.bridge(cb,single,'free')[0].amount,2000);
assert.ok(!V.render({...cb,rows:single},60,'free').match(/NaN|Infinity/));
assert.ok(V.render(cb,60,'free').includes('data-fv-bridge'));
assert.ok(V.render(cb,60,'free').includes('時系列ではありません'));

// Verify true knots and continuous slopes at irregularly spaced dates, including
// flat balances, jumps through zero and both types of turning point.
function assertMonotone(points){
 const d=V.curve(points);
 assert.ok(d.startsWith('M'+points[0].join(' ')));
 const segments=d.split('C').slice(1);
 assert.equal(segments.length,points.length-1);
 let previous;
 segments.forEach((seg,i)=>{
  const [a,b,c,e,x,y]=seg.split(' ').map(Number),[x0,y0]=points[i];
  assert.deepEqual([x,y],points[i+1]);
  assert.ok(a>x0&&c>a&&x>c);
  if(previous!==undefined)assert.ok(Math.abs(previous-(b-y0)/(a-x0))<1e-5,'continuous tangent');
  previous=(y-e)/(x-c);
  for(let j=0;j<=100;j++){
   const u=j/100,t=1-u;
   const v=t**3*y0+3*t*t*u*b+3*t*u*u*e+u**3*y;
   assert.ok(v>=Math.min(y,y0)-1e-7&&v<=Math.max(y,y0)+1e-7,'no overshoot');
  }
 });
}
assertMonotone([[0,8],[1,8],[2,-9],[3,-9],[15,14],[16,200],[44,20],[71,0]]);
assertMonotone([[0,3],[.4,0],[6,-89],[20,-100],[21,50],[30,50]]);
assertMonotone([[0,0],[100,0]]);
assert.equal(V.curve([]),'');
assert.equal(V.curve([[10,-9]]),'M10 -9');
const gap=V.trend([[1,5],[2,4],null,[4,1],[5,-4]],0);
assert.ok(gap.includes('fv-wash')&&gap.includes('M4 1'));
assert.equal(gap.match(/class="fv-line fv-main" d="([^"]+)"/)[1].split('C').length,3);
const lone=V.trend([[1,6],[1,2],[2,0],[3,NaN],[4,2]],0);
assert.ok(lone.includes('fv-single')&&!/NaN|Infinity/.test(lone));
assert.notEqual(V.trend([[1,1],[2,3]],0).match(/id="([^"]+)"/)[1],V.trend([[1,1],[2,3]],0).match(/id="([^"]+)"/)[1]);
const dates=[{date:'2026-01-01',net:-8000},{date:'2026-01-02',net:20000},{date:'2026-12-15',net:11000},{date:'2026-12-16',net:12000}];
const netPlot=V.plot({kind:'net'},dates,'free',1);
assert.equal((netPlot.match(/data-fv-point/g)||[]).length,4);
assert.ok(netPlot.includes('fv-selected')&&netPlot.includes('fv-wash'));
assert.ok(!netPlot.includes('>01/02<')&&!netPlot.includes('>12/15<'));
assert.ok(V.plot({kind:'net'},dates.slice(0,1),'free').includes('fv-single'));
assert.ok(!V.plot(monthly,monthly.rows,'free').includes('fv-line'));
assert.equal(V.plot({kind:'strategy'},months,'free').match(/class="fv-line fv-main" d="([^"]+)"/)[1].split('C').length,36);

console.log('PASS: FinancialViz regression suite');
