---
name: migration-sql
description: Criar ou alterar tabelas, colunas, índices, views de painel e políticas de acesso (RLS) do Sistema Fanuel. Use sempre que uma mudança mexer no modelo de dados, em db/migrations, db/views ou em quem pode ver ou editar o quê.
---

# Migrations, views e permissões

As migrations ficam em `db/migrations/` como SQL Postgres puro. Elas rodam no PGlite (protótipo) e no Supabase (fase B). O app carrega todas elas sozinho, em ordem de data (ADR-0003).

## Nome do arquivo
`db/migrations/AAAAMMDDHHMMSS_<descricao_curta>.sql`. Nunca edite uma migration já aplicada: crie uma nova. Com o app local aberto, **reinicie o `npm run dev`** depois de criar uma: ele não enxerga o arquivo novo sozinho.

## Toda tabela nova
```sql
create table public.<nome> (
  id uuid primary key,                         -- gerado no cliente
  -- colunas do domínio...
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  deleted_at timestamptz,
  updated_by uuid
);
create trigger <nome>_updated_at before update on public.<nome>
  for each row execute function public.set_updated_at();
create index on public.<nome> (updated_at);   -- atualização incremental
alter table public.<nome> enable row level security;  -- SEMPRE
```
- Use `check` constraints para os valores fixos (ex.: `status in ('ativo','desistente','intercambio','crismado')`). O banco também valida.
- Chaves estrangeiras com índice.
- Nomes em português, no singular para colunas e no plural para tabelas, seguindo o glossário.

## Políticas de acesso (RLS)
Os perfis estão em `docs/acessos/perfis-de-acesso.md`. Use funções auxiliares em vez de repetir a lógica:
- `public.eh_nucleo()`
- `public.eh_coord_geral(grupo_id)`
- `public.eh_coord_ministerio(ministerio_id)`
- `public.eh_servo(grupo_id)`
- `public.eh_manutencao_tecnica()`

Todas consideram o **ano ativo** e `deleted_at is null` em `equipe_membros`. Para cada tabela, escreva as políticas `select`, `insert`, `update` (inclui o soft delete). **Não crie política de `delete`**, porque ninguém apaga de verdade.

## Views de painel
```sql
create view public.vw_<nome> with (security_invoker = true) as ...;
```
`security_invoker` garante que a view respeite o RLS de quem consulta. Inclua um comentário `comment on view` explicando o indicador em linguagem simples.

## Testes obrigatórios
No protótipo, os testes são Vitest ao lado do adaptador (`app/src/**/*.test.ts`) e rodam o SQL no PGlite. Os testes de RLS por perfil entram na fase B, em `db/tests/` (pasta a criar).

Para cada tabela ou view e cada perfil relevante: um teste **"consegue"** e um teste **"não consegue"**. Exemplos:
- servo da Persê **não** lê os contatos da Crisma;
- quem conduz uma célula lê só a própria célula;
- o Núcleo lê todos os grupos.

## Checklist de segurança (repositório público)
- [ ] RLS ativado
- [ ] Nenhum dado real em seed ou teste
- [ ] Nenhum segredo no SQL
- [ ] Atualizar `docs/tecnica/dados/modelo.md` (skill `documentacao`)
- [ ] Na fase B, pedir revisão do agente `revisor-rls`
