'use strict';

function balancePosition(data, today) {
  const s = data.settings;
  const bs = s.balanceSheet || {};
  const money = value => Math.round(Number(value) || 0);
  const accounts = data.accounts || [];
  const useAccounts = bs.cashSource === 'accounts' && accounts.length > 0;
  const cash = useAccounts ? accounts.reduce((sum, a) => sum + money(a.balance), 0) : money(s.cash);
  const savings = bs.savingSource === 'separate' ? money(s.savingsBalance) : 0;
  const upcoming = data.cards.filter(c => c.due >= today).sort((a,b) => a.due.localeCompare(b.due));
  const nextDate = upcoming[0]?.due;
  const nextAmount = upcoming.filter(c => c.due === nextDate).reduce((sum,c) => sum + money(c.amount), 0);
  const estimate = bs.cardOutstanding == null || bs.cardOutstanding === '';
  const card = estimate ? upcoming.reduce((sum,c) => sum + money(c.amount), 0) : money(bs.cardOutstanding);
  // Show overdrafts as liabilities while keeping the dashboard cash figure net.
  const overdraft = useAccounts ? accounts.reduce((sum,a) => sum + Math.max(0,-money(a.balance)),0) : Math.max(0,-cash);
  const assets = cash + overdraft + savings + money(bs.otherAssets);
  const liabilities = overdraft + card + money(s.debt) + money(bs.studentPrincipal) + money(bs.otherDebts);
  return {bs, overdraft, cash, savings, card, useAccounts, estimate, assets, liabilities, net:assets-liabilities, nextDate, nextAmount};
}

function renderBalanceChart(p) {
  const scale = Math.max(p.assets, p.liabilities);
  const asset = ['資産',p.assets,'asset'], debt = ['負債',p.liabilities,'liability'];
  const equity = ['純資産',p.net,'equity'], deficit = ['債務超過額',-p.net,'deficit'];
  const bar = (title, parts) => {
    const segments = parts.map(([,value,color]) =>
      '<span class="bs-part bs-'+color+'" style="width:'+(100*value/scale)+'%"></span>').join('');
    const legend = parts.map(([label,value,color]) =>
      '<span class="bs-key bs-'+color+'">'+label+' <strong>'+yen(value)+'</strong></span>').join('');
    return '<h3>'+title+'</h3><div class="bs-track" aria-hidden="true">'+segments+'</div><div class="bs-caption">'+legend+'</div>';
  };
  if (!scale) return '<p class="note">資産・負債ともに0円です。下の「残高を更新」で金額を登録すると図に反映されます。</p>';
  return p.net >= 0 ? bar('保有している資産',[asset])+bar('負債と純資産',[debt,equity])
    : bar('資産と負債の差額',[asset,deficit])+bar('負債の総額',[debt]);
}

