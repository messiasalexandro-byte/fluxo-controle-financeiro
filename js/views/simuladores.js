/* =========================================================
   Simuladores — juros compostos, reserva, independência, parcelar x à vista
   ========================================================= */
/* PLANEJAMENTO*/
Views.planning = function () {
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
      <div class="card"><div class="card-head"><div class="card-title">${icon('chart')}Projeção dos juros compostos</div><div class="chart-legend-inline"><span><i class="dot" style="background:${'var(--brand)'}"></i>Patrimônio</span><span><i class="dot" style="background:${'#8A97A0'}"></i>Total investido</span></div></div><div id="jc-chart"></div></div>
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
};
Views.runCalcs = function () {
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
    $('#jc-chart').innerHTML = Charts.line({ labels: lab, series: [{ name: 'Patrimônio', color: 'var(--brand)', values: ser, width: 3 }, { name: 'Investido', color: '#8A97A0', values: invS, dash: '5 5', width: 2 }], zero: true });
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
};

