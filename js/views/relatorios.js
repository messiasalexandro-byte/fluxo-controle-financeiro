/* =========================================================
   Relatórios — evolução, categorias, patrimônio, 50/30/20, cartões
   ========================================================= */
/* RELATÓRIOS*/
Views.reportTab = 'anual';
Views.reports = function (ym) {
    const tabs = [['anual', 'Evolução anual'], ['categorias', 'Categorias'], ['patrimonio', 'Patrimônio'], ['regra', 'Regra 50/30/20'], ['cartoes', 'Cartões']];
    let body = '';
    const t = this.reportTab;
    if (t === 'anual') {
      const hAll = Analytics.history(ym, 12);
      const firstIdx = Math.max(0, Math.min(hAll.length - 1, hAll.findIndex(m => m.income || m.expense)));
      const h = hAll.slice(firstIdx < 0 ? 0 : firstIdx);
      const nMeses = h.filter(m => m.income || m.expense).length || 1;
      const totI = h.reduce((s, m) => s + m.income, 0), totE = h.reduce((s, m) => s + m.expense, 0);
      body = `<div class="grid g-kpi stagger">
        ${UI.kpi({ label: `Receitas (${h.length} ${h.length === 1 ? 'mês' : 'meses'})`, value: totI, ic: 'up', color: COL.inc, foot: `média ${BRL0.format(totI / nMeses)}/mês` })}
        ${UI.kpi({ label: `Despesas (${h.length} ${h.length === 1 ? 'mês' : 'meses'})`, value: totE, ic: 'down', color: COL.exp, foot: `média ${BRL0.format(totE / nMeses)}/mês` })}
        ${UI.kpi({ label: 'Resultado acumulado', value: totI - totE, ic: 'piggy', color: 'var(--brand)', foot: `poupança de ${pct(totI ? (totI - totE) / totI : 0)}` })}
        ${UI.kpi({ label: 'Melhor mês', value: Math.max(...h.map(m => m.net)), ic: 'trend', color: '#2B9BC8', foot: ymLabel(h.reduce((a, b) => b.net > a.net ? b : a).ym) })}
      </div>
      <div class="card mt"><div class="card-head"><div class="card-title">${icon('chart')}Receitas, despesas e resultado</div><div class="chart-legend-inline"><span><i class="dot" style="background:${COL.inc}"></i>Receitas</span><span><i class="dot" style="background:${COL.exp}"></i>Despesas</span></div></div>
        ${Charts.bars({ labels: h.map(m => ymLabel(m.ym, true)), highlight: h.length - 1, height: 270, series: [{ name: 'Receitas', color: COL.inc, values: h.map(m => m.income) }, { name: 'Despesas', color: COL.exp, values: h.map(m => m.expense) }] })}</div>
      <div class="card mt"><div class="card-title" style="margin-bottom:10px">${icon('list')}Demonstrativo mensal</div><div class="table-wrap"><table class="table"><thead><tr><th>Mês</th><th class="r">Resultado</th><th class="r">Receitas</th><th class="r">Despesas</th><th class="r">Poupança</th><th class="r">Essenciais</th><th class="r">Desejos</th></tr></thead><tbody>
        ${h.slice().reverse().filter(m => m.income || m.expense).map(m => `<tr><td style="text-transform:capitalize"><b>${ymLabel(m.ym)}</b></td><td class="r num money ${m.net >= 0 ? 'pos' : 'neg'}"><b>${BRL.format(m.net)}</b></td><td class="r num money">${BRL.format(m.income)}</td><td class="r num money">${BRL.format(m.expense)}</td><td class="r"><span class="chip ${m.savingsRate >= .2 ? 'pos' : m.savingsRate >= 0 ? 'warn' : 'neg'}">${pct(m.savingsRate)}</span></td><td class="r num money">${BRL0.format(m.need)}</td><td class="r num money">${BRL0.format(m.want)}</td></tr>`).join('')}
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
        ${keys.map(x => { const pr = ym === currentYM() ? (+todayISO().slice(8, 10)) / daysInMonth(ym) : 1; const d = x.a ? x.v / (x.a * pr) - 1 : null; return `<tr><td><b>${esc(x.c.name)}</b></td><td><span class="tag">${GROUPS[x.c.group] || '—'}</span></td><td class="r num money"><b>${BRL.format(x.v)}</b></td><td class="r num money muted">${BRL.format(x.p)}</td><td class="r num money muted">${BRL.format(x.a)}</td><td class="r">${d == null ? '<span class="chip neutral">novo</span>' : `<span class="chip ${d > .1 ? 'neg' : d < -.1 ? 'pos' : 'neutral'}">${d > 0 ? '+' : ''}${pct(d)}</span>`}</td><td class="r num">${pct(m.expense ? x.v / m.expense : 0, 1)}</td></tr>`; }).join('')}
      </tbody></table></div></div>`;
    } else if (t === 'patrimonio') {
      const months = Array.from({ length: 12 }, (_, i) => addMonths(ym, i - 11));
      const end = mm => mm === currentYM() ? todayISO() : dateInMonth(mm, 31);
      const nw = months.map(mm => Store.netWorth(end(mm)));
      const liq = months.map(mm => Store.liquidBalance(end(mm)));
      const inv = months.map(mm => Store.totalBalance(end(mm), a => a.type === 'investment'));
      const first = nw.find(v => v !== nw[0]) !== undefined ? nw[0] : nw[0];
      const growth = nw[11] - first;
      body = `<div class="grid g-kpi stagger">
        ${UI.kpi({ label: 'Patrimônio líquido', value: nw[11], ic: 'trend', color: 'var(--brand)', foot: `${growth >= 0 ? '+' : ''}${BRL0.format(growth)} em 12 meses` })}
        ${UI.kpi({ label: 'Liquidez (contas + poupança)', value: liq[11], ic: 'wallet', color: COL.inc, foot: 'disponível rapidamente' })}
        ${UI.kpi({ label: 'Investimentos', value: inv[11], ic: 'coins', color: COL.need, foot: `${pct(nw[11] ? inv[11] / nw[11] : 0)} do patrimônio` })}
        ${UI.kpi({ label: 'Dívidas em cartão', value: Store.state.cards.reduce((s, c) => s + Store.cardDebt(c.id, end(ym)), 0), ic: 'card', color: COL.exp, foot: 'inclui parcelas futuras' })}
      </div>
      <div class="card mt"><div class="card-head"><div class="card-title">${icon('trend')}Evolução patrimonial</div><div class="chart-legend-inline"><span><i class="dot" style="background:${'var(--brand)'}"></i>Patrimônio</span><span><i class="dot" style="background:${COL.inc}"></i>Liquidez</span><span><i class="dot" style="background:${COL.need}"></i>Investimentos</span></div></div>
        ${Charts.line({ labels: months.map(mm => ymLabel(mm, true)), height: 290, series: [{ name: 'Patrimônio', color: 'var(--brand)', values: nw, width: 3 }, { name: 'Liquidez', color: COL.inc, values: liq, width: 2 }, { name: 'Investimentos', color: COL.need, values: inv, width: 2 }] })}</div>`;
    } else if (t === 'regra') {
      const r = Analytics.rule(ym);
      const bar = (label, val, ideal, color, desc) => `<div class="rule-item"><div class="top"><span><b>${label}</b> <span class="dim">· ideal ${pct(ideal)}</span></span><b class="num">${pct(val)}</b></div>
        <div class="bar"><span style="width:${Math.min(100, val * 100)}%;background:${color}"></span><i style="left:${ideal * 100}%"></i></div><div class="card-sub" style="margin-top:5px">${desc}</div></div>`;
      const h = Analytics.history(ym, 6);
      body = `<div class="grid g-2 stagger">
        <div class="card"><div class="card-head"><div><div class="card-title">${icon('pie')}Regra 50/30/20 em ${ymLabel(ym)}</div><div class="card-sub">Método de Elizabeth Warren para equilibrar o orçamento</div></div></div>
          ${r.hasIncome ? `<div class="rule-bars">
            ${bar('Necessidades', r.need, .5, COL.need, `Moradia, mercado, contas, transporte, saúde, educação · <b class="money">${BRL.format(r.m.need)}</b>`)}
            ${bar('Desejos', r.want, .3, COL.want, `Restaurantes, lazer, compras, assinaturas, viagens · <b class="money">${BRL.format(r.m.want)}</b>`)}
            ${bar('Poupança e investimentos', r.save, .2, COL.inc, `O que sobra da renda · <b class="money">${BRL.format(Math.max(0, r.m.net))}</b>`)}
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
        ${Charts.bars({ labels: h.map(x => ymLabel(x.ym, true)), highlight: 5, series: [{ name: 'Necessidades', color: COL.need, values: h.map(x => x.need) }, { name: 'Desejos', color: COL.want, values: h.map(x => x.want) }, { name: 'Sobra', color: COL.inc, values: h.map(x => Math.max(0, x.net)) }] })}
        <div class="chart-legend-inline" style="margin-top:8px"><span><i class="dot" style="background:${COL.need}"></i>Necessidades</span><span><i class="dot" style="background:${COL.want}"></i>Desejos</span><span><i class="dot" style="background:${COL.inc}"></i>Sobra</span></div></div>`;
    } else if (t === 'cartoes') {
      const cards = Store.state.cards;
      const months = Array.from({ length: 6 }, (_, i) => addMonths(ym, i - 2));
      body = cards.length ? `<div class="card"><div class="card-head"><div><div class="card-title">${icon('card')}Faturas por mês</div><div class="card-sub">Inclui parcelas já comprometidas nos próximos meses</div></div></div>
        ${Charts.bars({ labels: months.map(mm => ymLabel(mm, true)), highlight: 2, series: cards.map((c, i) => ({ name: c.name, color: c.color, values: months.map(mm => Store.invoiceTotal(c.id, mm)) })) })}
        <div class="chart-legend-inline" style="margin-top:8px">${cards.map(c => `<span><i class="dot" style="background:${c.color}"></i>${esc(c.name)}</span>`).join('')}</div></div>
        <div class="card mt"><div class="card-title" style="margin-bottom:10px">${icon('layers')}Compras parceladas ativas</div>
        ${(() => { const groups = {}; Store.state.transactions.filter(x => x.installment && x.cardId).forEach(x => (groups[x.installment.groupId] = groups[x.installment.groupId] || []).push(x));
          const rows = Object.values(groups).map(g => { const fut = g.filter(x => x.date > todayISO()); return { g, fut, first: g[0] }; }).filter(x => x.fut.length);
          return rows.length ? `<div class="table-wrap"><table class="table"><thead><tr><th>Compra</th><th>Cartão</th><th class="r">Parcela</th><th class="r">Restantes</th><th class="r">Saldo a pagar</th></tr></thead><tbody>${rows.map(x => `<tr><td><b>${esc(x.first.desc.replace(/\s*\(\d+\/\d+\)$/, ''))}</b></td><td>${esc(Store.card(x.first.cardId)?.name || '')}</td><td class="r num money">${BRL.format(x.first.amount)}</td><td class="r">${x.fut.length}x</td><td class="r num money"><b>${BRL.format(x.fut.reduce((s, y) => s + y.amount, 0))}</b></td></tr>`).join('')}</tbody></table></div>` : UI.empty('check', 'Sem parcelas futuras', 'Nenhuma compra parcelada em aberto.'); })()}
        </div>` : UI.empty('card', 'Nenhum cartão cadastrado', 'Cadastre seus cartões em Contas.');
    }
    return `<div class="tabs" id="reportTabs">${tabs.map(([k, l]) => `<button data-tab="${k}" class="${k === t ? 'active' : ''}">${l}</button>`).join('')}</div><div id="reportBody">${body}</div>`;
};