function renderPosition() {
  const now = new Date();
  const today = ymd(now.getFullYear(), now.getMonth()+1, now.getDate());
  const p = balancePosition(state, today);
  const s = state.settings, bs = p.bs;
  const source = p.useAccounts ? '登録口座の残高合計' : '設定の手元資金';
  const figures = [
    ['現在の手元資金', yenSigned(p.cash), source],
    ['次のカード引落', p.nextDate ? yen(p.nextAmount) : '予定なし', p.nextDate || '登録請求なし'],
    ['引落後の手元資金', yenSigned(p.cash-p.nextAmount), '次のカード引落だけを控除'],
    ['純資産', yenSigned(p.net), '登録資産 − 登録負債']
  ];
  $('#metrics').innerHTML = figures.map(([label,value,note]) =>
    '<article class="metric"><div class="name">'+label+'</div><div class="number">'+value+'</div><small>'+esc(note)+'</small></article>').join('');
  const goals = (state.goals || []).filter(g => g.type === 'savings' && Number(g.targetAmount)>0);
  $('#savingProgress').innerHTML = goals.length ? goals.map(g => {
    const actual = number(g.currentAmount ?? s.savingsBalance), target = number(g.targetAmount);
    const pct = 100*actual/target;
    return '<h3>'+esc(g.title || '貯金目標')+'</h3><div class="ledger"><span>'+yen(actual)+' / '+yen(target)+'</span><strong>'+pct.toFixed(1)+'%</strong></div>'+
      '<progress class="savings-meter" aria-label="貯金目標の達成率" max="100" value="'+Math.min(100,pct)+'"></progress>'+
      '<p class="hint">残り '+yen(Math.max(0,target-actual))+' · '+esc(g.deadline || '期限未設定')+' · '+(g.currentAmount == null ? '設定の貯金残高' : '計画に登録した現在額')+'</p>';
  }).join('') : '<strong>貯金残高 '+yen(s.savingsBalance)+'</strong><p class="note">毎月の積立目標 '+yen(s.saving)+'。下の「貯金目標を追加」で到達目標額を登録すると、達成率と残額が表示されます。</p>';
  $('#bsBasis').textContent = '登録残高から集計。カードの推定基準日 '+today+'。' + (bs.reviewedOn ? ' この画面での最終保存日 '+bs.reviewedOn+'。' : '');
  $('#bsChart').innerHTML = renderBalanceChart(p);
  $('#bsCash').value = s.cash ?? 0;
  $('#bsSavings').value = s.savingsBalance ?? 0;
  $('#bsLoan').value = s.debt ?? 0;
  $('#bsAccountInputs').innerHTML = (state.accounts || []).map((a,i) =>
    '<label class="field">'+esc(a.name)+'（口座メモ・円）<input type="number" step="1" required data-bs-account="'+i+'" value="'+Math.round(Number(a.balance)||0)+'"></label>').join('');
  $('#bsNet').textContent = yenSigned(p.net);
  const row = (label, value, total=false) => '<div class="ledger'+(total?' total':'')+'"><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>';
  $('#bsAssets').innerHTML = row('現預金（'+source+'）', yenSigned(p.cash+p.overdraft))+
    (p.useAccounts ? (state.accounts || []).map(a=>row('　'+a.name,yen(Math.max(0,a.balance)))).join('') : '')+
    row('貯金残高',bs.savingSource==='separate'?yen(p.savings):'現預金に含む')+row('その他の資産',yen(bs.otherAssets))+row('資産合計',yenSigned(p.assets),true);
  $('#bsDebts').innerHTML = row('借入残高',yen(s.debt))+(p.overdraft ? row('現預金のマイナス残高',yen(p.overdraft)) : '')+row('カード未払（'+(p.estimate?'推定':'入力値')+'）',yen(p.card))+
    row('奨学金残元本',bs.studentPrincipal == null?'未登録':yen(bs.studentPrincipal))+row('その他の負債',yen(bs.otherDebts))+row('負債合計',yen(p.liabilities),true);
  $('#cashSource').value = bs.cashSource || 'cash';
  $('#savingSource').value = bs.savingSource || 'included';
  for (const key of ['otherAssets','studentPrincipal','cardOutstanding','otherDebts']) $('#'+key).value = bs[key] ?? '';
}

document.addEventListener('DOMContentLoaded', () => {
  $('#savingGoalForm').addEventListener('submit', event => {
    event.preventDefault();
    const title = $('#savingGoalName').value.trim(), targetAmount = number($('#savingGoalTarget').value);
    if (!title || !targetAmount) return notice('目標名と目標額を入力してください');
    state.goals.push({type:'savings', title, targetAmount, deadline:$('#savingGoalDate').value});
    event.target.reset(); event.target.closest('details').open = false;
    save(); renderAll(); notice('貯金目標を追加しました');
  });
  $('#bsForm').addEventListener('submit', event => {
    event.preventDefault();
    if ($('#cashSource').value === 'accounts' && !state.accounts?.length) return notice('設定で口座残高を先に登録してください');
    const bs = {cashSource:$('#cashSource').value,savingSource:$('#savingSource').value};
    for (const key of ['otherAssets','studentPrincipal','cardOutstanding','otherDebts']) {
      const input = $('#'+key);
      if (input.value !== '') bs[key] = number(input.value);
    }
    const now = new Date();
    bs.reviewedOn = ymd(now.getFullYear(),now.getMonth()+1,now.getDate());
    state.settings.cash = Math.round(Number($('#bsCash').value));
    state.settings.savingsBalance = number($('#bsSavings').value);
    state.settings.debt = number($('#bsLoan').value);
    $$('[data-bs-account]').forEach(input => {
      state.accounts[Number(input.dataset.bsAccount)].balance = Math.round(Number(input.value));
    });
    state.settings.balanceSheet = bs;
    save(); renderAll(); notice('貸借対照表を更新しました');
  });
});

