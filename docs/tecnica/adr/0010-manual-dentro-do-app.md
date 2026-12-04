# ADR-0010: Manual de uso dentro do app, lido dos próprios arquivos do repositório

- **Data:** 2026-12-04
- **Status:** aceita.
- **Decidido por:** Laura

## Contexto
O manual (`docs/manual/*.md`) só existia no repositório. Quem usa o app não abre o GitHub. Foi pedido uma aba **Ajuda** na barra lateral reunindo o passo a passo de cada funcionalidade, e o design system já previa um botão **?** por tela.

## Decisão
1. **Uma fonte só.** O app lê os arquivos de `docs/manual/` no build (`import.meta.glob` com `?raw`, em `modulos/ajuda/artigos.ts`). Não há cópia do texto no código: mudou o artigo, muda a Ajuda na próxima publicação.
2. **Ordem e seções vêm do `docs/manual/README.md`** (títulos `###` dentro de `## Artigos`). Artigo fora da lista aparece em "Outros", e um teste falha.
3. **Quem vê:** campos `perfis:` e o novo `grupos:` (opcional) do frontmatter. Coordenação geral do Fanuel conta como `nucleo` e `coord_geral`. Isso só escolhe o que aparece na lista; um link direto abre qualquer artigo (o texto não é segredo).
4. **Botão ?:** abre o artigo cujo `telas:` reconhece a rota atual (o mais específico; no empate, o primeiro da lista). A barra lateral leva a tela atual em `state.de`, e a Ajuda mostra "Sobre a tela onde você estava".
5. **Markdown sem biblioteca** (`ler-markdown.ts` + `markdown.tsx`): só o que os artigos usam (títulos, parágrafos, listas com subitens, tabelas, citações, negrito, código, links). Monta elementos do React, sem `innerHTML`. Links para outros artigos viram páginas da Ajuda; links para arquivos internos do projeto viram texto.

## Alternativas consideradas
| Alternativa | Por que não |
|---|---|
| Biblioteca de Markdown (ex.: marked) | Mais um pacote para manter e, com `innerHTML`, risco de inserir HTML. O que os artigos usam cabe em ~100 linhas (mesma linha da [ADR-0005](0005-leitura-de-planilhas-sem-biblioteca.md)) |
| Escrever a Ajuda direto em telas React | Duplicaria o manual e um dos dois ficaria desatualizado |
| Abrir o manual no GitHub | Sai do app, exige internet e mostra o repositório para quem não é técnico |

## Consequências
- **Positivas:** manual e app nunca divergem. Testes conferem que todo artigo está na lista, que cada `telas:` é uma rota que existe e que os links entre artigos funcionam.
- **Negativas:** Markdown fora do subconjunto (HTML, listas muito aninhadas, imagem no meio do texto) não aparece certo. Imagens sozinhas na linha, de `docs/manual/img/`, aparecem; elas não entram na cópia offline do app (só carregam com internet). O texto do manual vai junto no download do app (hoje ~60 KB).

## Como reverter
Apagar a rota `/ajuda/:artigo` e voltar a `Ajuda.tsx` antiga. Os arquivos do manual não mudam.
