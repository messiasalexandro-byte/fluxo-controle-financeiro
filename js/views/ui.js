/* =========================================================
   Componentes de interface compartilhados pelas telas
   ========================================================= */
const COL = { inc: 'var(--brand)', exp: 'var(--red)', need: '#3E7CB1', want: '#CF6A9F', save: 'var(--brand)', amber: '#D9941E' };

const UI = {
  catIco(c, cls = '') {
    const color = c?.color || '#8A97A0';
    return `<div class="cat-ico ${cls}" style="background:${hexA(color, .14)};color:${color}">${catGlyph(c)}</div>`;
  },
  empty(ic, title, text, btn = '') {
    return `<div class="empty">${icon(ic)}<h4>${title}</h4><p>${text}</p>${btn}</div>`;
  },
  allGood(text) { return `<div class="all-good"><div class="ok">${icon('check')}</div><div>${text}</div></div>`; },

  /* Linha de transação */
  txRow(t, opts = {}) {
    const today = todayISO();
    let c, sub = [];
    if (t.type === 'transfer') {
      c = { ico: 'swap', color: '#3E7CB1' };
      sub.push(`${esc(Store.acc(t.accountId)?.name || '?')} → ${esc(Store.acc(t.toAccountId)?.name || '?')}`);
    } else if (t.type === 'cardpay') {
      c = { ico: 'card', color: '#5B6CC9' };
      sub.push(`Pagamento de fatura · ${esc(Store.acc(t.accountId)?.name || '')}`);
    } else {
      c = Store.cat(t.categoryId);
      sub.push(esc(c.name));
      if (t.cardId) sub.push(esc(Store.card(t.cardId)?.name || 'Cartão'));
      else if (Store.acc(t.accountId)) sub.push(esc(Store.acc(t.accountId).name));
    }
    if (opts.showDate) sub.unshift(shortDate(t.date));
    const tags = [];
    if (t.recurringId) tags.push(`<span class="tag">fixa</span>`);
    if (t.installment) tags.push(`<span class="tag">${t.installment.n}/${t.installment.total}</span>`);
    if (t.paid === false) tags.push(t.date < today ? `<span class="tag late">atrasada</span>` : `<span class="tag pending">pendente</span>`);
    const sign = t.type === 'income' ? '+' : t.type === 'expense' ? '−' : '';
    const cls = t.type === 'income' ? 'pos' : t.type === 'expense' ? '' : 'muted';
    return `<div class="row clickable" data-edit="${t.id}">
      ${UI.catIco(c)}
      <div class="row-main"><div class="row-title">${esc(t.desc)}</div><div class="row-sub">${sub.join(' · ')} ${tags.join(' ')}</div></div>
      <div class="row-right">
        <div class="row-amount ${cls}"><span class="money">${sign} ${BRL.format(t.amount)}</span></div>
        ${t.paid === false && opts.payBtn !== false ? `<button class="pay-btn" data-pay="${t.id}">${t.type === 'income' ? 'Receber' : 'Pagar'}</button>` : ''}
      </div>
    </div>`;
  },

  /* Linha de vencimento (conta pendente ou fatura) */
  dueRow(it) {
    const today = todayISO(); const d = parseISO(it.date);
    const state = it.date < today ? 'late' : it.date === today ? 'today' : '';
    const when = it.date < today ? `atrasada há ${plural(daysBetween(it.date, today), 'dia', 'dias')}` : it.date === today ? 'vence hoje' : `vence em ${plural(daysBetween(today, it.date), 'dia', 'dias')}`;
    const date = `<div class="due-date"><b>${d.getDate()}</b><span>${MONTHS_S[d.getMonth()]}</span></div>`;
    if (it.kind === 'invoice') {
      return `<div class="row clickable ${state}" data-invoice="${it.card.id}" data-ym="${it.ym}">${date}
        <div class="row-main"><div class="row-title">Fatura ${esc(it.card.name)}</div><div class="row-sub">${when}</div></div>
        <div class="row-right"><div class="row-amount"><span class="money">− ${BRL.format(it.amount)}</span></div><button class="pay-btn" data-pay-invoice="${it.card.id}" data-ym="${it.ym}">Pagar</button></div></div>`;
    }
    const t = it.t; const inc = t.type === 'income';
    return `<div class="row clickable ${inc ? '' : state}" data-edit="${t.id}">${date}
      <div class="row-main"><div class="row-title">${esc(t.desc)}</div><div class="row-sub">${inc ? (it.date <= today ? 'a receber' : `entra em ${plural(daysBetween(today, it.date), 'dia', 'dias')}`) : when} · ${esc(Store.cat(t.categoryId).name)}</div></div>
      <div class="row-right"><div class="row-amount ${inc ? 'pos' : ''}"><span class="money">${inc ? '+' : '−'} ${BRL.format(t.amount)}</span></div><button class="pay-btn" data-pay="${t.id}">${inc ? 'Receber' : 'Pagar'}</button></div></div>`;
  },

  kpi({ label, value, ic, color = 'var(--ink-3)', foot = '', spark = '', fmt = 'brl', cls = '' }) {
    return `<div class="card kpi">
      <div class="kpi-label" style="color:${color}">${icon(ic)}<span style="color:var(--ink-3)">${label}</span></div>
      <div class="kpi-value money ${cls}" data-count="${value}" data-fmt="${fmt}">${fmt === 'pct' ? pct(value, 1) : BRL.format(value)}</div>
      <div class="kpi-foot">${foot}</div>${spark}
    </div>`;
  },
  delta(cur, prev, invert = false) {
    if (!prev) return `<span class="chip neutral">sem histórico</span>`;
    const d = cur / prev - 1; const good = invert ? d <= 0 : d >= 0;
    return `<span class="chip ${good ? 'pos' : 'neg'}">${icon(d >= 0 ? 'up' : 'down')}${pct(Math.abs(d))}</span><span>vs mês anterior</span>`;
  },
  progress(ratio, cls = '', mark = null, lg = false) {
    return `<div class="progress-wrap"><div class="progress ${lg ? 'lg' : ''} ${cls}"><span style="width:${Math.min(100, Math.max(0, ratio * 100))}%"></span></div>${mark != null ? `<i class="mark" style="left:${Math.min(100, mark * 100)}%"></i>` : ''}</div>`;
  },
  insight(i) { return `<div class="insight ${i.type}"><div class="insight-ico">${icon(i.icon)}</div><div><div class="insight-title">${esc(i.title)}</div><div class="insight-text">${esc(i.text)}</div></div></div>`; },
  tabs(id, list, cur) { return `<div class="tabs" id="${id}" role="tablist">${list.map(([k, l]) => `<button role="tab" data-tab="${k}" aria-selected="${k === cur}" class="${k === cur ? 'active' : ''}">${l}</button>`).join('')}</div>`; },
};

/* Objeto que reúne as telas; cada arquivo em js/views/ acrescenta a sua */
const Views = {};
