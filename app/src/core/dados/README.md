# Módulo: dados

> Camada 1 (técnica).

## Para que serve
É a única porta de entrada para os dados. As telas usam a interface `RepositorioDados` (`repositorio.ts`) e nunca falam direto com o banco ([ADR-0002](../../../../docs/tecnica/adr/0002-prototipo-local-adaptadores.md)).

## Arquivos
| Arquivo | O que faz |
|---|---|
| `repositorio.ts` | Interface: `iniciar`, `estado`, `carregarFicticios`, `apagarTudo`, `resumoGrupo` |
| `pglite-local.ts` | Adaptador da fase A: PGlite no navegador (`idb://fanuel`). Aplica as migrations de `db/migrations/` em ordem e registra cada uma em `_migrations` |
| `copia.ts` | Confere o arquivo do "Importar tudo" (`lerCopia`): recusa o que não é cópia do app e a cópia sem nenhuma pessoa |
| `pglite-salinhas.ts` | Salinhas da catequese: ler, criar, renomear, apagar e mover pessoas, com o que é preciso para o Desfazer |
| `seed-ficticio.ts` | Gera dados **fictícios** determinísticos (semente fixa): 653 crismandos (544 ativos), 8 casas, 9 salinhas, 35 células, encontros de domingo, 2 retiros, equipes de todos os grupos. É carregado só quando usado (import dinâmico) |
| `pglite-pessoas.ts` | Pessoas, ficha e importação (P1), usado por `pglite-local.ts` |
| `tipos.ts` | Tipos de domínio e a lista de grupos |
| `migrations-renomeadas.test.ts` | Testes: abre um banco que aplicou uma migration com o nome antigo |
| `pglite-local.test.ts` | Testes: migrations, carga e resumo da Crisma |
| `copia.test.ts` | Testes: cópia com defeito, vazia e boa (ida e volta) |

## Regras
- Uma tabela ou coluna nova entra por **migration nova** em `db/migrations/` (skill `migration-sql`), nunca editando uma antiga.
- O app reconhece a migration aplicada **pelo nome do arquivo**. Se um arquivo que já rodou em algum aparelho mudar de nome, registre o nome antigo em `NOMES_ANTIGOS` (`pglite-local.ts`).
- Uma operação nova entra primeiro na interface e depois no adaptador. Na fase B, também no adaptador Supabase.
- Trocar todos os dados (`carregarDataset`) acontece numa transação só: ou entra tudo, ou fica como estava.
- Mensagem para a pessoa ler é `ErroAmigavel`; as telas mostram com `textoDoErro` (`core/erros.ts`), que troca qualquer outro erro por uma frase simples.
- `anos.ativo` só existe nos dados fictícios. Consulta que depende do ano recebe o ano escolhido no app.
- Os dados fictícios nunca usam pessoas reais.

## Fase B
Criar `supabase.ts` implementando a mesma interface (cópia local + atualização por `updated_at` + escrita online) e trocar a instância em `core/contexto.tsx`.
