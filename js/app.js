/* =========================================================
   App: roteamento, navegação, eventos globais
   ========================================================= */
const ROUTES = [
  { id: 'dashboard', label: 'Visão geral', short: 'Início', icon: 'home', sub: () => greeting() },
  { id: 'transacoes', label: 'Transações', short: 'Extrato', icon: 'list', sub: () => 'Extrato completo do mês com filtros' },
  { id: 'contas', label: 'Contas e cartões', short: 'Contas', icon: 'wallet', sub: () => 'Saldos, faturas e contas fixas', noMonth: true },
  { id: 'orcamentos', label: 'Orçamentos', short: 'Orçam.', icon: 'layers', sub: () => 'Limites de gasto por categoria' },
  { id: 'metas', label: 'Metas', short: 'Metas', icon: 'target', sub: () => 'Seus objetivos financeiros', noMonth: true },
  { id: 'relatorios', label: 'Relatórios', short: 'Relat.', icon: 'chart', sub: () => 'Análises aprofundadas da sua vida financeira' },
  { id: 'planejamento', label: 'Planejamento', short: 'Planejar', icon: 'calc', sub: () => 'Simuladores para decisões inteligentes', noMonth: true },
  { id: 'config', label: 'Configurações', short: 'Ajustes', icon: 'settings', sub: () => 'Preferências, categorias e backup', noMonth: true },
];

