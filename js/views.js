/* =========================================================
   Telas
   ========================================================= */
const UI = {
  catIco(c, size) { return `<div class="cat-ico" style="background:${hexA(c.color, .15)};${size ? `width:${size}px;height:${size}px;font-size:${size * .48}px` : ''}">${c.icon}</div>`; },
  empty(ic, title, text, btn) {
    return `<div class="empty">${icon(ic)}<h4>${title}</h4><p>${text}</p>${btn || ''}</div>`;
  },
  txRow(t, opts = {}) {
    const today = todayISO();
    let c, title = t.desc, sub = [];
    if (t.type === 'transfer') {
      c = { icon: '🔁', color: '#3b82f6' };
      sub.push(`${esc(Store.acc(t.accountId)?.name || '?')} → ${esc(Store.acc(t.toAccountId)?.name || '?')}`);
    } else if (t.type === 'cardpay') {
      c = { icon: '💳', color: '#8b5cf6' };
      sub.push(`Pagamento de fatura · ${esc(Store.acc(t.accountId)?.name || '')}`);
    } else {
      c = Store.cat(t.categoryId);
      sub.push(esc(c.name));
      if (t.cardId) sub.push(`💳 ${esc(Store.card(t.cardId)?.name || 'Cartão')}`);
      else if (Store.acc(t.accountId)) sub.push(esc(Store.acc(t.accountId).name));
    }
    if (opts.showDate) sub.unshift(shortDate(t.date));
    const tags = [];
    if (t.recurringId) tags.push(`<span class="tag" title="Recorrente">↻ fixa</span>`);
    if (t.installment) tags.push(`<span class="tag">${t.installment.n}/${t.installment.total}</span>`);
    if (t.paid === false) tags.push(t.date < today ? `<span class="tag late">atrasada</span>` : `<span class="tag pending">pendente</span>`);
    const sign = t.type === 'income' ? '+' : t.type === 'expense' ? '−' : '';
    const cls = t.type === 'income' ? 'pos' : t.type === 'expense' ? '' : 'muted';
    return `<div class="row clickable" data-edit="${t.id}">
      ${UI.catIco(c)}
      <div class="row-main"><div class="row-title">${esc(title)}</div><div class="row-sub">${sub.join(' · ')} ${tags.join(' ')}</div></div>
      <div class="row-right">
        <div class="row-amount num ${cls}">${sign} ${money(t.amount)}</div>
        ${t.paid === false ? `<button class="link" data-pay="${t.id}" style="font-size:12px">${t.type === 'income' ? 'Receber' : 'Marcar paga'}</button>` : ''}
      </div>
    </div>`;
  },
  kpi({ label, value, ic, color, foot, spark, hero, fmt = 'brl' }) {
    return `<div class="card kpi hover ${hero ? 'hero' : ''}">
      <div class="kpi-top"><span class="kpi-label">${label}</span><div class="kpi-icon" style="${hero ? '' : `background:${hexA(color, .14)};color:${color}`}">${icon(ic)}</div></div>
      <div class="kpi-value num money" data-count="${value}" data-fmt="${fmt}">${fmt === 'pct' ? pct(value, 1) : BRL.format(value)}</div>
      <div class="kpi-foot">${foot || ''}</div>
      ${spark || ''}
    </div>`;
  },
  delta(cur, prev, invert = false) {
    if (!prev) return `<span class="chip neutral">sem histórico</span>`;
    const d = cur / prev - 1; const good = invert ? d <= 0 : d >= 0;
    return `<span class="chip ${good ? 'pos' : 'neg'}">${icon(d >= 0 ? 'up' : 'down')}${pct(Math.abs(d))}</span><span>vs mês anterior</span>`;
  },
};

