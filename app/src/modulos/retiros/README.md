# Módulo: retiros

> Camada 1 (técnica).

## Para que serve
Mostrar os retiros do grupo no ano e, em cada um, quem se inscreveu, quem serve e as famílias.

## Grupos que usam
Persê, Crisma, Goff e Master. A **Inter** está por enquanto só com a aba Servos (`soServos`); a lista já sabe mostrar para ela os retiros de todos os grupos (`GRUPOS_COM_RETIRO`), com quantos intercederam em cada um.

## Telas
| Rota | Tela | Perfis que acessam | Artigo do manual |
|---|---|---|---|
| `/g/:grupo/retiros` | `Retiros.tsx` | quem vê o grupo | `ver-um-retiro.md` |
| `/g/:grupo/retiros/:evento` | `PaginaRetiro.tsx` › `ParticipantesRetiro.tsx` | quem vê o grupo; contatos (`podeVerContatos`), saúde e observação (`podeVerObservacoes`), inscrever e cancelar (`podeEditarPessoas`) | `ver-um-retiro.md` |
| a mesma, parte Equipe | `EquipeRetiro.tsx`, `AdicionarNaEquipe.tsx` | ver: `podeVerEquipeDoRetiro`; montar: `podeEditarEquipeDoRetiro` | `montar-equipe-do-retiro.md` |
| a mesma, parte Famílias | `FamiliasRetiro.tsx`, `MontarFamilias.tsx`, `EscolherPais.tsx`, `sorteioFamilias.ts` | ver: `podeVerEquipeDoRetiro`; montar: `podeMontarFamilias` | `montar-familias-do-retiro.md` |

## Dados
`app/src/core/dados/pglite-retiros.ts`: `retiros()`, `retiro(id)`, `mudarInscricaoNoRetiro()`, `mudarEquipeDoRetiro()` e `buscarParaRetiro()`, sobre `eventos` do tipo `retiro`, `participacoes`, `participacao_funcoes` e `inscricao_respostas`. O retiro nasce no [cronograma](../cronograma/README.md), ao importar ou conectar uma planilha de inscrição, ou no histórico (`modulos/pessoas` e `modulos/historico`).

## Regras de negócio
1. O retiro é o próximo até o último dia (`separarRetiros`). Na lista, um cartão por retiro, em ordem de data.
2. **Sem inscrição** só existe onde a turma é matrícula (`TURMA_DO_GRUPO`), e só até o retiro acabar. Quem serve no retiro não entra.
3. Cancelar guarda `status_inscricao = 'cancelado'`: a releitura da planilha não traz a pessoa de volta.
4. Saúde vem da resposta à pergunta de saúde do formulário do retiro, reconhecida por palavras do título (`saudeDe`); "não" e parecidos ficam de fora.
5. Função é um ministério do grupo ou uma das `FUNCOES_DE_RETIRO`. Quem tem várias conta uma vez no total. Quem tem "Intercessão" conta como intercessor na lista da Inter.
6. Convidado é quem não está na equipe do grupo no ano. Participante inscrito não entra na equipe sem cancelar a inscrição.
7. O sorteio põe as pessoas em ordem de idade e divide em faixas de famílias vizinhas (2 famílias por faixa em "bem parecidas", um terço delas em "parecidas", todas em "misturadas"). Dentro da faixa, trocas equilibram gênero, célula e escola; até 2 da mesma célula ou escola não contam contra.
8. Pelas células só vale nos retiros de `familias_pelas_celulas` (configuração do grupo). Com menos famílias que células, as menores entram nas famílias com menos gente.
9. Por intervalo de idade, cada família guarda o seu (`idade_de`, `idade_ate`). Quem não cabe em nenhum fica sem família, também em "Distribuir nas famílias".
10. Quem é pai de família se marca na Equipe (`EscolherPais.tsx`). Líder de célula do grupo já é, em todos os retiros, até alguém desmarcar (`participacoes.lider_nao_e_pai`). A divisão usa todos: um homem por família enquanto houver e, com `pais_longe_da_celula`, longe de outros pais e de participantes da mesma célula. Pelas células, quem conduz fica com a sua, e os outros completam.

## Pendências
Famílias, escalas, cronograma do retiro, credenciamento, orçamento, Saco Chorão, vagas, lista de espera e pagamento: versão C1 do [roadmap](../../../../docs/roadmap.md).
