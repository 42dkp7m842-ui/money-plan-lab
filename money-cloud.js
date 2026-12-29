/* Money Plan Lab – opt-in sync. Only the four keys in the financial backup. */
'use strict';
const MoneyCloud=(()=>{
const MAIN='money_plan_lab_v1',FUTURE='money-life-future-v1';
const extras=['money-plan-lab-hold-v1','money-life-scenarios-v1',FUTURE];
const PREF='money-plan-sync-v1',LIMIT=3145728;
const bytes=s=>new TextEncoder().encode(s).length;
const validObj=o=>o&&typeof o==='object'&&!Array.isArray(o);
const fail=m=>{throw new Error(m)};
async function digest(s){
 const result=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));
 return Array.from(new Uint8Array(result),v=>v.toString(16).padStart(2,'0')).join('');
}
function validate(v){
 const b=v?.book,p=v?.planning;
 if(v?.format!=='money-plan/1'||!validObj(b)||!validObj(b.settings)||!validObj(p)||
    !['cards','fixed','transactions','accounts'].every(k=>Array.isArray(b[k]))||
    ['monthlyPlans','goals'].some(k=>k in b&&!Array.isArray(b[k])))fail('財務データの形式が異なるため同期を止めました。');
 for(const [key,value] of Object.entries(p)){
  if(!extras.includes(key)||(key===FUTURE?!Array.isArray(value)||!value.every(item=>validObj(item)&&typeof item.name==='string'&&typeof item.id==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(item.date)&&Number.isSafeInteger(item.amount)&&item.amount>0):!validObj(value)))fail('予定支出や購入候補の形式を確認してください。');
 }
 return v;
}
function read(store,empty){
 const raw=store.getItem(MAIN),planning={};
 for(const k of extras){const v=store.getItem(k);if(v!==null)planning[k]=JSON.parse(v)}
 if(raw===null&&!Object.keys(planning).length)return null;
 return validate({format:'money-plan/1',book:raw===null?empty:JSON.parse(raw),planning});
}
function apply(store,data){
 const {book,planning}=validate(data);
 const values=[[MAIN,JSON.stringify(book)],...extras.map(k=>[k,k in planning?JSON.stringify(planning[k]):null])];
 const before=values.map(([k])=>[k,store.getItem(k)]);
 const write=([k,s])=>s===null?store.removeItem(k):store.setItem(k,s);
 try{values.filter(([,s])=>s===null).forEach(write);values.filter(([,s])=>s!==null).forEach(write)}
 catch(e){before.filter(([,s])=>s===null).forEach(write);before.filter(([,s])=>s!==null).forEach(write);throw e}
}
function encode(data){
 const s=JSON.stringify(validate(data)),size=bytes(s);
 if(size>LIMIT)fail('同期上限の3 MiBを超えています。端末に保存したデータはJSONで控えを取ってください。');
 const parts=[];
 // 90k UTF-16 units, never split a surrogate pair.
 for(let i=0;i<s.length;){let j=Math.min(s.length,i+90000);if(/[\uD800-\uDBFF]/.test(s[j-1]))--j;parts.push(s.slice(i,j));i=j}
 return {size,parts};
}
function decide(local,remote,base){
 if(!local&&!remote)return 'empty';
 if(!remote)return 'first';
 if(!local)return 'receive';
 if(local===remote.hash)return 'same';
 if(!base)return 'conflict';
 if(remote.rev===base.rev&&remote.hash===base.hash)return 'push';
 if(local===base.hash)return 'pull';
 return 'conflict';
}
function repository(sdk,db,uid){
 const doc=(...sub)=>sdk.doc(db,'users',uid,'learningApps','money',...sub);
 const meta=doc(),part=i=>doc('chunks',String(i));
 const revision=snap=>snap.exists()?snap.data().revision:null;
 async function get(base){
  const first=await sdk.getDocFromServer(meta);
  if(!first.exists())return null;
  if(base&&revision(first)===base.rev)return {rev:base.rev,hash:base.hash};
  const entry=await sdk.runTransaction(db,async t=>{
   const header=await t.get(meta);if(!header.exists())fail('クラウドが更新されました。再確認してください。');
   const m=header.data();
   if(m.schema!==1||!m.revision||typeof m.revision!=='string'||!Number.isInteger(m.parts)||m.parts<1||m.parts>40||m.bytes>LIMIT)fail('クラウドの形式を確認できません。');
   const records=await Promise.all(Array.from({length:m.parts},(_,i)=>t.get(part(i))));
   const str=records.map(r=>{if(typeof r.data()?.text!=='string')fail('クラウドの一部を取得できません。');return r.data().text}).join('');
   if(bytes(str)!==m.bytes)fail('取得したデータに不足があります。');
   return {rev:m.revision,data:validate(JSON.parse(str)),at:m.updatedAt?.toMillis?.()};
  });
  entry.hash=await digest(JSON.stringify(entry.data));return entry;
 }
 async function put(data,expected,guard){
  const {size,parts}=encode(data),rev=crypto.randomUUID();
  await sdk.runTransaction(db,async t=>{
   const old=await t.get(meta);
   if(old.exists()&&(!Number.isInteger(old.data().parts)||old.data().parts<1||old.data().parts>40))fail('クラウドの形式を確認してください。');
   if(revision(old)!==expected||!guard())fail('別の更新を検出しました。再確認してください。');
   parts.forEach((text,i)=>t.set(part(i),{text}));
   for(let j=parts.length;j<(old.data()?.parts||0);j++)t.delete(part(j));
   t.set(meta,{schema:1,revision:rev,bytes:size,parts:parts.length,updatedAt:sdk.serverTimestamp()});
  });
  return rev;
 }
 return {get,put};
}
function safety(value){
 return new Promise((resolve,reject)=>{
  const req=indexedDB.open('money-plan-sync-safety',1);
  req.onupgradeneeded=()=>req.result.createObjectStore('copy');
  req.onerror=()=>reject(req.error);
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('copy',value?'readwrite':'readonly'),s=tx.objectStore('copy');
   const op=value?s.put(value,'before'):s.get('before');
   tx.oncomplete=()=>{db.close();resolve(op.result)};tx.onabort=()=>{db.close();reject(tx.error)};
  };
 });
}
const firebaseConfig = {
 apiKey: 'AIzaSyAEsP_gIHzvL_IlalGgobI6PrMS-DHB__g',
 authDomain: 'learning-lab-sync.firebaseapp.com',
 projectId: 'learning-lab-sync',
 appId: '1:540438162675:web:46781e2b6226ddcde7db86'
};
const ownerDigest='4841df97b7b50aecadff52b995ec6ce8050070699186f241c3c3670a5c4581b1';

