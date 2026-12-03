-- Planilhas do Google conectadas: o app lê (nunca escreve) e traz as respostas novas.
-- A chave do Google NÃO fica no banco (ver ADR-0007). RLS entra na fase B.
create table planilhas_conectadas (
  id uuid primary key,
  grupo_id uuid not null references grupos(id),
  ano_id uuid not null references anos(id),
  evento_id uuid references eventos(id),      -- retiro; vazio = turma do ano
  tipo_inscricao text not null default 'participante' check (tipo_inscricao in ('participante','servo')),
  nome text not null,
  google_id text not null,
  aba_gid bigint,                             -- vazio = primeira aba
  mapeamento jsonb not null,
  sincronizada_em timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create index on planilhas_conectadas(grupo_id, ano_id);
create trigger planilhas_conectadas_updated_at before update on planilhas_conectadas for each row execute function set_updated_at();

-- Respostas já tratadas. Guarda só uma impressão digital da resposta, sem o conteúdo.
create table planilha_respostas (
  id uuid primary key,
  planilha_id uuid not null references planilhas_conectadas(id),
  impressao text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid,
  unique (planilha_id, impressao)
);
create trigger planilha_respostas_updated_at before update on planilha_respostas for each row execute function set_updated_at();
