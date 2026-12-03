# Módulo: crismandos (Meus crismandos)

> Camada 1 (técnica).

## Para que serve
Cada servo da secretaria vê e acompanha a sua parte da turma.

## Grupos que usam
Os que têm chamada (hoje, a Crisma). A divisão segue `grupos.config.chamada_por`. O nome na tela vem de `NOME_PARTICIPANTE`.

## Telas
| Rota | Tela | Perfis que acessam | Artigo do manual |
|---|---|---|---|
| `/g/:grupo/crismandos` | `MeusCrismandos.tsx` | `podeVerFaltas`; no menu, só a secretaria | `meus-crismandos.md` |
| `/g/:grupo/crismandos/distribuir` | `Distribuir.tsx` | `podeVerFaltas` | `meus-crismandos.md` |

## Dados
`carteira_acompanhamento` (migration `20261129000004`, contexto `geral`). `secretaria()`, `atribuir()` e `faltas()` em `core/dados/pglite-faltas.ts`. Secretaria = `equipe_membros` num ministério do tipo `secretaria`, no ano.

## Regras de negócio
1. `dividir` (`regras.ts`): cada pessoa vai para o servo escolhido com menos gente no total, em ordem de nome. Quem já tem servo fica, a não ser em "Refazer".
2. Uma pessoa tem um servo por ano. Se ele sai da secretaria, ela volta a ficar sem ninguém.
3. Primeiro aparecem os que precisam de contato (regras de `modulos/faltas`).
4. Fase A: a pessoa escolhe quem é, e o aparelho lembra (`quemSou.ts`). **Não é segurança**: na fase B vem do login.

## Testes
`crismandos.test.ts`.

## Pendências
- Confirmar com a secretaria: um servo por pessoa basta? Quem pode redistribuir?
- Carteiras de retiro e celebração (colunas já previstas em `contexto`).
