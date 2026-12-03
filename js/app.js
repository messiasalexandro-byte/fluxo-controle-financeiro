/* =========================================================
   App: rotas, navegação, gestos e eventos globais
   ========================================================= */
const ROUTES = [
  { id: 'dashboard', label: 'Início', icon: 'home', sub: () => greeting() },
  { id: 'transacoes', label: 'Extrato', icon: 'list', sub: () => 'Tudo o que entrou e saiu no mês' },
  { id: 'planejar', label: 'Planejar', icon: 'target', sub: () => 'Orçamentos e metas' },
  { id: 'contas', label: 'Contas e cartões', short: 'Contas', icon: 'wallet', sub: () => 'Saldos, faturas e contas fixas', noMonth: true, more: 'Saldos, faturas e fixas' },
  { id: 'relatorios', label: 'Relatórios', icon: 'chart', sub: () => 'Para onde vai o seu dinheiro', more: 'Evolução, categorias, 50/30/20' },
  { id: 'simuladores', label: 'Simuladores', icon: 'calc', sub: () => 'Contas para decidir melhor', noMonth: true, more: 'Juros, reserva, parcelar ou não' },
  { id: 'config', label: 'Ajustes', icon: 'settings', sub: () => 'Preferências, backup e categorias', noMonth: true, more: 'Tema, backup, categorias' },
];
/* Endereços antigos continuam funcionando */
const ALIASES = { orcamentos: ['planejar', () => Views.planTab = 'orcamentos'], metas: ['planejar', () => Views.planTab = 'metas'], planejamento: ['simuladores'] };

function greeting() {
  const h = new Date().getHours(); const n = Store.state.settings.name; const d = new Date();
  return `${h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}${n ? ', ' + esc(n) : ''} · ${WEEKDAYS[d.getDay()]}, ${d.getDate()} de ${MONTHS[d.getMonth()]}`;
}