function greeting() {
  const h = new Date().getHours(); const n = Store.state.settings.name;
  const d = new Date();
  return `${h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}${n ? ', ' + esc(n) : ''} · ${WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}

const App = {
  route: 'dashboard',
  ym: currentYM(),

  init() {
    Store.load();
    this.applyTheme();
    document.body.classList.toggle('privacy', !!Store.state.settings.privacy);
    this.buildChrome();
    Store.onChange(() => this.render(true));
    window.addEventListener('hashchange', () => this.fromHash());
    this.bindGlobal();
    this.fromHash();
    if (!Store.state.settings.onboarded && !Store.state.transactions.length) setTimeout(() => this.onboarding(), 400);
  },

  fromHash() {
    const id = location.hash.replace('#', '') || 'dashboard';
    this.route = ROUTES.find(r => r.id === id) ? id : 'dashboard';
    this.render();
    window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
  },
  go(id) { if (location.hash === '#' + id) this.render(); else location.hash = id; },

  buildChrome() {
    const items = ROUTES.map((r, i) => `${i === 5 ? '<div class="nav-sep">Análise</div>' : i === 7 ? '<div class="nav-sep">Sistema</div>' : ''}<a href="#${r.id}" class="nav-item" data-route="${r.id}">${icon(r.icon)}<span>${r.label}</span><span class="nav-badge" data-badge="${r.id}" style="display:none"></span></a>`).join('');
    $('#nav').innerHTML = `<div class="nav-sep">Principal</div>` + items;
    $('#bottomNav').innerHTML = ['dashboard', 'transacoes', 'contas', 'metas', 'relatorios'].map(id => { const r = ROUTES.find(x => x.id === id); return `<a href="#${r.id}" data-route="${r.id}">${icon(r.icon)}<span>${r.short}</span></a>`; }).join('')
      + `<a href="#config" data-route="config">${icon('settings')}<span>Mais</span></a>`;
    $('[data-month="-1"]').innerHTML = icon('left');
    $('[data-month="1"]').innerHTML = icon('right');
    $('#fab').innerHTML = icon('plus');
    $('.ico-plus').outerHTML = icon('plus');
  },

  render(soft = false) {
    Tip.hide();
    const r = ROUTES.find(x => x.id === this.route);
    $$('[data-route]').forEach(a => a.classList.toggle('active', a.dataset.route === this.route));
    $('#pageTitle').textContent = r.label;
    $('#pageSub').innerHTML = r.sub();
    $('#monthPicker').style.visibility = r.noMonth ? 'hidden' : '';
    $('#monthLabel').textContent = ymLabel(this.ym);
    $('#monthLabel').style.color = this.ym === currentYM() ? '' : 'var(--accent)';
    $('#btnPrivacy').innerHTML = icon(Store.state.settings.privacy ? 'eyeOff' : 'eye');
    $('#btnTheme').innerHTML = icon(Store.state.settings.theme === 'dark' ? 'sun' : 'moon');

    const view = $('#view');
    const focusId = document.activeElement?.id; const caret = document.activeElement?.selectionStart;
    let html = '';
    switch (this.route) {
      case 'dashboard': html = Views.dashboard(this.ym); break;
      case 'transacoes': html = Views.transactions(this.ym); break;
      case 'contas': html = Views.accounts(); break;
      case 'orcamentos': html = Views.budgets(this.ym); break;
      case 'metas': html = Views.goals(); break;
      case 'relatorios': html = Views.reports(this.ym); break;
      case 'planejamento': html = Views.planning(); break;
      case 'config': html = Views.settings(); break;
    }
    view.classList.toggle('no-anim', soft);
    if (!soft) { view.style.animation = 'none'; view.offsetHeight; view.style.animation = ''; }
    view.innerHTML = html;
    this.bindView();
    if (!soft) animateNumbers(view);
    Charts.animateRings(view);
    if (focusId && soft) { const el = document.getElementById(focusId); if (el) { el.focus(); try { el.setSelectionRange(caret, caret); } catch { } } }
    this.updateBadges();
  },

  updateBadges() {
    const od = Analytics.overdue().length;
    const b = $('[data-badge="transacoes"]'); if (b) { b.textContent = od; b.style.display = od ? '' : 'none'; }
    const h = Analytics.health(currentYM());
    $('#healthMini').innerHTML = `<div style="width:44px;height:44px" class="score-ring">${Charts.ring(h.total, { size: 44, stroke: 5 })}</div><div><div class="t">Saúde financeira</div><div class="v">${h.total}/100 · ${h.label}</div></div>`;
    Charts.animateRings($('#healthMini'));
  },

  bindView() {
    const v = $('#view');
    if (this.route === 'transacoes') {
      const f = Views.txFilters;
      $('#fq', v).addEventListener('input', e => { f.q = e.target.value; this.render(true); });
      [['#ftype', 'type'], ['#fcat', 'cat'], ['#facc', 'acc'], ['#fstatus', 'status']].forEach(([s, k]) => $(s, v).addEventListener('change', e => { f[k] = e.target.value; this.render(true); }));
      $('#btnCsv', v).onclick = () => exportCsv(Store.txOfMonth(this.ym), `transacoes-${this.ym}.csv`);
    }
    if (this.route === 'relatorios') {
      $('#reportTabs', v).onclick = e => { const b = e.target.closest('[data-tab]'); if (!b) return; Views.reportTab = b.dataset.tab; this.render(); };
    }
    if (this.route === 'planejamento') {
      $$('.calc', v).forEach(i => i.addEventListener('input', () => Views.runCalcs()));
      Views.runCalcs();
    }
    if (this.route === 'orcamentos') {
      $('#btnSuggest', v).onclick = async () => {
        const avg = Analytics.avgByCat(this.ym, 3);
        const entries = Object.entries(avg).filter(([k, a]) => a > 30 && Store.cat(k).type === 'expense');
        if (!entries.length) return toast('Preciso de pelo menos 1 mês de histórico para sugerir', { icon: 'info' });
        if (!(await Modal.confirm('Sugerir orçamentos', `Vou definir ${entries.length} limites com base na sua média dos últimos 3 meses, com meta de redução de 5% nas categorias de desejo. Os limites atuais dessas categorias serão substituídos.`, 'Aplicar sugestões', false))) return;
        entries.forEach(([k, a]) => Store.state.budgets[k] = Math.ceil(a * (Store.cat(k).group === 'want' ? 0.95 : 1.0) / 10) * 10);
        Store.save(); toast('Orçamentos sugeridos aplicados ✨');
      };
    }
    if (this.route === 'config') {
      $('#setName', v).addEventListener('change', e => { Store.state.settings.name = e.target.value.trim(); Store.save(); toast('Nome salvo'); });
      $('#setTheme', v).addEventListener('change', e => this.setTheme(e.target.checked ? 'light' : 'dark'));
      $('#setPrivacy', v).addEventListener('change', () => this.togglePrivacy());
      $('#btnExport', v).onclick = () => { download(`fluxo-backup-${todayISO()}.json`, JSON.stringify(Store.state, null, 2)); toast('Backup baixado'); };
      $('#btnImport', v).onclick = () => $('#fileImport', v).click();
      $('#fileImport', v).onchange = e => {
        const file = e.target.files[0]; if (!file) return;
        file.text().then(async txt => {
          try {
            const data = JSON.parse(txt);
            if (!data.transactions || !data.accounts) throw new Error('formato');
            if (!(await Modal.confirm('Restaurar backup', `O backup contém ${data.transactions.length} transações. Seus dados atuais serão substituídos.`, 'Restaurar'))) return;
            Store.replace(data); this.applyTheme(); toast('Backup restaurado');
          } catch { toast('Arquivo inválido', { icon: 'alert' }); }
        });
      };
      $('#btnCsvAll', v).onclick = () => exportCsv(Store.state.transactions, `fluxo-transacoes-${todayISO()}.csv`);
      $('#btnImportCsv', v).onclick = () => $('#fileCsv', v).click();
      $('#fileCsv', v).onchange = e => { const f = e.target.files[0]; if (f) f.text().then(t => Forms.importCsv(t)); };
      $('#btnDemo', v).onclick = async () => {
        if (Store.state.transactions.length && !(await Modal.confirm('Carregar exemplo', 'Seus dados atuais serão substituídos pelos dados de demonstração. Faça um backup antes se quiser mantê-los.', 'Carregar exemplo'))) return;
        Store.replace(buildDemoData()); this.ym = currentYM(); toast('Dados de exemplo carregados'); this.go('dashboard');
      };
      $('#btnReset', v).onclick = async () => {
        if (!(await Modal.confirm('Apagar tudo', 'Todas as contas, transações, metas e orçamentos serão apagados permanentemente. Esta ação não pode ser desfeita.', 'Apagar tudo'))) return;
        Store.reset(); toast('Dados apagados', { icon: 'trash' });
      };
    }
  },

  bindGlobal() {
    document.addEventListener('click', e => {
      const t = e.target.closest('[data-month],[data-go],[data-new-tx],[data-pay],[data-edit],[data-new-acc],[data-edit-acc],[data-new-card],[data-edit-card],[data-invoice],[data-pay-invoice],[data-transfer],[data-new-rec],[data-edit-rec],[data-new-goal],[data-edit-goal],[data-contribute],[data-withdraw],[data-new-budget],[data-edit-budget],[data-new-cat],[data-edit-cat]');
      if (!t) return;
      const d = t.dataset;
      if (d.month) { this.ym = addMonths(this.ym, +d.month); this.render(); return; }
      if (d.go) { if (d.filter === 'pending') Views.txFilters.status = 'pending'; if (Modal.isOpen()) Modal.close(); this.go(d.go); return; }
      if ('newTx' in d) return Forms.transaction();
      if (d.pay) {
        e.stopPropagation();
        const tx = Store.state.transactions.find(x => x.id === d.pay);
        Store.updateTx(d.pay, { paid: true });
        toast(tx?.type === 'income' ? 'Recebimento confirmado' : 'Pagamento confirmado', { action: 'Desfazer', onAction: () => Store.updateTx(d.pay, { paid: false }) });
        return;
      }
      if (d.edit) return Forms.transaction(d.edit);
      if ('newAcc' in d) return Forms.account();
      if (d.editAcc) return Forms.account(d.editAcc);
      if ('newCard' in d) return Forms.card();
      if (d.editCard) return Forms.card(d.editCard);
      if (d.payInvoice) return Forms.payInvoice(d.payInvoice, d.ym);
      if (d.invoice) return Forms.invoice(d.invoice, d.ym);
      if ('transfer' in d) return Forms.transaction(null, { type: 'transfer' });
      if ('newRec' in d) return Forms.recurring();
      if (d.editRec) return Forms.recurring(d.editRec);
      if ('newGoal' in d) return Forms.goal();
      if (d.editGoal) return Forms.goal(d.editGoal);
      if (d.contribute) return Forms.contribute(d.contribute);
      if (d.withdraw) return Forms.contribute(d.withdraw, true);
      if ('newBudget' in d) return Forms.budget();
      if (d.editBudget) return Forms.budget(d.editBudget);
      if ('newCat' in d) return Forms.category();
      if (d.editCat) return Forms.category(d.editCat);
    });
    $('#monthLabel').onclick = () => { this.ym = currentYM(); this.render(); };
    $('#btnNew').onclick = () => Forms.transaction();
    $('#fab').onclick = () => Forms.transaction();
    $('#btnTheme').onclick = () => this.setTheme(Store.state.settings.theme === 'dark' ? 'light' : 'dark');
    $('#btnPrivacy').onclick = () => this.togglePrivacy();
    $('#healthMini').onclick = () => this.go('dashboard');

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && Modal.isOpen()) return Modal.close();
      if (e.key === 'Enter' && Modal.isOpen() && e.target.tagName === 'INPUT' && !e.target.closest('.search')) {
        const primary = $('#modal .modal-foot .btn-primary'); if (primary) { e.preventDefault(); primary.click(); } return;
      }
      if (Modal.isOpen() || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase();
      if (k === 'n') { e.preventDefault(); Forms.transaction(); }
      else if (k === 'h') this.togglePrivacy();
      else if (k === '/') { e.preventDefault(); if (this.route !== 'transacoes') { this.go('transacoes'); setTimeout(() => $('#fq')?.focus(), 120); } else $('#fq')?.focus(); }
      else if (k === 'arrowleft' && !ROUTES.find(r => r.id === this.route).noMonth) { this.ym = addMonths(this.ym, -1); this.render(); }
      else if (k === 'arrowright' && !ROUTES.find(r => r.id === this.route).noMonth) { this.ym = addMonths(this.ym, 1); this.render(); }
      else if (/^[1-8]$/.test(k)) this.go(ROUTES[+k - 1].id);
    });
  },

  applyTheme() {
    const t = Store.state.settings.theme || 'dark';
    document.documentElement.dataset.theme = t;
    $('meta[name="theme-color"]').content = t === 'dark' ? '#0a0d16' : '#f4f6fb';
  },
  setTheme(t) {
    Store.state.settings.theme = t;
    const go = () => { this.applyTheme(); Store.save(); };
    if (document.startViewTransition) document.startViewTransition(go); else go();
  },
  togglePrivacy() {
    Store.state.settings.privacy = !Store.state.settings.privacy;
    document.body.classList.toggle('privacy', Store.state.settings.privacy);
    Store.save();
    toast(Store.state.settings.privacy ? 'Valores ocultos (passe o mouse para ver)' : 'Valores visíveis', { icon: Store.state.settings.privacy ? 'eyeOff' : 'eye', duration: 2000 });
  },

  onboarding() {
    Modal.open({
      title: 'Bem-vindo ao Fluxo 👋',
      body: `<p class="muted" style="margin-top:0;line-height:1.6">Seu controle financeiro pessoal com análises de uma consultora: score de saúde financeira, projeções do mês, regra 50/30/20, orçamentos inteligentes, metas, cartões e simuladores.</p>
        <div class="grid g-2" style="gap:12px;margin:18px 0 6px">
          <button class="card hover" id="obDemo" style="text-align:left;cursor:pointer"><div style="font-size:26px">✨</div><b>Explorar com exemplo</b><div class="card-sub">6 meses de dados realistas para conhecer tudo</div></button>
          <button class="card hover" id="obZero" style="text-align:left;cursor:pointer"><div style="font-size:26px">🚀</div><b>Começar do zero</b><div class="card-sub">Configure sua conta e lance seus dados</div></button>
        </div>
        <div id="obForm" style="display:none;margin-top:14px" class="form-grid">
          <div class="field"><label>Seu nome</label><input class="input" id="obName" placeholder="Opcional"></div>
          <div class="field"><label>Saldo atual da conta principal</label><input class="input" id="obBal" inputmode="decimal" placeholder="0,00"></div>
          <button class="btn btn-primary full" id="obGo">Começar ${icon('right')}</button>
        </div>
        <p class="dim" style="font-size:12px;margin-bottom:4px">🔒 Seus dados ficam somente neste navegador. Nada é enviado para servidores.</p>`,
      onMount: m => {
        $('#obDemo', m).onclick = () => { Store.replace(buildDemoData()); Modal.close(); toast('Pronto! Explore à vontade — dados de exemplo carregados.', { duration: 5000 }); };
        $('#obZero', m).onclick = () => { $('#obForm', m).style.display = 'grid'; $('#obName', m).focus(); };
        $('#obGo', m).onclick = () => {
          Store.state.settings.name = $('#obName', m).value.trim();
          Store.state.accounts[0].initial = parseMoney($('#obBal', m).value);
          Store.state.settings.onboarded = true; Store.save(); Modal.close();
          toast('Tudo pronto! Pressione N para lançar sua primeira transação.', { duration: 5000 });
        };
      },
    });
    Modal.onClose = () => { if (!Store.state.settings.onboarded) { Store.state.settings.onboarded = true; Store.save(); } };
  },
};

function exportCsv(list, name) {
  const head = ['Data', 'Tipo', 'Descrição', 'Categoria', 'Conta', 'Cartão', 'Valor', 'Status', 'Parcela', 'Observações'];
  const tipo = { income: 'Receita', expense: 'Despesa', transfer: 'Transferência', cardpay: 'Pagamento de fatura' };
  const q = s => `"${String(s ?? '').replace(/"/g, '""')}"`;
  const rows = [...list].sort((a, b) => a.date.localeCompare(b.date)).map(t => [
    shortDate(t.date) + '/' + t.date.slice(0, 4), tipo[t.type], t.desc, t.categoryId ? Store.cat(t.categoryId).name : '',
    Store.acc(t.accountId)?.name || '', t.cardId ? Store.card(t.cardId)?.name || '' : '',
    (t.type === 'expense' || t.type === 'cardpay' ? -t.amount : t.amount).toFixed(2).replace('.', ','),
    t.paid === false ? 'Pendente' : 'Efetivada', t.installment ? `${t.installment.n}/${t.installment.total}` : '', t.notes || '',
  ].map(q).join(';'));
  download(name, '﻿' + [head.map(q).join(';'), ...rows].join('\n'), 'text/csv;charset=utf-8');
  toast('CSV exportado');
}

App.init();

/* App instalável (PWA): registra o service worker quando servido por http(s) */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  window.addEventListener('load', () => navigator.serviceWorker.register('service-worker.js').catch(() => { }));
}
/* Atalho "Nova transação" do ícone do app */
if (new URLSearchParams(location.search).get('novo') === '1') {
  history.replaceState(null, '', location.pathname + location.hash);
  setTimeout(() => { if (Store.state.settings.onboarded) Forms.transaction(); }, 300);
}
