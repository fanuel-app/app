-- Pares que alguém conferiu e disse que o app errou: "não são a mesma pessoa" ou "não são irmãos".
-- pessoa_a é sempre o menor id. Acesso (fase B, RLS): quem pode editar as pessoas.
create table pares_conferidos (
  id uuid primary key,
  pessoa_a uuid not null references pessoas(id),
  pessoa_b uuid not null references pessoas(id),
  tipo text not null check (tipo in ('pessoas_diferentes','nao_sao_irmaos')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid,
  unique (pessoa_a, pessoa_b, tipo),
  check (pessoa_a < pessoa_b)
);
create trigger pares_conferidos_updated_at before update on pares_conferidos for each row execute function set_updated_at();