const App = {
  route: 'dashboard',
  ym: currentYM(),
  installPrompt: null,

  init() {
    Store.load();
    this.applyTheme();
    document.body.classList.toggle('privacy', !!Store.state.settings.privacy);
    this.buildChrome();
    Store.onChange(() => this.render(true));
    window.addEventListener('hashchange', () => this.fromHash());
    this.bindGlobal();
    this.fromHash();
    if (!Store.state.settings.onboarded && !Store.state.transactions.length) setTimeout(() => this.onboarding(), 350);
  },
  isStandalone() { return matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; },

  fromHash() {
    let id = location.hash.replace('#', '') || 'dashboard';
    if (ALIASES[id]) { ALIASES[id][1]?.(); id = ALIASES[id][0]; }
    this.route = ROUTES.find(r => r.id === id) ? id : 'dashboard';
    if (Modal.isOpen()) Modal.close();
    this.render();
    window.scrollTo(0, 0);
  },
  go(id) { if (location.hash === '#' + id) this.render(); else location.hash = id; },

  buildChrome() {
    const r = id => ROUTES.find(x => x.id === id);
    $('#nav').innerHTML = ROUTES.map((x, i) => `${i === 4 ? '<div class="nav-sep">Análise</div>' : i === 6 ? '<div class="nav-sep">Sistema</div>' : ''}<a href="#${x.id}" class="nav-item" data-route="${x.id}">${icon(x.icon)}<span>${x.label}</span><span class="nav-badge" data-badge="${x.id}" hidden></span></a>`).join('');
    const tab = id => `<a href="#${id}" data-route="${id}">${icon(r(id).icon)}<span>${r(id).short || r(id).label}</span>${id === 'transacoes' ? '<span class="badge" data-badge-m hidden></span>' : ''}</a>`;
    $('#bottomNav').innerHTML = tab('dashboard') + tab('transacoes')
      + `<button class="nav-add" data-new-tx aria-label="Novo lançamento">${icon('plus')}</button>`
      + tab('planejar') + `<button class="nav-more" id="navMore" aria-label="Mais opções">${icon('grid')}<span>Mais</span></button>`;
    $$('[data-month="-1"]').forEach(b => b.innerHTML = icon('left'));
    $$('[data-month="1"]').forEach(b => b.innerHTML = icon('right'));
    $('#btnNew').innerHTML = `${icon('plus')}Novo lançamento`;
  },

  render(soft = false) {
    Tip.hide();
    const r = ROUTES.find(x => x.id === this.route);
    $$('[data-route]').forEach(a => a.classList.toggle('active', a.dataset.route === this.route));
    $('#navMore')?.classList.toggle('active', ['contas', 'relatorios', 'simuladores', 'config'].includes(this.route));
    $('#pageTitle').textContent = r.label;
    $('#pageSub').innerHTML = r.sub();
    $$('[data-month-bar]').forEach(b => b.style.visibility = r.noMonth ? 'hidden' : '');
    $('.month-bar.mobile').style.display = r.noMonth ? 'none' : '';
    $$('[data-month-label]').forEach(b => { b.textContent = ymLabel(this.ym); b.classList.toggle('other', this.ym !== currentYM()); });
    $('#btnPrivacy').innerHTML = icon(Store.state.settings.privacy ? 'eyeOff' : 'eye');
    $('#btnTheme').innerHTML = icon(Store.state.settings.theme === 'dark' ? 'sun' : 'moon');
    document.title = `${r.label} · Fluxo`;

    const view = $('#view');
    const focusId = document.activeElement?.id; const caret = document.activeElement?.selectionStart;
    const html = {
      dashboard: () => Views.dashboard(this.ym), transacoes: () => Views.transactions(this.ym), planejar: () => Views.planejar(this.ym),
      contas: () => Views.accounts(), relatorios: () => Views.reports(this.ym), simuladores: () => Views.planning(), config: () => Views.settings(),
    }[this.route]();
    view.classList.toggle('no-anim', soft);
    if (!soft) { view.style.animation = 'none'; view.offsetHeight; view.style.animation = ''; }
    view.innerHTML = html;
    this.bindView();
    if (!soft) animateNumbers(view);
    Charts.animateRings(view);
    if (focusId && soft) { const el = document.getElementById(focusId); if (el && el.tagName === 'INPUT') { el.focus(); try { el.setSelectionRange(caret, caret); } catch { } } }
    this.updateBadges();
  },

  updateBadges() {
    const od = Analytics.overdue().length;
    const b = $('[data-badge="transacoes"]'); if (b) { b.textContent = od; b.hidden = !od; }
    const bm = $('[data-badge-m]'); if (bm) { bm.textContent = od; bm.hidden = !od; }
    const h = Analytics.health(currentYM());
    $('#healthMini').innerHTML = `<div style="width:42px;height:42px" class="score-ring">${Charts.ring(h.total, { size: 42, stroke: 5 })}</div><div><div class="t">Saúde financeira</div><div class="v">${h.total}/100 · ${h.label}</div></div>`;
    Charts.animateRings($('#healthMini'));
  },

  bindView() {
    const v = $('#view');
    if (this.route === 'transacoes') {
      const f = Views.txFilters;
      $('#fq', v)?.addEventListener('input', e => { f.q = e.target.value; this.render(true); });
      $('#btnAdv', v)?.addEventListener('click', () => { f.adv = !f.adv; this.render(true); });
      $('#fcat', v)?.addEventListener('change', e => { f.cat = e.target.value; this.render(true); });
      $('#facc', v)?.addEventListener('change', e => { f.acc = e.target.value; this.render(true); });
      $('#btnClear', v)?.addEventListener('click', () => { f.cat = 'all'; f.acc = 'all'; this.render(true); });
      $('#btnCsv', v)?.addEventListener('click', () => exportCsv(Store.txOfMonth(this.ym), `extrato-${this.ym}.csv`));
      $$('[data-kind]', v).forEach(b => b.onclick = () => { f.kind = b.dataset.kind; this.render(true); });
      $$('[data-mode]', v).forEach(b => b.onclick = () => { Views.txMode = b.dataset.mode; this.render(true); });
      $$('[data-day]', v).forEach(b => b.onclick = () => { Views.calDay = b.dataset.day; this.render(true); });
      this.bindSwipe(v);
    }
    if (this.route === 'planejar') {
      $('#planTabs', v).onclick = e => { const b = e.target.closest('[data-tab]'); if (!b) return; Views.planTab = b.dataset.tab; this.render(); };
      $('#btnSuggest', v)?.addEventListener('click', async () => {
        const avg = Analytics.avgByCat(this.ym, 3);
        const entries = Object.entries(avg).filter(([k, a]) => a > 30 && Store.cat(k).type === 'expense');
        if (!entries.length) return toast('Preciso de pelo menos 1 mês de histórico para sugerir', { icon: 'info' });
        if (!(await Modal.confirm('Sugerir orçamentos', `Vou definir ${entries.length} limites pela sua média dos últimos 3 meses, com 5% a menos nas categorias de desejo. Os limites atuais dessas categorias serão trocados.`, 'Aplicar', false))) return;
        entries.forEach(([k, a]) => Store.state.budgets[k] = Math.ceil(a * (Store.cat(k).group === 'want' ? 0.95 : 1.0) / 10) * 10);
        Store.save(); toast('Orçamentos sugeridos aplicados');
      });
    }
    if (this.route === 'relatorios') {
      $('#reportTabs', v).onclick = e => { const b = e.target.closest('[data-tab]'); if (!b) return; Views.reportTab = b.dataset.tab; this.render(); };
    }
    if (this.route === 'simuladores') {
      $$('.calc', v).forEach(i => i.addEventListener('input', () => Views.runCalcs()));
      Views.runCalcs();
    }
    if (this.route === 'config') this.bindSettings(v);
  },

  bindSettings(v) {
    const st = Store.state.settings;
    const click = (id, fn) => { const el = $('#' + id, v); if (!el) return; el.onclick = fn; el.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); fn(); } }; };
    $('#setName', v).addEventListener('change', e => { st.name = e.target.value.trim(); Store.save(); toast('Nome salvo'); });
    $('#setTheme', v).addEventListener('change', e => this.setTheme(e.target.checked ? 'dark' : 'light'));
    $('#setPrivacy', v).addEventListener('change', () => this.togglePrivacy());
    click('btnInstall', () => this.install());
    click('btnExport', () => this.backup());
    click('btnImport', () => $('#fileImport', v).click());
    $('#fileImport', v).onchange = e => {
      const file = e.target.files[0]; if (!file) return;
      file.text().then(async txt => {
        try {
          const data = JSON.parse(txt);
          if (!data.transactions || !data.accounts) throw new Error('formato');
          if (!(await Modal.confirm('Restaurar backup', `O backup tem ${data.transactions.length} lançamentos. Os dados atuais serão substituídos.`, 'Restaurar'))) return;
          Store.replace(data); this.applyTheme(); toast('Backup restaurado');
        } catch { toast('Esse arquivo não é um backup do Fluxo', { icon: 'alert' }); }
      });
    };
    click('btnCsvAll', () => exportCsv(Store.state.transactions, `fluxo-transacoes-${todayISO()}.csv`));
    click('btnImportCsv', () => $('#fileCsv', v).click());
    $('#fileCsv', v).onchange = e => { const f = e.target.files[0]; if (f) f.text().then(t => Forms.importCsv(t)); };
    click('btnDemo', async () => {
      if (Store.state.transactions.length && !(await Modal.confirm('Carregar exemplo', 'Seus dados atuais serão substituídos pelos dados de exemplo. Faça um backup antes se quiser guardá-los.', 'Carregar exemplo'))) return;
      Store.replace(buildDemoData()); this.ym = currentYM(); toast('Dados de exemplo carregados'); this.go('dashboard');
    });
    click('btnReset', async () => {
      if (!(await Modal.confirm('Apagar tudo', 'Contas, lançamentos, metas e orçamentos serão apagados para sempre. Não dá para desfazer.', 'Apagar tudo'))) return;
      Store.reset(); toast('Dados apagados', { icon: 'trash' });
    });
  },

  backup() {
    download(`fluxo-backup-${todayISO()}.json`, JSON.stringify(Store.state, null, 2));
    Store.state.settings.lastBackup = todayISO(); Store.save();
    toast('Backup baixado. Guarde o arquivo em local seguro.');
  },

  /* Deslizar nas linhas do extrato: direita = pagar, esquerda = excluir */
  bindSwipe(root) {
    if (!matchMedia('(hover: none)').matches) return;
    $$('.swipe-wrap', root).forEach(w => {
      const row = w.querySelector('.row'); const id = row?.dataset.edit; if (!id) return;
      let x0 = 0, y0 = 0, dx = 0, active = false, locked = false;
      row.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; active = true; locked = false; row.style.transition = 'none'; }, { passive: true });
      row.addEventListener('touchmove', e => {
        if (!active) return;
        const mx = e.touches[0].clientX - x0, my = e.touches[0].clientY - y0;
        if (!locked) { if (Math.abs(my) > 10 && Math.abs(my) > Math.abs(mx)) { active = false; row.style.transform = ''; return; } if (Math.abs(mx) > 10) locked = true; }
        if (!locked) return;
        const t = Store.state.transactions.find(x => x.id === id);
        dx = mx > 0 && t?.paid !== false ? Math.min(mx, 30) : Math.max(-140, Math.min(140, mx));
        row.style.transform = `translateX(${dx}px)`;
        w.classList.toggle('to-right', dx > 20); w.classList.toggle('to-left', dx < -20);
      }, { passive: true });
      row.addEventListener('touchend', () => {
        if (!active) return; active = false;
        row.style.transition = ''; row.style.transform = '';
        const t = Store.state.transactions.find(x => x.id === id);
        if (locked) { row.dataset.swiped = '1'; setTimeout(() => delete row.dataset.swiped, 350); }
        if (dx > 90 && t?.paid === false) { navigator.vibrate?.(15); this.markPaid(id); }
        else if (dx < -90) {
          navigator.vibrate?.(15);
          const removed = Store.deleteTx(id);
          toast('Lançamento excluído', { icon: 'trash', action: 'Desfazer', onAction: () => Store.restoreTx(removed) });
        } else setTimeout(() => w.classList.remove('to-right', 'to-left'), 250);
      });
    });
  },

  markPaid(id) {
    const tx = Store.state.transactions.find(x => x.id === id);
    Store.updateTx(id, { paid: true });
    toast(tx?.type === 'income' ? 'Recebimento confirmado' : 'Pagamento confirmado', { action: 'Desfazer', onAction: () => Store.updateTx(id, { paid: false }) });
  },

  moreSheet() {
    const s = Store.state.settings;
    Modal.open({
      title: 'Mais',
      body: `<div class="more-grid">${ROUTES.filter(r => r.more).map(r => `<a class="more-item" href="#${r.id}">${icon(r.icon)}<b>${r.label}</b><span>${r.more}</span></a>`).join('')}
        <button class="more-item" id="mPrivacy" style="text-align:left;font:inherit">${icon(s.privacy ? 'eye' : 'eyeOff')}<b>${s.privacy ? 'Mostrar valores' : 'Ocultar valores'}</b><span>Modo privacidade</span></button>
        <button class="more-item" id="mTheme" style="text-align:left;font:inherit">${icon(s.theme === 'dark' ? 'sun' : 'moon')}<b>Tema ${s.theme === 'dark' ? 'claro' : 'escuro'}</b><span>Trocar aparência</span></button></div>`,
      onMount: m => {
        $('#mPrivacy', m).onclick = () => { Modal.close(); this.togglePrivacy(); };
        $('#mTheme', m).onclick = () => { Modal.close(); this.setTheme(s.theme === 'dark' ? 'light' : 'dark'); };
      },
    });
  },

  bindGlobal() {
    document.addEventListener('click', e => {
      const t = e.target.closest('[data-month],[data-go],[data-new-tx],[data-pay],[data-edit],[data-new-acc],[data-edit-acc],[data-new-card],[data-edit-card],[data-invoice],[data-pay-invoice],[data-transfer],[data-new-rec],[data-edit-rec],[data-new-goal],[data-edit-goal],[data-contribute],[data-withdraw],[data-new-budget],[data-edit-budget],[data-new-cat],[data-edit-cat],[data-backup],#navMore');
      if (!t) return;
      if (t.closest('[data-swiped]')) return;
      const d = t.dataset;
      if (t.id === 'navMore') return this.moreSheet();
      if (d.month) { this.ym = addMonths(this.ym, +d.month); this.render(); return; }
      if (d.go) {
        if (d.filter === 'pending') Views.txFilters.kind = 'pending';
        if (d.go === 'relatorios' && d.tab) Views.reportTab = d.tab;
        if (Modal.isOpen()) Modal.close();
        this.go(d.go); return;
      }
      if ('backup' in d) return this.backup();
      if ('newTx' in d) return Forms.transaction(null, { type: d.newTx || undefined, date: d.date || undefined });
      if (d.pay) { e.stopPropagation(); return this.markPaid(d.pay); }
      if (d.payInvoice) { e.stopPropagation(); return Forms.payInvoice(d.payInvoice, d.ym); }
      if (d.edit) return Forms.transaction(d.edit);
      if ('newAcc' in d) return Forms.account();
      if (d.editAcc) return Forms.account(d.editAcc);
      if ('newCard' in d) return Forms.card();
      if (d.editCard) return Forms.card(d.editCard);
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
    $$('[data-month-label]').forEach(b => b.onclick = () => { this.ym = currentYM(); this.render(); });
    $('#btnNew').onclick = () => Forms.transaction();
    $('#btnTheme').onclick = () => this.setTheme(Store.state.settings.theme === 'dark' ? 'light' : 'dark');
    $('#btnPrivacy').onclick = () => this.togglePrivacy();
    $('#healthMini').onclick = () => this.go('dashboard');

    window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); this.installPrompt = e; if (this.route === 'config') this.render(true); });
    window.addEventListener('appinstalled', () => { this.installPrompt = null; toast('Fluxo instalado na tela inicial'); });

    document.addEventListener('keydown', e => {
      if (e.key === 'Escape' && Modal.isOpen()) return Modal.close();
      if (e.key === 'Enter' && Modal.isOpen() && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox') {
        const primary = $('#modal .modal-foot .btn-primary'); if (primary) { e.preventDefault(); primary.click(); } return;
      }
      if (Modal.isOpen() || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target.tagName) || e.ctrlKey || e.metaKey || e.altKey) return;
      const k = e.key.toLowerCase(); const r = ROUTES.find(x => x.id === this.route);
      if (k === 'n') { e.preventDefault(); Forms.transaction(); }
      else if (k === 'h') this.togglePrivacy();
      else if (k === '/') { e.preventDefault(); if (this.route !== 'transacoes') { this.go('transacoes'); setTimeout(() => $('#fq')?.focus(), 120); } else $('#fq')?.focus(); }
      else if (k === 'arrowleft' && !r.noMonth) { this.ym = addMonths(this.ym, -1); this.render(); }
      else if (k === 'arrowright' && !r.noMonth) { this.ym = addMonths(this.ym, 1); this.render(); }
      else if (/^[1-7]$/.test(k)) this.go(ROUTES[+k - 1].id);
    });
  },

  async install() {
    if (!this.installPrompt) return;
    this.installPrompt.prompt();
    const r = await this.installPrompt.userChoice.catch(() => null);
    if (r?.outcome === 'accepted') this.installPrompt = null;
    this.render(true);
  },

  applyTheme() {
    const t = Store.state.settings.theme || 'light';
    document.documentElement.dataset.theme = t;
    $('meta[name="theme-color"]').content = t === 'dark' ? '#0B1210' : '#F5F7F6';
  },
  setTheme(t) {
    Store.state.settings.theme = t;
    const go = () => { this.applyTheme(); Store.save(); };
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) document.startViewTransition(go); else go();
  },
  togglePrivacy() {
    Store.state.settings.privacy = !Store.state.settings.privacy;
    document.body.classList.toggle('privacy', Store.state.settings.privacy);
    Store.save();
    toast(Store.state.settings.privacy ? 'Valores ocultos' : 'Valores visíveis', { icon: Store.state.settings.privacy ? 'eyeOff' : 'eye', duration: 2000 });
  },

  onboarding() {
    Modal.open({
      title: 'Bem-vindo ao Fluxo',
      body: `<p class="muted" style="margin-top:0">Seu controle financeiro pessoal: saiba <b>quanto pode gastar</b>, <b>o que vence</b> e <b>onde está estourando</b>, com orçamentos, metas, cartões e relatórios.</p>
        <div class="grid g-2" style="margin:16px 0 6px">
          <button class="card" id="obZero" style="text-align:left;cursor:pointer;font:inherit;color:inherit"><div class="cat-ico" style="background:var(--brand-soft);color:var(--brand)">${icon('plus')}</div><b style="display:block;margin-top:10px">Começar do zero</b><span class="card-sub">Informe seu saldo e comece a lançar</span></button>
          <button class="card" id="obDemo" style="text-align:left;cursor:pointer;font:inherit;color:inherit"><div class="cat-ico" style="background:var(--blue-soft);color:var(--blue)">${icon('sparkles')}</div><b style="display:block;margin-top:10px">Ver com exemplo</b><span class="card-sub">6 meses de dados fictícios para conhecer</span></button>
        </div>
        <div id="obForm" hidden style="margin-top:12px"><div class="form-grid">
          <div class="field"><label for="obName">Seu nome</label><input class="input" id="obName" placeholder="Opcional" autocomplete="given-name"></div>
          <div class="field"><label for="obBal">Saldo atual da sua conta</label><input class="input" id="obBal" inputmode="decimal" placeholder="0,00"></div>
          <button class="btn btn-primary full" id="obGo">Começar ${icon('right')}</button></div></div>
        <p class="dim" style="font-size:12px;margin-bottom:0">Seus dados ficam só neste aparelho. Nada é enviado para a internet.</p>`,
      onMount: m => {
        $('#obDemo', m).onclick = () => { Store.replace(buildDemoData()); Modal.close(); toast('Dados de exemplo carregados. Explore à vontade.', { duration: 4500 }); };
        $('#obZero', m).onclick = () => { $('#obForm', m).hidden = false; $('#obName', m).focus(); };
        $('#obGo', m).onclick = () => {
          Store.state.settings.name = $('#obName', m).value.trim();
          Store.state.accounts[0].initial = parseMoney($('#obBal', m).value);
          Store.state.settings.onboarded = true; Store.save(); Modal.close();
          toast('Tudo pronto. Toque no + para lançar.', { duration: 4500 });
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
  toast('Planilha exportada');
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
