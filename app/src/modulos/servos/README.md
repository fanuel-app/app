# Módulo: servos

> Camada 1 (técnica).

## Para que serve
Mostrar ao Núcleo todos os servos do ano, onde servem e como foram avaliados. Leva às equipes de cada grupo; quem muda a equipe é o [módulo equipe](../equipe/README.md).

## Telas
| Rota | Tela | Perfis que acessam |
|---|---|---|
| `/nucleo/servos` | `ServosNucleo.tsx` | Núcleo (`ehNucleo`) |

## Dados
`servosDoAno(ano)` → `ServoResumo[]`: `equipe_membros`, `ministerios` e `avaliacoes_servo`.

## Regras de negócio
1. Cada pessoa aparece uma vez, com um serviço por grupo. Em cada grupo vale o papel mais alto.
2. Grupo, ministério e papel precisam bater **no mesmo serviço**, não em serviços diferentes da mesma pessoa.
3. **Por grupo**, **Recomendações** e **Sem avaliação** contam serviços, não pessoas: quem serve em dois grupos conta duas vezes.
4. A busca aceita nome sem acento e com letra errada (`buscaCombina`), como nas outras telas.

## Testes
`regras.test.ts` (busca e filtros).

## Pendências
- Ainda não há tela para escrever a avaliação: hoje só os dados fictícios têm. Com dados importados, todos aparecem **Sem avaliação**.
- Artigo no manual.
