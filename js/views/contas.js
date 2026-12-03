/* =========================================================
   Contas e cartões — saldos, faturas e contas fixas
   ========================================================= */
Views.accounts = function () {
  const s = Store.state; const today = todayISO();
  const total = Store.totalBalance(today);
  const debt = s.cards.reduce((x, c) => x + Store.cardDebt(c.id), 0);
  const fixedOut = s.recurring.filter(r => r.active && r.type === 'expense').reduce((x, r) => x + r.amount, 0);
  const fixedIn = s.recurring.filter(r => r.active && r.type === 'income').reduce((x, r) => x + r.amount, 0);

  const cards = s.cards.map(c => {
    const curYM = Store.currentInvoiceYM(c);
    // Destaque: a fatura mais antiga ainda em aberto (fechada e não paga); senão, a fatura atual
    let ym = curYM;
    for (let i = -3; i < 0; i++) { const y = addMonths(curYM, i); if (round2(Store.invoiceTotal(c.id, y) - Store.invoicePaid(c.id, y)) > 0) { ym = y; break; } }
    const inv = Store.invoiceTotal(c.id, ym); const paid = Store.invoicePaid(c.id, ym);
    const nextOpen = ym !== curYM ? round2(Store.invoiceTotal(c.id, curYM) - Store.invoicePaid(c.id, curYM)) : 0;
    const used = Store.cardUsed(c.id); const r = c.limit ? used / c.limit : 0;
    const due = dateInMonth(ym, c.dueDay);
    const closed = today > dateInMonth(c.dueDay <= c.closeDay ? addMonths(ym, -1) : ym, c.closeDay);
    const open = round2(inv - paid);
    return `<div>
      <div class="cc"><span class="stripe" style="background:${c.color}"></span>
        <div class="t"><div class="chipset"></div><div style="display:flex"><button class="icon-btn" data-invoice="${c.id}" data-ym="${ym}" aria-label="Ver fatura">${icon('file')}</button><button class="icon-btn" data-edit-card="${c.id}" aria-label="Editar cartão">${icon('edit')}</button></div></div>
        <div><div class="t" style="justify-content:flex-start">Fatura ${closed ? 'fechada' : 'aberta'} · ${due < today ? '<b style="color:#FF8A8D">venceu ' + shortDate(due) + '</b>' : 'vence ' + shortDate(due)}</div><div class="b money">${BRL.format(open)}</div></div>
        <div><div class="t" style="margin-bottom:6px"><span class="n">${esc(c.name)}</span><span>${pct(r)} do limite</span></div><div class="bar"><span class="${r > .9 ? 'neg' : r > .5 ? 'warn' : ''}" style="width:${Math.min(100, r * 100)}%"></span></div></div>
      </div>
      <div class="cc-actions"><button class="btn btn-sm" data-invoice="${c.id}" data-ym="${ym}">Ver fatura</button><button class="btn btn-sm btn-primary" data-pay-invoice="${c.id}" data-ym="${ym}" ${open <= 0 ? 'disabled' : ''}>${open <= 0 ? 'Fatura paga' : 'Pagar fatura'}</button></div>
      ${nextOpen > 0 ? `<div class="cc-foot" style="margin-top:6px">Próxima fatura: <b class="money">${BRL.format(nextOpen)}</b> · vence ${shortDate(dateInMonth(curYM, c.dueDay))}</div>` : ''}
      <div class="cc-foot">Disponível <b class="money">${BRL.format(Math.max(0, c.limit - used))}</b> de <span class="money">${BRL0.format(c.limit)}</span> · fecha dia ${c.closeDay}</div>
    </div>`;
  }).join('');

  return `
  <div class="summary-strip">
    <div><span>Em contas</span><b class="money">${BRL0.format(total)}</b></div>
    <div><span>Dívida cartões</span><b class="neg money">${BRL0.format(debt)}</b></div>
    <div><span>Patrimônio</span><b class="money">${BRL0.format(Store.netWorth(today))}</b></div>
  </div>

  <div class="grid g-2">
    <div class="card">
      <div class="card-head"><div class="card-title">${icon('wallet')}Contas</div><button class="btn btn-sm" data-transfer>${icon('swap')}Transferir</button></div>
      <div class="list">${s.accounts.map(a => { const b = Store.accountBalance(a.id, today); return `<div class="row clickable acc-row" data-edit-acc="${a.id}">
        <div class="cat-ico" style="background:${hexA(a.color, .14)};color:${a.color}">${icon(a.type === 'investment' ? 'trend' : a.type === 'savings' ? 'piggy' : a.type === 'wallet' ? 'coins' : 'wallet')}</div>
        <div class="row-main"><div class="row-title">${esc(a.name)}</div><div class="row-sub">${ACCOUNT_TYPES[a.type]}</div></div>
        <div class="row-right"><div class="row-amount money ${b < 0 ? 'neg' : ''}">${BRL.format(b)}</div></div></div>`; }).join('')}</div>
      <button class="add-tile mt" data-new-acc>${icon('plus')}Nova conta</button>
    </div>
    <div class="card">
      <div class="card-head"><div><div class="card-title">${icon('repeat')}Contas fixas</div><div class="card-sub">Lançadas sozinhas todo mês · você só confirma</div></div><button class="btn btn-sm btn-primary" data-new-rec aria-label="Nova conta fixa">${icon('plus')}</button></div>
      ${s.recurring.length ? `<div class="list">${s.recurring.map(r => { const c = Store.cat(r.categoryId); return `<div class="row clickable" data-edit-rec="${r.id}" style="${r.active ? '' : 'opacity:.5'}">
          ${UI.catIco(c, 'sm')}<div class="row-main"><div class="row-title">${esc(r.desc)}</div><div class="row-sub">dia ${r.day} · ${r.cardId ? esc(Store.card(r.cardId)?.name || '') : esc(Store.acc(r.accountId)?.name || '')}${r.active ? '' : ' · pausada'}</div></div>
          <div class="row-right"><div class="row-amount money ${r.type === 'income' ? 'pos' : ''}">${r.type === 'income' ? '+' : '−'} ${BRL.format(r.amount)}</div></div></div>`; }).join('')}</div>
        <div class="banner ok mt" style="margin-bottom:0">${icon('info')}<div class="txt">Por mês: <b class="money">${BRL.format(fixedOut)}</b> em despesas fixas${fixedIn ? ` e <b class="money">${BRL.format(fixedIn)}</b> em receitas fixas` : ''}${fixedIn ? ` · ${pct(fixedOut / fixedIn)} da renda fixa já comprometida` : ''}.</div></div>`
        : UI.empty('repeat', 'Nenhuma conta fixa', 'Cadastre aluguel, salário e assinaturas para o app lançar sozinho todo mês.')}
    </div>
  </div>

  <h2 class="section-title">Cartões de crédito</h2>
  <div class="grid g-3">${cards}<button class="add-tile tall" data-new-card>${icon('plus')}Novo cartão</button></div>`;
};
