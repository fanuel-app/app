# Módulo: cronograma

> Camada 1 (técnica).

## Para que serve
Mostrar e organizar as datas do grupo no ano: encontros, retiros, celebrações, ações e reuniões.

## Grupos que usam
Persê, Crisma, Goff e Master. Inter e Acorda ficam de fora até terem telas próprias (`soServos`, em `core/dados/tipos.ts`).

## Telas
| Rota | Tela | Perfis que acessam | Artigo do manual |
|---|---|---|---|
| `/g/:grupo/cronograma` | `Cronograma.tsx`, com `FormularioData.tsx` | todos do grupo; editam só as coordenações gerais | `usar-o-cronograma.md` |

## Dados
`eventos`, os mesmos da Chamada e dos Retiros. `cronograma`, `salvarData`, `apagarData` e `restaurarData`, em `core/dados/pglite-cronograma.ts`.

## Permissões (fase A: só na tela)
`podeEditarCronograma`: coordenação geral do próprio grupo e coordenação geral do Fanuel. Na fase B, a RLS precisa garantir isso no banco.

## Regras de negócio
1. **O ano já vem preenchido:** `preencherEncontros` (em `core/dados/base.ts`) cria os encontros no dia de cada grupo (`GRUPOS[].dia`), de hoje até dezembro, ao abrir o app e ao criar um ano. O id sai do grupo e do dia, então não repete nem traz de volta o que foi apagado ou mudou de dia.
2. A próxima data (`emDestaque`, a mesma do Início) vem num cartão no alto e não se repete na lista. O que passou fica na aba **Já passaram**; com o ano todo encerrado, aparece direto, sem abas. Um retiro só passa depois do último dia.
3. Um encontro por dia e um retiro por nome, em cada grupo e ano.
4. Data com chamada ou inscrições não pode ser apagada; com chamada, também não vai para um dia que ainda não chegou.
5. **Não vai ter encontro** (`sem_encontro`): um dia ou período, com o motivo em `nome`. Os encontros desses dias, e os que caem num retiro, ficam escondidos no Cronograma, na Chamada e no Início (`VALE`), sem perder o tema. Com chamada feita, o encontro aparece sempre.
   **Férias** são um `sem_encontro` com o nome `Férias` (`ehFerias`): na tela têm escolha própria e pedem o último dia, e na lista ganham um fundo leve na cor do grupo. Não podem se cruzar com outro período sem encontro; um feriado já marcado pode ficar dentro delas.
6. **Feriados** (`core/feriados.ts`): só um aviso no encontro (`AvisoFeriado`, também no Início); nada é marcado sozinho. Entram os nacionais, os de Belo Horizonte, Carnaval, Quarta-feira de Cinzas e Páscoa. `feriados_perto`, na configuração do grupo, avisa também em volta do dia (Crisma: sexta e segunda). Ao marcar que não vai ter encontro, o motivo já vem com o nome do feriado.
7. O retiro sem nome leva o do semestre (`nomeDoSemestre`) e ganha a `serie` quando o nome é escolhido. "Retiro Kerigma" e "Kerigma" têm a mesma `serie`. A página Retiros usa o mesmo formulário, com `soTipo`.
8. O tipo não muda depois de criado. Depois de escolhido, mudar o nome do retiro não muda a `serie`.
9. Pregação, salinhas e intensivão só onde há salinhas (Crisma). O formato fica na frente do tema em `conteudo` ("Pregação: Igreja"), como na planilha de chamadas.
10. **Comentário** (`comentario`): opcional, em encontro e reunião. Aparece no Cronograma para todos do grupo; não vai para a Chamada nem para o Início.
11. **Reunião:** pede só o motivo (opcional) e o comentário; sem motivo, o nome é `Reunião equipe`. O lugar de reuniões antigas aparece no comentário ao editar.
12. O Início mostra a próxima data, sem as reuniões e os dias sem encontro.
13. Na lista, data de vários dias (férias, retiro) mostra o período embaixo do nome e um calendário no lugar do dia (`apoioDoPeriodo`). O lugar aparece no cartão do próximo encontro e ao editar.

## Testes
`cronograma.test.ts`; permissão em `core/permissoes/perfis.test.ts`.

## Pendências
- Horário das datas (hoje só o dia).
- Se BH mudar os feriados municipais, atualizar `core/feriados.ts`.
