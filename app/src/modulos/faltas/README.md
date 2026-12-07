# Módulo: faltas

> Camada 1 (técnica).

## Para que serve
Mostrar quem chegou a uma faixa de faltas e registrar os contatos com a pessoa ou a família.

## Grupos que usam
Os que têm chamada (hoje, a Crisma). Configuração em `grupos.config.alertas_faltas`: `faixas` ([5, 10]) e `seguidas` (3).

## Telas
| Rota | Tela | Perfis que acessam | Artigo do manual |
|---|---|---|---|
| `/g/:grupo/faltas` | `Faltas.tsx` | secretaria e coordenação geral do grupo, coordenação geral do Fanuel (`podeVerFaltas`) | `acompanhar-faltas.md` |

## Dados
`presencas`, `eventos` e `contatos_familia` (migration `20261129000003`). Implementação em `core/dados/pglite-faltas.ts`.

## Regras de negócio (`regras.ts`)
1. Faixas exclusivas, da mais grave para a mais leve: mais de 10, mais de 5, 5 faltas, 3 seguidas.
2. Faltas até hoje. Atraso não conta. Justificada conta como falta (inclusive nas seguidas) a partir de `grupos.config.justificada_conta_desde` (Crisma: 2026); antes disso, não conta nem interrompe as seguidas. Quem decide é `statusDeFalta` (`core/dados/base.ts`), também usado no início, na ficha e no alerta da chamada.
3. A soma de "mais de 5" e "mais de 10" é igual ao "Em risco" do início.
4. Situação: sem contato → Falta contato; conversou → Contatado; faltou mais depois → Faltou de novo; não respondeu ou falar depois → Tentar de novo; não precisa acompanhar → sai da lista, mesmo que falte mais (**a confirmar**).
5. Quem saiu da turma não aparece.

Saída da turma: `modulos/pessoas/SaidaTurma.tsx`, só onde a turma é matrícula da Crisma (`TURMA_DO_GRUPO`). O motivo aparece só para quem vê contatos.

## Testes
`faltas.test.ts`.

## Pendências
- Mensagem pronta no WhatsApp com nome e faltas. Reposição (Intensivão).
- `feito_por_nome` é digitado; na fase B vem do login. RLS e prazo de guarda dos contatos na fase B.
