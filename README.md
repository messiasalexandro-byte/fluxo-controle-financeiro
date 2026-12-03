# Fluxo · Controle Financeiro

Aplicativo web de controle financeiro pessoal, feito em HTML, CSS e JavaScript puro — sem instalação, sem build e sem dependências. Funciona offline e guarda os dados apenas no navegador de quem usa.

**Acesse online:** https://messiasalexandro-byte.github.io/fluxo-controle-financeiro/

## Como usar

- **Online:** abra o link acima.
- **No computador:** baixe o repositório e dê dois cliques em `index.html`.

### Instalar no celular

O Fluxo é um app instalável (PWA): ganha ícone na tela inicial, abre em tela cheia e funciona sem internet.

- **Android (Chrome):** abra o link → menu **⋮** → **Instalar app**.
- **iPhone (Safari):** abra o link → **Compartilhar** → **Adicionar à Tela de Início**.

Os dados ficam no aparelho. Para levar dados de um aparelho para outro, use **Backup** e **Restaurar** em Configurações.

Na primeira abertura, escolha **Explorar com exemplo** (6 meses de dados fictícios) ou **Começar do zero**.

## Funcionalidades

O Fluxo 2.0 foi pensado primeiro para o celular e organiza o controle em três perguntas: **quanto posso gastar**, **o que vence** e **onde estou estourando**.

| Tela | O que tem |
|---|---|
| **Início** | "Livre para gastar" no mês e por dia (guardando 20% da renda), o que vence nos próximos 7 dias, orçamentos acima do ritmo, panorama do mês, saúde financeira (0–100), para onde foi o dinheiro e análise automática |
| **Extrato** | Lista por dia ou calendário de vencimentos, filtros rápidos (pendentes, despesas, receitas, cartão), busca, deslizar para pagar ou excluir, exportação CSV |
| **Planejar** | Orçamentos por categoria com marca do ritmo ideal e sugestão automática; metas com aporte mensal e semanal necessário |
| **Contas e cartões** | Contas, cartões com a fatura em aberto mais antiga em destaque, próxima fatura, limite e pagamento; contas fixas lançadas sozinhas |
| **Relatórios** | Evolução mensal, categorias, patrimônio, regra 50/30/20 e parcelas futuras do cartão |
| **Simuladores** | Juros compostos, reserva de emergência, independência financeira (regra dos 4%) e "parcelar ou pagar à vista?" |
| **Ajustes** | Tema claro/escuro, privacidade, instalar o app, backup com lembrete, importação de extrato e categorias |

**Lançamento rápido:** botão + no centro da barra inferior → valor → categoria (as mais usadas aparecem primeiro) → salvar. Data em um toque (Hoje/Ontem) e conta ou cartão lembrados do último uso.

### Como o app analisa os números

- **Score de saúde financeira:** taxa de poupança (meta 20%), reserva de emergência (meta 6 meses), orçamentos respeitados, uso do limite do cartão e contas em dia.
- **Projeção do mês:** combina o ritmo de gastos atual com a média histórica.
- **Cartão de crédito:** a compra conta como despesa na data em que foi feita; o pagamento da fatura só baixa o saldo da conta, sem contar o gasto duas vezes.

### Atalhos de teclado

`N` nova transação · `/` buscar · `←` `→` mudar o mês · `H` ocultar valores · `1`–`7` trocar de tela · `Esc` fechar janela

## Estrutura

```
index.html          página principal
css/styles.css      visual (temas claro e escuro, responsivo)
js/utils.js         ícones, formatação, datas, toasts
js/store.js         dados, saldos, cartões, recorrências e dados de exemplo
js/charts.js        gráficos SVG próprios
js/analytics.js     score, insights, projeções e regra 50/30/20
js/views/           uma tela por arquivo (inicio, extrato, planejar, contas, relatorios, simuladores, ajustes)
js/forms.js         janelas e formulários
js/app.js           navegação e atalhos
manifest.json       configuração do app instalável
service-worker.js   cache para funcionar offline
icons/              ícones do app
```

## Agentes do projeto (Claude Code)

Em `.claude/agents/`:
- **consultor-financas-pessoais** — lê um backup do Fluxo e entrega um diagnóstico financeiro com plano de ação.
- **teste-visual-fluxo** — testa o app no navegador (celular e computador, claro e escuro) e relata problemas.

## Privacidade

Os dados ficam no `localStorage` do navegador. Nada é enviado para servidores. Faça backups pela tela **Configurações**.
