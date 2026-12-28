# Módulo: chamada

> Camada 1 (técnica).

## Para que serve
Marcar a presença nos encontros do grupo, dividida por casa (Crisma 2026).

## Grupos que usam
Só a Crisma hoje (`MODULOS_DO_GRUPO`). Configuração em `grupos.config`: `chamada_por` (`casa` | `salinha` | `celula` | `turma`), `limite_faltas`, `alertas_faltas.seguidas`, `retiro_conta_como_encontro`.

## Telas
| Rota | Tela | Perfis que acessam | Artigo do manual |
|---|---|---|---|
| `/g/:grupo/chamada` | `Encontros.tsx` | secretaria do grupo | `fazer-a-chamada.md` |
| `/g/:grupo/chamada/:evento` | `FazerChamada.tsx` | secretaria do grupo | `fazer-a-chamada.md` |

## Dados
`eventos` e `presencas` (sem tabela nova). O tema fica em `eventos.conteudo` e quem prega em `eventos.pregador` (texto livre). Os encontros nascem no [cronograma](../cronograma/README.md). Implementação em `core/dados/pglite-chamada.ts`.

## Permissões (fase A: só na tela)
Só a secretaria do grupo vê e faz a chamada (`podeFazerChamada`). Na fase B, a RLS precisa garantir isso no banco.

## Regras de negócio
1. Marca-se quem **faltou**: sem marca ou presente → falta. Tocar de novo desfaz: sem marca se a lista não foi salva, presente se já foi (`regras.ts`).
2. Cada toque é gravado na hora, em fila. Se falhar, a fila fica e a tela avisa.
3. **Salvar chamada** põe presença em quem está sem marca **na lista aberta** (uma casa), com Desfazer. Antes de salvar ninguém conta como presente, e o encontro não entra na presença recente.
4. Presentes inclui atrasos. No alerta de faltas, justificada conta conforme o grupo e o ano ([regra das faltas](../faltas/README.md)).
5. Alertas com as faltas **antes** do encontro: no limite ou 3 seguidas, atenção; acima do limite, grave.
6. A chamada abre no dia. Encontro antigo pode ser corrigido e mostra quem saiu depois.
7. Criar, mudar e apagar encontro é no Cronograma, só pela coordenação geral. Esta tela mostra o de hoje e os que passaram.

## Testes
`chamada.test.ts`, `core/dados/durabilidade.test.ts`.

## Pendências
- Quem entrou na turma depois de um encontro aparece sem marca nele; salvar daria presença (**a confirmar a regra**).
- Chamada do retiro: confirmar se é feita aqui ou vem do check-in (C1).
- Duas pessoas fazendo a chamada em aparelhos diferentes: só na fase B.
- Editar um encontro, reposição (Intensivão), alertas com tratamento e "Meus crismandos" (resto do P2).
