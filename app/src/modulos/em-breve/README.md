# Módulo: em breve

> Camada 1 (técnica).

## Para que serve
Uma tela só (`EmBreve.tsx`) que ocupa o lugar do que ainda não foi feito: diz o que vai ter ali e em que versão do [roadmap](../../../../docs/roadmap.md) chega. Não lê nem grava dados.

## Telas
| Rota | Título | Versão | Perfis que acessam |
|---|---|---|---|
| `/g/:grupo/financeiro` | Financeiro | C5 | coordenação geral do grupo e coordenação geral do Fanuel (`podeVerFinanceiro`) |
| `/g/:grupo/orcamento` | Orçamento | C5 | coordenação de ministério do grupo (`podeFazerOrcamento`) |

Os textos ficam em `App.tsx`. Quando a tela de verdade chegar, troque o `EmBreve` da rota por ela.
