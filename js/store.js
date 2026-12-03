/* =========================================================
   Store: estado, persistência, regras de negócio
   ========================================================= */
const STORAGE_KEY = 'fluxo.financeiro.v1';
const PALETTE = ['#0E9F6E', '#3E7CB1', '#D9941E', '#5B6CC9', '#D9576B', '#2A9D8F', '#E07A3F', '#A55FC0', '#C8553D', '#7A6AD8', '#CF6A9F', '#2B9BC8', '#8C9A3B', '#6E7D77', '#0F1A17'];
const GROUPS = { need: 'Necessidade', want: 'Desejo' };

const DEFAULT_CATEGORIES = [
  // Despesas — group: need (essencial) | want (estilo de vida)
  { id: 'c-moradia', name: 'Moradia', type: 'expense', icon: '🏠', ico: 'c_home', color: '#3E7CB1', group: 'need' },
  { id: 'c-mercado', name: 'Mercado', type: 'expense', icon: '🛒', ico: 'c_cart', color: '#0E9F6E', group: 'need' },
  { id: 'c-contas', name: 'Contas da casa', type: 'expense', icon: '💡', ico: 'c_bulb', color: '#D9941E', group: 'need' },
  { id: 'c-transporte', name: 'Transporte', type: 'expense', icon: '🚗', ico: 'c_car', color: '#5B6CC9', group: 'need' },
  { id: 'c-saude', name: 'Saúde', type: 'expense', icon: '💊', ico: 'c_health', color: '#D9576B', group: 'need' },
  { id: 'c-educacao', name: 'Educação', type: 'expense', icon: '📚', ico: 'c_book', color: '#2A9D8F', group: 'need' },
  { id: 'c-impostos', name: 'Impostos e taxas', type: 'expense', icon: '🧾', ico: 'c_receipt', color: '#4F6D7A', group: 'need' },
  { id: 'c-restaurantes', name: 'Restaurantes', type: 'expense', icon: '🍽️', ico: 'c_food', color: '#E07A3F', group: 'want' },
  { id: 'c-lazer', name: 'Lazer', type: 'expense', icon: '🎬', ico: 'c_film', color: '#A55FC0', group: 'want' },
  { id: 'c-compras', name: 'Compras', type: 'expense', icon: '🛍️', ico: 'c_bag', color: '#9C6B4E', group: 'want' },
  { id: 'c-assinaturas', name: 'Assinaturas', type: 'expense', icon: '📺', ico: 'c_tv', color: '#7A6AD8', group: 'want' },
  { id: 'c-cuidados', name: 'Cuidados pessoais', type: 'expense', icon: '💅', ico: 'c_scissors', color: '#CF6A9F', group: 'want' },
  { id: 'c-viagens', name: 'Viagens', type: 'expense', icon: '✈️', ico: 'c_plane', color: '#2B9BC8', group: 'want' },
  { id: 'c-pets', name: 'Pets', type: 'expense', icon: '🐾', ico: 'c_paw', color: '#8C9A3B', group: 'want' },
  { id: 'c-outros', name: 'Outros', type: 'expense', icon: '📦', ico: 'c_box', color: '#8A97A0', group: 'want' },
  // Receitas
  { id: 'r-salario', name: 'Salário', type: 'income', icon: '💼', ico: 'c_briefcase', color: '#0E9F6E' },
  { id: 'r-freela', name: 'Freelance', type: 'income', icon: '💻', ico: 'c_laptop', color: '#2B9BC8' },
  { id: 'r-rendimentos', name: 'Rendimentos', type: 'income', icon: '📈', ico: 'c_trend', color: '#3E7CB1' },
  { id: 'r-vendas', name: 'Vendas', type: 'income', icon: '🏷️', ico: 'c_tag', color: '#D9941E' },
  { id: 'r-presente', name: 'Presentes', type: 'income', icon: '🎁', ico: 'c_gift', color: '#CF6A9F' },
  { id: 'r-outros', name: 'Outras receitas', type: 'income', icon: '💰', ico: 'c_coins', color: '#8A97A0' },
];