const Views = {
  /* ================= VISÃO GERAL ================= */
  dashboard(ym) {
    const m = Analytics.month(ym);
    const prev = Analytics.month(addMonths(ym, -1));
    const hist = Analytics.history(ym, 6);
    const isCur = ym === currentYM();
    const until = isCur ? todayISO() : dateInMonth(ym, 31);
    const balance = Store.totalBalance(until);
    const nwHist = hist.map(h => Store.totalBalance(dateInMonth(h.ym, 31)));
    const health = Analytics.health(ym);
    const proj = Analytics.projection(ym);

    const cats = Object.entries(m.byCat).sort((a, b) => b[1] - a[1]);
    const top = cats.slice(0, 6).map(([k, v]) => ({ label: Store.cat(k).name, value: v, color: Store.cat(k).color, icon: Store.cat(k).icon }));
    if (cats.length > 6) top.push({ label: 'Outras', value: cats.slice(6).reduce((s, [, v]) => s + v, 0), color: '#64748b', icon: '•' });

    const pending = Store.pending().filter(t => t.date <= dateInMonth(addMonths(ym, 1), 10)).slice(0, 6);
    const budgets = Analytics.budgetStatus(ym).slice(0, 5);
    const recent = [...Store.state.transactions].filter(t => t.date <= todayISO()).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 7);
    const insights = Analytics.insights(ym).slice(0, 4);

    return `
    <div class="grid g-4 stagger">
      ${UI.kpi({ label: isCur ? 'Saldo atual' : 'Saldo ao fim do mês', value: balance, ic: 'wallet', hero: true, foot: `${Store.state.accounts.length} conta(s) · patrimônio líquido <b class="money">${BRL0.format(Store.netWorth(until))}</b>`, spark: Charts.spark(nwHist, '#ffffff') })}
      ${UI.kpi({ label: 'Receitas do mês', value: m.income, ic: 'up', color: '#10b981', foot: UI.delta(m.income, prev.income), spark: Charts.spark(hist.map(h => h.income), '#10b981') })}
      ${UI.kpi({ label: 'Despesas do mês', value: m.expense, ic: 'down', color: '#f43f5e', foot: UI.delta(m.expense, prev.expense, true), spark: Charts.spark(hist.map(h => h.expense), '#f43f5e') })}
      ${UI.kpi({ label: 'Taxa de poupança', value: m.savingsRate, fmt: 'pct', ic: 'piggy', color: '#7c5cff', foot: `<span class="chip ${m.net >= 0 ? 'pos' : 'neg'}">${m.net >= 0 ? 'Sobra' : 'Déficit'}</span><span class="money">${BRL.format(m.net)}</span>`, spark: Charts.spark(hist.map(h => h.savingsRate * 100), '#7c5cff') })}
    </div>

    <div class="grid g-main mt stagger">
      <div class="card">
        <div class="card-head">
          <div><div class="card-title">${icon('chart')}Fluxo de caixa</div><div class="card-sub">Receitas x despesas nos últimos 6 meses</div></div>
          <div class="chart-legend-inline"><span><i class="dot" style="background:#10b981"></i>Receitas</span><span><i class="dot" style="background:#f43f5e"></i>Despesas</span></div>
        </div>
        ${Charts.bars({ labels: hist.map(h => ymLabel(h.ym, true)), highlight: 5, series: [{ name: 'Receitas', color: '#10b981', values: hist.map(h => h.income) }, { name: 'Despesas', color: '#f43f5e', values: hist.map(h => h.expense) }] })}
        ${isCur ? `<div class="grid g-3" style="margin-top:14px;gap:10px">
          <div class="calc-result" style="padding:12px 14px"><div class="card-sub">Projeção de despesas</div><b class="num money">${BRL0.format(proj.projExpense)}</b></div>
          <div class="calc-result" style="padding:12px 14px"><div class="card-sub">Resultado projetado</div><b class="num money ${proj.projNet >= 0 ? 'pos' : 'neg'}">${BRL0.format(proj.projNet)}</b></div>
          <div class="calc-result" style="padding:12px 14px"><div class="card-sub">Pode gastar por dia</div><b class="num money">${BRL0.format(proj.dailyAllowance)}</b></div>
        </div>` : ''}
      </div>
      <div class="card">
        <div class="card-head"><div><div class="card-title">${icon('shield')}Saúde financeira</div><div class="card-sub">Diagnóstico com base nos seus dados</div></div><span class="chip ${health.total >= 70 ? 'pos' : health.total >= 50 ? 'warn' : 'neg'}">${health.label}</span></div>
        <div class="score">
          <div class="score-ring">${Charts.ring(health.total)}<div class="val"><div><b data-count="${health.total}" data-fmt="int">${health.total}</b><span>de 100</span></div></div></div>
          <div class="score-items">${health.parts.map(p => `<div class="score-item"><div class="top"><span>${p.key}</span><span class="dim">${p.hint}</span></div>
            <div class="progress ${p.score / p.max >= .75 ? 'pos' : p.score / p.max >= .45 ? 'warn' : 'neg'}"><span style="width:${(p.score / p.max) * 100}%"></span></div></div>`).join('')}</div>
        </div>
      </div>
    </div>

    <div class="grid g-2 mt stagger">
      <div class="card">
        <div class="card-head"><div><div class="card-title">${icon('pie')}Para onde foi o dinheiro</div><div class="card-sub">Despesas por categoria em ${ymLabel(ym)}</div></div><button class="link" data-go="relatorios">Detalhes</button></div>
        ${top.length ? `<div class="donut-wrap">${Charts.donut({ items: top, center: compactBRL(m.expense), centerSub: 'total gasto' })}
          <div class="legend">${top.map(t => `<div class="legend-item"><i class="dot" style="background:${t.color}"></i><span class="name">${t.icon} ${esc(t.label)}</span><span class="val num money">${BRL0.format(t.value)}</span><span class="pct">${pct(t.value / m.expense)}</span></div>`).join('')}</div></div>`
        : UI.empty('pie', 'Sem despesas neste mês', 'Registre um gasto para ver a distribuição.')}
      </div>
      <div class="card">
        <div class="card-head"><div><div class="card-title">${icon('sparkles')}Análise da sua consultora</div><div class="card-sub">Insights automáticos sobre seus hábitos</div></div><button class="link" data-go="relatorios">Ver relatórios</button></div>
        ${insights.map(i => `<div class="insight ${i.type}"><div class="insight-ico">${icon(i.icon)}</div><div><div class="insight-title">${esc(i.title)}</div><div class="insight-text">${esc(i.text)}</div></div></div>`).join('')}
      </div>
    </div>

    <div class="grid g-3 mt stagger">
      <div class="card">
        <div class="card-head"><div class="card-title">${icon('layers')}Orçamentos</div><button class="link" data-go="orcamentos">Gerenciar</button></div>
        ${budgets.length ? budgets.map(b => `<div class="budget-row" style="padding:10px 0">
            <div class="budget-top" style="margin-bottom:7px"><span style="font-size:17px">${b.cat.icon}</span><span class="budget-name">${esc(b.cat.name)}</span><span class="budget-vals num"><b class="money">${BRL0.format(b.spent)}</b> <span class="dim">/ ${BRL0.format(b.limit)}</span></span></div>
            <div class="progress ${b.ratio > 1 ? 'neg' : b.ratio > .85 ? 'warn' : 'pos'}"><span style="width:${Math.min(100, b.ratio * 100)}%"></span></div></div>`).join('')
        : UI.empty('layers', 'Nenhum orçamento', 'Defina limites por categoria para controlar seus gastos.', `<button class="btn btn-sm" data-go="orcamentos">Criar orçamento</button>`)}
      </div>
      <div class="card">
        <div class="card-head"><div class="card-title">${icon('bell')}Contas a pagar e receber</div><button class="link" data-go="transacoes" data-filter="pending">Ver todas</button></div>
        ${pending.length ? `<div class="list">${pending.map(t => UI.txRow(t, { showDate: true })).join('')}</div>` : UI.empty('check', 'Tudo em dia!', 'Nenhuma conta pendente para os próximos dias.')}
        ${Store.state.cards.map(c => { const ym2 = Store.currentInvoiceYM(c); const open = Store.invoiceTotal(c.id, ym2) - Store.invoicePaid(c.id, ym2); return open > 0 ? `<div class="row clickable" data-invoice="${c.id}" data-ym="${ym2}"><div class="cat-ico" style="background:${hexA(c.color === '#0f172a' ? '#64748b' : c.color, .18)}">💳</div><div class="row-main"><div class="row-title">Fatura ${esc(c.name)}</div><div class="row-sub">vence ${shortDate(dateInMonth(ym2, c.dueDay))}</div></div><div class="row-amount num money">${BRL.format(open)}</div></div>` : ''; }).join('')}
      </div>
      <div class="card">
        <div class="card-head"><div class="card-title">${icon('target')}Metas</div><button class="link" data-go="metas">Ver metas</button></div>
        ${Store.state.goals.length ? Store.state.goals.slice(0, 4).map(g => { const r = Math.min(1, g.saved / g.target); return `<div style="padding:9px 0">
          <div style="display:flex;justify-content:space-between;margin-bottom:6px;gap:8px"><span style="font-weight:600">${g.icon} ${esc(g.name)}</span><span class="dim num">${pct(r)}</span></div>
          <div class="progress"><span style="width:${r * 100}%;background:${g.color}"></span></div>
          <div class="budget-foot"><span class="money">${BRL0.format(g.saved)}</span><span class="money">${BRL0.format(g.target)}</span></div></div>`; }).join('')
        : UI.empty('target', 'Nenhuma meta', 'Sonhos com prazo e valor viram planos.', `<button class="btn btn-sm" data-new-goal>Criar meta</button>`)}
      </div>
    </div>

    <div class="card mt">
      <div class="card-head"><div class="card-title">${icon('list')}Últimas movimentações</div><button class="link" data-go="transacoes">Ver extrato</button></div>
      ${recent.length ? `<div class="list">${recent.map(t => UI.txRow(t, { showDate: true })).join('')}</div>` : UI.empty('list', 'Nenhuma movimentação', 'Comece adicionando sua primeira receita ou despesa.', `<button class="btn btn-primary btn-sm" data-new-tx>${icon('plus')}Nova transação</button>`)}
    </div>`;
  },

  /* ================= TRANSAÇÕES ================= */
  txFilters: { q: '', type: 'all', cat: 'all', acc: 'all', status: 'all' },
  transactions(ym) {
    const f = this.txFilters;
    let list = Store.txOfMonth(ym);
    const q = f.q.trim().toLowerCase();
    if (q) list = list.filter(t => (t.desc || '').toLowerCase().includes(q) || Store.cat(t.categoryId).name.toLowerCase().includes(q) || String(t.amount).includes(q));
    if (f.type !== 'all') list = list.filter(t => t.type === f.type);
    if (f.cat !== 'all') list = list.filter(t => t.categoryId === f.cat);
    if (f.acc !== 'all') list = list.filter(t => f.acc.startsWith('k:') ? t.cardId === f.acc.slice(2) : (t.accountId === f.acc && !t.cardId) || t.toAccountId === f.acc);
    if (f.status === 'pending') list = list.filter(t => t.paid === false);
    if (f.status === 'paid') list = list.filter(t => t.paid !== false);
    list.sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

    const inc = list.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
    const exp = list.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
    const groups = {};
    list.forEach(t => (groups[t.date] = groups[t.date] || []).push(t));

    const sel = (v, cur) => v === cur ? 'selected' : '';
    return `
    <div class="toolbar">
      <div class="search">${icon('search')}<input class="input" id="fq" placeholder="Buscar por descrição, categoria ou valor…  ( / )" value="${esc(f.q)}"></div>
      <select class="select" id="ftype"><option value="all">Todos os tipos</option><option value="expense" ${sel('expense', f.type)}>Despesas</option><option value="income" ${sel('income', f.type)}>Receitas</option><option value="transfer" ${sel('transfer', f.type)}>Transferências</option><option value="cardpay" ${sel('cardpay', f.type)}>Pagto. de fatura</option></select>
      <select class="select" id="fcat"><option value="all">Todas as categorias</option>${Store.state.categories.map(c => `<option value="${c.id}" ${sel(c.id, f.cat)}>${c.icon} ${esc(c.name)}</option>`).join('')}</select>
      <select class="select" id="facc"><option value="all">Todas as contas</option>${Store.state.accounts.map(a => `<option value="${a.id}" ${sel(a.id, f.acc)}>${esc(a.name)}</option>`).join('')}${Store.state.cards.map(c => `<option value="k:${c.id}" ${sel('k:' + c.id, f.acc)}>💳 ${esc(c.name)}</option>`).join('')}</select>
      <select class="select" id="fstatus"><option value="all">Qualquer status</option><option value="pending" ${sel('pending', f.status)}>Pendentes</option><option value="paid" ${sel('paid', f.status)}>Efetivadas</option></select>
      <button class="btn" id="btnCsv" title="Exportar CSV do mês">${icon('download')}<span class="hide-mobile">CSV</span></button>
    </div>
    <div class="summary-strip stagger">
      <div><span>Lançamentos</span><b class="num">${list.length}</b></div>
      <div><span>Receitas</span><b class="num pos money">${BRL.format(inc)}</b></div>
      <div><span>Despesas</span><b class="num neg money">${BRL.format(exp)}</b></div>
      <div><span>Resultado</span><b class="num money ${inc - exp >= 0 ? 'pos' : 'neg'}">${BRL.format(inc - exp)}</b></div>
    </div>
    <div class="card">
      ${list.length ? Object.entries(groups).map(([d, ts]) => {
        const net = ts.reduce((s, t) => s + (t.type === 'income' ? t.amount : t.type === 'expense' ? -t.amount : 0), 0);
        return `<div class="day-group"><div class="day-head"><span>${dayLabel(d)}</span><span class="num money">${net ? BRL.format(net) : ''}</span></div><div class="list">${ts.map(t => UI.txRow(t)).join('')}</div></div>`;
      }).join('') : UI.empty('search', 'Nada encontrado', 'Nenhuma transação corresponde aos filtros neste mês.', `<button class="btn btn-primary btn-sm" data-new-tx>${icon('plus')}Adicionar transação</button>`)}
    </div>`;
  },

  /* ================= CONTAS & CARTÕES ================= */
  accounts() {
    const s = Store.state; const today = todayISO();
    const grad = c => `linear-gradient(135deg, ${c}, ${hexA(c, .65)})`;
    const total = Store.totalBalance(today);
    return `
    <div class="summary-strip stagger">
      <div><span>Saldo em contas</span><b class="num money">${BRL.format(total)}</b></div>
      <div><span>Liquidez imediata</span><b class="num money">${BRL.format(Store.liquidBalance(today))}</b></div>
      <div><span>Dívida em cartões</span><b class="num neg money">${BRL.format(s.cards.reduce((x, c) => x + Store.cardDebt(c.id), 0))}</b></div>
      <div><span>Patrimônio líquido</span><b class="num money">${BRL.format(Store.netWorth(today))}</b></div>
    </div>

    <div class="card-head"><div class="card-title" style="font-size:17px">${icon('wallet')}Contas</div><button class="btn btn-sm" data-transfer>${icon('swap')}Transferir</button></div>
    <div class="grid g-4 stagger">
      ${s.accounts.map(a => { const b = Store.accountBalance(a.id, today); return `<div class="acc-card" style="background:${grad(a.color)}">
        <div class="t"><span>${ACCOUNT_TYPES[a.type]}</span><div class="acts"><button data-edit-acc="${a.id}" title="Editar">${icon('edit')}</button></div></div>
        <div><div class="n">${esc(a.name)}</div><div class="b num money">${BRL.format(b)}</div></div>
      </div>`; }).join('')}
      <button class="acc-add" data-new-acc><div>${icon('plus')}Nova conta</div></button>
    </div>

    <div class="card-head mt" style="margin-top:28px"><div class="card-title" style="font-size:17px">${icon('card')}Cartões de crédito</div></div>
    <div class="grid g-3 stagger">
      ${s.cards.map(c => {
        const ym = Store.currentInvoiceYM(c); const inv = Store.invoiceTotal(c.id, ym); const paid = Store.invoicePaid(c.id, ym);
        const used = Store.cardUsed(c.id); const r = c.limit ? used / c.limit : 0;
        const due = dateInMonth(ym, c.dueDay); const closed = today > dateInMonth(c.dueDay <= c.closeDay ? addMonths(ym, -1) : ym, c.closeDay);
        return `<div>
        <div class="acc-card" style="background:${c.color === '#0f172a' ? 'linear-gradient(135deg,#1e293b,#020617)' : grad(c.color)}">
          <div class="t"><div class="chipset"></div><div class="acts"><button data-invoice="${c.id}" data-ym="${ym}" title="Ver fatura">${icon('file')}</button><button data-edit-card="${c.id}" title="Editar">${icon('edit')}</button></div></div>
          <div><div class="t" style="margin-bottom:2px"><span>Fatura ${closed ? 'fechada' : 'aberta'} · vence ${shortDate(due)}</span></div><div class="b num money">${BRL.format(inv - paid)}</div></div>
          <div><div class="t" style="margin-bottom:6px"><span class="n" style="font-size:14px">${esc(c.name)}</span><span>Limite ${pct(r)} usado</span></div><div class="progress"><span style="width:${Math.min(100, r * 100)}%"></span></div></div>
        </div>
        <div style="display:flex;gap:8px;margin-top:10px">
          <button class="btn btn-sm" style="flex:1" data-invoice="${c.id}" data-ym="${ym}">Ver fatura</button>
          <button class="btn btn-sm btn-primary" style="flex:1" data-pay-invoice="${c.id}" data-ym="${ym}" ${inv - paid <= 0 ? 'disabled style="flex:1;opacity:.5"' : ''}>Pagar fatura</button>
        </div>
        <div class="dim" style="font-size:12px;margin-top:8px;text-align:center">Disponível <b class="money">${BRL.format(Math.max(0, c.limit - used))}</b> de ${BRL0.format(c.limit)} · fecha dia ${c.closeDay}</div>
      </div>`; }).join('')}
      <button class="acc-add" data-new-card><div>${icon('plus')}Novo cartão</div></button>
    </div>

    <div class="card mt" style="margin-top:28px">
      <div class="card-head"><div><div class="card-title">${icon('repeat')}Receitas e despesas fixas</div><div class="card-sub">Lançadas automaticamente todo mês — você só confirma o pagamento</div></div><button class="btn btn-sm" data-new-rec>${icon('plus')}Nova fixa</button></div>
      ${s.recurring.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Descrição</th><th>Categoria</th><th>Dia</th><th>Origem</th><th class="r">Valor</th><th></th></tr></thead><tbody>
        ${s.recurring.map(r => { const c = Store.cat(r.categoryId); return `<tr style="${r.active ? '' : 'opacity:.5'}">
          <td><b>${esc(r.desc)}</b></td><td>${c.icon} ${esc(c.name)}</td><td>dia ${r.day}</td>
          <td class="muted">${r.cardId ? '💳 ' + esc(Store.card(r.cardId)?.name || '') : esc(Store.acc(r.accountId)?.name || '')}</td>
          <td class="r num money ${r.type === 'income' ? 'pos' : ''}">${r.type === 'income' ? '+' : '−'} ${BRL.format(r.amount)}</td>
          <td class="r" style="white-space:nowrap"><button class="icon-btn sm" data-edit-rec="${r.id}" style="display:inline-grid">${icon('edit')}</button></td></tr>`; }).join('')}
        </tbody></table></div>
        <div class="dim" style="margin-top:12px;font-size:12.5px">Comprometimento fixo mensal: <b class="money">${BRL.format(s.recurring.filter(r => r.active && r.type === 'expense').reduce((x, r) => x + r.amount, 0))}</b> em despesas · <b class="money">${BRL.format(s.recurring.filter(r => r.active && r.type === 'income').reduce((x, r) => x + r.amount, 0))}</b> em receitas</div>`
      : UI.empty('repeat', 'Nenhuma conta fixa', 'Cadastre aluguel, salário, assinaturas e deixe o app lançar sozinho todo mês.')}
    </div>`;
  },

  /* ================= ORÇAMENTOS ================= */
  budgets(ym) {
    const st = Analytics.budgetStatus(ym);
    const total = st.reduce((s, b) => s + b.limit, 0), spent = st.reduce((s, b) => s + b.spent, 0);
    const m = Analytics.month(ym);
    const isCur = ym === currentYM();
    const dayRatio = isCur ? (+todayISO().slice(8, 10)) / daysInMonth(ym) : 1;
    const unbudgeted = Object.entries(m.byCat).filter(([k]) => !Store.state.budgets[k]).sort((a, b) => b[1] - a[1]);
    const avg = Analytics.avgByCat(ym, 3);
    return `
    <div class="grid g-4 stagger">
      ${UI.kpi({ label: 'Total orçado', value: total, ic: 'layers', color: '#7c5cff', foot: `${st.length} categorias com limite` })}
      ${UI.kpi({ label: 'Gasto nas categorias', value: spent, ic: 'down', color: '#f43f5e', foot: `<span class="chip ${spent <= total ? 'pos' : 'neg'}">${pct(total ? spent / total : 0)}</span> do orçamento` })}
      ${UI.kpi({ label: 'Disponível', value: Math.max(0, total - spent), ic: 'wallet', color: '#10b981', foot: isCur ? `${daysInMonth(ym) - (+todayISO().slice(8, 10))} dias restantes no mês` : 'Mês encerrado' })}
      ${UI.kpi({ label: 'Fora do orçamento', value: unbudgeted.reduce((s, [, v]) => s + v, 0), ic: 'alert', color: '#f59e0b', foot: `${unbudgeted.length} categoria(s) sem limite` })}
    </div>
    <div class="grid g-main mt">
      <div class="card">
        <div class="card-head"><div><div class="card-title">${icon('layers')}Limites por categoria</div><div class="card-sub">${isCur ? `Marcador mostra o ritmo ideal até hoje (${pct(dayRatio)} do mês)` : ymLabel(ym)}</div></div>
          <div style="display:flex;gap:8px"><button class="btn btn-sm" id="btnSuggest" title="Calcula com base na média dos últimos 3 meses">${icon('sparkles')}Sugerir</button><button class="btn btn-sm btn-primary" data-new-budget>${icon('plus')}Adicionar</button></div></div>
        ${st.length ? st.map(b => {
          const cls = b.ratio > 1 ? 'neg' : b.ratio > dayRatio * 1.1 && b.ratio > .5 ? 'warn' : 'pos';
          const status = b.ratio > 1 ? `<span class="chip neg">Estourou ${BRL0.format(-b.left)}</span>` : b.ratio > dayRatio * 1.1 && isCur && b.ratio > .5 ? `<span class="chip warn">Acima do ritmo</span>` : `<span class="chip pos">No controle</span>`;
          return `<div class="budget-row">
          <div class="budget-top">${UI.catIco(b.cat)}<div class="budget-name">${esc(b.cat.name)}<div class="row-sub">${status} ${avg[b.cid] ? `<span>média 3m: ${BRL0.format(avg[b.cid])}</span>` : ''}</div></div>
            <div class="budget-vals num"><b class="money">${BRL.format(b.spent)}</b><div class="dim">de ${BRL0.format(b.limit)}</div></div>
            <button class="icon-btn sm" data-edit-budget="${b.cid}">${icon('edit')}</button></div>
          <div style="position:relative"><div class="progress lg ${cls}"><span style="width:${Math.min(100, b.ratio * 100)}%"></span></div>
          ${isCur ? `<i style="position:absolute;top:-3px;bottom:-3px;left:${dayRatio * 100}%;width:2px;background:var(--text);opacity:.45;border-radius:2px"></i>` : ''}</div>
          <div class="budget-foot"><span>${pct(b.ratio)} utilizado</span><span>${b.left >= 0 ? `Restam <b class="money">${BRL.format(b.left)}</b>${isCur && b.left > 0 ? ` · ${BRL0.format(b.left / Math.max(1, daysInMonth(ym) - (+todayISO().slice(8, 10)) + 1))}/dia` : ''}` : `<span class="neg">Excedeu <b class="money">${BRL.format(-b.left)}</b></span>`}</span></div>
        </div>`; }).join('')
        : UI.empty('layers', 'Nenhum orçamento definido', 'Clique em "Sugerir" para criar limites automaticamente com base no seu histórico.', '')}
      </div>
      <div>
        <div class="card">
          <div class="card-head"><div class="card-title">${icon('alert')}Gastos sem orçamento</div></div>
          ${unbudgeted.length ? `<div class="list">${unbudgeted.map(([k, v]) => { const c = Store.cat(k); return `<div class="row">${UI.catIco(c)}<div class="row-main"><div class="row-title">${esc(c.name)}</div><div class="row-sub">${avg[k] ? 'média ' + BRL0.format(avg[k]) : 'sem histórico'}</div></div><div class="row-right"><div class="row-amount num money">${BRL.format(v)}</div><button class="link" style="font-size:12px" data-edit-budget="${k}">Definir limite</button></div></div>`; }).join('')}</div>` : UI.empty('check', 'Tudo coberto', 'Todos os seus gastos deste mês têm orçamento.')}
        </div>
        <div class="card mt">
          <div class="card-title" style="margin-bottom:10px">${icon('info')}Dica da analista</div>
          <div class="insight-text" style="font-size:13px;line-height:1.6">Comece com orçamentos para as categorias <b>variáveis</b> (mercado, restaurantes, lazer, compras). Elas são onde mora a maior oportunidade de economia. Revise os limites a cada 3 meses e mantenha o total abaixo de <b>80% da sua renda</b> para garantir ao menos 20% de poupança.</div>
        </div>
      </div>
    </div>`;
  },

  /* ================= METAS ================= */
  goals() {
    const gs = Store.state.goals;
    const tot = gs.reduce((s, g) => s + g.target, 0), saved = gs.reduce((s, g) => s + g.saved, 0);
    const monthly = gs.filter(g => g.saved < g.target && g.deadline).reduce((s, g) => s + (g.target - g.saved) / Math.max(1, Math.ceil(daysBetween(todayISO(), g.deadline) / 30)), 0);
    const avgNet = Analytics.history(addMonths(currentYM(), -1), 3).reduce((s, m) => s + m.net, 0) / 3;
    return `
    <div class="grid g-4 stagger">
      ${UI.kpi({ label: 'Total acumulado', value: saved, ic: 'piggy', hero: true, foot: `${pct(tot ? saved / tot : 0)} do total das metas` })}
      ${UI.kpi({ label: 'Objetivo total', value: tot, ic: 'target', color: '#7c5cff', foot: `${gs.length} meta(s) · ${gs.filter(g => g.saved >= g.target).length} concluída(s)` })}
      ${UI.kpi({ label: 'Aporte mensal necessário', value: monthly, ic: 'calendar', color: '#f59e0b', foot: 'para cumprir todos os prazos' })}
      ${UI.kpi({ label: 'Sua sobra média mensal', value: avgNet, ic: 'trend', color: avgNet >= monthly ? '#10b981' : '#f43f5e', foot: avgNet >= monthly ? '<span class="chip pos">Metas viáveis</span>' : '<span class="chip neg">Ajuste prazos ou gastos</span>' })}
    </div>
    <div class="grid g-3 mt stagger">
      ${gs.map(g => {
        const r = Math.min(1, g.saved / g.target); const left = Math.max(0, g.target - g.saved);
        const days = g.deadline ? daysBetween(todayISO(), g.deadline) : null; const months = days != null ? Math.max(1, Math.ceil(days / 30)) : null;
        const done = g.saved >= g.target;
        return `<div class="card goal hover ${done ? 'done' : ''}">
          <div class="goal-top"><div class="goal-ico" style="background:${hexA(g.color, .16)}">${g.icon}</div>
            <div style="flex:1;min-width:0"><div class="goal-name">${esc(g.name)}</div><div class="card-sub">${g.deadline ? (days >= 0 ? `até ${shortDate(g.deadline)}/${g.deadline.slice(0, 4)} · ${days} dias` : `<span class="neg">prazo vencido</span>`) : 'sem prazo'}</div></div>
            <button class="icon-btn sm" data-edit-goal="${g.id}">${icon('edit')}</button></div>
          <div class="goal-nums"><b class="num money">${BRL.format(g.saved)}</b><span class="dim num money">de ${BRL0.format(g.target)}</span></div>
          <div class="progress lg"><span style="width:${r * 100}%;background:linear-gradient(90deg, ${g.color}, ${hexA(g.color, .6)})"></span></div>
          <div class="goal-meta">
            <div><span>Progresso</span><b>${done ? '🎉 Concluída' : pct(r, 1)}</b></div>
            <div><span>Falta</span><b class="money">${BRL0.format(left)}</b></div>
            <div><span>Aporte/mês</span><b class="money">${months && !done ? BRL0.format(left / months) : '—'}</b></div>
            <div><span>Aporte/semana</span><b class="money">${months && !done ? BRL0.format(left / (days / 7 || 1)) : '—'}</b></div>
          </div>
          <div style="display:flex;gap:8px"><button class="btn btn-sm" style="flex:1" data-withdraw="${g.id}">Resgatar</button><button class="btn btn-sm btn-primary" style="flex:1" data-contribute="${g.id}">${icon('plus')}Aportar</button></div>
        </div>`; }).join('')}
      <button class="acc-add" style="min-height:300px" data-new-goal><div>${icon('plus')}Nova meta</div></button>
    </div>`;
  },

  /* ================= RELATÓRIOS ================= */
  reportTab: 'anual',
  reports(ym) {
    const tabs = [['anual', 'Evolução anual'], ['categorias', 'Categorias'], ['patrimonio', 'Patrimônio'], ['regra', 'Regra 50/30/20'], ['cartoes', 'Cartões']];
    let body = '';
    const t = this.reportTab;
    if (t === 'anual') {
      const h = Analytics.history(ym, 12);
      const totI = h.reduce((s, m) => s + m.income, 0), totE = h.reduce((s, m) => s + m.expense, 0);
      body = `<div class="grid g-4 stagger">
        ${UI.kpi({ label: 'Receitas (12 meses)', value: totI, ic: 'up', color: '#10b981', foot: `média ${BRL0.format(totI / 12)}/mês` })}
        ${UI.kpi({ label: 'Despesas (12 meses)', value: totE, ic: 'down', color: '#f43f5e', foot: `média ${BRL0.format(totE / 12)}/mês` })}
        ${UI.kpi({ label: 'Resultado acumulado', value: totI - totE, ic: 'piggy', color: '#7c5cff', foot: `poupança de ${pct(totI ? (totI - totE) / totI : 0)}` })}
        ${UI.kpi({ label: 'Melhor mês', value: Math.max(...h.map(m => m.net)), ic: 'trend', color: '#22d3ee', foot: ymLabel(h.reduce((a, b) => b.net > a.net ? b : a).ym) })}
      </div>
      <div class="card mt"><div class="card-head"><div class="card-title">${icon('chart')}Receitas, despesas e resultado</div><div class="chart-legend-inline"><span><i class="dot" style="background:#10b981"></i>Receitas</span><span><i class="dot" style="background:#f43f5e"></i>Despesas</span></div></div>
        ${Charts.bars({ labels: h.map(m => ymLabel(m.ym, true)), highlight: 11, height: 270, series: [{ name: 'Receitas', color: '#10b981', values: h.map(m => m.income) }, { name: 'Despesas', color: '#f43f5e', values: h.map(m => m.expense) }] })}</div>
      <div class="card mt"><div class="card-title" style="margin-bottom:10px">${icon('list')}Demonstrativo mensal</div><div class="table-wrap"><table class="table"><thead><tr><th>Mês</th><th class="r">Receitas</th><th class="r">Despesas</th><th class="r">Resultado</th><th class="r">Poupança</th><th class="r">Essenciais</th><th class="r">Desejos</th></tr></thead><tbody>
        ${h.slice().reverse().map(m => `<tr><td style="text-transform:capitalize"><b>${ymLabel(m.ym)}</b></td><td class="r num pos money">${BRL.format(m.income)}</td><td class="r num money">${BRL.format(m.expense)}</td><td class="r num money ${m.net >= 0 ? 'pos' : 'neg'}">${BRL.format(m.net)}</td><td class="r"><span class="chip ${m.savingsRate >= .2 ? 'pos' : m.savingsRate >= 0 ? 'warn' : 'neg'}">${pct(m.savingsRate)}</span></td><td class="r num money">${BRL0.format(m.need)}</td><td class="r num money">${BRL0.format(m.want)}</td></tr>`).join('')}
      </tbody></table></div></div>`;
    } else if (t === 'categorias') {
      const m = Analytics.month(ym); const avg = Analytics.avgByCat(ym, 3); const prev = Analytics.month(addMonths(ym, -1));
      const keys = [...new Set([...Object.keys(m.byCat), ...Object.keys(avg)])].map(k => ({ k, c: Store.cat(k), v: m.byCat[k] || 0, a: avg[k] || 0, p: prev.byCat[k] || 0 })).sort((a, b) => b.v - a.v);
      const items = keys.filter(x => x.v > 0).map(x => ({ label: x.c.name, value: x.v, color: x.c.color }));
      const h6 = Analytics.history(ym, 6);
      const topCats = keys.slice(0, 4);
      body = `<div class="grid g-2 stagger">
        <div class="card"><div class="card-title" style="margin-bottom:14px">${icon('pie')}Distribuição em ${ymLabel(ym)}</div>
          ${items.length ? `<div class="donut-wrap">${Charts.donut({ items, center: compactBRL(m.expense), centerSub: 'despesas' })}<div class="legend">${items.slice(0, 8).map(i => `<div class="legend-item"><i class="dot" style="background:${i.color}"></i><span class="name">${esc(i.label)}</span><span class="val num money">${BRL0.format(i.value)}</span><span class="pct">${pct(i.value / m.expense)}</span></div>`).join('')}</div></div>` : UI.empty('pie', 'Sem despesas', '')}
        </div>
        <div class="card"><div class="card-head"><div class="card-title">${icon('trend')}Tendência das maiores categorias</div></div>
          ${topCats.length ? Charts.line({ labels: h6.map(x => ymLabel(x.ym, true)), area: false, zero: true, series: topCats.map(x => ({ name: x.c.name, color: x.c.color, values: h6.map(hm => hm.byCat[x.k] || 0), dots: true })) }) + `<div class="chart-legend-inline" style="flex-wrap:wrap;margin-top:8px">${topCats.map(x => `<span><i class="dot" style="background:${x.c.color}"></i>${esc(x.c.name)}</span>`).join('')}</div>` : UI.empty('chart', 'Sem dados', '')}
        </div></div>
      <div class="card mt"><div class="card-title" style="margin-bottom:10px">${icon('list')}Comparativo por categoria</div><div class="table-wrap"><table class="table"><thead><tr><th>Categoria</th><th>Tipo</th><th class="r">Este mês</th><th class="r">Mês anterior</th><th class="r">Média 3m</th><th class="r">${ym === currentYM() ? 'Ritmo vs média' : 'Variação vs média'}</th><th class="r">% do total</th></tr></thead><tbody>
        ${keys.map(x => { const pr = ym === currentYM() ? (+todayISO().slice(8, 10)) / daysInMonth(ym) : 1; const d = x.a ? x.v / (x.a * pr) - 1 : null; return `<tr><td>${x.c.icon} <b>${esc(x.c.name)}</b></td><td><span class="tag">${GROUPS[x.c.group] || '—'}</span></td><td class="r num money"><b>${BRL.format(x.v)}</b></td><td class="r num money muted">${BRL.format(x.p)}</td><td class="r num money muted">${BRL.format(x.a)}</td><td class="r">${d == null ? '<span class="chip neutral">novo</span>' : `<span class="chip ${d > .1 ? 'neg' : d < -.1 ? 'pos' : 'neutral'}">${d > 0 ? '+' : ''}${pct(d)}</span>`}</td><td class="r num">${pct(m.expense ? x.v / m.expense : 0, 1)}</td></tr>`; }).join('')}
      </tbody></table></div></div>`;
    } else if (t === 'patrimonio') {
      const months = Array.from({ length: 12 }, (_, i) => addMonths(ym, i - 11));
      const end = mm => mm === currentYM() ? todayISO() : dateInMonth(mm, 31);
      const nw = months.map(mm => Store.netWorth(end(mm)));
      const liq = months.map(mm => Store.liquidBalance(end(mm)));
      const inv = months.map(mm => Store.totalBalance(end(mm), a => a.type === 'investment'));
      const first = nw.find(v => v !== nw[0]) !== undefined ? nw[0] : nw[0];
      const growth = nw[11] - first;
      body = `<div class="grid g-4 stagger">
        ${UI.kpi({ label: 'Patrimônio líquido', value: nw[11], ic: 'trend', hero: true, foot: `${growth >= 0 ? '+' : ''}${BRL0.format(growth)} em 12 meses` })}
        ${UI.kpi({ label: 'Liquidez (contas + poupança)', value: liq[11], ic: 'wallet', color: '#10b981', foot: 'disponível rapidamente' })}
        ${UI.kpi({ label: 'Investimentos', value: inv[11], ic: 'coins', color: '#3b82f6', foot: `${pct(nw[11] ? inv[11] / nw[11] : 0)} do patrimônio` })}
        ${UI.kpi({ label: 'Dívidas em cartão', value: Store.state.cards.reduce((s, c) => s + Store.cardDebt(c.id, end(ym)), 0), ic: 'card', color: '#f43f5e', foot: 'inclui parcelas futuras' })}
      </div>
      <div class="card mt"><div class="card-head"><div class="card-title">${icon('trend')}Evolução patrimonial</div><div class="chart-legend-inline"><span><i class="dot" style="background:#7c5cff"></i>Patrimônio</span><span><i class="dot" style="background:#10b981"></i>Liquidez</span><span><i class="dot" style="background:#3b82f6"></i>Investimentos</span></div></div>
        ${Charts.line({ labels: months.map(mm => ymLabel(mm, true)), height: 290, series: [{ name: 'Patrimônio', color: '#7c5cff', values: nw, width: 3 }, { name: 'Liquidez', color: '#10b981', values: liq, width: 2 }, { name: 'Investimentos', color: '#3b82f6', values: inv, width: 2 }] })}</div>`;
    } else if (t === 'regra') {
      const r = Analytics.rule(ym);
      const bar = (label, val, ideal, color, desc) => `<div class="rule-item"><div class="top"><span><b>${label}</b> <span class="dim">· ideal ${pct(ideal)}</span></span><b class="num">${pct(val)}</b></div>
        <div class="bar"><span style="width:${Math.min(100, val * 100)}%;background:${color}"></span><i style="left:${ideal * 100}%"></i></div><div class="card-sub" style="margin-top:5px">${desc}</div></div>`;
      const h = Analytics.history(ym, 6);
      body = `<div class="grid g-2 stagger">
        <div class="card"><div class="card-head"><div><div class="card-title">${icon('pie')}Regra 50/30/20 em ${ymLabel(ym)}</div><div class="card-sub">Método de Elizabeth Warren para equilibrar o orçamento</div></div></div>
          ${r.hasIncome ? `<div class="rule-bars">
            ${bar('Necessidades', r.need, .5, '#3b82f6', `Moradia, mercado, contas, transporte, saúde, educação · <b class="money">${BRL.format(r.m.need)}</b>`)}
            ${bar('Desejos', r.want, .3, '#ec4899', `Restaurantes, lazer, compras, assinaturas, viagens · <b class="money">${BRL.format(r.m.want)}</b>`)}
            ${bar('Poupança e investimentos', r.save, .2, '#10b981', `O que sobra da renda · <b class="money">${BRL.format(Math.max(0, r.m.net))}</b>`)}
          </div>` : UI.empty('pie', 'Sem receitas no mês', 'Registre suas receitas para calcular a regra.')}
        </div>
        <div class="card"><div class="card-title" style="margin-bottom:12px">${icon('sparkles')}Diagnóstico</div>
          ${r.hasIncome ? [
            r.need <= .5 ? ['pos', 'check', 'Gastos essenciais sob controle', `Necessidades em ${pct(r.need)} da renda — dentro do recomendado.`] : ['warn', 'alert', 'Essenciais acima do ideal', `${pct(r.need)} da renda vai para necessidades. Avalie renegociar aluguel, planos e contas fixas.`],
            r.want <= .3 ? ['pos', 'check', 'Estilo de vida equilibrado', `Desejos em ${pct(r.want)} — você aproveita sem comprometer o futuro.`] : ['warn', 'alert', 'Desejos acima de 30%', `Reduzir ${BRL0.format((r.want - .3) * r.m.income)} por mês em desejos coloca você no ideal.`],
            r.save >= .2 ? ['pos', 'piggy', 'Ótima taxa de poupança', `Você poupa ${pct(r.save)} da renda. Mantenha os aportes automáticos.`] : ['neg', 'piggy', 'Poupança abaixo de 20%', `Faltam ${BRL0.format((.2 - r.save) * r.m.income)} por mês para atingir 20%. Pague-se primeiro: transfira no dia do salário.`],
          ].map(([cl, ic, ti, tx]) => `<div class="insight ${cl}"><div class="insight-ico">${icon(ic)}</div><div><div class="insight-title">${ti}</div><div class="insight-text">${tx}</div></div></div>`).join('') : ''}
        </div></div>
      <div class="card mt"><div class="card-title" style="margin-bottom:12px">${icon('chart')}Histórico da divisão da renda</div>
        ${Charts.bars({ labels: h.map(x => ymLabel(x.ym, true)), highlight: 5, series: [{ name: 'Necessidades', color: '#3b82f6', values: h.map(x => x.need) }, { name: 'Desejos', color: '#ec4899', values: h.map(x => x.want) }, { name: 'Sobra', color: '#10b981', values: h.map(x => Math.max(0, x.net)) }] })}
        <div class="chart-legend-inline" style="margin-top:8px"><span><i class="dot" style="background:#3b82f6"></i>Necessidades</span><span><i class="dot" style="background:#ec4899"></i>Desejos</span><span><i class="dot" style="background:#10b981"></i>Sobra</span></div></div>`;
    } else if (t === 'cartoes') {
      const cards = Store.state.cards;
      const months = Array.from({ length: 6 }, (_, i) => addMonths(ym, i - 2));
      body = cards.length ? `<div class="card"><div class="card-head"><div><div class="card-title">${icon('card')}Faturas por mês</div><div class="card-sub">Inclui parcelas já comprometidas nos próximos meses</div></div></div>
        ${Charts.bars({ labels: months.map(mm => ymLabel(mm, true)), highlight: 2, series: cards.map((c, i) => ({ name: c.name, color: c.color === '#0f172a' ? '#94a3b8' : c.color, values: months.map(mm => Store.invoiceTotal(c.id, mm)) })) })}
        <div class="chart-legend-inline" style="margin-top:8px">${cards.map(c => `<span><i class="dot" style="background:${c.color === '#0f172a' ? '#94a3b8' : c.color}"></i>${esc(c.name)}</span>`).join('')}</div></div>
        <div class="card mt"><div class="card-title" style="margin-bottom:10px">${icon('layers')}Compras parceladas ativas</div>
        ${(() => { const groups = {}; Store.state.transactions.filter(x => x.installment && x.cardId).forEach(x => (groups[x.installment.groupId] = groups[x.installment.groupId] || []).push(x));
          const rows = Object.values(groups).map(g => { const fut = g.filter(x => x.date > todayISO()); return { g, fut, first: g[0] }; }).filter(x => x.fut.length);
          return rows.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Compra</th><th>Cartão</th><th class="r">Parcela</th><th class="r">Restantes</th><th class="r">Saldo a pagar</th></tr></thead><tbody>${rows.map(x => `<tr><td><b>${esc(x.first.desc.replace(/\s*\(\d+\/\d+\)$/, ''))}</b></td><td>${esc(Store.card(x.first.cardId)?.name || '')}</td><td class="r num money">${BRL.format(x.first.amount)}</td><td class="r">${x.fut.length}x</td><td class="r num money"><b>${BRL.format(x.fut.reduce((s, y) => s + y.amount, 0))}</b></td></tr>`).join('')}</tbody></table></div>` : UI.empty('check', 'Sem parcelas futuras', 'Nenhuma compra parcelada em aberto.'); })()}
        </div>` : UI.empty('card', 'Nenhum cartão cadastrado', 'Cadastre seus cartões em Contas.');
    }
    return `<div class="tabs" id="reportTabs">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${k === t ? 'active' : ''}">${l}</button>`).join('')}</div><div id="reportBody">${body}</div>`;
  },

  /* ================= PLANEJAMENTO ================= */
  planning() {
    const avgE = Analytics.avgExpense(currentYM(), 3) || 3000;
    const avgI = Analytics.avgIncome(currentYM(), 3) || 5000;
    const reserve = Analytics.reserveMonths(currentYM());
    return `
    <div class="grid g-3 stagger">
      <div class="card">
        <div class="card-title" style="margin-bottom:4px">${icon('trend')}Juros compostos</div><div class="card-sub" style="margin-bottom:16px">Simule o crescimento dos seus investimentos</div>
        <div class="form-grid">
          <div class="field"><label>Valor inicial</label><input class="input calc" id="jc-ini" value="${Math.round(Store.totalBalance(todayISO(), a => a.type === 'investment'))}" inputmode="decimal"></div>
          <div class="field"><label>Aporte mensal</label><input class="input calc" id="jc-ap" value="${Math.max(100, Math.round(Math.max(0, avgI - avgE) / 50) * 50)}" inputmode="decimal"></div>
          <div class="field"><label>Taxa anual (%)</label><input class="input calc" id="jc-tx" value="10,5" inputmode="decimal"></div>
          <div class="field"><label>Prazo (anos)</label><input class="input calc" id="jc-an" value="10" inputmode="numeric"></div>
        </div>
        <div class="calc-result mt" id="jc-out"></div>
      </div>
      <div class="card">
        <div class="card-title" style="margin-bottom:4px">${icon('shield')}Reserva de emergência</div><div class="card-sub" style="margin-bottom:16px">Quanto guardar para imprevistos</div>
        <div class="form-grid">
          <div class="field"><label>Custo de vida mensal</label><input class="input calc" id="re-cv" value="${Math.round(avgE)}" inputmode="decimal"></div>
          <div class="field"><label>Perfil de renda</label><select class="select calc" id="re-pf"><option value="6">CLT / estável (6 meses)</option><option value="9">Servidor (3–6) → conservador 9</option><option value="12">Autônomo / PJ (12 meses)</option></select></div>
          <div class="field"><label>Já tenho guardado</label><input class="input calc" id="re-ja" value="${Math.round(reserve.reserve)}" inputmode="decimal"></div>
          <div class="field"><label>Posso guardar por mês</label><input class="input calc" id="re-ap" value="${Math.max(100, Math.round(Math.max(0, avgI - avgE) / 50) * 50)}" inputmode="decimal"></div>
        </div>
        <div class="calc-result mt" id="re-out"></div>
      </div>
      <div class="card">
        <div class="card-title" style="margin-bottom:4px">${icon('sparkles')}Independência financeira</div><div class="card-sub" style="margin-bottom:16px">Quando seus investimentos pagam sua vida</div>
        <div class="form-grid">
          <div class="field"><label>Gasto mensal desejado</label><input class="input calc" id="fi-g" value="${Math.round(avgE)}" inputmode="decimal"></div>
          <div class="field"><label>Patrimônio atual</label><input class="input calc" id="fi-p" value="${Math.round(Math.max(0, Store.netWorth(todayISO())))}" inputmode="decimal"></div>
          <div class="field"><label>Aporte mensal</label><input class="input calc" id="fi-a" value="${Math.max(100, Math.round(Math.max(0, avgI - avgE) / 50) * 50)}" inputmode="decimal"></div>
          <div class="field"><label>Rentab. real anual (%)</label><input class="input calc" id="fi-r" value="5" inputmode="decimal"></div>
        </div>
        <div class="calc-result mt" id="fi-out"></div>
      </div>
    </div>
    <div class="grid g-2 mt">
      <div class="card"><div class="card-head"><div class="card-title">${icon('chart')}Projeção dos juros compostos</div><div class="chart-legend-inline"><span><i class="dot" style="background:#7c5cff"></i>Patrimônio</span><span><i class="dot" style="background:#94a3b8"></i>Total investido</span></div></div><div id="jc-chart"></div></div>
      <div class="card"><div class="card-head"><div class="card-title">${icon('calc')}Parcelar ou pagar à vista?</div></div>
        <div class="form-grid">
          <div class="field"><label>Preço à vista</label><input class="input calc" id="pv-v" value="2700" inputmode="decimal"></div>
          <div class="field"><label>Valor da parcela</label><input class="input calc" id="pv-p" value="300" inputmode="decimal"></div>
          <div class="field"><label>Número de parcelas</label><input class="input calc" id="pv-n" value="10" inputmode="numeric"></div>
          <div class="field"><label>Rendimento do seu dinheiro (% a.m.)</label><input class="input calc" id="pv-r" value="0,9" inputmode="decimal"></div>
        </div>
        <div class="calc-result mt" id="pv-out"></div>
      </div>
    </div>`;
  },
  runCalcs() {
    const v = id => parseMoney($('#' + id)?.value);
    if (!$('#jc-out')) return;
    // Juros compostos
    const ini = v('jc-ini'), ap = v('jc-ap'), tx = v('jc-tx') / 100, anos = Math.max(1, Math.min(60, Math.round(v('jc-an'))));
    const im = Math.pow(1 + tx, 1 / 12) - 1;
    let bal = ini, inv = ini; const ser = [ini], invS = [ini], lab = ['Hoje'];
    for (let mth = 1; mth <= anos * 12; mth++) { bal = bal * (1 + im) + ap; inv += ap; if (mth % 12 === 0) { ser.push(bal); invS.push(inv); lab.push(mth / 12 + 'a'); } }
    $('#jc-out').innerHTML = `<div class="card-sub">Em ${anos} anos você terá</div><div class="big num money">${BRL.format(bal)}</div>
      <div class="stat-line"><span class="muted">Total investido</span><b class="money">${BRL.format(inv)}</b></div>
      <div class="stat-line"><span class="muted">Juros ganhos</span><b class="pos money">${BRL.format(bal - inv)}</b></div>
      <div class="stat-line"><span class="muted">Renda passiva/mês (0,6%)</span><b class="money">${BRL.format(bal * 0.006)}</b></div>`;
    $('#jc-chart').innerHTML = Charts.line({ labels: lab, series: [{ name: 'Patrimônio', color: '#7c5cff', values: ser, width: 3 }, { name: 'Investido', color: '#94a3b8', values: invS, dash: '5 5', width: 2 }], zero: true });
    // Reserva
    const cv = v('re-cv'), pf = +$('#re-pf').value, ja = v('re-ja'), rap = v('re-ap');
    const alvo = cv * pf, falta = Math.max(0, alvo - ja), meses = rap > 0 ? Math.ceil(falta / rap) : Infinity;
    $('#re-out').innerHTML = `<div class="card-sub">Sua reserva ideal</div><div class="big num money">${BRL.format(alvo)}</div>
      <div class="progress" style="margin:10px 0"><span style="width:${Math.min(100, (ja / alvo) * 100)}%;background:var(--pos)"></span></div>
      <div class="stat-line"><span class="muted">Cobertura atual</span><b>${NUM.format(cv ? ja / cv : 0)} meses</b></div>
      <div class="stat-line"><span class="muted">Falta guardar</span><b class="money">${BRL.format(falta)}</b></div>
      <div class="stat-line"><span class="muted">Tempo para completar</span><b>${falta === 0 ? '✅ Completa' : isFinite(meses) ? `${meses} meses` : '—'}</b></div>
      <div class="card-sub" style="margin-top:8px">Onde aplicar: Tesouro Selic ou CDB com liquidez diária (≥100% do CDI).</div>`;
    // Independência
    const g = v('fi-g'), p = v('fi-p'), a = v('fi-a'), r = v('fi-r') / 100;
    const alvoFI = g * 12 / 0.04; const rm = Math.pow(1 + r, 1 / 12) - 1;
    let b = p, n = 0; while (b < alvoFI && n < 1200) { b = b * (1 + rm) + a; n++; }
    $('#fi-out').innerHTML = `<div class="card-sub">Patrimônio necessário (regra dos 4%)</div><div class="big num money">${BRL.format(alvoFI)}</div>
      <div class="progress" style="margin:10px 0"><span style="width:${Math.min(100, (p / alvoFI) * 100)}%"></span></div>
      <div class="stat-line"><span class="muted">Progresso</span><b>${pct(p / alvoFI, 1)}</b></div>
      <div class="stat-line"><span class="muted">Tempo estimado</span><b>${n >= 1200 ? 'mais de 100 anos' : `${Math.floor(n / 12)} anos e ${n % 12} meses`}</b></div>
      <div class="stat-line"><span class="muted">Ano previsto</span><b>${n >= 1200 ? '—' : new Date().getFullYear() + Math.ceil(n / 12)}</b></div>`;
    // Parcelar x à vista
    const pv = v('pv-v'), pp = v('pv-p'), pn = Math.max(1, Math.round(v('pv-n'))), pr = v('pv-r') / 100;
    const vpParc = pr > 0 ? pp * (1 - Math.pow(1 + pr, -pn)) / pr : pp * pn;
    const totalParc = pp * pn;
    // taxa implícita (bisseção)
    let lo = 0, hi = 1, irr = 0;
    if (totalParc > pv) { for (let i = 0; i < 80; i++) { const mid = (lo + hi) / 2; const vp = pp * (1 - Math.pow(1 + mid, -pn)) / mid; if (vp > pv) lo = mid; else hi = mid; } irr = (lo + hi) / 2; }
    const better = vpParc < pv ? 'parcelar' : 'vista';
    $('#pv-out').innerHTML = `<div class="card-sub">Melhor opção</div><div class="big ${better === 'vista' ? 'pos' : ''}">${better === 'vista' ? 'Pagar à vista' : 'Parcelar'}</div>
      <div class="stat-line"><span class="muted">Total parcelado</span><b class="money">${BRL.format(totalParc)}</b></div>
      <div class="stat-line"><span class="muted">Juros embutidos</span><b>${irr > 0 ? pct(irr, 2) + ' a.m.' : 'sem juros'}</b></div>
      <div class="stat-line"><span class="muted">Valor presente das parcelas</span><b class="money">${BRL.format(vpParc)}</b></div>
      <div class="stat-line"><span class="muted">Diferença</span><b class="money ${better === 'vista' ? 'pos' : ''}">${BRL.format(Math.abs(pv - vpParc))} a favor de ${better === 'vista' ? 'à vista' : 'parcelar'}</b></div>`;
  },

  /* ================= CONFIGURAÇÕES ================= */
  settings() {
    const s = Store.state;
    const exp = s.categories.filter(c => c.type === 'expense'), inc = s.categories.filter(c => c.type === 'income');
    const catList = list => list.map(c => `<div class="row clickable" data-edit-cat="${c.id}">${UI.catIco(c, 34)}<div class="row-main"><div class="row-title">${esc(c.name)}</div><div class="row-sub">${c.type === 'expense' ? GROUPS[c.group] : 'Receita'} · ${s.transactions.filter(t => t.categoryId === c.id).length} lançamentos</div></div><span class="dot" style="background:${c.color}"></span></div>`).join('');
    return `
    <div class="grid g-2 stagger">
      <div class="card">
        <div class="card-title" style="margin-bottom:16px">${icon('settings')}Preferências</div>
        <div class="field" style="margin-bottom:16px"><label>Seu nome</label><input class="input" id="setName" value="${esc(s.settings.name)}" placeholder="Como devemos te chamar?"></div>
        <label class="switch" style="margin-bottom:14px"><input type="checkbox" id="setTheme" ${s.settings.theme === 'light' ? 'checked' : ''}><span class="tg"></span>Tema claro</label>
        <label class="switch"><input type="checkbox" id="setPrivacy" ${s.settings.privacy ? 'checked' : ''}><span class="tg"></span>Modo privacidade (oculta valores — atalho H)</label>
        <div class="card-title" style="margin:26px 0 12px">${icon('download')}Seus dados</div>
        <div class="card-sub" style="margin-bottom:12px">Tudo fica salvo apenas neste navegador. Faça backups regulares.</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-sm" id="btnExport">${icon('download')}Backup (JSON)</button>
          <button class="btn btn-sm" id="btnImport">${icon('upload')}Restaurar backup</button>
          <button class="btn btn-sm" id="btnCsvAll">${icon('file')}Exportar tudo (CSV)</button>
          <button class="btn btn-sm" id="btnImportCsv">${icon('upload')}Importar extrato (CSV)</button>
          <input type="file" id="fileImport" accept=".json" hidden><input type="file" id="fileCsv" accept=".csv,.txt" hidden>
        </div>
        <div class="card-title" style="margin:26px 0 12px">${icon('alert')}Zona de cuidado</div>
        <div style="display:flex;gap:8px;flex-wrap:wrap">
          <button class="btn btn-sm" id="btnDemo">${icon('sparkles')}Carregar dados de exemplo</button>
          <button class="btn btn-sm btn-danger" id="btnReset">${icon('trash')}Apagar todos os dados</button>
        </div>
        <div class="card-title" style="margin:26px 0 12px">${icon('bolt')}Atalhos de teclado</div>
        <div class="table-wrap"><table class="table"><tbody>
          ${[['N', 'Nova transação'], ['/', 'Buscar transações'], ['← →', 'Mês anterior / próximo'], ['H', 'Ocultar valores'], ['1 – 7', 'Navegar entre telas'], ['Esc', 'Fechar janela']].map(([k, d]) => `<tr><td><span class="tag" style="font-family:monospace;font-size:12px">${k}</span></td><td class="muted">${d}</td></tr>`).join('')}
        </tbody></table></div>
      </div>
      <div class="card">
        <div class="card-head"><div class="card-title">${icon('tag')}Categorias</div><button class="btn btn-sm" data-new-cat>${icon('plus')}Nova</button></div>
        <div class="nav-sep" style="padding-left:0">Despesas</div><div class="list">${catList(exp)}</div>
        <div class="nav-sep" style="padding-left:0">Receitas</div><div class="list">${catList(inc)}</div>
      </div>
    </div>`;
  },
};
