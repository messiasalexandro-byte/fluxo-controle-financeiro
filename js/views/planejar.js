/* =========================================================
   Planejar — Orçamentos (limites do mês) e Metas (objetivos)
   ========================================================= */
Views.planTab = 'orcamentos';

Views.planejar = function (ym) {
  const tabs = UI.tabs('planTabs', [['orcamentos', 'Orçamentos'], ['metas', 'Metas']], this.planTab);
  return tabs + (this.planTab === 'metas' ? this.goals() : this.budgets(ym));
};

/* ---------- Orçamentos ---------- */
Views.budgets = function (ym) {
  const st = Analytics.budgetStatus(ym);
  const total = st.reduce((s, b) => s + b.limit, 0), spent = st.reduce((s, b) => s + b.spent, 0);
  const m = Analytics.month(ym);
  const isCur = ym === currentYM();
  const day = +todayISO().slice(8, 10);
  const dayRatio = isCur ? day / daysInMonth(ym) : 1;
  const daysLeft = isCur ? daysInMonth(ym) - day + 1 : 0;
  const unbudgeted = Object.entries(m.byCat).filter(([k]) => !Store.state.budgets[k]).sort((a, b) => b[1] - a[1]);
  const avg = Analytics.avgByCat(ym, 3);
  const ratio = total ? spent / total : 0;

  const summary = st.length ? `<div class="card">
    <div class="card-head"><div><div class="card-title">${icon('layers')}Resumo dos limites</div><div class="card-sub">${isCur ? `${daysLeft} dias restantes · ritmo ideal ${pct(dayRatio)}` : ymLabel(ym)}</div></div>
      <span class="chip ${ratio > 1 ? 'neg' : isCur && ratio > dayRatio * 1.1 ? 'warn' : 'pos'}">${pct(ratio)} usado</span></div>
    <div class="goal-nums" style="margin-bottom:8px"><b class="money">${BRL.format(spent)}</b><span class="dim money">de ${BRL0.format(total)}</span></div>
    ${UI.progress(ratio, ratio > 1 ? 'neg' : isCur && ratio > dayRatio * 1.1 ? 'warn' : '', isCur ? dayRatio : null, true)}
    <div class="budget-foot"><span>Disponível <b class="money">${BRL.format(Math.max(0, total - spent))}</b></span>${isCur && total > spent ? `<span><b class="money">${BRL0.format((total - spent) / daysLeft)}</b>/dia</span>` : ''}</div>
  </div>` : '';

  return `
  ${summary}
  <div class="grid g-main mt">
    <div class="card">
      <div class="card-head"><div><div class="card-title">${icon('layers')}Limites por categoria</div><div class="card-sub">${isCur ? 'A marca mostra o ritmo ideal até hoje' : ymLabel(ym)}</div></div>
        <div style="display:flex;gap:6px"><button class="btn btn-sm" id="btnSuggest" title="Calcula pela média dos últimos 3 meses">${icon('sparkles')}<span>Sugerir</span></button><button class="btn btn-sm btn-primary" data-new-budget aria-label="Adicionar orçamento">${icon('plus')}</button></div></div>
      ${st.length ? st.map(b => {
        const ahead = isCur && b.ratio > .5 && b.ratio > dayRatio * 1.1;
        const cls = b.ratio > 1 ? 'neg' : ahead ? 'warn' : '';
        const status = b.ratio > 1 ? `<span class="chip neg">estourou</span>` : ahead ? `<span class="chip warn">acima do ritmo</span>` : `<span class="chip pos">no controle</span>`;
        return `<div class="budget-row clickable" data-edit-budget="${b.cid}" style="cursor:pointer">
          <div class="budget-top">${UI.catIco(b.cat)}<div class="budget-name">${esc(b.cat.name)}<div class="row-sub">${status}${avg[b.cid] ? `<span>média <span class="money">${BRL0.format(avg[b.cid])}</span></span>` : ''}</div></div>
            <div class="budget-vals"><b class="money">${BRL.format(b.spent)}</b><div class="dim money">de ${BRL0.format(b.limit)}</div></div></div>
          ${UI.progress(b.ratio, cls, isCur ? dayRatio : null, true)}
          <div class="budget-foot"><span>${pct(b.ratio)} usado</span><span>${b.left >= 0 ? `Restam <b class="money">${BRL.format(b.left)}</b>${isCur && b.left > 0 ? ` · <span class="money">${BRL0.format(b.left / daysLeft)}</span>/dia` : ''}` : `<span class="neg">Passou <b class="money">${BRL.format(-b.left)}</b></span>`}</span></div>
        </div>`; }).join('')
      : UI.empty('layers', 'Nenhum orçamento definido', 'Toque em "Sugerir" para criar limites com base no seu histórico, ou em + para definir um.')}
    </div>
    <div>
      <div class="card">
        <div class="card-head"><div><div class="card-title">${icon('alert')}Gastos sem limite</div><div class="card-sub">Categorias com gasto neste mês e sem orçamento</div></div></div>
        ${unbudgeted.length ? `<div class="list">${unbudgeted.map(([k, v]) => { const c = Store.cat(k); return `<div class="row">${UI.catIco(c, 'sm')}<div class="row-main"><div class="row-title">${esc(c.name)}</div><div class="row-sub">${avg[k] ? 'média <span class="money">' + BRL0.format(avg[k]) + '</span>' : 'sem histórico'}</div></div><div class="row-right"><div class="row-amount money">${BRL.format(v)}</div><button class="pay-btn" data-edit-budget="${k}">Definir limite</button></div></div>`; }).join('')}</div>`
          : UI.allGood('Todos os gastos deste mês têm limite.')}
      </div>
      <div class="card mt">
        <div class="card-title" style="margin-bottom:8px">${icon('info')}Como usar bem</div>
        <div class="insight-text" style="font-size:13px">Comece pelas categorias <b>variáveis</b> (mercado, restaurantes, lazer, compras): é nelas que dá para economizar. Revise os limites a cada 3 meses e mantenha a soma abaixo de <b>80% da renda</b>, para sobrar pelo menos 20% para poupar.</div>
      </div>
    </div>
  </div>`;
};

