-- Fanuel: estrutura base (P0).
-- SQL Postgres puro: roda no PGlite (protótipo, no navegador) e no Supabase (fase B).
-- Regras do projeto (skill `migration-sql`):
--   * id uuid gerado no cliente; created_at/updated_at/deleted_at/updated_by em toda tabela.
--   * nada é apagado de verdade (soft delete por deleted_at).
--   * RLS e políticas por perfil entram numa migration própria na fase B (no protótipo não há login).
-- Modelo descrito em docs/tecnica/dados/modelo.md.

create or replace function set_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;

-- ---------- Estrutura do Fanuel ----------
create table grupos (
  id uuid primary key,
  slug text not null unique check (slug in ('perse','crisma','goff','master','inter','acorda')),
  nome text not null,
  dia_semana text,
  config jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);

create table anos (
  id uuid primary key,
  ano int not null unique,
  ativo boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);

create table ministerios (
  id uuid primary key,
  grupo_id uuid not null references grupos(id),
  nome text not null,
  tipo text not null check (tipo in ('coordenacao','secretaria','braco','midia','decoracao','acolhida','animacao','musica','celulas','catequese','outro')),
  ordem int not null default 0,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create index on ministerios(grupo_id);

-- ---------- Pessoas ----------
create table pessoas (
  id uuid primary key,
  nome text not null,
  nome_busca text not null,               -- sem acentos, minúsculo
  apelido text,
  data_nascimento date,
  telefone text check (telefone is null or telefone ~ '^[0-9]{10,11}$'),
  email text,
  genero text check (genero is null or genero in ('feminino','masculino')),
  escola text,
  bairro text,
  regiao text,
  paroquia text,
  foto_drive_id text,
  observacoes text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create index on pessoas(nome_busca);
create index on pessoas(telefone);
create index on pessoas(updated_at);

create table pessoas_documentos (           -- acesso restrito (fase B)
  id uuid primary key,
  pessoa_id uuid not null unique references pessoas(id),
  cpf text check (cpf is null or cpf ~ '^[0-9]{11}$'),
  rg text,
  origem text check (origem in ('form','importacao','manual')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create unique index on pessoas_documentos(cpf) where cpf is not null and deleted_at is null;

create table responsaveis (
  id uuid primary key,
  pessoa_id uuid not null references pessoas(id),
  ordem int not null check (ordem in (1,2)),
  nome text not null,
  telefone text,
  email text,
  parentesco text,
  observacao text,
  no_grupo_de_pais boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create index on responsaveis(pessoa_id);

create table consentimentos (
  id uuid primary key,
  pessoa_id uuid not null references pessoas(id),
  tipo text not null check (tipo in ('dados','imagem')),
  concedido boolean not null,
  data date,
  origem text check (origem in ('form','importacao','manual')),
  dado_por_responsavel boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);

-- ---------- Equipes (de onde saem as permissões) ----------
create table equipe_membros (
  id uuid primary key,
  pessoa_id uuid not null references pessoas(id),
  grupo_id uuid references grupos(id),     -- null para coord_geral_fanuel
  ano_id uuid not null references anos(id),
  ministerio_id uuid references ministerios(id),
  papel text not null check (papel in ('coord_geral_fanuel','coord_geral','coord_ministerio','servo')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create index on equipe_membros(pessoa_id);
create index on equipe_membros(grupo_id, ano_id);

-- ---------- Crisma: turma, casas, salinhas ----------
create table crisma_matriculas (
  id uuid primary key,
  pessoa_id uuid not null references pessoas(id),
  ano_id uuid not null references anos(id),
  status text not null default 'ativo' check (status in ('ativo','desistente','intercambio','crismado')),
  data_saida date,
  motivo_saida text,
  disponibilidade text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid,
  unique (pessoa_id, ano_id)
);

create table casas (
  id uuid primary key,
  grupo_id uuid not null references grupos(id),
  ano_id uuid not null references anos(id),
  nome text not null,
  cor text not null,                       -- nome do token, ex.: 'casa-amarelo'
  subdivisao text check (subdivisao in ('claro','escuro')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create table casa_membros (
  id uuid primary key,
  casa_id uuid not null references casas(id),
  pessoa_id uuid not null references pessoas(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create index on casa_membros(pessoa_id);
create index on casa_membros(casa_id);

create table salinhas (
  id uuid primary key,
  grupo_id uuid not null references grupos(id),
  ano_id uuid not null references anos(id),
  nome text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create table salinha_membros (
  id uuid primary key,
  salinha_id uuid not null references salinhas(id),
  pessoa_id uuid not null references pessoas(id),
  funcao text not null check (funcao in ('catequista','crismando')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create index on salinha_membros(pessoa_id);

-- ---------- Células (ministério com particularidades) ----------
create table celulas (
  id uuid primary key,
  ministerio_id uuid not null references ministerios(id),
  ano_id uuid not null references anos(id),
  numero int not null,
  regiao text,
  dia_semana text,
  frequencia text check (frequencia in ('semanal','quinzenal')),
  endereco text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid,
  unique (ministerio_id, ano_id, numero)
);
create table celula_membros (
  id uuid primary key,
  celula_id uuid not null references celulas(id),
  pessoa_id uuid not null references pessoas(id),
  funcao text not null check (funcao in ('conduz','participante')),
  entrou_em date, saiu_em date,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create index on celula_membros(pessoa_id);
create index on celula_membros(celula_id);

-- ---------- Eventos e presença ----------
create table eventos (
  id uuid primary key,
  grupo_id uuid not null references grupos(id),
  ano_id uuid not null references anos(id),
  tipo text not null check (tipo in ('encontro','retiro','acao','celebracao')),
  formato text check (formato is null or formato in ('pregacao','salinhas','reposicao')),
  serie text,                               -- retiros que se repetem (ex.: 'kerigma')
  nome text not null,
  conteudo text,                            -- tema ou quem pregou
  data_inicio date not null,
  data_fim date,
  local text,
  vagas int,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create index on eventos(grupo_id, ano_id, data_inicio);

create table presencas (
  id uuid primary key,
  evento_id uuid not null references eventos(id),
  pessoa_id uuid not null references pessoas(id),
  status text not null check (status in ('presente','atraso','falta','justificada')),
  motivo_justificativa text,
  observacao text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid,
  unique (evento_id, pessoa_id)
);
create index on presencas(pessoa_id);

create table participacoes (
  id uuid primary key,
  evento_id uuid not null references eventos(id),
  pessoa_id uuid not null references pessoas(id),
  tipo text not null check (tipo in ('participante','servo')),
  funcao text,
  status_inscricao text check (status_inscricao in ('inscrito','confirmado','lista_espera','cancelado')),
  status_pagamento text check (status_pagamento in ('pago','pendente','isento')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid,
  unique (evento_id, pessoa_id)
);

-- updated_at automático em todas as tabelas
do $$
declare t text;
begin
  for t in select tablename from pg_tables where schemaname = 'public' loop
    execute format('create trigger %I before update on %I for each row execute function set_updated_at()', t || '_updated_at', t);
  end loop;
end $$;
