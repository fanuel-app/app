# ADR-0003: PGlite como banco local do protótipo

- **Data:** 2026-11-28
- **Status:** aceita
- **Decidido por:** manutenção técnica

## Contexto
O ADR-0002 deixou para o P0 a escolha entre **PGlite** (Postgres em WebAssembly) e **Dexie** (IndexedDB). O critério era: com ~20 mil pessoas e ~100 mil presenças, a busca precisa responder em menos de 300 ms e a chamada abrir em menos de 1 s.

## Teste feito (Node 22, dados fictícios)
| Operação | PGlite | Dexie* |
|---|---|---|
| Inserir 20 mil pessoas | 132 ms | 524 ms |
| Inserir 100 mil presenças | 709 ms | 5.587 ms |
| Busca por partes do nome | 4 ms | 352 ms |
| Faltas por pessoa (agregação) | 24 ms | 2.134 ms |
| Lista de chamada de um encontro | 12 ms | 69 ms |
| Abrir o banco | ~1 s | — |

\* No Node, o Dexie rodou sobre o `fake-indexeddb`, que é mais lento que o IndexedDB do navegador. A comparação favorece o PGlite além do justo, mas a diferença nas agregações vem do modelo: no Dexie, as contas são feitas em JavaScript, registro por registro.

## Decisão
Usar **PGlite** no protótipo, persistido em IndexedDB (`idb://fanuel`).
- As **mesmas migrations SQL** (`db/migrations/`) rodam no protótipo e, na fase B, no Supabase.
- As consultas dos painéis já são SQL, e as views da fase B serão as mesmas.

## Consequências
- **Positivas:** consultas rápidas, modelo relacional de verdade e migração direta para o Supabase.
- **Negativas:**
  - **Primeiro acesso baixa ~11,6 MB** (o PGlite tem ~9,5 MB de WebAssembly e ~1,9 MB de dados comprimidos). Depois, o service worker guarda tudo no aparelho.
  - **Banco em memória do navegador:** se a pessoa limpar os dados do site, tudo some. Por isso existe "Carregar dados fictícios" e, no P1, "Exportar tudo".
  - O PGlite ainda está em versão 0.x (usamos a 0.6).
- **A validar:**
  - O tempo de abertura em celulares simples.
  - Se o GitHub Pages comprime o `.wasm` (reduziria o download para ~3,4 MB).

## Como reverter
Escrever um adaptador Dexie que implemente `RepositorioDados` (`app/src/core/dados/repositorio.ts`). As telas não mudam.

## Atualização (2026-11-29)
- **Durabilidade:** na versão 0.6.1, `transaction()` confirma sem copiar para o IndexedDB; a cópia só vinha na operação seguinte, e fechar a aba perdia a última gravação (reproduzido no navegador). `pglite-local.ts` chama `syncToFs()` ao fim de toda transação. Ao atualizar o PGlite, conferir se ainda é preciso.
- **Desempenho:** não há autovacuum, então o adaptador roda `analyze` ao abrir e depois de cargas grandes.