/* ---------- Metas ---------- */
Views.goals = function () {
  const gs = Store.state.goals;
  const tot = gs.reduce((s, g) => s + g.target, 0), saved = gs.reduce((s, g) => s + g.saved, 0);
  const monthly = gs.filter(g => g.saved < g.target && g.deadline).reduce((s, g) => s + (g.target - g.saved) / Math.max(1, Math.ceil(daysBetween(todayISO(), g.deadline) / 30)), 0);
  const avgNet = Analytics.history(addMonths(currentYM(), -1), 3).reduce((s, m) => s + m.net, 0) / 3;
  const ok = avgNet >= monthly;
  return `
  <div class="grid g-kpi">
    ${UI.kpi({ label: 'Guardado', value: saved, ic: 'piggy', color: 'var(--pos)', foot: `${pct(tot ? saved / tot : 0)} do total` })}
    ${UI.kpi({ label: 'Objetivo total', value: tot, ic: 'target', color: 'var(--blue)', foot: `${plural(gs.length, 'meta', 'metas')} · ${plural(gs.filter(g => g.saved >= g.target).length, 'concluída', 'concluídas')}` })}
    ${UI.kpi({ label: 'Aporte necessário', value: monthly, ic: 'calendar', color: 'var(--amber)', foot: 'por mês, para cumprir os prazos' })}
    ${UI.kpi({ label: 'Sua sobra média', value: avgNet, ic: 'trend', color: ok ? 'var(--pos)' : 'var(--red)', foot: ok ? '<span class="chip pos">metas cabem no bolso</span>' : '<span class="chip neg">ajuste prazos ou gastos</span>' })}
  </div>
  <div class="grid g-3 mt">
    ${gs.map(g => {
      const r = Math.min(1, g.saved / g.target); const left = Math.max(0, g.target - g.saved);
      const days = g.deadline ? daysBetween(todayISO(), g.deadline) : null; const months = days != null ? Math.max(1, Math.ceil(days / 30)) : null;
      const done = g.saved >= g.target;
      return `<div class="card goal">
        <div class="goal-top">${UI.catIco({ ico: g.ico, icon: g.icon, color: g.color })}
          <div style="flex:1;min-width:0"><div class="goal-name">${esc(g.name)}</div><div class="card-sub">${g.deadline ? (days >= 0 ? `até ${shortDate(g.deadline)}/${g.deadline.slice(0, 4)} · ${days} dias` : `<span class="neg">prazo vencido</span>`) : 'sem prazo'}</div></div>
          <button class="icon-btn sm" data-edit-goal="${g.id}" aria-label="Editar meta">${icon('edit')}</button></div>
        <div class="goal-nums"><b class="money">${BRL.format(g.saved)}</b><span class="dim money">de ${BRL0.format(g.target)}</span></div>
        <div class="progress lg"><span style="width:${r * 100}%;background:${g.color}"></span></div>
        <div class="goal-meta">
          <div><span>Progresso</span><b>${done ? 'Concluída' : pct(r, 1)}</b></div>
          <div><span>Falta</span><b class="money">${BRL0.format(left)}</b></div>
          <div><span>Por mês</span><b class="money">${months && !done ? BRL0.format(left / months) : '—'}</b></div>
          <div><span>Por semana</span><b class="money">${months && !done && days > 0 ? BRL0.format(left / (days / 7)) : '—'}</b></div>
        </div>
        <div class="goal-actions"><button class="btn btn-sm" data-withdraw="${g.id}">Resgatar</button><button class="btn btn-sm btn-primary" data-contribute="${g.id}">${icon('plus')}Guardar</button></div>
      </div>`; }).join('')}
    <button class="add-tile tall" data-new-goal>${icon('plus')}Nova meta</button>
  </div>`;
};
