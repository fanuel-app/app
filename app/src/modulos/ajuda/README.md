# Módulo: Ajuda

## Para que serve
Mostrar dentro do app o manual de uso (`docs/manual/`): a lista de artigos por assunto, a busca e cada artigo. Decisão em [ADR-0010](../../../../docs/tecnica/adr/0010-manual-dentro-do-app.md).

## Telas
| Rota | Tela | Perfis que acessam | Artigo do manual |
|---|---|---|---|
| `/ajuda` | Lista de artigos, busca e "Sobre o app" | todos | — |
| `/ajuda/:artigo` | Um artigo (`:artigo` = nome do arquivo sem `.md`) | todos | o próprio |

Entradas: **Ajuda** na barra lateral (leva a tela atual em `state.de`) e o **?** do topo no celular (abre direto o artigo da tela, por `artigoDaTela`).

## Arquivos
- `artigos.ts`: carrega `docs/manual/*.md` no build e monta as seções a partir do `README.md` do manual.
- `manual.ts`: frontmatter, seções, perfil (`serveParaPerfil`), busca e artigo de cada tela.
- `ler-markdown.ts` e `markdown.tsx`: Markdown sem biblioteca, montado com elementos do React.

## Regras
1. A lista mostra só os artigos cujo `perfis:` inclui o perfil (coordenação geral do Fanuel = `nucleo` + `coord_geral`) e cujo `grupos:`, se houver, inclui um grupo que o perfil vê. Links diretos abrem qualquer artigo.
2. O **?** escolhe o artigo com a rota mais específica em `telas:`; no empate, o primeiro da lista do README.
3. Busca: título e resumo com tolerância a erro de digitação; no texto, cada palavra precisa aparecer.

## Testes
`ajuda.test.ts`: todo arquivo do manual está na lista; `telas:` são rotas de `App.tsx`; links entre artigos existem; artigo de cada tela; perfil; busca; leitura do Markdown.
