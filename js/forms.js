/* =========================================================
   Modais e formulários
   ========================================================= */
const Modal = {
  onClose: null,
  lastFocus: null,
  open({ title, body, foot = '', wide = false, onMount }) {
    const m = $('#modal');
    if (!this.isOpen()) this.lastFocus = document.activeElement;
    m.classList.toggle('wide', wide);
    m.setAttribute('aria-label', title.replace(/<[^>]+>/g, ''));
    m.innerHTML = `<div class="sheet-handle" aria-hidden="true"></div><div class="modal-head"><h3>${title}</h3><button class="icon-btn sm" data-close aria-label="Fechar">${icon('x')}</button></div>
      <div class="modal-body">${body}</div>${foot ? `<div class="modal-foot">${foot}</div>` : ''}`;
    m.scrollTop = 0;
    $('#modalBackdrop').classList.add('open');
    document.body.style.overflow = 'hidden';
    m.querySelector('[data-close]').onclick = () => this.close();
    onMount?.(m);
    // No celular, não abre o teclado sozinho (exceto no campo de valor do lançamento rápido)
    const touch = matchMedia('(hover: none)').matches;
    setTimeout(() => { const f = m.querySelector(touch ? '[data-autofocus-touch]' : '[autofocus],[data-autofocus-touch]'); f?.focus(); }, 120);
  },
  close() {
    $('#modalBackdrop').classList.remove('open'); document.body.style.overflow = '';
    Tip.hide(); this.onClose?.(); this.onClose = null;
    try { this.lastFocus?.focus?.({ preventScroll: true }); } catch { }
  },
  isOpen() { return $('#modalBackdrop').classList.contains('open'); },
  confirm(title, text, ok = 'Confirmar', danger = true, cancel = 'Cancelar') {
    return new Promise(res => {
      this.open({
        title, body: `<p class="muted" style="margin:4px 0 8px">${text}</p>`,
        foot: `<button class="btn" data-no>${cancel}</button><button class="btn ${danger ? 'btn-danger' : 'btn-primary'}" data-yes>${ok}</button>`,
        onMount: m => {
          m.querySelector('[data-no]').onclick = () => { this.close(); res(false); };
          m.querySelector('[data-yes]').onclick = () => { this.close(); res(true); };
        },
      });
    });
  },
};
$('#modalBackdrop').addEventListener('mousedown', e => { if (e.target.id === 'modalBackdrop') Modal.close(); });

/* Arrastar a folha para baixo para fechar (celular) */
(() => {
  const m = $('#modal'); let y0 = null, dy = 0;
  m.addEventListener('touchstart', e => {
    if (!e.target.closest('.modal-head, .sheet-handle') || e.target.closest('button')) return;
    y0 = e.touches[0].clientY; dy = 0; m.classList.add('dragging');
  }, { passive: true });
  m.addEventListener('touchmove', e => {
    if (y0 == null) return;
    dy = Math.max(0, e.touches[0].clientY - y0);
    m.style.transform = `translateY(${dy}px)`;
  }, { passive: true });
  m.addEventListener('touchend', () => {
    if (y0 == null) return;
    m.classList.remove('dragging'); m.style.transform = '';
    if (dy > 110) Modal.close();
    y0 = null;
  });
})();

