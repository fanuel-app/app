# Módulo Salinhas

## Para que serve
Montar os subgrupos da catequese no começo do ano: nomes, catequistas e divisão dos crismandos.

## Grupos que usam
Os que têm `'inscricoes'` e `'salinhas'` em `modulos` (`core/dados/base.ts`): hoje só a Crisma.

## Telas
| Rota | Tela | Quem acessa | Manual |
|---|---|---|---|
| `/g/:grupo/inscricoes/salinhas` | `Salinhas.tsx` (aba de `Inscricoes.tsx`) | coordenação geral do grupo e do Fanuel, e os ministérios de `salinhas_montadas_por` (Secretaria e Acolhida) | [montar-salinhas.md](../../../../docs/manual/montar-salinhas.md) |

## Arquivos
- `SoSalinhas.tsx`: a mesma tela para quem não vê as inscrições (Acolhida; no menu, **Salinhas**).
- `Grupinhos.tsx` e `regrasGrupinhos.ts`: quem fica junto, separado ou em duplas.
- `regras.ts`: divisão automática e contagens de cada salinha (funções puras).
- `core/dados/pglite-salinhas.ts`: SQL (ler, criar, renomear, apagar, mover).

## Regras de negócio
- **Uma salinha por pessoa em cada ano**, como crismando, catequista ou apoio.
- **Tamanho:** `salinhas.vagas` é quantos cabem; sem número, divide o que sobrar. Se não couber, o excesso é proporcional.
- **Mais velhos:** no máximo uma salinha por ano (`salinhas.mais_velhos`), preenchida só pela idade.
- **Divisão:** sorteio; enche as salinhas na proporção do tamanho e depois troca pares até a mistura de gênero, idade e escola ficar parecida com a da turma. Irmãos ficam separados quando dá.
- **Trocas casadas:** mudar quem já tem salinha para outra que tem gente sugere quem vem no lugar (`sugestoesDeTroca`; vários de uma vez, `trocasCasadas`), do mais parecido em gênero, idade e escola para o menos. Não sugere quem tem observação na salinha, quem encontraria um irmão nem quem quebraria um grupinho. Sempre dá para só mover.
- **Grupinhos** (`regrasGrupinhos.ts`): `juntos`, `separar` ou `duplas` (a partir de 4; ímpar tem um trio). Entram antes do sorteio e não são trocados no equilíbrio. Uma pessoa pode estar em mais de um. Um bloco só passa do tamanho da salinha se ela não tiver `vagas`; se não couber, é dividido. A idade manda na salinha dos mais velhos: um bloco só vai para lá se todos tiverem idade para isso. Mudar à mão pode quebrar um grupinho, e a tela avisa.
- **Irmãos:** os confirmados e os suspeitos de `modulos/pessoas/semelhantes.ts`.
- Quem já tem salinha não muda, a não ser em **Refazer a divisão toda**.
- O que está aberto na tela fica no endereço (`ver`, `aberta`, `pessoa`), para a ficha voltar ao mesmo lugar.
- Quem saiu da turma não aparece nem conta.
- Catequistas vêm da equipe do ano; o ministério Catequese aparece primeiro.
- Nada é apagado de verdade, e toda mudança tem **Desfazer** (menos mudar o nome).

## Testes
`regras.test.ts` e `core/dados/pglite-salinhas.test.ts`.

## Falta
Chamada por salinha e perfil de catequista ficam para depois.

## Observações

Por padrão a salinha mostra a resposta da pessoa; dá para editar o texto ou não mostrar, sem mudar a ficha (`anotarParaSalinha`). A observação não é impressa e o sorteio não a considera: quem precisa de uma salinha certa é posto à mão antes.