function mount(){
 const $=id=>document.getElementById(id);
 const panel=$('moneySync'),form=$('cloudLogin'),strip=$('syncBar');
 let sdk,auth,db,repo,pending,busy=false,dirty=false,again=false,timer,connected=false;
 const getPref=()=>JSON.parse(localStorage.getItem(PREF)||'null');
 const here=()=>read(localStorage,initial);
 const stamp=at=>new Date(at).toLocaleString('ja-JP',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'});
 function show(title,msg='',warn=false){
  $('cloudStatus').textContent=title;$('cloudHint').textContent=msg;
  strip.textContent='☁　'+title+'　›';strip.classList.toggle('loss',warn);
  strip.hidden=!(connected||warn||localStorage.getItem(PREF));
  $('cloudStatus').classList.toggle('loss',warn);
  form.hidden=connected;$('cloudConnected').hidden=!connected;
  $('cloudChoices').hidden=!pending;
  $('cloudRun').disabled=busy;$('cloudStop').disabled=busy;
  for(const b of panel.querySelectorAll('button:not(#syncCopy)'))b.disabled=busy;
 }
 const summary=d=>d?'残高確認 '+(d.book.settings.balanceSheet?.asOf||d.book.settings.cfo?.asOf||'未登録')+'　明細 '+d.book.transactions.length+'件　カード '+d.book.cards.length+'件　目標 '+(d.book.goals?.length||0)+'件':'保存データなし';
 async function init(){
  if(auth)return;
  const base='https://www.gstatic.com/firebasejs/12.11.0/';
  const [a,b,d]=await Promise.all(['app','auth','firestore'].map(name=>import(base+'firebase-'+name+'.js')));
  const app=a.getApps().find(a=>a.name==='money-plan')||a.initializeApp(firebaseConfig,'money-plan');
  sdk={...b,...d};db=d.getFirestore(app);auth=b.getAuth(app);
  await auth.authStateReady();
 }
 function explain(e){
  const code=e.code||'';
  if(code==='permission-denied')return '本人用の同期権限を確認できません。管理者がFirestoreで「money」を許可した後に再度お試しください。';
  if(code.startsWith('auth/'))return code==='auth/too-many-requests'?'時間をおいて再度ログインしてください。':'学習アプリと同じメールアドレス・パスワードと通信状態を確認してください。';
  if(e instanceof SyntaxError)return '保存データを読み取れません。バックアップを確認してください。';
  if(e.name==='QuotaExceededError')return '空き容量が不足しています。';
  return !code&&e.constructor===Error&&/^[\u3000-\u9fff]/.test(e.message)?e.message:'通信や保存領域を確認し、再度お試しください。';
 }
 async function run(task){
  if(busy){again=true;return}
  busy=true;show('同期を確認中…');
  try{await task()}catch(e){
   pending=null;
   show(navigator.onLine?'同期を確認してください':'オフライン · 同期待ち',explain(e)+' 端末のデータは残ります。',true);
  }finally{
   busy=false;
   for(const b of panel.querySelectorAll('button'))b.disabled=false;
   if(again){again=false;queue()}
  }
 }
 function authenticated(){return connected&&auth?.currentUser?.uid===repo?.uid}
 function queue(){
  if(!connected||pending||!localStorage.getItem(PREF))return;
  if(!busy)show('同期待ち','端末に保存しました。同期完了を確認してから端末を替えてください。');
  clearTimeout(timer);timer=setTimeout(()=>run(()=>sync(false)),900);
 }
 async function connect(manual){
  const password=$('syncPassword').value;$('syncPassword').value='';
  if(!navigator.onLine)fail('オンラインで接続してください。');
  await init();
  const user=manual?(await sdk.signInWithEmailAndPassword(auth,$('syncEmail').value.trim(),password)).user:auth.currentUser;
  if(!user)fail('設定から再ログインしてください。');
  if(await digest(user.uid)!==ownerDigest){await sdk.signOut(auth);fail('本人用のアカウントを使用してください。')}
  connected=true;repo={uid:user.uid,...repository(sdk,db,user.uid)};
  form.reset();
  await sync(manual);
 }
 const persist=(hash,rev)=>{
  const at=Date.now();
  localStorage.setItem(PREF,JSON.stringify({hash,rev,at}));
  pending=null;
  show('同期済み　'+stamp(at),'保存後とアプリに戻ったときに自動で確認します。');
 };
 const canRefresh=()=>!dirty&&!BalanceBook.dirty()&&$('dashboard').classList.contains('active')&&$('simpleIncome')?.hidden&&!document.activeElement?.matches('input,select,textarea,[contenteditable]');
 async function sync(manual){
  if(!authenticated()){connected=false;fail('設定から再ログインしてください。')}
  const pref=getPref();
  if(!manual&&!pref){location.reload();return}
  if(!navigator.onLine)fail('オンライン復帰後に再試行します。');
  pending=null;
  const local=here(),source=JSON.stringify(local),hash=local?await digest(source):null;
  const remote=await repo.get(local?pref:null);
  const mode=decide(hash,remote,pref);
  if(!authenticated()||source!==JSON.stringify(here())||JSON.stringify(pref)!==JSON.stringify(getPref()))fail('同期中にデータが変わりました。もう一度確認してください。');
  if(mode==='same'){persist(hash,remote.rev);return}
  if(mode==='empty'){show('同期待ち','両方とも空です。先に入力済みの端末で同期するか、登録後に「今すぐ同期」を押してください。表示例は送信されません。');return}
  const action={local,remote,hash,source,pref};
  if(mode==='push')return commit(action,'push',true);
  if(mode==='pull'&&canRefresh())return commit(action,'pull',true);
  pending=action;
  $('cloudLocal').textContent=summary(local);
  $('cloudRemote').textContent=remote?summary(remote.data)+(remote.at?'　同期 '+stamp(remote.at):''):'保存データなし';
  $('cloudPush').hidden=!local||mode==='pull';
  $('cloudPull').hidden=!remote;
  show(mode==='conflict'?'両方に異なるデータがあります':mode==='first'?'最初のデータを確認':'クラウドに更新があります',
   mode==='conflict'?'自動同期を一時停止しました。使う側を選ぶと他方の内容を置き換えます。統合はしません。':'同期する内容を確認してください。',true);
 }
 async function commit(a,direction,auto){
  if(!a)fail('もう一度同期してください。');
  const {local,remote,source,hash,pref}=a,up=direction==='push';
  const fresh=()=>authenticated()&&source===JSON.stringify(here())&&JSON.stringify(pref)===JSON.stringify(getPref());
  if(!fresh())fail('データが変わりました。もう一度同期してください。');
  if(!auto&&!confirm(up?(remote?'クラウド全体をこの端末の保存済みデータで置き換えますか？':'この端末の財務データを本人用のFirebaseに保存し、自動同期を開始しますか？'):'クラウドの財務データでこの端末を更新し、自動同期を開始しますか？ 未保存の入力は失われます。')){
   show('内容を確認してください','反映はキャンセルされました。');return;
  }
  if(!auto&&(up?remote:local))await safety(up?remote.data:local);
  if(up){
   if(!local||!fresh())fail('送信するデータを再確認してください。');
   const rev=await repo.put(local,remote?.rev??null,fresh);
   if(!authenticated()||JSON.stringify(pref)!==JSON.stringify(getPref()))fail('接続状態が変わりました。再度同期してください。');
   persist(hash,rev);
   if(source!==JSON.stringify(here()))queue();
  }else{
   if(!remote?.data||!fresh()||(auto&&!canRefresh()))fail('入力を保存してから設定で同期してください。');
   const current=await repo.get(remote);
   if(current?.rev!==remote.rev||!fresh()||(auto&&!canRefresh()))fail('更新を検出しました。保存後に再度同期してください。');
   apply(localStorage,remote.data);
   persist(remote.hash,remote.rev);
   location.reload();
  }
 }
 const open=()=>{if(goto('settings'))panel.scrollIntoView({block:'start'})};
 strip.onclick=open;$('openCloud').onclick=open;
 form.onsubmit=e=>{e.preventDefault();run(()=>connect(true))};
 $('cloudRun').onclick=()=>run(()=>sync(true));
 $('cloudPull').onclick=()=>run(()=>commit(pending,'pull',false));
 $('cloudPush').onclick=()=>run(()=>commit(pending,'push',false));
 $('cloudStop').onclick=()=>run(async()=>{
  await sdk.signOut(auth);
  localStorage.removeItem(PREF);connected=false;pending=null;
  show('端末のみ','この端末の同期を停止しました。端末とクラウドのデータは残ります。');
 });
 $('syncCopy').onclick=async()=>{
  try{const d=await safety();if(!d)return notice('選択で置き換えたデータはまだありません');
   validate(d);download('money-plan-before-sync.json','application/json',JSON.stringify({...d.book,planning:d.planning},null,2));
  }catch{notice('控えを取得できませんでした')}
 };
 const tick=()=>{
  if(document.hidden||pending||busy||!localStorage.getItem(PREF))return;
  run(()=>connected?sync(false):connect(false));
 };
 document.addEventListener('input',e=>{if(!panel.contains(e.target)&&e.target.type!=='range'&&e.target.type!=='search')dirty=true});
 window.addEventListener('money-saved',()=>{if(!connected)return;if(pending){pending=null;show('再確認が必要です','端末が更新されました。「今すぐ同期」を押してください。',true)}queue()});
 document.addEventListener('visibilitychange',tick);window.addEventListener('online',tick);
 window.addEventListener('pageshow',e=>{if(e.persisted)tick()});
 window.addEventListener('storage',e=>{
  if(e.key===PREF&&!e.newValue){connected=false;pending=null;show('端末のみ');return}
  if(e.key===MAIN||extras.includes(e.key)){
   if(canRefresh())location.reload();else show('別の画面に更新があります','保存済みの内容を読み直してください。',true);
  }
 });
 setInterval(tick,90000);
 tick();
}
return {decide,encode,validate,read,apply,repository,digest,mount};
})();
if(typeof module!=='undefined')module.exports=MoneyCloud;
else MoneyCloud.mount();

