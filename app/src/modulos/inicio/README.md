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
1. **Próximo encontro:** só em grupo com chamada e no ano mais recente. O botão da chamada aparece só para a secretaria (`podeFazerChamada`).
2. **Presença recente:** média dos últimos 4 encontros com presença marcada.
3. **Em risco:** quem passou de `grupos.config.limite_faltas` (padrão 5). Leva a **Faltas** para quem pode ver.
4. **Inscrições para conferir:** a conta vem de `conferencia` (`modulos/inscricoes/carregar.ts`), só para quem vê Inscrições.
5. **Planejar o ano** (Núcleo): em dezembro, **Começar** abre o ano seguinte para todos os grupos; depois vira o atalho para montar as equipes, até alguém tocar em **Equipes finalizadas** (`passoDoAno`, em `modulos/equipe/regras.ts`).

## Testes
`passoDoAno` em `modulos/equipe/regras.test.ts`; `resumoGrupo` em `core/dados/pglite-local.test.ts`.
