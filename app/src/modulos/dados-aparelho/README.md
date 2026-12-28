# Módulo: dados do aparelho

> Camada 1 (técnica).

## Para que serve
Mostrar o que está guardado neste navegador, levar os dados para outro aparelho e apagar tudo. É do protótipo: na fase B os dados ficam no banco compartilhado.

## Telas
| Rota | Tela | Perfis que acessam | Artigo do manual |
|---|---|---|---|
| `/dados` | `DadosAparelho.tsx` | todos; **Importar planilha** só para quem edita fichas (`podeEditarPessoas`) | `levar-dados-para-outro-aparelho.md` |

## Dados
`exportarTudo`, `importarTudo`, `carregarFicticios` e `apagarTudo` (`core/dados/repositorio.ts`). A cópia é um `.json` com todas as tabelas, conferido por `lerCopia` (`core/dados/copia.ts`).

## Regras de negócio
1. **Importar tudo** troca os dados inteiros numa transação só: se algo falhar, fica como estava. Arquivo que não é cópia do app, ou sem nenhuma pessoa, é recusado antes.
2. **Apagar tudo** também apaga a chave do Google (`core/google/chave.ts`) e os nomes guardados no navegador (`core/nomesNoAparelho.ts`).
3. Depois de apagar, a marca `fanuel.apagouDados` impede que os dados fictícios voltem sozinhos na próxima abertura (`core/contexto.tsx`). Ela sai quando dados novos são carregados.
4. A cópia tem dados pessoais e nunca entra no repositório. A chave do Google não vai na cópia.

## Testes
`core/dados/copia.test.ts` e `core/nomesNoAparelho.test.ts`. A tela não tem teste automático.
