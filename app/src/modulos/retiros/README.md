# Módulo: retiros

> Camada 1 (técnica).

## Para que serve
Mostrar os retiros do grupo no ano e, em cada um, quem se inscreveu, quem serve, as famílias, as escalas e o credenciamento.

## Grupos que usam
Persê, Crisma, Goff e Master. A **Inter** está por enquanto só com a aba Servos (`soServos`); a lista já sabe mostrar para ela os retiros de todos os grupos (`GRUPOS_COM_RETIRO`), com quantos intercederam em cada um.

## Telas
| Rota | Tela | Perfis que acessam | Artigo do manual |
|---|---|---|---|
| `/g/:grupo/retiros` | `Retiros.tsx` | quem vê o grupo | `ver-um-retiro.md` |
| `/g/:grupo/retiros/:evento` | `PaginaRetiro.tsx` › `ParticipantesRetiro.tsx` | quem vê o grupo; contatos (`podeVerContatos`), saúde e observação (`podeVerObservacoes`), inscrever e cancelar (`podeEditarPessoas`) | `ver-um-retiro.md` |
| a mesma, **Editar** | `EditarRetiro.tsx`, com o `FormularioData.tsx` do módulo [cronograma](../cronograma/README.md) | `podeEditarCronograma` | `ver-um-retiro.md` |
| a mesma, Participantes › Lista de espera | `EsperaDoRetiro.tsx`, `vagas.ts` e a `ListaEspera.tsx` do módulo [inscricoes](../inscricoes/README.md) | `podeEditarPessoas`, nos grupos com `retiro_com_vagas` | `lista-de-espera-do-retiro.md` |
| a mesma, parte Equipe | `EquipeRetiro.tsx`, `AdicionarNaEquipe.tsx` | ver: `podeVerEquipeDoRetiro`; montar: `podeEditarEquipeDoRetiro` | `montar-equipe-do-retiro.md` |
| a mesma, parte Famílias | `FamiliasRetiro.tsx`, `MontarFamilias.tsx`, `EscolherPais.tsx`, `sorteioFamilias.ts` | ver: `podeVerEquipeDoRetiro`; montar: `podeMontarFamilias` | `montar-familias-do-retiro.md` |
| a mesma, parte Escalas | `EscalasRetiro.tsx`, `ConfigurarEscalas.tsx`, `MudarEscala.tsx`, `escalas.ts`, `pdfEscalas.ts` | ver: `podeVerEquipeDoRetiro`; montar: `podeMontarEscalas` | `montar-escalas-do-retiro.md` |
| a mesma, parte Credenciamento | `CredenciamentoRetiro.tsx`, `ConfigurarMesas.tsx`, `credenciamento.ts`, `planilhaCredenciamento.ts` | ver: `podeVerEquipeDoRetiro`; marcar e dividir as mesas: `podeFazerCredenciamento` (inclui os servos da secretaria) | `fazer-credenciamento-do-retiro.md` |
| a mesma, Credenciamento › Ônibus | `OnibusRetiro.tsx`, `transporte.ts` | ver: `podeVerEquipeDoRetiro` ou `podeFazerCredenciamento`; contar e marcar a saída: `podeContarNosOnibus` (inclui os servos da secretaria); adicionar, tirar e mudar lugares: `podeCuidarDoTransporte` | `organizar-onibus-e-carros-do-retiro.md` |
| a mesma, Equipe › Transporte da equipe | `TransporteEquipe.tsx`, `transporte.ts` | `podeCuidarDoTransporte` | `organizar-onibus-e-carros-do-retiro.md` |

## Dados
`app/src/core/dados/pglite-retiros.ts`: `retiros()`, `retiro(id)`, `mudarInscricaoNoRetiro()`, `mudarEquipeDoRetiro()` e `buscarParaRetiro()`, sobre `eventos` do tipo `retiro`, `participacoes`, `participacao_funcoes` e `inscricao_respostas`. As escalas ficam em `pglite-escalas.ts` (tabelas `escalas*` e `escala_*`), e o credenciamento, em `pglite-credenciamento.ts` (`credenciamento_*`). Ônibus e carros: `pglite-transporte.ts` (`onibus*` e `transporte_servos`). O retiro nasce no [cronograma](../cronograma/README.md), ao importar ou conectar uma planilha de inscrição, ou no histórico (`modulos/pessoas` e `modulos/historico`).