const ACCOUNT_TYPES = { checking: 'Conta corrente', savings: 'Poupança', investment: 'Investimentos', wallet: 'Carteira' };
const LIQUID_TYPES = ['checking', 'savings', 'wallet'];

function emptyState() {
  return {
    version: 3,
    settings: { theme: 'light', privacy: false, name: '', onboarded: false, lastSrc: '', lastBackup: '' },
    accounts: [{ id: 'a-principal', name: 'Conta principal', type: 'checking', initial: 0, color: '#0E9F6E' }],
    cards: [],
    categories: JSON.parse(JSON.stringify(DEFAULT_CATEGORIES)),
    transactions: [],
    budgets: {},
    goals: [],
    recurring: [],
  };
}

const Store = {
  state: null,
  listeners: [],

  load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      this.state = raw ? Object.assign(emptyState(), JSON.parse(raw)) : emptyState();
    } catch { this.state = emptyState(); }
    this.migrate();
    this.generateRecurring();
  },
  /* Atualiza dados antigos para a identidade 2.0 (ícones SVG e cores novas) */
  migrate() {
    const st = this.state;
    st.settings = Object.assign(emptyState().settings, st.settings);
    if ((st.version || 1) < 3) {
      for (const c of st.categories) {
        const d = DEFAULT_CATEGORIES.find(x => x.id === c.id);
        if (d) { c.ico = d.ico; c.color = d.color; }
      }
      const old = ['#7c5cff', '#22d3ee', '#10b981', '#f59e0b', '#f43f5e', '#3b82f6', '#ec4899', '#a3e635', '#f97316', '#14b8a6', '#8b5cf6', '#eab308', '#06b6d4', '#ef4444', '#64748b', '#0f172a'];
      const swap = col => { const i = old.indexOf(String(col || '').toLowerCase()); return i >= 0 ? PALETTE[i % PALETTE.length] : col; };
      st.accounts.forEach(a => a.color = swap(a.color));
      st.cards.forEach(k => k.color = swap(k.color));
      st.goals.forEach(g => g.color = swap(g.color));
      st.version = 3;
    }
  },
  save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state)); } catch (e) { console.warn(e); }
    this.listeners.forEach(fn => fn());
  },
  onChange(fn) { this.listeners.push(fn); },

  /* ---------- Lookups ---------- */
  cat(id) { return this.state.categories.find(c => c.id === id) || { id, name: 'Sem categoria', icon: '❔', color: '#94a3b8', group: 'want', type: 'expense' }; },
  acc(id) { return this.state.accounts.find(a => a.id === id); },
  card(id) { return this.state.cards.find(c => c.id === id); },
  goal(id) { return this.state.goals.find(g => g.id === id); },
  cats(type) { return this.state.categories.filter(c => c.type === type); },

  /* ---------- Transações ---------- */
  addTx(tx, installments = 1) {
    const created = [];
    if (installments > 1 && tx.type === 'expense') {
      const groupId = uid();
      const per = round2(tx.amount / installments);
      for (let i = 0; i < installments; i++) {
        const amount = i === installments - 1 ? round2(tx.amount - per * (installments - 1)) : per;
        const t = { ...tx, id: uid(), amount, date: addMonthsISO(tx.date, i), installment: { n: i + 1, total: installments, groupId } };
        if (!tx.cardId && i > 0) t.paid = false;
        created.push(t);
      }
    } else created.push({ ...tx, id: tx.id || uid() });
    this.state.transactions.push(...created);
    this.save();
    return created;
  },
  updateTx(id, patch) {
    const t = this.state.transactions.find(x => x.id === id);
    if (t) Object.assign(t, patch);
    this.save();
  },
  deleteTx(id, wholeGroup = false) {
    const t = this.state.transactions.find(x => x.id === id);
    if (!t) return [];
    const removed = wholeGroup && t.installment
      ? this.state.transactions.filter(x => x.installment?.groupId === t.installment.groupId && x.date >= t.date)
      : [t];
    const ids = new Set(removed.map(r => r.id));
    this.state.transactions = this.state.transactions.filter(x => !ids.has(x.id));
    this.save();
    return removed;
  },
  restoreTx(list) { this.state.transactions.push(...list); this.save(); },

  txOfMonth(ym) { return this.state.transactions.filter(t => ymOf(t.date) === ym); },

  /* ---------- Saldos ---------- */
  accountBalance(id, until = null) {
    const a = this.acc(id); if (!a) return 0;
    let b = +a.initial || 0;
    for (const t of this.state.transactions) {
      if (until && t.date > until) continue;
      if (t.paid === false) continue;
      if (t.type === 'income' && t.accountId === id) b += t.amount;
      else if (t.type === 'expense' && !t.cardId && t.accountId === id) b -= t.amount;
      else if (t.type === 'transfer') { if (t.accountId === id) b -= t.amount; if (t.toAccountId === id) b += t.amount; }
      else if (t.type === 'cardpay' && t.accountId === id) b -= t.amount;
    }
    return round2(b);
  },
  totalBalance(until = null, filter = null) {
    return round2(this.state.accounts.filter(a => !filter || filter(a)).reduce((s, a) => s + this.accountBalance(a.id, until), 0));
  },
  liquidBalance(until = null) { return this.totalBalance(until, a => LIQUID_TYPES.includes(a.type)); },
  netWorth(until = null) {
    // Patrimônio = saldo das contas − dívida em aberto dos cartões
    return round2(this.totalBalance(until) - this.state.cards.reduce((s, c) => s + this.cardDebt(c.id, until), 0));
  },

  /* ---------- Cartões ---------- */
  invoiceYM(card, iso) {
    const day = +iso.slice(8, 10);
    let ym = ymOf(iso);
    if (day > card.closeDay) ym = addMonths(ym, 1);
    if (card.dueDay <= card.closeDay) ym = addMonths(ym, 1);
    return ym;
  },
  invoiceItems(cardId, ym) {
    const c = this.card(cardId); if (!c) return [];
    return this.state.transactions.filter(t => t.type === 'expense' && t.cardId === cardId && this.invoiceYM(c, t.date) === ym);
  },
  invoiceTotal(cardId, ym) { return round2(this.invoiceItems(cardId, ym).reduce((s, t) => s + t.amount, 0)); },
  invoicePaid(cardId, ym) {
    return round2(this.state.transactions.filter(t => t.type === 'cardpay' && t.cardId === cardId && t.invoiceYM === ym).reduce((s, t) => s + t.amount, 0));
  },
  cardDebt(cardId, until = null) {
    let d = 0;
    for (const t of this.state.transactions) {
      if (t.cardId !== cardId) continue;
      if (until && t.date > until) continue;
      if (t.type === 'expense') d += t.amount; else if (t.type === 'cardpay') d -= t.amount;
    }
    return round2(Math.max(0, d));
  },
  // Limite comprometido inclui parcelas futuras
  cardUsed(cardId) { return this.cardDebt(cardId); },
  currentInvoiceYM(card) { return this.invoiceYM(card, todayISO()); },

  /* ---------- Recorrências ---------- */
  generateRecurring() {
    const cur = currentYM(); const today = todayISO();
    let changed = false;
    for (const r of this.state.recurring) {
      if (!r.active) continue;
      r.generated = r.generated || [];
      let ym = r.startYM;
      while (ym <= cur) {
        if (r.endYM && ym > r.endYM) break;
        if (!r.generated.includes(ym)) {
          const date = dateInMonth(ym, r.day);
          const paid = r.cardId ? true : (r.autoPay ? date <= today : ym < cur);
          this.state.transactions.push({
            id: uid(), type: r.type, amount: r.amount, date, desc: r.desc, categoryId: r.categoryId,
            accountId: r.accountId, cardId: r.cardId || null, paid, recurringId: r.id,
          });
          r.generated.push(ym); changed = true;
        }
        ym = addMonths(ym, 1);
      }
    }
    if (changed) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(this.state)); } catch { } }
  },
  addRecurring(r) {
    r.id = r.id || uid(); r.generated = []; r.active = true;
    this.state.recurring.push(r);
    this.generateRecurring(); this.save();
  },

  /* ---------- Pendências ---------- */
  pending() {
    return this.state.transactions.filter(t => t.paid === false).sort((a, b) => a.date.localeCompare(b.date));
  },

  /* ---------- Reset / import ---------- */
  replace(data) { this.state = Object.assign(emptyState(), data); this.migrate(); this.generateRecurring(); this.save(); },
  reset() { const theme = this.state.settings.theme; this.state = emptyState(); this.state.settings.theme = theme; this.state.settings.onboarded = true; this.save(); },
};

