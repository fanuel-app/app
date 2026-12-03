# Módulo: painel

> Camada 1 (técnica).

## Para que serve
Os números da turma no ano (piloto dos dashboards).

## Grupos que usam
Os que têm chamada (hoje, a Crisma). O filtro segue `grupos.config.chamada_por`.

## Telas
| Rota | Tela | Perfis que acessam | Artigo do manual |
|---|---|---|---|
| `/g/:grupo/painel` | `Painel.tsx` | `podeVerFaltas`: secretaria e coordenação geral do grupo, coordenação geral do Fanuel | `ver-o-painel.md` |

## Dados
`painel()` em `core/dados/pglite-painel.ts` (leitura). As contas ficam em `regras.ts`, puras e testadas. Na fase B, avaliar views `vw_*` com `security_invoker`, para não baixar a turma toda.

## Indicadores
| Indicador | Conta |
|---|---|
| Turma atual | ativos + crismados. Entraram = todos do ano |
| Presença | (presentes + atrasos) ÷ quem tinha marca. Justificada conta como ausente na conta de presença (**a confirmar**). Só encontro com chamada salva |
| Presença recente | últimos 4 encontros, sem retiros; igual ao início |
| Fez o retiro | presença marcada, ou inscrição **confirmada** sem falta marcada. Só inscrito não conta. Retiro futuro não é cobrado |
| Idade e bairro | da turma atual, hoje. Bairro ignora acento e maiúscula |
| Saídas | pela data da ficha; sem data aparece à parte |

## Gráficos
`design-system/graficos.tsx`, sem biblioteca: uma série por gráfico, na cor do grupo, eixo começando em zero, valores escritos, dica por toque, mouse ou setas, e "Ver em tabela".

## Testes
`painel.test.ts` compara com contagens feitas direto no gerador de dados.

## Pendências
- Comparar anos (C2), quando houver presença de mais de um ano.
- Baixar os números. Exportar imagem.
