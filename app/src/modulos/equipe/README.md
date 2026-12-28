# Módulo: equipe (aba Servos)

> Camada 1 (técnica).

## Para que serve
A coordenação geral do grupo (e a do Fanuel) monta a equipe de servos do ano e cuida dos ministérios do grupo, principalmente no começo do ano.

## Grupos que usam
Todos. A lista de ministérios padrão de cada grupo vem de `tiposDeMinisterio()` em `core/dados/base.ts`; cada grupo pode ampliar, renomear e encerrar a sua.

## Telas
| Rota | Tela | Perfis que acessam | Artigo do manual |
|---|---|---|---|
| `/nucleo/montar` (atalhos em `/nucleo` e `/nucleo/servos`) | `MontarAno.tsx` (todos os grupos: resumo, quem serviu, servos novos, filtro; um círculo por grupo põe ou tira da equipe, sem ministério) | Ver: Núcleo. Pôr na equipe: os grupos em que `podeEditarEquipe` | `montar-o-ano.md` |
| `/g/:grupo/equipe` | `Equipe.tsx` (aba **Servos**: por ministério, em lista ou em fotos, com busca, filtro e barra de ações) e, dentro dela, `AdicionarPessoas.tsx`, `TrazerEquipe.tsx`, `MinisteriosDoGrupo.tsx` | Ver: `podeVerEquipe` (Núcleo e Acolhida do grupo). Mudar: `podeEditarEquipe` (coordenação geral do próprio grupo e coordenação geral do Fanuel) | `montar-a-equipe.md` |
| `/g/:grupo/equipe/nova` | `pessoas/FormularioPessoa.tsx` com `servo` (a ficha nova entra na equipe, sem ministério) | `podeEditarEquipe` | `montar-a-equipe.md` |

As três telas internas não têm rota própria: são "modos" da mesma página, e **Voltar** leva à lista.

## Dados
Sem tabela nova: `equipe_membros` (uma linha por pessoa e ministério) e `ministerios` (migration `20261128000001`). A migration `20261209000001` só acrescenta `anos.equipe_aberta`, para um ano novo aparecer no seletor antes de ter turma. Operações em `core/dados/pglite-equipe.ts`.

## Regras de negócio
1. Toda mudança devolve como as linhas estavam (`LinhaEquipe[]`); `desfazerEquipe` as restaura. É o "Desfazer" da tela. Nada é apagado: tirar da equipe e encerrar ministério preenchem `deleted_at`.
2. "Sem ministério" = `ministerio_id` vazio. Ao pôr essa pessoa num ministério, a mesma linha é usada.
3. Mover para onde a pessoa já está (ou para "sem ministério" quando ela serve em outro) apaga a linha repetida.
4. `coordenacao`, `secretaria` e `celulas` (`MINISTERIOS_FIXOS`) não encerram: a chamada e Quem acompanha (Faltas) dependem de `secretaria`. Só encerra ministério vazio no ano.
5. Trazer o ano anterior: ministério encerrado vira "sem ministério"; quem tem recomendação `pausar` ou `trocar_grupo` vem desmarcado (`vemMarcado`, em `regras.ts`).
6. Papéis aceitos aqui: `coord_geral`, `coord_ministerio`, `servo`. `coord_geral_fanuel` não é mexido por esta tela.
7. Começar o ano (`comecarAno`) fica na página **Núcleo** e vale para todos os grupos. `passoDoAno`: o aviso de começar o ano seguinte aparece só em dezembro; o atalho para montar, depois de começar e até o Núcleo tocar em **Equipes finalizadas** (`anos.montagem_concluida_em`, migration `20261210000001`; **Reabrir** desfaz). A tela também abre por **Servos › Todos os grupos**.
8. Servo novo pelo caminho do servo (`novo` em `montagemDoAno`): foi líder de célula no ano anterior (`celula_membros.funcao = 'conduz'`; na tela, "líder de célula") e não serviu em ministério que não seja Células. A lista "Serviram" não repete essas pessoas (`filtrarMontagem`).
9. Mensagens de erro do app são `ErroAmigavel` (texto pronto para a pessoa); qualquer outro erro vira uma frase genérica (`textoDoErro`, em `core/erros.ts`).

## Testes
`regras.test.ts` (agrupar, contar, quem vem marcado, filtros da montagem), `core/dados/pglite-equipe.test.ts` (SQL de verdade no PGlite) e `core/permissoes/perfis.test.ts`.

## Pendências
- Confirmar com a coordenação: só a coordenação geral do próprio grupo altera? (hoje sim; as outras do Núcleo só veem)
- Células (lotação, pedidos de troca) e o formulário de avaliação dos servos ficam para depois.
- Fase B: a regra real fica no banco (RLS); aqui só decidimos o que a tela mostra.
