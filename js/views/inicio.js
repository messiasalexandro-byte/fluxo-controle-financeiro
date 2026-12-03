/* =========================================================
   Início — organizado em 3 perguntas:
   1. Quanto posso gastar?  2. O que vence?  3. Onde estou estourando?
   ========================================================= */
Views.dashboard = function (ym) {
  const isCur = ym === currentYM();
  const today = todayISO();
  const until = isCur ? today : dateInMonth(ym, 31);
  const m = Analytics.month(ym);
  const prev = Analytics.month(addMonths(ym, -1));
  const hist = Analytics.history(ym, 6);
  const f = Analytics.free(ym);
  const health = Analytics.health(ym);
  const balance = Store.totalBalance(until);

  const upAll = Analytics.upcoming(7);
  const dueSoon = upAll.filter(i => i.kind === 'invoice' || i.t.type === 'expense').reduce((a, i) => a + i.amount, 0);

  /* ---------- 1. Quanto posso gastar? ---------- */
  let hero;
  if (f.income <= 0) {
    hero = `<div class="hero">
      <div class="hero-label">Quanto posso gastar em ${MONTHS[+ym.slice(5) - 1]}?</div>
      <div class="hero-value" style="font-size:24px">Lance sua renda do mês</div>
      <div class="hero-daily">Com a renda lançada, o Fluxo calcula quanto você pode gastar por dia guardando 20%.</div>
      <div style="margin-top:16px"><button class="btn btn-primary" data-new-tx="income">${icon('plus')}Lançar receita</button></div>
      <div class="hero-stats"><div><span>Saldo atual</span><b class="money">${BRL0.format(balance)}</b></div><div><span>Despesas</span><b class="money">${BRL0.format(m.expense)}</b></div><div><span>Contas</span><b>${Store.state.accounts.length}</b></div></div>
    </div>`;
  } else {
    const over = f.free < 0;
    const barCls = f.usedRatio > 1 ? 'neg' : (isCur && f.usedRatio > f.dayRatio * 1.1) ? 'warn' : '';
    hero = `<div class="hero">
      <div class="hero-label">${isCur ? `Livre para gastar em ${MONTHS[+ym.slice(5) - 1]}` : `Sobrou do limite em ${MONTHS[+ym.slice(5) - 1]}`}</div>
      <div class="hero-value money ${over ? 'neg' : ''}" data-count="${f.free}">${BRL.format(f.free)}</div>
      <div class="hero-daily">${isCur
        ? (over ? `Você passou do limite que garante <b>20% de poupança</b>. Segure os gastos variáveis até o fim do mês.`
          : `Dá <b class="money">${BRL.format(f.perDay)}</b> por dia nos próximos ${plural(f.remainingDays, 'dia', 'dias')}, guardando <b class="money">${BRL0.format(f.saveTarget)}</b>.${f.usedRatio > f.dayRatio * 1.5 && f.usedRatio > .3 ? `<br><span style="color:#F0B656">⚠ Você está gastando mais rápido que o ritmo do mês.</span>` : ''}`)
        : `Você poupou <b>${pct(m.savingsRate)}</b> da renda (<span class="money">${BRL.format(m.net)}</span>).`}</div>
      <div class="hero-bar" role="img" aria-label="${pct(f.usedRatio)} do limite usado"><span class="${barCls}" style="width:${Math.min(100, f.usedRatio * 100)}%"></span>${isCur ? `<i style="left:${f.dayRatio * 100}%" title="Ritmo ideal até hoje"></i>` : ''}</div>
      <div class="hero-legend"><span>Gasto <b class="money">${BRL0.format(f.spent)}</b> de <span class="money">${BRL0.format(f.budget)}</span></span><span>${isCur ? `usou ${pct(f.usedRatio)} com ${pct(f.dayRatio)} do mês` : `usou ${pct(f.usedRatio)}`}</span></div>
      <div class="hero-stats">
        <div><span>${isCur ? 'Saldo atual' : 'Saldo no fim'}</span><b class="money">${BRL0.format(balance)}</b></div>
        <div><span>A pagar em 7 dias</span><b class="money">${BRL0.format(dueSoon)}</b></div>
        <div><span>Sobra do mês</span><b class="money">${BRL0.format(m.net)}</b></div>
      </div>
    </div>`;
  }

  /* Lembrete de backup (só para dados reais) */
  const s = Store.state.settings;
  const daysNoBackup = s.lastBackup ? daysBetween(s.lastBackup, today) : Infinity;
  const backupBanner = !s.demo && Store.state.transactions.length >= 20 && daysNoBackup > 30
    ? `<div class="banner mt">${icon('download')}<div class="txt"><b>${s.lastBackup ? `Último backup há ${daysNoBackup} dias` : 'Você ainda não fez backup'}</b><div class="card-sub">Seus dados ficam só neste aparelho.</div></div><button class="btn btn-sm" data-backup>Fazer backup</button></div>` : '';

  /* ---------- 2. O que vence? ---------- */
  const up = Analytics.upcoming(7);
  const dueTotal = up.filter(i => i.kind === 'invoice' || i.t.type === 'expense').reduce((a, i) => a + i.amount, 0);
  const dueCard = `<div class="card">
    <div class="card-head"><div><div class="card-title">${icon('calendar')}O que vence</div><div class="card-sub">Atrasados e próximos 7 dias${dueTotal ? ` · <span class="money">${BRL.format(dueTotal)}</span> a pagar` : ''}</div></div><button class="link" data-go="transacoes" data-filter="pending">Ver tudo</button></div>
    ${up.length ? `<div class="list">${up.slice(0, 6).map(i => UI.dueRow(i)).join('')}</div>${up.length > 6 ? `<button class="link" data-go="transacoes" data-filter="pending">+ ${up.length - 6} outros</button>` : ''}`
      : UI.allGood('Nada para pagar nos próximos 7 dias. Tudo em dia!')}
  </div>`;

  /* ---------- 3. Onde estou estourando? ---------- */
  const risk = Analytics.budgetStatus(ym).filter(b => b.ratio > 1 || (isCur && b.ratio > 0.5 && b.ratio > f.dayRatio * 1.1) || (!isCur && b.ratio > .9));
  const hasBudgets = Object.keys(Store.state.budgets).length > 0;
  const riskCard = `<div class="card">
    <div class="card-head"><div><div class="card-title">${icon('alert')}Onde estou estourando</div><div class="card-sub">Orçamentos acima do ritmo do mês</div></div><button class="link" data-go="planejar">Orçamentos</button></div>
    ${!hasBudgets ? UI.empty('layers', 'Sem orçamentos', 'Defina limites por categoria para receber alertas.', `<button class="btn btn-sm btn-soft" data-go="planejar">Criar orçamentos</button>`)
      : risk.length ? risk.slice(0, 4).map(b => `<div class="budget-row">
        <div class="budget-top">${UI.catIco(b.cat, 'sm')}<div class="budget-name">${esc(b.cat.name)}<div class="row-sub">${b.ratio > 1 ? `<span class="chip neg">passou <span class="money">${BRL0.format(-b.left)}</span></span>` : `<span class="chip warn">acima do ritmo</span> restam <span class="money">${BRL0.format(b.left)}</span>`}</div></div>
          <div class="budget-vals"><b class="money">${BRL0.format(b.spent)}</b><div class="dim money">de ${BRL0.format(b.limit)}</div></div></div>
        ${UI.progress(b.ratio, b.ratio > 1 ? 'neg' : 'warn', isCur ? f.dayRatio : null)}</div>`).join('')
      : UI.allGood('Todos os orçamentos estão dentro do ritmo.')}
  </div>`;

  /* ---------- Panorama ---------- */
  const cats = Object.entries(m.byCat).sort((a, b) => b[1] - a[1]);
  const top = cats.slice(0, 5).map(([k, v]) => ({ label: Store.cat(k).name, value: v, color: Store.cat(k).color }));
  if (cats.length > 5) top.push({ label: 'Outras', value: cats.slice(5).reduce((a, [, v]) => a + v, 0), color: '#8A97A0' });
  const insights = Analytics.insights(ym).filter(i => !(isCur && /^Projeção/.test(i.title))).slice(0, 4);
  const recent = [...Store.state.transactions].filter(t => t.date <= today).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id)).slice(0, 6);

  return `
  <div class="stagger">${hero}${backupBanner}</div>

  <div class="grid g-2 mt stagger">${dueCard}${riskCard}</div>

  <h2 class="section-title">Panorama do mês</h2>
  <div class="grid g-kpi stagger">
    ${UI.kpi({ label: 'Receitas', value: m.income, ic: 'up', color: 'var(--pos)', foot: UI.delta(m.income, prev.income), spark: Charts.spark(hist.map(h => h.income), 'var(--brand)') })}
    ${UI.kpi({ label: 'Despesas', value: m.expense, ic: 'down', color: 'var(--red)', foot: UI.delta(m.expense, prev.expense, true), spark: Charts.spark(hist.map(h => h.expense), 'var(--red)') })}
    ${UI.kpi({ label: 'Taxa de poupança', value: m.savingsRate, fmt: 'pct', ic: 'piggy', color: 'var(--blue)', foot: `<span class="chip ${m.savingsRate >= .2 ? 'pos' : m.savingsRate >= 0 ? 'warn' : 'neg'}">meta 20%</span>`, cls: m.savingsRate < 0 ? 'neg' : '' })}
    ${UI.kpi({ label: 'Patrimônio', value: Store.netWorth(until), ic: 'trend', color: 'var(--amber)', foot: 'contas − dívida de cartão' })}
  </div>

  <div class="grid g-main mt stagger">
    <div class="card">
      <div class="card-head"><div><div class="card-title">${icon('chart')}Entradas e saídas</div><div class="card-sub">Últimos 6 meses</div></div>
        <div class="chart-legend-inline"><span><i class="dot" style="background:${COL.inc}"></i>Receitas</span><span><i class="dot" style="background:${COL.exp}"></i>Despesas</span></div></div>
      ${Charts.bars({ labels: hist.map(h => ymLabel(h.ym, true)), highlight: 5, series: [{ name: 'Receitas', color: COL.inc, values: hist.map(h => h.income) }, { name: 'Despesas', color: COL.exp, values: hist.map(h => h.expense) }] })}
    </div>
    <div class="card">
      <div class="card-head"><div><div class="card-title">${icon('shield')}Saúde financeira</div><div class="card-sub">Nota de 0 a 100</div></div><span class="chip ${health.total >= 70 ? 'pos' : health.total >= 50 ? 'warn' : 'neg'}">${health.label}</span></div>
      <div class="score">
        <div class="score-ring">${Charts.ring(health.total)}<div class="val"><div><b data-count="${health.total}" data-fmt="int">${health.total}</b><span>de 100</span></div></div></div>
        <div class="score-items">${health.parts.map(p => `<div class="score-item"><div class="top"><span>${p.key}</span><span class="dim">${p.hint}</span></div>
          ${UI.progress(p.score / p.max, p.score / p.max >= .75 ? '' : p.score / p.max >= .45 ? 'warn' : 'neg')}</div>`).join('')}</div>
      </div>
    </div>
  </div>

  <div class="grid g-2 mt stagger">
    <div class="card">
      <div class="card-head"><div><div class="card-title">${icon('pie')}Para onde foi o dinheiro</div><div class="card-sub">Despesas por categoria</div></div><button class="link" data-go="relatorios" data-tab="categorias">Detalhes</button></div>
      ${top.length ? `<div class="donut-wrap">${Charts.donut({ items: top, center: compactBRL(m.expense), centerSub: 'gasto no mês' })}
        <div class="legend">${top.map(t => `<div class="legend-item"><i class="dot" style="background:${t.color}"></i><span class="name">${esc(t.label)}</span><span class="val money">${BRL0.format(t.value)}</span><span class="pct">${pct(t.value / m.expense)}</span></div>`).join('')}</div></div>`
        : UI.empty('pie', 'Sem despesas neste mês', 'Lance um gasto para ver a distribuição.')}
    </div>
    <div class="card">
      <div class="card-head"><div><div class="card-title">${icon('sparkles')}Análise do mês</div><div class="card-sub">O que os seus números dizem</div></div></div>
      ${insights.map(UI.insight).join('')}
    </div>
  </div>

  <div class="card mt">
    <div class="card-head"><div class="card-title">${icon('list')}Últimas movimentações</div><button class="link" data-go="transacoes">Extrato</button></div>
    ${recent.length ? `<div class="list">${recent.map(t => UI.txRow(t, { showDate: true })).join('')}</div>`
      : UI.empty('list', 'Nenhuma movimentação', 'Toque no + para lançar sua primeira receita ou despesa.', `<button class="btn btn-primary btn-sm" data-new-tx>${icon('plus')}Lançar</button>`)}
  </div>`;
};
