-- Grupinhos: quem precisa ficar na mesma salinha, longe um do outro ou em duplas. Vale para um ano.
-- Acesso (fase B, RLS): só quem monta as salinhas (secretaria, acolhida e coordenações gerais). Não aparece na ficha nem na impressão.
create table salinha_grupinhos (
  id uuid primary key,
  grupo_id uuid not null references grupos(id),
  ano_id uuid not null references anos(id),
  regra text not null check (regra in ('juntos', 'separar', 'duplas')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create index on salinha_grupinhos(grupo_id, ano_id);
create index on salinha_grupinhos(updated_at);
create trigger salinha_grupinhos_updated_at before update on salinha_grupinhos for each row execute function set_updated_at();
alter table salinha_grupinhos enable row level security;

create table salinha_grupinho_pessoas (
  id uuid primary key,
  grupinho_id uuid not null references salinha_grupinhos(id),
  pessoa_id uuid not null references pessoas(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create index on salinha_grupinho_pessoas(grupinho_id);
create index on salinha_grupinho_pessoas(pessoa_id);
create index on salinha_grupinho_pessoas(updated_at);
create trigger salinha_grupinho_pessoas_updated_at before update on salinha_grupinho_pessoas for each row execute function set_updated_at();
alter table salinha_grupinho_pessoas enable row level security;
