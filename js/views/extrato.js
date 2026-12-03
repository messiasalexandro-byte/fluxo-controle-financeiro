/* =========================================================
   Extrato — lista com filtros rápidos ou calendário de vencimentos
   ========================================================= */
Views.txFilters = { q: '', kind: 'all', cat: 'all', acc: 'all', adv: false };
Views.txMode = 'list';
Views.calDay = null;

Views.filterTx = function (ym) {
  const f = this.txFilters;
  let list = Store.txOfMonth(ym);
  const q = f.q.trim().toLowerCase();
  if (q) list = list.filter(t => (t.desc || '').toLowerCase().includes(q) || Store.cat(t.categoryId).name.toLowerCase().includes(q) || String(t.amount).replace('.', ',').includes(q));
  if (f.kind === 'pending') list = list.filter(t => t.paid === false);
  else if (f.kind === 'income') list = list.filter(t => t.type === 'income');
  else if (f.kind === 'expense') list = list.filter(t => t.type === 'expense');
  else if (f.kind === 'card') list = list.filter(t => t.cardId || t.type === 'cardpay');
  else if (f.kind === 'transfer') list = list.filter(t => t.type === 'transfer');
  if (f.cat !== 'all') list = list.filter(t => t.categoryId === f.cat);
  if (f.acc !== 'all') list = list.filter(t => f.acc.startsWith('k:') ? t.cardId === f.acc.slice(2) : (t.accountId === f.acc && !t.cardId) || t.toAccountId === f.acc);
  return list.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
};

Views.transactions = function (ym) {
  const f = this.txFilters;
  const list = this.filterTx(ym);
  const all = Store.txOfMonth(ym);
  const pendingCount = all.filter(t => t.paid === false).length;
  const inc = list.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const exp = list.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const sel = (v, cur) => v === cur ? 'selected' : '';
  const chips = [['all', 'Tudo'], ['pending', 'Pendentes'], ['expense', 'Despesas'], ['income', 'Receitas'], ['card', 'Cartão'], ['transfer', 'Transferências']];
  const advOn = f.cat !== 'all' || f.acc !== 'all';

  const header = `
  <div class="toolbar">
    <div class="search">${icon('search')}<input class="input" id="fq" type="search" placeholder="Buscar" value="${esc(f.q)}" aria-label="Buscar transações"></div>
    <button class="icon-btn bordered ${f.adv || advOn ? 'active' : ''}" id="btnAdv" aria-label="Mais filtros" aria-expanded="${f.adv}" style="border:1px solid var(--line-2);background:${advOn ? 'var(--brand-soft)' : 'var(--surface)'}">${icon('sliders')}</button>
    <div class="segmented" style="flex:0 0 auto">
      <button data-mode="list" class="${this.txMode === 'list' ? 'active' : ''}" aria-label="Lista" style="padding:0 12px">${icon('list', 'width="18" height="18"')}</button>
      <button data-mode="cal" class="${this.txMode === 'cal' ? 'active' : ''}" aria-label="Calendário" style="padding:0 12px">${icon('calDays', 'width="18" height="18"')}</button>
    </div>
  </div>
  <div class="adv-filters ${f.adv ? 'open' : ''}">
    <select class="select" id="fcat" aria-label="Categoria"><option value="all">Todas as categorias</option>${Store.state.categories.map(c => `<option value="${c.id}" ${sel(c.id, f.cat)}>${esc(c.name)}</option>`).join('')}</select>
    <select class="select" id="facc" aria-label="Conta"><option value="all">Todas as contas e cartões</option>${Store.state.accounts.map(a => `<option value="${a.id}" ${sel(a.id, f.acc)}>${esc(a.name)}</option>`).join('')}${Store.state.cards.map(c => `<option value="k:${c.id}" ${sel('k:' + c.id, f.acc)}>Cartão · ${esc(c.name)}</option>`).join('')}</select>
    <button class="btn btn-sm" id="btnCsv">${icon('download')}Exportar CSV</button>
    ${advOn ? `<button class="btn btn-sm btn-ghost" id="btnClear">Limpar filtros</button>` : ''}
  </div>
  <div class="filter-chips" role="tablist">${chips.map(([k, l]) => `<button class="fchip ${f.kind === k ? 'active' : ''}" data-kind="${k}">${l}${k === 'pending' && pendingCount ? ` <span class="count">${pendingCount}</span>` : ''}</button>`).join('')}</div>
  <div class="summary-strip">
    <div><span>Receitas</span><b class="pos money">${BRL.format(inc)}</b></div>
    <div><span>Despesas</span><b class="neg money">${BRL.format(exp)}</b></div>
    <div><span>Resultado</span><b class="money ${inc - exp >= 0 ? 'pos' : 'neg'}">${BRL.format(inc - exp)}</b></div>  </div>`;

  if (this.txMode === 'cal') return header + this.calendar(ym, list);

  const today = todayISO();
  const past = list.filter(t => t.date <= today), future = list.filter(t => t.date > today).sort((a, b) => a.date.localeCompare(b.date));
  const groupBy = arr => { const g = {}; arr.forEach(t => (g[t.date] = g[t.date] || []).push(t)); return Object.entries(g); };
  const swipe = r => `<div class="swipe-wrap"><div class="swipe-bg"><span class="l">${icon('check')}Pagar</span><span class="r">Excluir${icon('trash')}</span></div>${r}</div>`;
  return header + `<div class="card" style="padding-top:4px">
    ${list.length ? `<div class="swipe-hint" style="padding:8px 0 0">Deslize: para a direita paga, para a esquerda exclui</div>` + [...groupBy(past), ...(future.length ? [['__prox', null]] : []), ...groupBy(future)].map(([d, ts]) => {
      if (d === '__prox') return `<div class="day-head" style="margin-top:16px;color:var(--amber);border-color:var(--amber-fill)"><span>Próximos lançamentos</span><span>${plural(future.length, 'item', 'itens')}</span></div>`;
      const net = ts.reduce((s, t) => s + (t.type === 'income' ? t.amount : t.type === 'expense' ? -t.amount : 0), 0);
      return `<div class="day-group"><div class="day-head"><span>${dayLabel(d)}</span><span class="money">${net ? signedBRL(net) : ''}</span></div><div class="swipe-list">${ts.map(t => swipe(UI.txRow(t))).join('')}</div></div>`;
    }).join('')
      : UI.empty('search', 'Nada encontrado', 'Nenhum lançamento corresponde aos filtros neste mês.', `<button class="btn btn-primary btn-sm" data-new-tx>${icon('plus')}Lançar</button>`)}
  </div>`;
};

