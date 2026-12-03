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

| Tela | O que tem |
|---|---|
| **Visão geral** | Saldo, receitas, despesas, taxa de poupança, fluxo de caixa de 6 meses, score de saúde financeira (0–100), despesas por categoria, insights automáticos, contas a pagar, orçamentos e metas |
| **Transações** | Extrato agrupado por dia, busca, filtros, parcelamento, contas pendentes/atrasadas, desfazer exclusão, exportação CSV |
| **Contas e cartões** | Contas corrente, poupança, investimentos e carteira; cartões com fatura, limite e pagamento; contas fixas lançadas automaticamente todo mês |
| **Orçamentos** | Limite por categoria, ritmo ideal até o dia de hoje, quanto ainda dá para gastar por dia e sugestão automática pela média de 3 meses |
| **Metas** | Aporte mensal e semanal necessário, aportes e resgates |
| **Relatórios** | Evolução de 12 meses, comparativo de categorias, patrimônio, regra 50/30/20 e parcelas futuras do cartão |
| **Planejamento** | Juros compostos, reserva de emergência, independência financeira (regra dos 4%) e "parcelar ou pagar à vista?" |
| **Configurações** | Tema claro/escuro, modo privacidade, categorias, backup/restauração (JSON) e importação de extrato (CSV) |

### Como o app analisa os números

- **Score de saúde financeira:** taxa de poupança (meta 20%), reserva de emergência (meta 6 meses), orçamentos respeitados, uso do limite do cartão e contas em dia.
- **Projeção do mês:** combina o ritmo de gastos atual com a média histórica.
- **Cartão de crédito:** a compra conta como despesa na data em que foi feita; o pagamento da fatura só baixa o saldo da conta, sem contar o gasto duas vezes.

### Atalhos de teclado

`N` nova transação · `/` buscar · `←` `→` mudar o mês · `H` ocultar valores · `1`–`8` trocar de tela · `Esc` fechar janela

## Estrutura

```
index.html          página principal
css/styles.css      visual (temas claro e escuro, responsivo)
js/utils.js         ícones, formatação, datas, toasts
js/store.js         dados, saldos, cartões, recorrências e dados de exemplo
js/charts.js        gráficos SVG próprios
js/analytics.js     score, insights, projeções e regra 50/30/20
js/views.js         telas
js/forms.js         janelas e formulários
js/app.js           navegação e atalhos
manifest.json       configuração do app instalável
service-worker.js   cache para funcionar offline
icons/              ícones do app
```

## Privacidade

Os dados ficam no `localStorage` do navegador. Nada é enviado para servidores. Faça backups pela tela **Configurações**.
