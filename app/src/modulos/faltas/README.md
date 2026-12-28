# Módulo: faltas

> Camada 1 (técnica).

## Para que serve
Mostrar quem chegou a uma faixa de faltas, registrar os contatos com a pessoa ou a família e dividir a turma entre os servos da secretaria. É a segunda parte da aba **Chamada** (`chamada/CabecalhoChamada.tsx`).

## Grupos que usam
Os que têm chamada (hoje, a Crisma). Configuração em `grupos.config.alertas_faltas`: `faixas` ([5, 10]) e `seguidas` (3).

## Telas
| Rota | Tela | Perfis que acessam | Artigo do manual |
|---|---|---|---|
| `/g/:grupo/chamada/faltas` | `Faltas.tsx` | secretaria do grupo (`podeFazerChamada`) | `acompanhar-faltas.md` |
| `/g/:grupo/chamada/faltas/distribuir` | `Distribuir.tsx` | coordenação da secretaria do grupo (`podeDistribuir`, que vale também para trocar quem acompanha alguém) | `distribuir-crismandos.md` |

`/faltas` e `/crismandos` (antiga tela Meus crismandos, que saiu por enquanto) levam para Faltas. O painel e o aviso de quem saiu usam `podeVerPresenca`, que inclui as coordenações gerais.

## Dados
`presencas`, `eventos` e `contatos_familia` (migration `20261129000003`). A divisão fica em `carteira_acompanhamento` (migration `20261129000004`, contexto `geral`); secretaria = `equipe_membros` num ministério do tipo `secretaria`, no ano. Implementação em `core/dados/pglite-faltas.ts`.

## Regras de negócio (`regras.ts`)
1. Faixas exclusivas, da mais grave para a mais leve: mais de 10, mais de 5, 5 faltas, 3 seguidas.
2. Faltas até hoje. Atraso não conta. Justificada conta como falta (inclusive nas seguidas) a partir de `grupos.config.justificada_conta_desde` (Crisma: 2026); antes disso, não conta nem interrompe as seguidas. Quem decide é `statusDeFalta` (`core/dados/base.ts`), também usado no início, na ficha e no alerta da chamada.
3. A soma de "mais de 5" e "mais de 10" é igual ao "Em risco" do início.
4. Situação: sem contato → Falta contato; conversou → Contatado; faltou mais depois → Faltou de novo; não respondeu ou falar depois → Tentar de novo; não precisa acompanhar → sai da lista, mesmo que falte mais (**a confirmar**).
5. Quem saiu da turma não aparece.
6. `dividir` (`dividir.ts`): cada pessoa vai para o servo escolhido com menos gente no total, em ordem de nome. Quem já tem servo fica, a não ser em "Refazer". A divisão segue `grupos.config.chamada_por`.
7. Uma pessoa tem um servo por ano. Se ele sai da secretaria, ela volta a ficar sem ninguém.

Saída da turma: `modulos/pessoas/SaidaTurma.tsx`, só onde a turma é matrícula da Crisma (`TURMA_DO_GRUPO`). O motivo aparece só para quem vê contatos.

## Testes
`faltas.test.ts`, `dividir.test.ts`.

## Pendências
- Confirmar com a secretaria: um servo por pessoa basta? Carteiras de retiro e celebração (colunas já previstas em `contexto`).
- Em Faltas só aparece quem está numa faixa; ver a lista completa de um servo ficou de fora com a saída de Meus crismandos.
- Mensagem pronta no WhatsApp com nome e faltas. Reposição (Intensivão).
- `feito_por_nome` é digitado; na fase B vem do login. RLS e prazo de guarda dos contatos na fase B.