/* Ícone escolhido num seletor de ícones */
function iconGrid(id, current) {
  return `<div class="icon-grid" id="${id}" role="radiogroup">${CAT_ICON_KEYS.map(k => `<button type="button" role="radio" aria-checked="${k === current}" aria-label="${k.slice(2)}" data-ico="${k}" class="${k === current ? 'active' : ''}">${icon(k)}</button>`).join('')}</div>`;
}
function bindIconGrid(root, id, onPick) {
  $('#' + id, root).onclick = e => { const b = e.target.closest('[data-ico]'); if (!b) return; $$('#' + id + ' button', root).forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-checked', x === b); }); onPick(b.dataset.ico); };
}

const Forms = {
  sourceOptions(sel, includeCards = true) {
    return `<optgroup label="Contas">${Store.state.accounts.map(a => `<option value="acc:${a.id}" ${sel === 'acc:' + a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join('')}</optgroup>
      ${includeCards && Store.state.cards.length ? `<optgroup label="Cartões de crédito">${Store.state.cards.map(c => `<option value="card:${c.id}" ${sel === 'card:' + c.id ? 'selected' : ''}>Cartão · ${esc(c.name)}</option>`).join('')}</optgroup>` : ''}`;
  },
  accOptions(sel) { return Store.state.accounts.map(a => `<option value="${a.id}" ${sel === a.id ? 'selected' : ''}>${esc(a.name)}</option>`).join(''); },

  /* Categorias mais usadas nos últimos 90 dias (para o lançamento rápido) */
  topCats(type, n = 6) {
    const from = isoAddDays(todayISO(), -90); const cnt = {};
    Store.state.transactions.forEach(t => { if (t.type === type && t.date >= from && t.categoryId) cnt[t.categoryId] = (cnt[t.categoryId] || 0) + 1; });
    const cats = Store.cats(type);
    return [...cats].sort((a, b) => (cnt[b.id] || 0) - (cnt[a.id] || 0)).slice(0, n);
  },

  /* ---------- Transação (lançamento rápido) ---------- */
  transaction(id = null, preset = {}) {
    const t = id ? Store.state.transactions.find(x => x.id === id) : null;
    if (t && t.type === 'cardpay') return this.cardpayView(t);
    const st = { type: t?.type || preset.type || 'expense', categoryId: t?.categoryId || null, showAll: !!t, date: t?.date || preset.date || todayISO() };
    const lastSrc = Store.state.settings.lastSrc;
    const validSrc = v => { const [k, i] = (v || '').split(':'); return k === 'card' ? !!Store.card(i) : !!Store.acc(i); };
    const defaultSrc = t ? (t.cardId ? 'card:' + t.cardId : 'acc:' + t.accountId) : (validSrc(lastSrc) ? lastSrc : 'acc:' + (Store.state.accounts[0]?.id || ''));
    const recents = [...new Set(Store.state.transactions.slice(-300).reverse().map(x => x.desc))].slice(0, 60);

    const body = `
      <div class="segmented" id="txType" role="tablist">${[['expense', 'Despesa'], ['income', 'Receita'], ['transfer', 'Transferência']].map(([v, l]) => `<button type="button" role="tab" data-v="${v}" class="${st.type === v ? 'active' : ''}" ${t && t.type !== v ? 'disabled' : ''}>${l}</button>`).join('')}</div>
      <div class="amount-wrap"><input class="amount-input" id="txAmount" inputmode="decimal" enterkeyhint="done" placeholder="R$ 0,00" aria-label="Valor" value="${t ? BRL.format(t.amount) : ''}" data-autofocus-touch autofocus><div class="hint" id="txHint"></div></div>
      <div class="form-grid">
        <div class="field full" id="catField"><span class="lbl">Categoria</span><div class="cat-chips" id="catPicker"></div></div>
        <div class="field full"><label for="txDesc">Descrição</label><input class="input" id="txDesc" placeholder="Ex.: Mercado, salário, Uber" value="${esc(t?.desc || '')}" list="descList" autocomplete="off"><datalist id="descList">${recents.map(d => `<option value="${esc(d)}">`).join('')}</datalist></div>
        <div class="field full"><span class="lbl">Data</span><div class="date-chips" id="dateChips">
          <button type="button" class="fchip" data-d="0">Hoje</button><button type="button" class="fchip" data-d="-1">Ontem</button>
          <input class="input" type="date" id="txDate" value="${st.date}" aria-label="Outra data"></div></div>
        <div class="field" id="srcField"><label for="txSrc" id="srcLabel">Pago com</label><select class="select" id="txSrc"></select></div>
        <div class="field" id="dstField" hidden><label for="txDst">Para a conta</label><select class="select" id="txDst">${this.accOptions(t?.toAccountId || Store.state.accounts[1]?.id)}</select></div>
      </div>
      <details class="more-opts" ${t && (t.notes || t.paid === false) ? 'open' : ''}><summary>${icon('right')}Mais opções</summary>
        <div class="form-grid">
          <label class="switch full" id="paidSwitch"><input type="checkbox" id="txPaid" ${t?.paid === false ? '' : 'checked'}><span class="tg"></span><span id="paidLbl">Já foi pago</span></label>
          ${!t ? `<div class="field" id="instField"><label for="txInst">Parcelar</label><select class="select" id="txInst">${Array.from({ length: 24 }, (_, i) => `<option value="${i + 1}">${i === 0 ? 'À vista' : `${i + 1}x`}</option>`).join('')}</select></div>
          <label class="switch" id="recSwitch"><input type="checkbox" id="txRec"><span class="tg"></span>Repetir todo mês (conta fixa)</label>` : ''}
          <div class="field full"><label for="txNotes">Observação</label><input class="input" id="txNotes" placeholder="Opcional" value="${esc(t?.notes || '')}"></div>
          ${t?.installment ? `<div class="full card-sub">Parcela ${t.installment.n} de ${t.installment.total}. A alteração vale só para esta parcela.</div>` : ''}
          ${t?.recurringId ? `<div class="full card-sub">Lançamento de uma conta fixa. Para mudar todos os meses, edite em Contas → Contas fixas.</div>` : ''}
        </div>
      </details>`;
    const foot = t
      ? `<button class="btn btn-danger icon-only" id="txDel" aria-label="Excluir">${icon('trash')}</button><span class="spacer"></span><button class="btn btn-primary" id="txSave">${icon('check')}Salvar</button>`
      : `<button class="btn" id="txAgain">Salvar e lançar outra</button><span class="spacer"></span><button class="btn btn-primary" id="txSave">${icon('check')}Salvar</button>`;

    Modal.open({
      title: t ? 'Editar lançamento' : 'Novo lançamento', body, foot,
      onMount: m => {
        const renderCats = () => {
          const all = Store.cats(st.type === 'income' ? 'income' : 'expense');
          if (st.categoryId && !all.find(c => c.id === st.categoryId)) st.categoryId = null;
          let list = st.showAll ? all : this.topCats(st.type === 'income' ? 'income' : 'expense', 6);
          if (st.categoryId && !list.find(c => c.id === st.categoryId)) list = [Store.cat(st.categoryId), ...list.slice(0, 5)];
          $('#catPicker', m).innerHTML = list.map(c => `<button type="button" class="cat-chip ${c.id === st.categoryId ? 'active' : ''}" data-cat="${c.id}" aria-pressed="${c.id === st.categoryId}">${UI.catIco(c)}${esc(c.name)}</button>`).join('')
            + (st.showAll ? '' : `<button type="button" class="cat-chip more" data-allcats>Todas (${all.length})</button>`);
        };
        const renderDate = () => {
          const v = $('#txDate', m).value;
          $$('#dateChips .fchip', m).forEach(b => b.classList.toggle('active', v === isoAddDays(todayISO(), +b.dataset.d)));
        };
        const renderType = () => {
          $$('#txType button', m).forEach(b => b.classList.toggle('active', b.dataset.v === st.type));
          const isT = st.type === 'transfer';
          $('#catField', m).hidden = isT;
          $('#dstField', m).hidden = !isT;
          $('#srcLabel', m).textContent = st.type === 'expense' ? 'Pago com' : st.type === 'income' ? 'Recebido em' : 'Da conta';
          const cur = $('#txSrc', m).value || defaultSrc;
          $('#txSrc', m).innerHTML = this.sourceOptions(cur, st.type === 'expense');
          if (!$('#txSrc', m).value) $('#txSrc', m).selectedIndex = 0;
          $('#paidLbl', m).textContent = st.type === 'income' ? 'Já foi recebido' : st.type === 'transfer' ? 'Já foi feita' : 'Já foi pago';
          $('#txAmount', m).style.color = st.type === 'expense' ? 'var(--red)' : st.type === 'income' ? 'var(--pos)' : 'var(--blue)';
          if ($('#instField', m)) $('#instField', m).hidden = st.type !== 'expense';
          renderCats(); renderSrc();
        };
        const renderSrc = () => {
          const isCard = $('#txSrc', m).value.startsWith('card:');
          $('#paidSwitch', m).hidden = isCard;
          updateHint();
        };
        const updateHint = () => {
          const v = parseMoney($('#txAmount', m).value); const n = +($('#txInst', m)?.value || 1);
          const src = $('#txSrc', m).value;
          let h = n > 1 && v ? `${n}x de ${BRL.format(v / n)}` : '';
          if (!h && st.type === 'expense' && src.startsWith('card:')) { const c = Store.card(src.slice(5)); if (c) h = `Entra na fatura de ${ymLabel(Store.invoiceYM(c, $('#txDate', m).value || todayISO()))}`; }
          $('#txHint', m).textContent = h;
        };
        $('#txType', m).onclick = e => { const b = e.target.closest('button'); if (!b || b.disabled) return; st.type = b.dataset.v; renderType(); };
        $('#catPicker', m).onclick = e => {
          if (e.target.closest('[data-allcats]')) { st.showAll = true; renderCats(); return; }
          const b = e.target.closest('[data-cat]'); if (!b) return;
          st.categoryId = b.dataset.cat;
          $$('.cat-chip', m).forEach(x => { x.classList.toggle('active', x === b); x.setAttribute('aria-pressed', x === b); });
        };
        $('#dateChips', m).onclick = e => { const b = e.target.closest('[data-d]'); if (!b) return; $('#txDate', m).value = isoAddDays(todayISO(), +b.dataset.d); renderDate(); updateHint(); };
        $('#txDate', m).addEventListener('change', e => {
          renderDate(); updateHint();
          if (!t && e.target.value > todayISO() && !$('#txSrc', m).value.startsWith('card:')) $('#txPaid', m).checked = false;
        });
        $('#txSrc', m).onchange = renderSrc;
        $('#txInst', m)?.addEventListener('change', updateHint);
        $('#txAmount', m).addEventListener('input', updateHint);
        $('#txAmount', m).addEventListener('blur', e => { const v = parseMoney(e.target.value); if (v) e.target.value = BRL.format(v); });
        $('#txAmount', m).addEventListener('focus', e => { const v = parseMoney(e.target.value); e.target.value = v ? String(v).replace('.', ',') : ''; });
        // Sugere a categoria pela descrição (histórico ou palavras-chave)
        $('#txDesc', m).addEventListener('change', e => {
          if (st.categoryId || st.type === 'transfer') return;
          const prev = [...Store.state.transactions].reverse().find(x => x.desc?.toLowerCase() === e.target.value.toLowerCase() && x.type === st.type);
          const guess = prev?.categoryId || guessCategory(e.target.value, st.type);
          if (guess) { st.categoryId = guess; renderCats(); }
        });
        renderType(); renderDate();
        if (t) { $('#txSrc', m).value = defaultSrc; renderSrc(); }

        const save = again => {
          const amount = parseMoney($('#txAmount', m).value);
          if (!amount || amount <= 0) { shake($('#txAmount', m)); return toast('Digite o valor', { icon: 'alert' }); }
          if (st.type !== 'transfer' && !st.categoryId) { shake($('#catPicker', m)); return toast('Escolha uma categoria', { icon: 'alert' }); }
          const src = $('#txSrc', m).value; const [kind, sid] = src.split(':');
          const isCard = kind === 'card'; const card = isCard ? Store.card(sid) : null;
          const data = {
            type: st.type, amount, date: $('#txDate', m).value || todayISO(),
            desc: $('#txDesc', m).value.trim() || (st.type === 'transfer' ? 'Transferência' : Store.cat(st.categoryId).name),
            categoryId: st.type === 'transfer' ? null : st.categoryId,
            accountId: isCard ? (card?.accountId || Store.state.accounts[0]?.id) : sid,
            cardId: isCard ? sid : null,
            toAccountId: st.type === 'transfer' ? $('#txDst', m).value : null,
            paid: isCard ? true : $('#txPaid', m).checked,
            notes: $('#txNotes', m).value.trim(),
          };
          if (data.type === 'transfer' && data.accountId === data.toAccountId) return toast('Escolha contas diferentes', { icon: 'alert' });
          if (st.type === 'expense') Store.state.settings.lastSrc = src;
          if (t) { Store.updateTx(t.id, data); toast('Lançamento atualizado'); }
          else if ($('#txRec', m)?.checked) {
            Store.addRecurring({ desc: data.desc, amount, type: data.type === 'income' ? 'income' : 'expense', categoryId: data.categoryId, accountId: data.accountId, cardId: data.cardId, day: +data.date.slice(8, 10), startYM: ymOf(data.date), autoPay: data.type === 'income' });
            toast('Conta fixa criada: será lançada todo mês');
          } else {
            const n = +($('#txInst', m)?.value || 1);
            const created = Store.addTx(data, data.type === 'expense' ? n : 1);
            if (n > 1) { created.forEach(c => c.desc = `${data.desc} (${c.installment.n}/${n})`); Store.save(); }
            toast(n > 1 ? `Compra em ${n}x lançada` : `${st.type === 'income' ? 'Receita' : st.type === 'transfer' ? 'Transferência' : 'Despesa'} de ${BRL.format(amount)} lançada`);
            checkBudgetAlert(data);
          }
          if (again && !t) this.transaction(null, { type: st.type, date: data.date });
          else Modal.close();
        };
        $('#txSave', m).onclick = () => save(false);
        $('#txAgain', m)?.addEventListener('click', () => save(true));
        if (t) $('#txDel', m).onclick = async () => {
          let whole = false;
          if (t.installment) whole = await Modal.confirm('Excluir parcelas', `Excluir também as parcelas seguintes de "${esc(t.desc)}"?`, 'Esta e as próximas', true, 'Só esta');
          const removed = Store.deleteTx(t.id, whole);
          Modal.close();
          toast(removed.length > 1 ? `${removed.length} lançamentos excluídos` : 'Lançamento excluído', { icon: 'trash', action: 'Desfazer', onAction: () => { Store.restoreTx(removed); toast('Restaurado'); } });
        };
      },
    });
  },

  cardpayView(t) {
    Modal.open({
      title: 'Pagamento de fatura',
      body: `<div class="calc-result"><div class="card-sub">${esc(t.desc)}</div><div class="big num money">${BRL.format(t.amount)}</div>
        <div class="stat-line"><span class="muted">Data</span><b>${shortDate(t.date)}/${t.date.slice(0, 4)}</b></div>
        <div class="stat-line"><span class="muted">Debitado de</span><b>${esc(Store.acc(t.accountId)?.name || '')}</b></div>
        <div class="stat-line"><span class="muted">Fatura</span><b style="text-transform:capitalize">${ymLabel(t.invoiceYM)}</b></div></div>`,
      foot: `<button class="btn btn-danger" id="cpDel">${icon('trash')}Estornar pagamento</button><span class="spacer"></span><button class="btn" data-c>Fechar</button>`,
      onMount: m => {
        m.querySelector('[data-c]').onclick = () => Modal.close();
        $('#cpDel', m).onclick = () => { const r = Store.deleteTx(t.id); Modal.close(); toast('Pagamento estornado', { icon: 'trash', action: 'Desfazer', onAction: () => Store.restoreTx(r) }); };
      },
    });
  },

  /* ---------- Conta ---------- */
  account(id = null) {
    const a = id ? Store.acc(id) : null;
    let color = a?.color || PALETTE[Store.state.accounts.length % PALETTE.length];
    Modal.open({
      title: a ? 'Editar conta' : 'Nova conta',
      body: `<div class="form-grid">
        <div class="field full"><label>Nome</label><input class="input" id="aName" value="${esc(a?.name || '')}" placeholder="Ex.: Banco principal" autofocus></div>
        <div class="field"><label>Tipo</label><select class="select" id="aType">${Object.entries(ACCOUNT_TYPES).map(([k, v]) => `<option value="${k}" ${a?.type === k ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
        <div class="field"><label>Saldo inicial</label><input class="input" id="aInit" inputmode="decimal" value="${a ? String(a.initial).replace('.', ',') : ''}" placeholder="0,00"></div>
        ${a ? `<div class="field full"><label>Ajustar saldo atual para (opcional)</label><input class="input" id="aAdjust" inputmode="decimal" placeholder="Saldo atual: ${BRL.format(Store.accountBalance(a.id, todayISO()))}"></div>` : ''}
        <div class="field full"><label>Cor</label><div class="swatches" id="aColors">${PALETTE.map(c => `<div class="swatch ${c === color ? 'active' : ''}" data-c="${c}" style="background:${c}"></div>`).join('')}</div></div>
      </div>`,
      foot: `${a ? `<button class="btn btn-danger icon-only" id="aDel" aria-label="Excluir">${icon('trash')}</button>` : ''}<span class="spacer"></span><button class="btn" data-c>Cancelar</button><button class="btn btn-primary" id="aSave">${icon('check')}Salvar</button>`,
      onMount: m => {
        m.querySelector('[data-c]').onclick = () => Modal.close();
        $('#aColors', m).onclick = e => { const s = e.target.closest('.swatch'); if (!s) return; color = s.dataset.c; $$('.swatch', m).forEach(x => x.classList.toggle('active', x === s)); };
        $('#aSave', m).onclick = () => {
          const name = $('#aName', m).value.trim(); if (!name) return shake($('#aName', m));
          let initial = parseMoney($('#aInit', m).value);
          const adj = $('#aAdjust', m)?.value;
          if (a && adj) { const diff = parseMoney(adj) - Store.accountBalance(a.id, todayISO()); initial = round2(initial + diff); }
          if (a) Object.assign(a, { name, type: $('#aType', m).value, initial, color });
          else Store.state.accounts.push({ id: uid(), name, type: $('#aType', m).value, initial, color });
          Store.save(); Modal.close(); toast(a ? 'Conta atualizada' : 'Conta criada');
        };
        if (a) $('#aDel', m).onclick = async () => {
          const used = Store.state.transactions.filter(t => t.accountId === a.id || t.toAccountId === a.id).length;
          if (Store.state.accounts.length === 1) return toast('Você precisa de pelo menos uma conta', { icon: 'alert' });
          if (!(await Modal.confirm('Excluir conta', used ? `Esta conta tem ${used} lançamento(s), que também serão excluídos. Continuar?` : 'Tem certeza?', 'Excluir'))) return;
          Store.state.transactions = Store.state.transactions.filter(t => t.accountId !== a.id && t.toAccountId !== a.id);
          Store.state.accounts = Store.state.accounts.filter(x => x.id !== a.id);
          Store.save(); toast('Conta excluída', { icon: 'trash' });
        };
      },
    });
  },

  /* ---------- Cartão ---------- */
  card(id = null) {
    const c = id ? Store.card(id) : null;
    const colors = ['#0E9F6E', '#3E7CB1', '#D9941E', '#CF6A9F', '#5B6CC9', '#C8553D', '#2A9D8F', '#6E7D77'];
    let color = c?.color || colors[Store.state.cards.length % colors.length];
    Modal.open({
      title: c ? 'Editar cartão' : 'Novo cartão de crédito',
      body: `<div class="form-grid">
        <div class="field full"><label>Nome do cartão</label><input class="input" id="kName" value="${esc(c?.name || '')}" placeholder="Ex.: Cartão Visa" autofocus></div>
        <div class="field"><label>Limite</label><input class="input" id="kLim" inputmode="decimal" value="${c ? String(c.limit).replace('.', ',') : ''}" placeholder="5.000,00"></div>
        <div class="field"><label>Conta para pagamento</label><select class="select" id="kAcc">${this.accOptions(c?.accountId)}</select></div>
        <div class="field"><label>Dia de fechamento</label><input class="input" id="kClose" type="number" min="1" max="31" value="${c?.closeDay || 3}"></div>
        <div class="field"><label>Dia de vencimento</label><input class="input" id="kDue" type="number" min="1" max="31" value="${c?.dueDay || 10}"></div>
        <div class="field full"><label>Cor</label><div class="swatches" id="kColors">${colors.map(x => `<div class="swatch ${x === color ? 'active' : ''}" data-c="${x}" style="background:${x}"></div>`).join('')}</div></div>
        <div class="full card-sub">💡 Compras feitas após o fechamento entram na fatura seguinte. O melhor dia de compra é logo após o fechamento.</div>
      </div>`,
      foot: `${c ? `<button class="btn btn-danger icon-only" id="kDel" aria-label="Excluir">${icon('trash')}</button>` : ''}<span class="spacer"></span><button class="btn" data-c>Cancelar</button><button class="btn btn-primary" id="kSave">${icon('check')}Salvar</button>`,
      onMount: m => {
        m.querySelector('[data-c]').onclick = () => Modal.close();
        $('#kColors', m).onclick = e => { const s = e.target.closest('.swatch'); if (!s) return; color = s.dataset.c; $$('.swatch', m).forEach(x => x.classList.toggle('active', x === s)); };
        $('#kSave', m).onclick = () => {
          const name = $('#kName', m).value.trim(); if (!name) return shake($('#kName', m));
          const data = { name, limit: parseMoney($('#kLim', m).value), accountId: $('#kAcc', m).value, closeDay: Math.min(31, Math.max(1, +$('#kClose', m).value || 1)), dueDay: Math.min(31, Math.max(1, +$('#kDue', m).value || 10)), color };
          if (c) Object.assign(c, data); else Store.state.cards.push({ id: uid(), ...data });
          Store.save(); Modal.close(); toast(c ? 'Cartão atualizado' : 'Cartão criado');
        };
        if (c) $('#kDel', m).onclick = async () => {
          const n = Store.state.transactions.filter(t => t.cardId === c.id).length;
          if (!(await Modal.confirm('Excluir cartão', n ? `Os ${n} lançamentos deste cartão também serão excluídos.` : 'Tem certeza?', 'Excluir'))) return;
          Store.state.transactions = Store.state.transactions.filter(t => t.cardId !== c.id);
          Store.state.recurring = Store.state.recurring.filter(r => r.cardId !== c.id);
          Store.state.cards = Store.state.cards.filter(x => x.id !== c.id);
          Store.save(); toast('Cartão excluído', { icon: 'trash' });
        };
      },
    });
  },

  /* ---------- Fatura ---------- */
  invoice(cardId, ym) {
    const c = Store.card(cardId); if (!c) return;
    const items = Store.invoiceItems(cardId, ym).sort((a, b) => b.date.localeCompare(a.date));
    const total = Store.invoiceTotal(cardId, ym), paid = Store.invoicePaid(cardId, ym);
    const byCat = {}; items.forEach(t => byCat[t.categoryId] = (byCat[t.categoryId] || 0) + t.amount);
    const due = dateInMonth(ym, c.dueDay);
    Modal.open({
      title: `Fatura · ${esc(c.name)}`, wide: true,
      body: `<div style="display:flex;align-items:center;justify-content:space-between;margin-bottom:14px">
          <button class="icon-btn sm" id="invPrev">${icon('left')}</button><b style="text-transform:capitalize">${ymLabel(ym)}</b><button class="icon-btn sm" id="invNext">${icon('right')}</button></div>
        <div class="summary-strip">
          <div><span>Total</span><b class="money">${BRL.format(total)}</b></div>
          <div><span>Pago</span><b class="money ${paid > 0 ? 'pos' : ''}">${BRL.format(paid)}</b></div>
          <div><span>Vence</span><b>${shortDate(due)}</b> ${total - paid <= 0 && total > 0 ? '<span class="chip pos">paga</span>' : due < todayISO() && total - paid > 0 ? '<span class="chip neg">vencida</span>' : ''}</div>
        </div>
        ${Object.keys(byCat).length ? `<div style="display:flex;gap:6px;flex-wrap:wrap;margin-bottom:10px">${Object.entries(byCat).sort((a, b) => b[1] - a[1]).map(([k, v]) => `<span class="tag">${esc(Store.cat(k).name)} · <span class="money">${BRL0.format(v)}</span></span>`).join('')}</div>` : ''}
        <div class="list">${items.length ? items.map(t => UI.txRow(t, { showDate: true })).join('') : UI.empty('card', 'Fatura vazia', 'Nenhuma compra nesta fatura.')}</div>`,
      foot: `<span class="spacer"></span><button class="btn" data-c>Fechar</button>${total - paid > 0 ? `<button class="btn btn-primary" id="invPay">Pagar ${BRL.format(total - paid)}</button>` : ''}`,
      onMount: m => {
        m.querySelector('[data-c]').onclick = () => Modal.close();
        $('#invPrev', m).onclick = () => this.invoice(cardId, addMonths(ym, -1));
        $('#invNext', m).onclick = () => this.invoice(cardId, addMonths(ym, 1));
        $('#invPay', m)?.addEventListener('click', () => this.payInvoice(cardId, ym));
      },
    });
  },
  payInvoice(cardId, ym) {
    const c = Store.card(cardId); const open = round2(Store.invoiceTotal(cardId, ym) - Store.invoicePaid(cardId, ym));
    Modal.open({
      title: 'Pagar fatura',
      body: `<div class="amount-wrap"><input class="amount-input num" id="pAmt" value="${BRL.format(open)}" inputmode="decimal"><div class="hint">Fatura de ${ymLabel(ym)} · ${esc(c.name)}</div></div>
        <div class="form-grid"><div class="field"><label>Pagar com</label><select class="select" id="pAcc">${this.accOptions(c.accountId)}</select></div>
        <div class="field"><label>Data</label><input class="input" type="date" id="pDate" value="${todayISO()}"></div></div>`,
      foot: `<span class="spacer"></span><button class="btn" data-c>Cancelar</button><button class="btn btn-primary" id="pOk">${icon('check')}Confirmar pagamento</button>`,
      onMount: m => {
        m.querySelector('[data-c]').onclick = () => Modal.close();
        $('#pOk', m).onclick = () => {
          const v = parseMoney($('#pAmt', m).value); if (!v) return shake($('#pAmt', m));
          Store.addTx({ type: 'cardpay', amount: v, date: $('#pDate', m).value, desc: `Fatura ${c.name}`, cardId, accountId: $('#pAcc', m).value, invoiceYM: ym, paid: true });
          Modal.close(); toast('Fatura paga! 🎉');
        };
      },
    });
  },

  /* ---------- Meta ---------- */
  goal(id = null) {
    const g = id ? Store.goal(id) : null;
    let ic = g?.ico || 'c_target', color = g?.color || PALETTE[Store.state.goals.length % PALETTE.length];
    Modal.open({
      title: g ? 'Editar meta' : 'Nova meta',
      body: `<div class="form-grid">
        <div class="field full"><label>Nome da meta</label><input class="input" id="gName" value="${esc(g?.name || '')}" placeholder="Ex.: Viagem, reserva, carro novo" autofocus></div>
        <div class="field"><label>Valor objetivo</label><input class="input" id="gTarget" inputmode="decimal" value="${g ? String(g.target).replace('.', ',') : ''}" placeholder="10.000,00"></div>
        <div class="field"><label>Já guardado</label><input class="input" id="gSaved" inputmode="decimal" value="${g ? String(g.saved).replace('.', ',') : ''}" placeholder="0,00"></div>
        <div class="field full"><label>Prazo</label><input class="input" type="date" id="gDate" value="${g?.deadline || dateInMonth(addMonths(currentYM(), 12), 1)}"></div>
        <div class="full calc-result" id="gCalc" style="padding:12px 14px"></div>
        <div class="field full"><span class="lbl">Ícone</span>${iconGrid('gIcons', ic)}</div>
        <div class="field full"><label>Cor</label><div class="swatches" id="gColors">${PALETTE.map(c => `<div class="swatch ${c === color ? 'active' : ''}" data-c="${c}" style="background:${c}"></div>`).join('')}</div></div>
      </div>`,
      foot: `${g ? `<button class="btn btn-danger icon-only" id="gDel" aria-label="Excluir">${icon('trash')}</button>` : ''}<span class="spacer"></span><button class="btn" data-c>Cancelar</button><button class="btn btn-primary" id="gSave">${icon('check')}Salvar</button>`,
      onMount: m => {
        m.querySelector('[data-c]').onclick = () => Modal.close();
        const calc = () => {
          const t = parseMoney($('#gTarget', m).value), s = parseMoney($('#gSaved', m).value), d = $('#gDate', m).value;
          if (!t || !d) { $('#gCalc', m).innerHTML = '<span class="card-sub">Preencha valor e prazo para calcular o aporte necessário.</span>'; return; }
          const months = Math.max(1, Math.ceil(daysBetween(todayISO(), d) / 30));
          $('#gCalc', m).innerHTML = `<span class="card-sub">Para chegar lá você precisa guardar</span><div><b class="num" style="font-size:20px">${BRL.format(Math.max(0, t - s) / months)}</b> <span class="muted">por mês durante ${months} meses</span></div>`;
        };
        ['gTarget', 'gSaved', 'gDate'].forEach(i => $('#' + i, m).addEventListener('input', calc)); calc();
        bindIconGrid(m, 'gIcons', k => ic = k);
        $('#gColors', m).onclick = e => { const s = e.target.closest('.swatch'); if (!s) return; color = s.dataset.c; $$('#gColors .swatch', m).forEach(x => x.classList.toggle('active', x === s)); };
        $('#gSave', m).onclick = () => {
          const name = $('#gName', m).value.trim(); const target = parseMoney($('#gTarget', m).value);
          if (!name) return shake($('#gName', m)); if (!target) return shake($('#gTarget', m));
          const data = { name, target, saved: parseMoney($('#gSaved', m).value), deadline: $('#gDate', m).value, ico: ic, color };
          if (g) Object.assign(g, data); else Store.state.goals.push({ id: uid(), contributions: [], ...data });
          Store.save(); Modal.close(); toast(g ? 'Meta atualizada' : 'Meta criada 🎯');
        };
        if (g) $('#gDel', m).onclick = async () => { if (!(await Modal.confirm('Excluir meta', `Excluir "${esc(g.name)}"?`, 'Excluir'))) return; Store.state.goals = Store.state.goals.filter(x => x.id !== g.id); Store.save(); toast('Meta excluída', { icon: 'trash' }); };
      },
    });
  },
  contribute(id, withdraw = false) {
    const g = Store.goal(id);
    Modal.open({
      title: withdraw ? `Resgatar de ${esc(g.name)}` : `Aportar em ${esc(g.name)}`,
      body: `<div class="amount-wrap"><input class="amount-input num" id="cAmt" placeholder="R$ 0,00" inputmode="decimal" autofocus><div class="hint">${withdraw ? `Disponível: ${BRL.format(g.saved)}` : `Faltam ${BRL.format(Math.max(0, g.target - g.saved))}`}</div></div>
        <div class="field"><label>${withdraw ? 'Creditar na conta (opcional)' : 'Debitar da conta (opcional)'}</label><select class="select" id="cAcc"><option value="">Não movimentar contas</option>${this.accOptions('')}</select></div>`,
      foot: `<span class="spacer"></span><button class="btn" data-c>Cancelar</button><button class="btn btn-primary" id="cOk">${icon('check')}Confirmar</button>`,
      onMount: m => {
        m.querySelector('[data-c]').onclick = () => Modal.close();
        $('#cOk', m).onclick = () => {
          let v = parseMoney($('#cAmt', m).value); if (!v) return shake($('#cAmt', m));
          if (withdraw) v = Math.min(v, g.saved);
          g.saved = round2(g.saved + (withdraw ? -v : v));
          g.contributions = g.contributions || []; g.contributions.push({ date: todayISO(), amount: withdraw ? -v : v });
          const acc = $('#cAcc', m).value;
          if (acc) {
            const poup = Store.state.accounts.find(a => a.type === 'savings' || a.type === 'investment');
            if (poup && poup.id !== acc) Store.state.transactions.push({ id: uid(), type: 'transfer', amount: v, date: todayISO(), desc: `${withdraw ? 'Resgate' : 'Aporte'} · ${g.name}`, accountId: withdraw ? poup.id : acc, toAccountId: withdraw ? acc : poup.id, paid: true });
          }
          Store.save(); Modal.close();
          toast(!withdraw && g.saved >= g.target ? `🎉 Parabéns! Meta "${g.name}" concluída!` : withdraw ? 'Resgate registrado' : 'Aporte registrado 💪', { duration: 5000 });
          if (!withdraw && g.saved >= g.target) confetti();
        };
      },
    });
  },

  /* ---------- Orçamento ---------- */
  budget(catId = null) {
    const ym = App.ym; const avg = Analytics.avgByCat(ym, 3);
    const cats = Store.cats('expense');
    const cur = catId ? Store.state.budgets[catId] : '';
    Modal.open({
      title: cur ? 'Editar orçamento' : 'Definir orçamento',
      body: `<div class="form-grid">
        <div class="field full"><label>Categoria</label><select class="select" id="bCat">${cats.map(c => `<option value="${c.id}" ${c.id === catId ? 'selected' : ''}>${esc(c.name)}</option>`).join('')}</select></div>
        <div class="field full"><label>Limite mensal</label><input class="input" id="bLim" inputmode="decimal" value="${cur ? String(cur).replace('.', ',') : ''}" placeholder="0,00" autofocus></div>
        <div class="full calc-result" id="bInfo" style="padding:12px 14px"></div>
      </div>`,
      foot: `${cur ? `<button class="btn btn-danger" id="bDel">${icon('trash')}Remover</button>` : ''}<span class="spacer"></span><button class="btn" data-c>Cancelar</button><button class="btn btn-primary" id="bSave">${icon('check')}Salvar</button>`,
      onMount: m => {
        m.querySelector('[data-c]').onclick = () => Modal.close();
        const info = () => { const k = $('#bCat', m).value; const a = avg[k] || 0; $('#bInfo', m).innerHTML = a ? `<span class="card-sub">Média dos últimos 3 meses</span><div><b class="num">${BRL.format(a)}</b> · <button class="link" id="bUse">usar ${BRL0.format(Math.ceil(a * 0.95 / 10) * 10)} (−5%)</button></div>` : '<span class="card-sub">Sem histórico nesta categoria ainda.</span>'; $('#bUse', m)?.addEventListener('click', () => $('#bLim', m).value = Math.ceil(a * 0.95 / 10) * 10); };
        $('#bCat', m).onchange = info; info();
        $('#bSave', m).onclick = () => { const v = parseMoney($('#bLim', m).value); if (!v) return shake($('#bLim', m)); Store.state.budgets[$('#bCat', m).value] = v; Store.save(); Modal.close(); toast('Orçamento salvo'); };
        $('#bDel', m)?.addEventListener('click', () => { delete Store.state.budgets[catId]; Store.save(); Modal.close(); toast('Orçamento removido', { icon: 'trash' }); });
      },
    });
  },

  /* ---------- Recorrência ---------- */
  recurring(id = null) {
    const r = id ? Store.state.recurring.find(x => x.id === id) : null;
    let type = r?.type || 'expense';
    Modal.open({
      title: r ? 'Editar conta fixa' : 'Nova conta fixa',
      body: `<div class="segmented" id="rType" style="margin-bottom:16px">${[['expense', 'Despesa fixa'], ['income', 'Receita fixa']].map(([v, l]) => `<button type="button" data-v="${v}" class="${type === v ? 'active' : ''}">${l}</button>`).join('')}</div>
        <div class="form-grid">
        <div class="field full"><label>Descrição</label><input class="input" id="rDesc" value="${esc(r?.desc || '')}" placeholder="Ex.: Aluguel, salário, academia" autofocus></div>
        <div class="field"><label>Valor</label><input class="input" id="rAmt" inputmode="decimal" value="${r ? String(r.amount).replace('.', ',') : ''}" placeholder="0,00"></div>
        <div class="field"><label>Dia do mês</label><input class="input" id="rDay" type="number" min="1" max="31" value="${r?.day || 5}"></div>
        <div class="field"><label>Categoria</label><select class="select" id="rCat"></select></div>
        <div class="field"><label>Conta / cartão</label><select class="select" id="rSrc"></select></div>
        ${r ? `<label class="switch full"><input type="checkbox" id="rAct" ${r.active ? 'checked' : ''}><span class="tg"></span>Ativa (gera lançamentos nos próximos meses)</label>` : `<div class="field full"><label>Começar em</label><input class="input" type="month" id="rStart" value="${currentYM()}"></div>`}
      </div>`,
      foot: `${r ? `<button class="btn btn-danger icon-only" id="rDel" aria-label="Excluir">${icon('trash')}</button>` : ''}<span class="spacer"></span><button class="btn" data-c>Cancelar</button><button class="btn btn-primary" id="rSave">${icon('check')}Salvar</button>`,
      onMount: m => {
        m.querySelector('[data-c]').onclick = () => Modal.close();
        const render = () => {
          $$('#rType button', m).forEach(b => b.classList.toggle('active', b.dataset.v === type));
          $('#rCat', m).innerHTML = Store.cats(type).map(c => `<option value="${c.id}" ${c.id === r?.categoryId ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
          $('#rSrc', m).innerHTML = this.sourceOptions(r ? (r.cardId ? 'card:' + r.cardId : 'acc:' + r.accountId) : '', type === 'expense');
        };
        $('#rType', m).onclick = e => { const b = e.target.closest('button'); if (!b) return; type = b.dataset.v; render(); };
        render();
        $('#rSave', m).onclick = () => {
          const desc = $('#rDesc', m).value.trim(), amount = parseMoney($('#rAmt', m).value);
          if (!desc) return shake($('#rDesc', m)); if (!amount) return shake($('#rAmt', m));
          const [k, sid] = $('#rSrc', m).value.split(':');
          const data = { desc, amount, type, day: Math.min(31, Math.max(1, +$('#rDay', m).value || 1)), categoryId: $('#rCat', m).value, cardId: k === 'card' ? sid : null, accountId: k === 'card' ? (Store.card(sid)?.accountId || Store.state.accounts[0].id) : sid, autoPay: type === 'income' };
          if (r) {
            Object.assign(r, data, { active: $('#rAct', m).checked });
            // Atualiza lançamentos ainda pendentes desta recorrência
            Store.state.transactions.filter(t => t.recurringId === r.id && t.paid === false).forEach(t => Object.assign(t, { amount, desc, categoryId: data.categoryId, accountId: data.accountId, cardId: data.cardId, date: dateInMonth(ymOf(t.date), data.day) }));
            Store.generateRecurring(); Store.save(); toast('Conta fixa atualizada');
          } else { Store.addRecurring({ ...data, startYM: $('#rStart', m).value || currentYM() }); toast('Conta fixa criada'); }
          Modal.close();
        };
        if (r) $('#rDel', m).onclick = async () => {
          if (!(await Modal.confirm('Excluir conta fixa', 'Os lançamentos já efetivados são mantidos. Os pendentes serão removidos.', 'Excluir'))) return;
          Store.state.transactions = Store.state.transactions.filter(t => !(t.recurringId === r.id && t.paid === false));
          Store.state.recurring = Store.state.recurring.filter(x => x.id !== r.id);
          Store.save(); toast('Conta fixa excluída', { icon: 'trash' });
        };
      },
    });
  },

  /* ---------- Categoria ---------- */
  category(id = null) {
    const c = id ? Store.state.categories.find(x => x.id === id) : null;
    let ic = c?.ico || 'c_box', color = c?.color || PALETTE[Store.state.categories.length % PALETTE.length];
    Modal.open({
      title: c ? 'Editar categoria' : 'Nova categoria',
      body: `<div class="form-grid">
        <div class="field full"><label>Nome</label><input class="input" id="ctName" value="${esc(c?.name || '')}" autofocus></div>
        <div class="field"><label>Tipo</label><select class="select" id="ctType" ${c ? 'disabled' : ''}><option value="expense" ${c?.type === 'expense' ? 'selected' : ''}>Despesa</option><option value="income" ${c?.type === 'income' ? 'selected' : ''}>Receita</option></select></div>
        <div class="field"><label>Classificação (50/30/20)</label><select class="select" id="ctGroup"><option value="need" ${c?.group === 'need' ? 'selected' : ''}>Necessidade</option><option value="want" ${c?.group === 'want' ? 'selected' : ''}>Desejo</option></select></div>
        <div class="field full"><span class="lbl">Ícone</span>${iconGrid('ctIcons', ic)}</div>
        <div class="field full"><label>Cor</label><div class="swatches" id="ctColors">${PALETTE.map(x => `<div class="swatch ${x === color ? 'active' : ''}" data-c="${x}" style="background:${x}"></div>`).join('')}</div></div>
      </div>`,
      foot: `${c ? `<button class="btn btn-danger icon-only" id="ctDel" aria-label="Excluir">${icon('trash')}</button>` : ''}<span class="spacer"></span><button class="btn" data-c>Cancelar</button><button class="btn btn-primary" id="ctSave">${icon('check')}Salvar</button>`,
      onMount: m => {
        m.querySelector('[data-c]').onclick = () => Modal.close();
        bindIconGrid(m, 'ctIcons', k => ic = k);
        $('#ctColors', m).onclick = e => { const s = e.target.closest('.swatch'); if (!s) return; color = s.dataset.c; $$('#ctColors .swatch', m).forEach(x => x.classList.toggle('active', x === s)); };
        $('#ctSave', m).onclick = () => {
          const name = $('#ctName', m).value.trim(); if (!name) return shake($('#ctName', m));
          const data = { name, ico: ic, color, group: $('#ctGroup', m).value };
          if (c) Object.assign(c, data); else Store.state.categories.push({ id: uid(), type: $('#ctType', m).value, ...data });
          Store.save(); Modal.close(); toast('Categoria salva');
        };
        if (c) $('#ctDel', m).onclick = async () => {
          const n = Store.state.transactions.filter(t => t.categoryId === c.id).length;
          const fallback = c.type === 'income' ? 'r-outros' : 'c-outros';
          if (c.id === fallback) return toast('Esta categoria é usada como padrão e não pode ser excluída', { icon: 'alert' });
          if (!(await Modal.confirm('Excluir categoria', n ? `${n} lançamento(s) serão movidos para "Outros".` : 'Tem certeza?', 'Excluir'))) return;
          Store.state.transactions.forEach(t => { if (t.categoryId === c.id) t.categoryId = fallback; });
          Store.state.recurring.forEach(r => { if (r.categoryId === c.id) r.categoryId = fallback; });
          delete Store.state.budgets[c.id];
          Store.state.categories = Store.state.categories.filter(x => x.id !== c.id);
          Store.save(); toast('Categoria excluída', { icon: 'trash' });
        };
      },
    });
  },

  /* ---------- Importar CSV ---------- */
  importCsv(text) {
    const rows = parseCsv(text);
    if (!rows.length) return toast('Não encontrei lançamentos no arquivo', { icon: 'alert' });
    Modal.open({
      title: 'Importar extrato', wide: true,
      body: `<p class="muted" style="margin-top:0">Encontrei <b>${rows.length}</b> lançamentos. As categorias foram sugeridas automaticamente pela descrição.</p>
        <div class="field" style="margin-bottom:12px"><label>Importar para a conta</label><select class="select" id="icAcc">${this.sourceOptions('', true)}</select></div>
        <div class="table-wrap" style="max-height:300px;overflow:auto"><table class="table"><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th class="r">Valor</th></tr></thead><tbody>
        ${rows.slice(0, 200).map(r => `<tr><td>${shortDate(r.date)}</td><td>${esc(r.desc)}</td><td>${esc(Store.cat(r.categoryId).name)}</td><td class="r num ${r.type === 'income' ? 'pos' : ''}">${r.type === 'income' ? '+' : '−'} ${BRL.format(r.amount)}</td></tr>`).join('')}
        </tbody></table></div>`,
      foot: `<span class="spacer"></span><button class="btn" data-c>Cancelar</button><button class="btn btn-primary" id="icOk">${icon('upload')}Importar ${rows.length}</button>`,
      onMount: m => {
        m.querySelector('[data-c]').onclick = () => Modal.close();
        $('#icOk', m).onclick = () => {
          const [k, id] = $('#icAcc', m).value.split(':');
          const txs = rows.map(r => ({ ...r, id: uid(), paid: true, accountId: k === 'card' ? Store.card(id).accountId : id, cardId: k === 'card' && r.type === 'expense' ? id : null }));
          Store.state.transactions.push(...txs); Store.save(); Modal.close(); toast(`${txs.length} lançamentos importados`);
        };
      },
    });
  },
};

/* ---------- Auxiliares ---------- */
function shake(el) { if (!el) return; el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-7px)' }, { transform: 'translateX(7px)' }, { transform: 'translateX(-4px)' }, { transform: 'translateX(0)' }], { duration: 350 }); el.focus?.(); }

const KEYWORDS = {
  'c-mercado': ['mercado', 'supermerc', 'atacad', 'carrefour', 'assai', 'pão de açúcar', 'hortifruti', 'sacolão', 'extra '],
  'c-restaurantes': ['ifood', 'restaurante', 'lanchonete', 'pizza', 'burger', 'mcdonald', 'bk ', 'padaria', 'café', 'cafe', 'bar ', 'rappi', 'sushi', 'almoço', 'jantar'],
  'c-transporte': ['uber', '99', 'posto', 'combust', 'gasolina', 'shell', 'ipiranga', 'estacion', 'metrô', 'metro', 'ônibus', 'pedágio', 'sem parar', 'veloe'],
  'c-assinaturas': ['netflix', 'spotify', 'prime', 'disney', 'hbo', 'max', 'youtube', 'apple.com', 'google', 'globoplay', 'deezer', 'icloud'],
  'c-saude': ['farmácia', 'farmacia', 'drogaria', 'droga', 'raia', 'pague menos', 'hospital', 'clínica', 'clinica', 'médico', 'laborat', 'academia', 'smartfit', 'unimed', 'amil'],
  'c-contas': ['luz', 'energia', 'enel', 'cemig', 'light', 'copel', 'água', 'sabesp', 'internet', 'vivo', 'claro', 'tim', 'oi ', 'gás', 'net '],
  'c-moradia': ['aluguel', 'condomínio', 'condominio', 'iptu', 'imobili'],
  'c-compras': ['amazon', 'mercado livre', 'mercadolivre', 'shopee', 'magalu', 'americanas', 'renner', 'c&a', 'riachuelo', 'zara', 'shein', 'aliexpress'],
  'c-lazer': ['cinema', 'ingresso', 'show', 'teatro', 'steam', 'playstation', 'xbox', 'parque'],
  'c-educacao': ['curso', 'escola', 'faculdade', 'udemy', 'alura', 'livraria', 'mensalidade'],
  'c-impostos': ['ipva', 'iptu', 'darf', 'imposto', 'tarifa', 'iof', 'taxa'],
  'c-pets': ['pet', 'ração', 'veterin', 'cobasi', 'petz'],
  'c-viagens': ['hotel', 'airbnb', 'booking', 'latam', 'gol ', 'azul', 'decolar', '123milhas'],
  'c-cuidados': ['salão', 'salao', 'barbear', 'cabeleir', 'estética', 'boticário', 'natura', 'sephora'],
  'r-salario': ['salário', 'salario', 'pagamento empresa', 'folha', 'proventos'],
  'r-rendimentos': ['rendimento', 'juros', 'dividendo', 'cdb', 'tesouro'],
  'r-freela': ['freela', 'freelance', 'pix recebido', 'consultoria'],
};
function guessCategory(desc, type) {
  const d = ' ' + (desc || '').toLowerCase() + ' ';
  for (const [cid, words] of Object.entries(KEYWORDS)) {
    if (Store.cat(cid).type !== (type === 'income' ? 'income' : 'expense')) continue;
    if (words.some(w => d.includes(w))) return cid;
  }
  return null;
}
function parseCsv(text) {
  const lines = text.replace(/\r/g, '').split('\n').filter(l => l.trim());
  if (!lines.length) return [];
  const sep = (lines[0].match(/;/g) || []).length >= (lines[0].match(/,/g) || []).length ? ';' : ',';
  const split = l => { const out = []; let cur = '', q = false; for (const ch of l) { if (ch === '"') q = !q; else if (ch === sep && !q) { out.push(cur); cur = ''; } else cur += ch; } out.push(cur); return out.map(s => s.trim()); };
  const toISO = s => { let m = s.match(/^(\d{2})\/(\d{2})\/(\d{4})/); if (m) return `${m[3]}-${m[2]}-${m[1]}`; m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return `${m[1]}-${m[2]}-${m[3]}`; return null; };
  const rows = [];
  for (const l of lines) {
    const cols = split(l);
    const di = cols.findIndex(c => toISO(c)); if (di < 0) continue;
    // valor = última coluna numérica
    let vi = -1; for (let i = cols.length - 1; i >= 0; i--) { if (i !== di && /^-?\s*R?\$?\s*-?[\d.]+(,\d{1,2})?$|^-?[\d]+(\.\d{1,2})?$/.test(cols[i].replace(/\s/g, ''))) { vi = i; break; } }
    if (vi < 0) continue;
    const raw = cols[vi].replace(/\s|R\$/g, '');
    const v = raw.includes(',') ? parseFloat(raw.replace(/\./g, '').replace(',', '.')) : parseFloat(raw);
    if (!isFinite(v) || v === 0) continue;
    const desc = cols.filter((_, i) => i !== di && i !== vi).sort((a, b) => b.length - a.length)[0] || 'Importado';
    const type = v < 0 ? 'expense' : 'income';
    rows.push({ type, amount: Math.abs(round2(v)), date: toISO(cols[di]), desc, categoryId: guessCategory(desc, type) || (type === 'income' ? 'r-outros' : 'c-outros') });
  }
  return rows;
}
function checkBudgetAlert(tx) {
  if (tx.type !== 'expense') return;
  const lim = Store.state.budgets[tx.categoryId]; if (!lim) return;
  const spent = Analytics.month(ymOf(tx.date)).byCat[tx.categoryId] || 0;
  const r = spent / lim; const c = Store.cat(tx.categoryId);
  if (r > 1) setTimeout(() => toast(`⚠️ Orçamento de ${c.name} estourado (${pct(r)})`, { icon: 'alert', duration: 5000 }), 600);
  else if (r > .8) setTimeout(() => toast(`Atenção: ${pct(r)} do orçamento de ${c.name} usado`, { icon: 'bell', duration: 4500 }), 600);
}
function confetti() {
  const colors = ['#0E9F6E', '#2BD39A', '#E9A23B', '#3E7CB1', '#CF6A9F', '#0F1A17'];
  for (let i = 0; i < 90; i++) {
    const p = document.createElement('div');
    const size = 6 + Math.random() * 7;
    Object.assign(p.style, { position: 'fixed', left: '50%', top: '40%', width: size + 'px', height: size * .45 + 'px', background: colors[i % colors.length], zIndex: 400, borderRadius: '2px', pointerEvents: 'none' });
    document.body.appendChild(p);
    const a = Math.random() * Math.PI * 2, v = 180 + Math.random() * 320;
    p.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * v}px, ${Math.sin(a) * v + 380}px) rotate(${Math.random() * 720}deg)`, opacity: 0 }], { duration: 1400 + Math.random() * 900, easing: 'cubic-bezier(.2,.8,.2,1)' }).onfinish = () => p.remove();
  }
}
