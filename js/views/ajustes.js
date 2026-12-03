/* =========================================================
   Ajustes — preferências, app no celular, dados e categorias
   ========================================================= */
Views.settings = function () {
  const s = Store.state; const st = s.settings;
  const exp = s.categories.filter(c => c.type === 'expense'), inc = s.categories.filter(c => c.type === 'income');
  const count = {}; s.transactions.forEach(t => { if (t.categoryId) count[t.categoryId] = (count[t.categoryId] || 0) + 1; });
  const catList = list => list.map(c => `<div class="row clickable" data-edit-cat="${c.id}">${UI.catIco(c, 'sm')}<div class="row-main"><div class="row-title">${esc(c.name)}</div><div class="row-sub">${c.type === 'expense' ? GROUPS[c.group] : 'Receita'} · ${plural(count[c.id] || 0, 'lançamento', 'lançamentos')}</div></div>${icon('right', 'width="18" height="18" style="color:var(--ink-3)"')}</div>`).join('');
  const days = st.lastBackup ? daysBetween(st.lastBackup, todayISO()) : null;
  const installed = App.isStandalone();
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const row = (ic, title, sub, right, attrs = '') => `<div class="setting-row ${attrs ? 'clickable' : ''}" ${attrs}><div class="ico">${icon(ic)}</div><div class="txt"><b>${title}</b><span>${sub}</span></div>${right}</div>`;

  return `
  <div class="grid g-2">
    <div class="stack" style="display:flex;flex-direction:column;gap:var(--s3)">
      <div class="card">
        <div class="card-title" style="margin-bottom:6px">${icon('settings')}Preferências</div>
        <div class="field" style="margin:8px 0"><label for="setName">Seu nome</label><input class="input" id="setName" value="${esc(st.name)}" placeholder="Como devemos te chamar?" autocomplete="given-name"></div>
        ${row('moon', 'Tema escuro', 'Mais confortável à noite', `<label class="switch"><input type="checkbox" id="setTheme" ${st.theme === 'dark' ? 'checked' : ''}><span class="tg"></span><span class="sr-only">Tema escuro</span></label>`)}
        ${row('eyeOff', 'Modo privacidade', 'Esconde os valores na tela', `<label class="switch"><input type="checkbox" id="setPrivacy" ${st.privacy ? 'checked' : ''}><span class="tg"></span><span class="sr-only">Modo privacidade</span></label>`)}
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:6px">${icon('phone')}App no celular</div>
        ${installed ? `<div class="banner ok" style="margin:8px 0 0">${icon('check')}<div class="txt"><b>Você está usando o app instalado.</b><div class="card-sub">Ele abre em tela cheia e funciona sem internet.</div></div></div>`
          : App.installPrompt ? row('download', 'Instalar o Fluxo', 'Ícone na tela inicial, tela cheia e uso sem internet', `<button class="btn btn-sm btn-primary" id="btnInstall">Instalar</button>`)
          : ios ? `<div class="setting-row"><div class="ico">${icon('download')}</div><div class="txt"><b>Instalar no iPhone</b><span>No Safari, toque em Compartilhar e depois em <b>Adicionar à Tela de Início</b>.</span></div></div>`
          : `<div class="setting-row"><div class="ico">${icon('download')}</div><div class="txt"><b>Instalar o Fluxo</b><span>No Chrome, abra o menu ⋮ e toque em <b>Instalar app</b>. No Android também há o APK na página do projeto no GitHub.</span></div></div>`}
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:6px">${icon('shield')}Seus dados</div>
        <div class="banner ${days != null && days <= 30 ? 'ok' : ''}" style="margin:8px 0">${icon(days != null && days <= 30 ? 'check' : 'alert')}<div class="txt"><b>${days == null ? 'Nenhum backup feito ainda' : days === 0 ? 'Backup feito hoje' : `Último backup há ${plural(days, 'dia', 'dias')}`}</b><div class="card-sub">Os dados ficam só neste aparelho. Faça backup pelo menos uma vez por mês.</div></div></div>
        ${row('download', 'Fazer backup', 'Baixa um arquivo com todos os seus dados', icon('right', 'width="18" height="18" style="color:var(--ink-3)"'), 'id="btnExport" role="button" tabindex="0"')}
        ${row('upload', 'Restaurar backup', 'Substitui os dados atuais por um backup', icon('right', 'width="18" height="18" style="color:var(--ink-3)"'), 'id="btnImport" role="button" tabindex="0"')}
        ${row('file', 'Exportar planilha (CSV)', 'Todas as transações, para Excel ou Google Planilhas', icon('right', 'width="18" height="18" style="color:var(--ink-3)"'), 'id="btnCsvAll" role="button" tabindex="0"')}
        ${row('layers', 'Importar extrato do banco (CSV)', 'Lança as transações e sugere as categorias', icon('right', 'width="18" height="18" style="color:var(--ink-3)"'), 'id="btnImportCsv" role="button" tabindex="0"')}
        <input type="file" id="fileImport" accept=".json,application/json" hidden><input type="file" id="fileCsv" accept=".csv,.txt,text/csv" hidden>
      </div>

      <div class="card">
        <div class="card-title" style="margin-bottom:6px">${icon('alert')}Zona de cuidado</div>
        ${row('sparkles', 'Carregar dados de exemplo', 'Substitui seus dados por 6 meses de exemplo', `<button class="btn btn-sm" id="btnDemo">Carregar</button>`)}
        ${row('trash', 'Apagar todos os dados', 'Não pode ser desfeito', `<button class="btn btn-sm btn-danger" id="btnReset">Apagar</button>`)}
      </div>

      <div class="card desk-only">
        <div class="card-title" style="margin-bottom:10px">${icon('bolt')}Atalhos de teclado</div>
        <table class="table"><tbody>
          ${[['N', 'Nova transação'], ['/', 'Buscar no extrato'], ['← →', 'Mês anterior / próximo'], ['H', 'Ocultar valores'], ['1 – 6', 'Trocar de tela'], ['Esc', 'Fechar janela']].map(([k, d]) => `<tr><td><span class="tag" style="font-family:monospace;font-size:12px">${k}</span></td><td class="muted">${d}</td></tr>`).join('')}
        </tbody></table>
      </div>
    </div>

    <div class="card">
      <div class="card-head"><div class="card-title">${icon('tag')}Categorias</div><button class="btn btn-sm btn-primary" data-new-cat>${icon('plus')}Nova</button></div>
      <div class="day-head" style="border:0">Despesas</div><div class="list">${catList(exp)}</div>
      <div class="day-head" style="border:0;margin-top:8px">Receitas</div><div class="list">${catList(inc)}</div>
    </div>
  </div>`;
};