/* Calendário do mês: resultado do dia e marcadores de pendência */
Views.calendar = function (ym, list) {
  const today = todayISO();
  const first = parseISO(ym + '-01').getDay();
  const dim = daysInMonth(ym);
  const byDay = {};
  list.forEach(t => (byDay[+t.date.slice(8, 10)] = byDay[+t.date.slice(8, 10)] || []).push(t));
  if (!this.calDay || ymOf(this.calDay) !== ym) this.calDay = ym === currentYM() ? today : `${ym}-01`;
  let cells = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map(w => `<div class="cal-wd">${w}</div>`).join('');
  for (let i = 0; i < first; i++) cells += `<div class="cal-day out"></div>`;
  for (let d = 1; d <= dim; d++) {
    const iso = `${ym}-${pad(d)}`; const ts = byDay[d] || [];
    const net = ts.reduce((s, t) => s + (t.type === 'income' ? t.amount : t.type === 'expense' ? -t.amount : 0), 0);
    const pend = ts.filter(t => t.paid === false);
    const late = pend.some(t => t.date < today && t.type === 'expense');
    const dots = (pend.length ? `<i style="background:${late ? 'var(--red)' : 'var(--amber-fill)'}"></i>` : '') + (ts.some(t => t.type === 'income') ? `<i style="background:var(--brand)"></i>` : '');
    cells += `<button class="cal-day ${iso === today ? 'today' : ''} ${iso === this.calDay ? 'sel' : ''}" data-day="${iso}" aria-label="${d} de ${MONTHS[+ym.slice(5) - 1]}">
      <span class="d">${d}</span>${net ? `<span class="v ${net > 0 ? 'pos' : 'neg'}">${net > 0 ? '+' : '−'}${compactShort(Math.abs(net))}</span>` : ''}<span class="dots">${dots}</span></button>`;
  }
  const dayList = list.filter(t => t.date === this.calDay);
  return `<div class="card"><div class="cal">${cells}</div>
    <div class="chart-legend-inline" style="margin-top:12px"><span><i class="dot" style="background:var(--amber-fill)"></i>pendente</span><span><i class="dot" style="background:var(--red)"></i>atrasada</span><span><i class="dot" style="background:var(--brand)"></i>receita</span></div></div>
    <div class="card mt"><div class="card-head"><div class="card-title" style="text-transform:capitalize">${dayLabel(this.calDay)}</div><button class="btn btn-sm btn-soft" data-new-tx data-date="${this.calDay}">${icon('plus')}Lançar</button></div>
    ${dayList.length ? `<div class="list">${dayList.map(t => UI.txRow(t)).join('')}</div>` : `<div class="card-sub">Nenhum lançamento neste dia.</div>`}</div>`;
};

function compactShort(v) { return v >= 1000 ? (v / 1000).toFixed(v >= 10000 ? 0 : 1).replace('.', ',') + 'k' : Math.round(v); }
