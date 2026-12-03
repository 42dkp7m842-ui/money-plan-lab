function cashMovement(t){
 const d=String(t.detail||'').replace(/\s|　/g,'');
 const category=String(t.category||'');
 if(/現金の引出|現金引出|現金引き出し|ATM出金|ATM引出/.test(d))return '現金引出';
 if(/電子マネーにチャージ|電子マネーチャージ|チャージ/.test(d) && /その他|支払|振替/.test(category))return '電子マネーチャージ';
 if(/カードの引落|カード引落|カード支払/.test(d))return 'カード引落';
 return '';
}
// Single date-based forecast used by all current views; missing date produces no forecast.
function forecast(state){let future=[];try{const a=JSON.parse(localStorage.getItem('money-life-future-v1')||'[]');if(Array.isArray(a))future=a}catch{};return CFO.calculate(state,CFO.day(new Date()),future).rows;}
