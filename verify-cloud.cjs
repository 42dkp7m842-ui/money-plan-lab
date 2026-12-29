'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),C=require('./money-cloud.js');
const MAIN='money_plan_lab_v1',FUTURE='money-life-future-v1';
function memory(){
 const m=new Map();
 return {getItem:k=>m.get(k)??null,removeItem:k=>m.delete(k),setItem:(k,v)=>m.set(k,v)};
}
function firestore(){
 const docs=new Map();
 const fetchDoc=k=>{const v=docs.get(k);return {exists:()=>!!v,data:()=>v}};
 const sdk={doc:(_, ...args)=>args.join('/'),getDocFromServer:async k=>fetchDoc(k),serverTimestamp:()=>({toMillis:()=>1000}),
 runTransaction:async(_,fn)=>{
  const changes=[];
  const result=await fn({get:async k=>fetchDoc(k),set:(k,v)=>changes.push(()=>docs.set(k,v)),delete:k=>changes.push(()=>docs.delete(k))});
  changes.forEach(f=>f());return result;
 }};
 return {sdk,docs};
}
(async()=>{
 const a=memory(),b=memory(),{sdk,docs}=firestore();
 const phone=C.repository(sdk,{},'test'),ipad=C.repository(sdk,{},'test');
 const book={settings:{cash:1200,cfo:{snapshots:{'2026-12-11':{net:100}}}},cards:[],fixed:[],transactions:[{name:'テスト'}],accounts:[],goals:[]};
 const future=[{date:'2027-01-01',id:'qa',amount:700,name:'test'}];
 assert.equal(C.read(a),null);assert.equal(await phone.get(),null);
 a.setItem('not-money','ignore');a.setItem(MAIN,JSON.stringify(book));a.setItem(FUTURE,JSON.stringify(future));
 const first=C.read(a),hash=await C.digest(JSON.stringify(first));
 assert.equal(C.decide(hash,null,null),'first');
 assert.ok(!JSON.stringify(first).includes('ignore'));
 const rev=await phone.put(first,null,()=>true),base={rev,hash};
 assert.ok([...docs.keys()].every(k=>k.startsWith('users/test/learningApps/money')));
 const remote=await ipad.get();
 assert.equal(C.decide(null,remote,null),'receive');
 C.apply(b,remote.data);assert.deepEqual(C.read(a),C.read(b));
 assert.equal(C.decide(hash,remote,null),'same');
 assert.equal(C.decide('changed',remote,null),'conflict');
 const edited=C.read(b);edited.book.settings.cash=8400;
 edited.book.transactions.push({name:'🔵あ'.repeat(100000)});
 assert.ok(C.encode(edited).parts.length>1);
 assert.equal(C.decide('changed',remote,base),'push');
 const next=await ipad.put(edited,rev,()=>true);
 const updated=await phone.get(base);
 assert.deepEqual(updated.data,edited);
 assert.equal(C.decide(hash,updated,base),'pull');
 assert.equal(C.decide('also-edited',updated,base),'conflict');
 await assert.rejects(phone.put(first,rev,()=>true));
 await assert.rejects(phone.put(first,next,()=>false));
 assert.equal((await ipad.get()).rev,next);
 const part='users/test/learningApps/money/chunks/1',old=docs.get(part);
 docs.delete(part);await assert.rejects(phone.get());docs.set(part,old);
 await phone.put(first,next,()=>true);assert.equal(docs.size,2);
 assert.throws(()=>C.encode({...first,book:{...book,other:'a'.repeat(3145728)}}));
 assert.throws(()=>C.validate({...first,planning:{unknown:[]}}));
 assert.throws(()=>C.apply(b,{...first,book:{}}));assert.deepEqual(C.read(b),first);
 const temp=b.setItem;let once=true;
 b.setItem=(k,v)=>{if(k===FUTURE&&once){once=false;throw Error('quota')}temp(k,v)};
 assert.throws(()=>C.apply(b,edited));assert.deepEqual(C.read(b),first);
 C.apply(b,{...first,planning:{}});assert.equal(b.getItem(FUTURE),null);
 const html=fs.readFileSync('index.html','utf8');
 assert.ok(html.includes('CFO 4.2')&&html.includes('money-cloud.js?v=4.2.0'));
 console.log('PASS: simulated phone and tablet sync, initial choices, conflicts, stale commits, Unicode chunks, missing chunks, size limit, rollback');
})().catch(e=>{console.error(e);process.exit(1)});

