-- Filtros salvos com nome (tela Filtros do Núcleo e Montar a equipe).
-- Antes ficavam só no aparelho; aqui ficam para todo o Núcleo (na fase B, todos veem os mesmos).
-- condicoes: lista de condições em JSON, no formato de `Condicao` (app/src/core/dados/tipos.ts).
-- modo: 'todas' = a pessoa atende todas as condições; 'alguma' = pelo menos uma.
-- Fase B: só o Núcleo lê e grava (eh_nucleo()).
create table filtros_salvos (
  id uuid primary key,
  nome text not null,
  condicoes jsonb not null,
  modo text not null default 'todas' check (modo in ('todas','alguma')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create index on filtros_salvos(updated_at);
create trigger filtros_salvos_updated_at before update on filtros_salvos for each row execute function set_updated_at();
alter table filtros_salvos enable row level security;
