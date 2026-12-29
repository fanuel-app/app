# Módulo: retiros

> Camada 1 (técnica).

## Para que serve
Mostrar os retiros do grupo no ano e, em cada um, quem se inscreveu e quem serve.

## Grupos que usam
Persê, Crisma, Goff e Master. A **Inter** está por enquanto só com a aba Servos (`soServos`); a lista já sabe mostrar para ela os retiros de todos os grupos (`GRUPOS_COM_RETIRO`), com quantos intercederam em cada um.

## Telas
| Rota | Tela | Perfis que acessam | Artigo do manual |
|---|---|---|---|
| `/g/:grupo/retiros` | `Retiros.tsx` | quem vê o grupo | `ver-um-retiro.md` |
| `/g/:grupo/retiros/:evento` | `PaginaRetiro.tsx` › `ParticipantesRetiro.tsx` | quem vê o grupo; contatos (`podeVerContatos`), saúde e observação (`podeVerObservacoes`), inscrever e cancelar (`podeEditarPessoas`) | `ver-um-retiro.md` |
| a mesma, parte Equipe | `EquipeRetiro.tsx`, `AdicionarNaEquipe.tsx` | ver: `podeVerEquipeDoRetiro`; montar: `podeEditarEquipeDoRetiro` | `montar-equipe-do-retiro.md` |

## Dados
`app/src/core/dados/pglite-retiros.ts`: `retiros()`, `retiro(id)`, `mudarInscricaoNoRetiro()`, `mudarEquipeDoRetiro()` e `buscarParaRetiro()`, sobre `eventos` do tipo `retiro`, `participacoes`, `participacao_funcoes` e `inscricao_respostas`. O retiro nasce no [cronograma](../cronograma/README.md), ao importar ou conectar uma planilha de inscrição, ou no histórico (`modulos/pessoas` e `modulos/historico`).

## Regras de negócio
1. O retiro é o próximo até o último dia (`separarRetiros`).
2. **Sem inscrição** só existe onde a turma é matrícula (`TURMA_DO_GRUPO`), e só até o retiro acabar. Quem serve no retiro não entra.
3. Cancelar guarda `status_inscricao = 'cancelado'`: a releitura da planilha não traz a pessoa de volta.
4. Saúde vem da resposta à pergunta de saúde do formulário do retiro, reconhecida por palavras do título (`saudeDe`); "não" e parecidos ficam de fora.
5. Função é um ministério do grupo ou uma das `FUNCOES_DE_RETIRO`. Quem tem várias conta uma vez no total. Quem tem "Intercessão" conta como intercessor na lista da Inter.
6. Convidado é quem não está na equipe do grupo no ano. Participante inscrito não entra na equipe sem cancelar a inscrição.

## Pendências
Famílias, escalas, cronograma do retiro, credenciamento, orçamento, Saco Chorão, vagas, lista de espera e pagamento: versão C1 do [roadmap](../../../../docs/roadmap.md).
