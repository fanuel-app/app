# Módulo: retiros

> Camada 1 (técnica).

## Para que serve
Mostrar os retiros do grupo no ano, com data, participantes, servos e intercessão. Por enquanto só mostra.

## Grupos que usam
Persê, Crisma, Goff e Master. A **Inter** está por enquanto só com a aba Servos (`soServos`); a tela já sabe mostrar para ela os retiros de todos os grupos (`GRUPOS_COM_RETIRO`), com quantos servos dela intercederam em cada um.

## Telas
| Rota | Tela | Perfis que acessam | Artigo do manual |
|---|---|---|---|
| `/g/:grupo/retiros` | `Retiros.tsx` | quem vê o grupo; **Conectar planilha de inscrições** só para quem edita fichas | `conectar-planilha.md` |

## Dados
`retiros()`: `eventos` do tipo `retiro` e `participacoes`. O retiro nasce no [cronograma](../cronograma/README.md), ao importar ou conectar uma planilha de inscrição, ou no histórico (`modulos/pessoas` e `modulos/historico`).

## Regras de negócio
1. Intercessão é a participação de servo com função "Intercessão"; não soma em **Servos**.
2. Antes do retiro, quem se inscreveu aparece como **Inscritos**; a partir do dia, como **Participantes**.

## Pendências
Vagas, lista de espera, pagamento, equipe do retiro, check-in e pendências por pessoa: versão C1 do [roadmap](../../../../docs/roadmap.md).
