# Módulo: início

> Camada 1 (técnica).

## Para que serve
As páginas de abertura: a de cada grupo, com os números do ano, e a do Núcleo, com todos os grupos.

## Telas
| Rota | Tela | Perfis que acessam |
|---|---|---|
| `/g/:grupo` | `InicioGrupo.tsx` | quem vê o grupo (`podeVerGrupo`) |
| `/nucleo` | `InicioNucleo.tsx` | Núcleo (`ehNucleo`) |

## Dados
`resumoGrupo(grupo, ano)` nas duas; `montagemConcluida` e `comecarAno` no Núcleo.

## Regras de negócio
1. **Próxima data:** no ano mais recente, a próxima do [cronograma](../cronograma/README.md) (reunião não entra), ou o retiro que está acontecendo. Tocar abre o Cronograma. O destaque é o conteúdo (`tituloDaData`). Quem prega aparece logo abaixo, também em destaque. O botão da chamada aparece só para a secretaria (`podeFazerChamada`).
2. **Presença recente:** média dos últimos 4 encontros com presença marcada.
3. **Em risco:** quem passou de `grupos.config.limite_faltas` (padrão 5). Leva a **Faltas** para quem pode ver.
4. **Cartões com atalho:** Turma (nos outros grupos, Participantes) leva a **Participantes**; Servos leva a **Servos** para quem pode ver. Fora da Crisma, o número de participantes é a mesma conta da tela (`ehParticipante`).
5. **Inscrições para conferir:** a conta vem de `conferencia` (`modulos/inscricoes/carregar.ts`), só para quem vê Inscrições.
6. **Painel:** **Ver painel** abre os gráficos ([painel](../painel/README.md)) na própria tela, para quem pode ver faltas; fica no endereço (`?painel=1`).
7. **Planejar o ano** (Núcleo): em dezembro, **Começar** abre o ano seguinte para todos os grupos; depois vira o atalho para montar as equipes, até alguém tocar em **Equipes finalizadas** (`passoDoAno`, em `modulos/equipe/regras.ts`).

## Testes
`passoDoAno` em `modulos/equipe/regras.test.ts`; `resumoGrupo` em `core/dados/pglite-local.test.ts`.