/* =========================================================
   Dados de demonstração (6 meses realistas)
   ========================================================= */
function buildDemoData() {
  let seed = 42;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const between = (a, b) => round2(a + rnd() * (b - a));
  const pick = arr => arr[Math.floor(rnd() * arr.length)];

  const s = emptyState();
  s.settings.onboarded = true;
  s.settings.demo = true;
  s.settings.theme = Store.state?.settings.theme || 'light';
  s.accounts = [
    { id: 'a-nu', name: 'Conta Digital', type: 'checking', initial: 2400, color: '#0E9F6E' },
    { id: 'a-poup', name: 'Poupança', type: 'savings', initial: 6200, color: '#2A9D8F' },
    { id: 'a-inv', name: 'Investimentos', type: 'investment', initial: 14500, color: '#3E7CB1' },
    { id: 'a-cart', name: 'Carteira', type: 'wallet', initial: 180, color: '#D9941E' },
  ];
  s.cards = [
    { id: 'k-roxo', name: 'Cartão Platinum', limit: 7000, closeDay: 3, dueDay: 10, color: '#0E9F6E', accountId: 'a-nu' },
    { id: 'k-black', name: 'Cartão Gold', limit: 4000, closeDay: 25, dueDay: 5, color: '#D9941E', accountId: 'a-nu' },
  ];
  const cur = currentYM();
  const start = addMonths(cur, -5);
  const today = todayISO();
  const tx = [];
  const add = (o) => tx.push({ id: uid(), paid: true, accountId: 'a-nu', cardId: null, ...o });

  s.recurring = [
    { id: 'rc-sal', desc: 'Salário', amount: 8200, type: 'income', categoryId: 'r-salario', accountId: 'a-nu', day: 5, startYM: start, active: true, autoPay: true },
    { id: 'rc-alug', desc: 'Aluguel', amount: 2100, type: 'expense', categoryId: 'c-moradia', accountId: 'a-nu', day: 10, startYM: start, active: true },
    { id: 'rc-cond', desc: 'Condomínio', amount: 480, type: 'expense', categoryId: 'c-moradia', accountId: 'a-nu', day: 12, startYM: start, active: true },
    { id: 'rc-net', desc: 'Internet fibra', amount: 119.9, type: 'expense', categoryId: 'c-contas', accountId: 'a-nu', day: 15, startYM: start, active: true },
    { id: 'rc-acad', desc: 'Academia', amount: 99.9, type: 'expense', categoryId: 'c-saude', cardId: 'k-roxo', accountId: 'a-nu', day: 8, startYM: start, active: true },
    { id: 'rc-stream', desc: 'Streaming de vídeo', amount: 55.9, type: 'expense', categoryId: 'c-assinaturas', cardId: 'k-roxo', accountId: 'a-nu', day: 18, startYM: start, active: true },
    { id: 'rc-music', desc: 'Streaming de música', amount: 21.9, type: 'expense', categoryId: 'c-assinaturas', cardId: 'k-roxo', accountId: 'a-nu', day: 22, startYM: start, active: true },
    { id: 'rc-curso', desc: 'Curso de inglês', amount: 289, type: 'expense', categoryId: 'c-educacao', accountId: 'a-nu', day: 20, startYM: start, active: true },
  ];

  for (let i = 0; i < 6; i++) {
    const ym = addMonths(start, i);
    const last = ym === cur ? +today.slice(8, 10) : daysInMonth(ym);
    const d = (day) => dateInMonth(ym, Math.min(day, last));
    const can = (day) => day <= last;

    // Energia e água (variáveis)
    if (can(17)) add({ type: 'expense', amount: between(160, 260), date: d(17), desc: 'Conta de luz', categoryId: 'c-contas' });
    if (can(19)) add({ type: 'expense', amount: between(70, 110), date: d(19), desc: 'Conta de água', categoryId: 'c-contas' });
    // Mercado semanal
    [3, 10, 17, 24].forEach(day => can(day) && add({ type: 'expense', amount: between(180, 420), date: d(day), desc: pick(['Supermercado', 'Atacadão', 'Hortifruti', 'Mercado do bairro']), categoryId: 'c-mercado', cardId: rnd() > .5 ? 'k-roxo' : null }));
    // Restaurantes / delivery
    const nRest = 5 + Math.floor(rnd() * 5);
    for (let k = 0; k < nRest; k++) { const day = 1 + Math.floor(rnd() * 28); if (can(day)) add({ type: 'expense', amount: between(35, 160), date: d(day), desc: pick(['iFood', 'Restaurante japonês', 'Pizzaria', 'Hamburgueria', 'Almoço trabalho', 'Padaria', 'Cafeteria']), categoryId: 'c-restaurantes', cardId: pick(['k-roxo', 'k-roxo', 'k-black']) }); }
    // Transporte
    for (let k = 0; k < 6; k++) { const day = 1 + Math.floor(rnd() * 28); if (can(day)) add({ type: 'expense', amount: between(14, 48), date: d(day), desc: pick(['Uber', '99', 'Metrô']), categoryId: 'c-transporte', cardId: 'k-roxo' }); }
    if (can(6)) add({ type: 'expense', amount: between(180, 260), date: d(6), desc: 'Combustível', categoryId: 'c-transporte', cardId: 'k-black' });
    // Saúde
    if (rnd() > .3) { const day = 2 + Math.floor(rnd() * 25); if (can(day)) add({ type: 'expense', amount: between(30, 190), date: d(day), desc: 'Farmácia', categoryId: 'c-saude', cardId: 'k-roxo' }); }
    // Lazer
    for (let k = 0; k < 3; k++) { const day = 1 + Math.floor(rnd() * 28); if (can(day)) add({ type: 'expense', amount: between(40, 220), date: d(day), desc: pick(['Cinema', 'Show', 'Bar com amigos', 'Parque', 'Teatro', 'Jogo online']), categoryId: 'c-lazer', cardId: rnd() > .4 ? 'k-roxo' : null, accountId: rnd() > .8 ? 'a-cart' : 'a-nu' }); }
    // Compras
    if (rnd() > .25) { const day = 5 + Math.floor(rnd() * 20); if (can(day)) add({ type: 'expense', amount: between(80, 450), date: d(day), desc: pick(['Roupas', 'Tênis', 'Casa e decoração', 'Livros', 'Eletrônicos']), categoryId: 'c-compras', cardId: 'k-black' }); }
    // Cuidados pessoais / pets
    if (can(14)) add({ type: 'expense', amount: between(50, 140), date: d(14), desc: 'Salão / barbearia', categoryId: 'c-cuidados', cardId: 'k-roxo' });
    if (can(21)) add({ type: 'expense', amount: between(90, 180), date: d(21), desc: 'Ração e petshop', categoryId: 'c-pets', cardId: 'k-roxo' });
    // Receitas extras
    if (rnd() > .45 && can(22)) add({ type: 'income', amount: between(600, 2200), date: d(22), desc: pick(['Projeto freelance', 'Consultoria', 'Design de logo']), categoryId: 'r-freela' });
    if (can(1)) add({ type: 'income', amount: between(60, 140), date: d(1), desc: 'Rendimento CDB', categoryId: 'r-rendimentos', accountId: 'a-inv' });
    // Aporte mensal nos investimentos
    if (can(7)) add({ type: 'transfer', amount: 900, date: d(7), desc: 'Aporte mensal', accountId: 'a-nu', toAccountId: 'a-inv' });
    if (can(7) && i % 2 === 0) add({ type: 'transfer', amount: 300, date: d(7), desc: 'Reserva de emergência', accountId: 'a-nu', toAccountId: 'a-poup' });
    // Saque para carteira
    if (can(9) && i % 2 === 1) add({ type: 'transfer', amount: 200, date: d(9), desc: 'Saque', accountId: 'a-nu', toAccountId: 'a-cart' });
  }
  // Compra parcelada
  const pDate = dateInMonth(addMonths(cur, -2), 14);
  const gid = uid();
  for (let i = 0; i < 10; i++) tx.push({ id: uid(), type: 'expense', amount: 349.9, date: addMonthsISO(pDate, i), desc: `Notebook (${i + 1}/10)`, categoryId: 'c-compras', cardId: 'k-black', accountId: 'a-nu', paid: true, installment: { n: i + 1, total: 10, groupId: gid } });
  // Viagem
  add({ type: 'expense', amount: 1890, date: dateInMonth(addMonths(cur, -3), 11), desc: 'Passagens aéreas', categoryId: 'c-viagens', cardId: 'k-roxo' });
  add({ type: 'expense', amount: 640, date: dateInMonth(cur, 1), desc: 'IPVA (cota única)', categoryId: 'c-impostos', paid: true });

  s.transactions = tx;

  // Pagamentos de faturas já vencidas
  const tmp = Object.create(Store); tmp.state = s;
  tmp.generateRecurring();
  for (const c of s.cards) {
    for (let i = -6; i <= 0; i++) {
      const ym = addMonths(cur, i);
      const due = dateInMonth(ym, c.dueDay);
      if (due >= today) continue;
      const total = tmp.invoiceTotal(c.id, ym);
      if (total > 0) tx.push({ id: uid(), type: 'cardpay', amount: total, date: due, desc: `Fatura ${c.name}`, cardId: c.id, accountId: c.accountId, invoiceYM: ym, paid: true });
    }
  }

  s.budgets = { 'c-mercado': 1400, 'c-restaurantes': 550, 'c-transporte': 450, 'c-lazer': 400, 'c-compras': 600, 'c-contas': 450, 'c-assinaturas': 90, 'c-saude': 300, 'c-cuidados': 150, 'c-pets': 180 };
  s.goals = [
    { id: uid(), name: 'Reserva de emergência', icon: '🛡️', ico: 'c_shield', color: '#0E9F6E', target: 45000, saved: 21800, deadline: dateInMonth(addMonths(cur, 14), 28), contributions: [] },
    { id: uid(), name: 'Viagem para o Chile', icon: '✈️', ico: 'c_plane', color: '#2B9BC8', target: 9000, saved: 3650, deadline: dateInMonth(addMonths(cur, 7), 15), contributions: [] },
    { id: uid(), name: 'Troca de carro', icon: '🚗', ico: 'c_car', color: '#5B6CC9', target: 40000, saved: 6200, deadline: dateInMonth(addMonths(cur, 30), 1), contributions: [] },
  ];
  return s;
}
