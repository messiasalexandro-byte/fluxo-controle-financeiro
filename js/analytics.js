/* =========================================================
   Motor analítico — a "analista financeira" do app
   ========================================================= */
const Analytics = {
  /* Resumo de um mês (regime de competência: compras no cartão contam na data da compra) */
  month(ym) {
    const txs = Store.txOfMonth(ym);
    let income = 0, expense = 0, need = 0, want = 0, pendingIn = 0, pendingOut = 0, fixed = 0;
    const byCat = {};
    for (const t of txs) {
      if (t.type === 'income') { income += t.amount; if (t.paid === false) pendingIn += t.amount; }
      else if (t.type === 'expense') {
        expense += t.amount;
        if (t.paid === false) pendingOut += t.amount;
        if (t.recurringId || t.installment) fixed += t.amount;
        byCat[t.categoryId] = (byCat[t.categoryId] || 0) + t.amount;
        if (Store.cat(t.categoryId).group === 'need') need += t.amount; else want += t.amount;
      }
    }
    const net = income - expense;
    return { ym, income: round2(income), expense: round2(expense), net: round2(net), need, want, fixed, pendingIn, pendingOut,
      savingsRate: income > 0 ? net / income : 0, byCat, count: txs.length };
  },
  history(endYM, n = 6) { return Array.from({ length: n }, (_, i) => this.month(addMonths(endYM, i - n + 1))); },

  avgByCat(ym, n = 3) {
    const hist = this.history(addMonths(ym, -1), n).filter(m => m.count > 0);
    const out = {};
    if (!hist.length) return out;
    hist.forEach(m => Object.entries(m.byCat).forEach(([k, v]) => out[k] = (out[k] || 0) + v / hist.length));
    return out;
  },
  avgExpense(ym, n = 3) {
    const hist = this.history(addMonths(ym, -1), n).filter(m => m.count > 0);
    if (!hist.length) return this.month(ym).expense;
    return hist.reduce((s, m) => s + m.expense, 0) / hist.length;
  },
  avgIncome(ym, n = 3) {
    const hist = this.history(addMonths(ym, -1), n).filter(m => m.count > 0);
    if (!hist.length) return this.month(ym).income;
    return hist.reduce((s, m) => s + m.income, 0) / hist.length;
  },

  /* Projeção de fechamento do mês corrente */
  projection(ym) {
    const m = this.month(ym);
    if (ym !== currentYM()) return { ...m, projExpense: m.expense, projNet: m.net, daily: 0, dailyAllowance: 0 };
    const today = todayISO(); const day = +today.slice(8, 10); const dim = daysInMonth(ym);
    const txs = Store.txOfMonth(ym);
    // Gastos variáveis = não recorrentes e não parcelados, até hoje
    const variable = txs.filter(t => t.type === 'expense' && !t.recurringId && !t.installment && t.date <= today).reduce((s, t) => s + t.amount, 0);
    const known = txs.filter(t => t.type === 'expense' && (t.recurringId || t.installment || t.date > today)).reduce((s, t) => s + t.amount, 0);
    // Mistura o ritmo atual com a média histórica (no início do mês o histórico pesa mais)
    const histVar = this.history(addMonths(ym, -1), 3).filter(h => h.count > 0).map(h => Store.txOfMonth(h.ym).filter(t => t.type === 'expense' && !t.recurringId && !t.installment).reduce((s, t) => s + t.amount, 0));
    const histDaily = histVar.length ? histVar.reduce((s, v) => s + v, 0) / histVar.length / dim : variable / day;
    const w = day / dim;
    const daily = w * (variable / day) + (1 - w) * histDaily;
    const projExpense = known + variable + daily * (dim - day);
    const expIncome = Math.max(m.income, this.avgIncome(ym) * (m.income > 0 ? 0 : 1)) || m.income;
    const projNet = expIncome - projExpense;
    const remainingDays = dim - day + 1;
    // Quanto ainda dá para gastar por dia mantendo 20% de poupança
    const target = expIncome * 0.8 - known - variable;
    return { ...m, projExpense, projNet, daily, expIncome, remainingDays, dailyAllowance: Math.max(0, target / remainingDays) };
  },

  /* Livre para gastar no mês: renda prevista − 20% de poupança − despesas já lançadas (inclui fixas, parcelas e cartão) */
  free(ym) {
    const p = this.projection(ym);
    const isCur = ym === currentYM();
    const income = isCur ? (p.expIncome || p.income) : p.income;
    const saveTarget = income * 0.2;
    const budget = income - saveTarget;
    const free = budget - p.expense;
    const dim = daysInMonth(ym), day = isCur ? +todayISO().slice(8, 10) : dim;
    const remainingDays = isCur ? dim - day + 1 : 0;
    return { income, saveTarget, budget, spent: p.expense, free, perDay: isCur && free > 0 ? free / remainingDays : 0, remainingDays, usedRatio: budget > 0 ? p.expense / budget : 1, dayRatio: day / dim, isCur, proj: p };
  },

  /* Próximos vencimentos: lançamentos pendentes e faturas em aberto até N dias (inclui atrasados) */
  upcoming(days = 7) {
    const today = todayISO(), lim = isoAddDays(today, days);
    const items = Store.pending().filter(t => t.date <= lim).map(t => ({ kind: 'tx', date: t.date, amount: t.amount, t }));
    for (const c of Store.state.cards) {
      for (let i = -3; i <= 1; i++) {
        const ym = addMonths(currentYM(), i), due = dateInMonth(ym, c.dueDay);
        const open = round2(Store.invoiceTotal(c.id, ym) - Store.invoicePaid(c.id, ym));
        if (open > 0 && due <= lim) items.push({ kind: 'invoice', date: due, amount: open, card: c, ym });
      }
    }
    return items.sort((a, b) => a.date.localeCompare(b.date));
  },

  /* Regra 50/30/20 */
  rule(ym) {
    const m = this.month(ym); const base = m.income || 1;
    const save = Math.max(0, m.income - m.need - m.want);
    return { need: m.need / base, want: m.want / base, save: save / base, hasIncome: m.income > 0, m };
  },

  /* Reserva de emergência em meses de custo de vida */
  reserveMonths(ym) {
    const avg = this.avgExpense(ym, 3) || 1;
    const reserve = Store.totalBalance(todayISO(), a => a.type !== 'checking') + Math.max(0, Store.totalBalance(todayISO(), a => a.type === 'checking'));
    return { months: reserve / avg, reserve, avg };
  },

  budgetStatus(ym) {
    const m = this.month(ym);
    return Object.entries(Store.state.budgets).filter(([, v]) => v > 0).map(([cid, limit]) => {
      const spent = m.byCat[cid] || 0;
      return { cid, cat: Store.cat(cid), limit, spent, ratio: spent / limit, left: limit - spent };
    }).sort((a, b) => b.ratio - a.ratio);
  },

  cardUsage() {
    const limit = Store.state.cards.reduce((s, c) => s + (+c.limit || 0), 0);
    const used = Store.state.cards.reduce((s, c) => s + Store.cardUsed(c.id), 0);
    return { limit, used, ratio: limit ? used / limit : 0 };
  },

  overdue() { const t = todayISO(); return Store.pending().filter(x => x.date < t && x.type === 'expense'); },

  /* Score de saúde financeira (0–100) */
  health(ym) {
    const hist = this.history(ym, 3).filter(m => m.income > 0);
    const sr = hist.length ? hist.reduce((s, m) => s + m.savingsRate, 0) / hist.length : 0;
    const res = this.reserveMonths(ym);
    const bs = this.budgetStatus(ym);
    const cu = this.cardUsage();
    const od = this.overdue().length;
    const parts = [
      { key: 'Poupança (média 3 meses)', max: 25, score: Math.max(0, Math.min(1, sr / 0.2)) * 25, hint: pct(sr) + ' · meta 20%' },
      { key: 'Reserva de emergência', max: 25, score: Math.min(1, res.months / 6) * 25, hint: NUM.format(res.months) + ' meses · meta 6' },
      { key: 'Orçamentos', max: 20, score: bs.length ? (bs.filter(b => b.ratio <= 1).length / bs.length) * 20 : 10, hint: bs.length ? `${bs.filter(b => b.ratio <= 1).length}/${bs.length} dentro do limite` : 'Defina orçamentos' },
      { key: 'Uso do cartão', max: 15, score: cu.limit ? Math.max(0, Math.min(1, (0.9 - cu.ratio) / 0.6)) * 15 : 15, hint: cu.limit ? pct(cu.ratio) + ' do limite' : 'Sem cartões' },
      { key: 'Contas em dia', max: 15, score: Math.max(0, 15 - od * 5), hint: od ? `${od} conta(s) atrasada(s)` : 'Nenhum atraso' },
    ];
    const total = Math.round(parts.reduce((s, p) => s + p.score, 0));
    const label = total >= 85 ? 'Excelente' : total >= 70 ? 'Saudável' : total >= 50 ? 'Atenção' : 'Crítica';
    return { total, label, parts };
  },

  /* Insights automáticos */
  insights(ym) {
    const out = [];
    const m = this.month(ym);
    const prev = this.month(addMonths(ym, -1));
    const avg = this.avgByCat(ym, 3);
    const isCur = ym === currentYM();
    const proj = this.projection(ym);

    if (isCur && m.income > 0) {
      out.push(proj.projNet >= 0
        ? { type: 'pos', icon: 'trend', title: `Projeção de fechamento: ${BRL0.format(proj.projNet)} positivos`, text: `No ritmo atual (${BRL0.format(proj.daily)}/dia em gastos variáveis), você deve fechar o mês no azul. Dá para gastar até ${BRL0.format(proj.dailyAllowance)}/dia mantendo 20% de poupança.` }
        : { type: 'neg', icon: 'trendDown', title: `Projeção de déficit: ${BRL0.format(proj.projNet)}`, text: `No ritmo atual o mês fecha negativo. Reduza os gastos variáveis para cerca de ${BRL0.format(Math.max(0, proj.dailyAllowance))}/dia.` });
    }

    // Categoria fora da curva
    const spikes = Object.entries(m.byCat).map(([k, v]) => ({ k, v, a: avg[k] || 0 })).filter(x => x.a > 50 && x.v > x.a * 1.2 && x.v - x.a > 80).sort((a, b) => (b.v - b.a) - (a.v - a.a));
    if (spikes[0]) {
      const s = spikes[0]; const c = Store.cat(s.k);
      out.push({ type: 'warn', icon: 'alert', title: `${c.name} ${pct(s.v / s.a - 1)} acima da média`, text: `Você gastou ${BRL0.format(s.v)} contra uma média de ${BRL0.format(s.a)} nos últimos 3 meses (+${BRL0.format(s.v - s.a)}).` });
    }
    const drops = Object.entries(avg).map(([k, a]) => ({ k, a, v: m.byCat[k] || 0 })).filter(x => x.a > 100 && x.v < x.a * 0.7);
    if (drops[0] && !isCur) {
      const d = drops.sort((a, b) => (b.a - b.v) - (a.a - a.v))[0]; const c = Store.cat(d.k);
      out.push({ type: 'pos', icon: 'sparkles', title: `Economia em ${c.name}`, text: `${BRL0.format(d.a - d.v)} a menos que sua média recente. Que tal direcionar essa sobra para uma meta?` });
    }

    // Orçamentos
    const bs = this.budgetStatus(ym);
    const over = bs.filter(b => b.ratio > 1);
    const near = bs.filter(b => b.ratio > .85 && b.ratio <= 1);
    if (over.length) out.push({ type: 'neg', icon: 'alert', title: `${over.length} orçamento(s) estourado(s)`, text: over.slice(0, 3).map(b => `${b.cat.name} (+${BRL0.format(-b.left)})`).join(', ') + '.' });
    else if (near.length && isCur) out.push({ type: 'warn', icon: 'bell', title: `${near[0].cat.name} perto do limite`, text: `Restam ${BRL0.format(near[0].left)} de ${BRL0.format(near[0].limit)} no orçamento.` });

    // 50/30/20
    const r = this.rule(ym);
    if (r.hasIncome && r.want > 0.35) out.push({ type: 'warn', icon: 'pie', title: `Desejos consomem ${pct(r.want)} da renda`, text: 'A regra 50/30/20 sugere até 30%. Reveja restaurantes, compras e assinaturas.' });
    if (r.hasIncome && r.need > 0.6) out.push({ type: 'warn', icon: 'pie', title: `Gastos essenciais em ${pct(r.need)} da renda`, text: 'Acima de 50–60% deixa pouco espaço para poupar. Avalie renegociar moradia, contas e transporte.' });

    // Reserva
    const res = this.reserveMonths(ym);
    if (res.months < 3) out.push({ type: 'neg', icon: 'shield', title: `Reserva cobre só ${NUM.format(res.months)} meses`, text: `O ideal são 6 meses do seu custo de vida (≈ ${BRL0.format(res.avg * 6)}). Priorize a reserva antes de investimentos de risco.` });
    else if (res.months < 6) out.push({ type: 'info', icon: 'shield', title: `Reserva de emergência: ${NUM.format(res.months)} meses`, text: `Faltam ${BRL0.format(Math.max(0, res.avg * 6 - res.reserve))} para atingir 6 meses de custo de vida.` });
    else out.push({ type: 'pos', icon: 'shield', title: `Reserva sólida: ${NUM.format(res.months)} meses`, text: 'Sua reserva cobre mais de 6 meses. O excedente pode buscar mais rentabilidade.' });

    // Cartão
    const cu = this.cardUsage();
    if (cu.ratio > 0.5) out.push({ type: 'warn', icon: 'card', title: `${pct(cu.ratio)} do limite do cartão comprometido`, text: 'Acima de 30–50% aumenta o risco de endividamento. Evite novas parcelas.' });

    // Assinaturas
    const subs = m.byCat['c-assinaturas'] || 0;
    if (subs > 0) out.push({ type: 'info', icon: 'repeat', title: `Assinaturas: ${BRL0.format(subs * 12)}/ano`, text: `Você paga ${BRL.format(subs)} por mês em assinaturas. Cancele as que não usa há 30 dias.` });

    // Atrasos
    const od = this.overdue();
    if (od.length) out.push({ type: 'neg', icon: 'clock', title: `${od.length} conta(s) em atraso`, text: `Total de ${BRL.format(od.reduce((s, t) => s + t.amount, 0))}. Atrasos geram multa e juros — pague o quanto antes.` });

    // Evolução vs mês anterior
    if (prev.expense > 0 && m.expense > 0 && !isCur) {
      const d = m.expense / prev.expense - 1;
      if (Math.abs(d) > 0.08) out.push({ type: d > 0 ? 'warn' : 'pos', icon: d > 0 ? 'trend' : 'trendDown', title: `Despesas ${d > 0 ? 'subiram' : 'caíram'} ${pct(Math.abs(d))} vs mês anterior`, text: `${BRL0.format(m.expense)} em ${ymLabel(ym)} contra ${BRL0.format(prev.expense)} em ${ymLabel(addMonths(ym, -1))}.` });
    }

    // Metas
    Store.state.goals.filter(g => g.saved < g.target && g.deadline).slice(0, 1).forEach(g => {
      const months = Math.max(1, Math.ceil(daysBetween(todayISO(), g.deadline) / 30));
      out.push({ type: 'info', icon: 'target', title: `${g.name}: aporte ${BRL0.format((g.target - g.saved) / months)}/mês`, text: `Esse é o valor mensal necessário para chegar a ${BRL0.format(g.target)} até ${shortDate(g.deadline)}/${g.deadline.slice(0, 4)}.` });
    });

    if (!out.length) out.push({ type: 'info', icon: 'sparkles', title: 'Comece registrando suas movimentações', text: 'Quanto mais dados, mais precisas ficam as análises e projeções.' });
    return out;
  },
};