## Regras de negócio
1. O retiro é o próximo até o último dia (`separarRetiros`). Na lista, um cartão por retiro, em ordem de data.
2. **Sem inscrição** só existe onde a turma é matrícula (`TURMA_DO_GRUPO`), e só até o retiro acabar. Quem serve no retiro não entra.
3. Cancelar guarda `status_inscricao = 'cancelado'`: a releitura da planilha não traz a pessoa de volta. Se ela responder de novo, `reinscrita_em` acende o aviso na tela até alguém decidir. Vagas e espera: [ADR-0017](../../../../docs/tecnica/adr/0017-espera-do-retiro-nas-mesmas-tabelas.md).
4. Saúde vem da resposta à pergunta de saúde do formulário do retiro, reconhecida por palavras do título (`saudeDe`); "não" e parecidos ficam de fora.
5. Função é um ministério do grupo ou uma das `FUNCOES_DE_RETIRO`. Quem tem várias conta uma vez no total. Quem tem "Intercessão" conta como intercessor na lista da Inter.
6. Convidado é quem não está na equipe do grupo no ano. Participante inscrito não entra na equipe sem cancelar a inscrição.
7. O sorteio põe as pessoas em ordem de idade e divide em faixas de famílias vizinhas (2 famílias por faixa em "bem parecidas", um terço delas em "parecidas", todas em "misturadas"). Dentro da faixa, trocas equilibram gênero, célula e escola; até 2 da mesma célula ou escola não contam contra.
8. Pelas células só vale nos retiros de `familias_pelas_celulas` (configuração do grupo). Com menos famílias que células, as menores entram nas famílias com menos gente.
9. Por intervalo de idade, cada família guarda o seu (`idade_de`, `idade_ate`). Quem não cabe em nenhum fica sem família, também em "Distribuir nas famílias".
10. Quem é pai de família se marca na Equipe (`EscolherPais.tsx`). Líder de célula do grupo já é, em todos os retiros, até alguém desmarcar (`participacoes.lider_nao_e_pai`). A divisão usa todos: um homem por família enquanto houver e, com `pais_longe_da_celula`, longe de outros pais e de participantes da mesma célula. Pelas células, o líder fica com a sua, e os outros completam.
11. As escalas do dia acontecem em `MOMENTOS`, sem hora na tela; só as da noite têm hora marcada. Por dentro, cada momento tem uma hora, usada para ordenar e para saber o que é junto ou seguido. O banho é um momento que ganha a hora da refeição escolhida em cada retiro (`juntarBanho`); sem a escolha, não dá para montar. As escalas começam com momentos comuns, gente conforme o tamanho da equipe e as regras de `escalas_padrao` (configuração do grupo). Depois disso, cada retiro tem as suas.
12. A montagem preenche primeiro o que vale mais pontos, sempre com quem pode e tem menos pontos. Depois, trocas entre duas pessoas preenchem vazios e resolvem repetição e pontos muito acima da média. Tenta algumas vezes e fica com a melhor. As regras (`escala_regras`, de todos ou de um ministério ou função) nunca são quebradas: faltando gente, o lugar fica vazio. Repetir a mesma escala não é regra, e acontece só quando falta gente.
13. Mudar a configuração ou a equipe não tira ninguém do lugar: `problemas` mostra o que ficou vazio, a mais ou fora da regra. "Preencher vazios" só acrescenta.
14. No credenciamento, cada inscrito está em uma situação (`situacao`): falta, chegou, vai direto ou cancelou. Cancelar vale mais que tudo e é o mesmo cancelamento da inscrição. Quem foi direto e chegou conta como chegou. Marcar não tira a pessoa da lista: ela só sai quando se escolhe outra lista.
15. As mesas começam pelo padrão do grupo (`credenciamento_padrao`): por casa na Crisma, por letra nos outros. Por letra, `iniciosPorLetra` escolhe os cortes que deixam a mesa mais cheia com o mínimo de gente. Ao criar a planilha, a divisão fica guardada, para não mudar depois.
16. **Criar cópia no Google Planilhas** cria no Drive de quem tocou uma planilha com o Resumo e uma aba por mesa: é o que os ajudantes usam até a fase B e o plano B depois. `planilhaCredenciamento.ts` monta um .xlsx e `core/google/criarPlanilha.ts` envia (ADR-0016). O arquivo é escrito à mão, com o `fflate` só para compactar, porque precisamos de pouca coisa. Nela, o pagamento pendente vira "Falar com a secretaria", e o remédio aparece sem dizer qual. `remedioDe` lê a resposta de saúde: quando a pergunta junta alergia e remédio e a resposta não deixa claro, o aviso é "Conferir se tem remédio".
17. Dos ônibus só se conta quanta gente vai (`contaDosOnibus`): nunca há lista de passageiros. Vão os inscritos que não cancelaram nem vão direto; voltam os que não cancelaram nem têm "Não volta de ônibus". Os servos somam nos dois.
18. Servo sem resposta vai de ônibus, e a volta sem resposta é igual à ida (`trechoDe`). O carro só existe no sentido em que o dono dirige: se ele desiste, os passageiros voltam para "Sem carro ainda" (`carrosDe`).

## Pendências
Credenciamento por link, para quem ajuda sem ter perfil (precisa do servidor, fase B), planilha do formulário de carro, pulseiras da Persê, cronograma do retiro (adiado), orçamento, Saco Chorão e pagamento: versão C1 do [roadmap](../../../../docs/roadmap.md).
