-- Lista de espera da turma: quem espera abrir vaga. Vem de um formulário próprio, numa aba de planilha (ADR-0012).
-- Só cria: nada do que já existe muda. Quem está na espera não tem ficha nem entra na turma;
-- quando é chamado, se inscreve pelo formulário principal e passa pela conferência de sempre.
-- Acesso (fase B, RLS): secretaria e coordenação geral do grupo, e coordenação geral do Fanuel.

-- Uma linha por grupo e ano: vagas, o link que vai na mensagem e de onde a lista é lida.
create table lista_espera_config (
  id uuid primary key,
  grupo_id uuid not null references grupos(id),
  ano_id uuid not null references anos(id),
  vagas int check (vagas > 0),               -- vazio = o app não conta vagas
  link_formulario text,                      -- formulário principal, enviado a quem é chamado
  google_id text,
  aba_gid bigint,                            -- vazio = primeira aba
  nome_planilha text,
  lida_em timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid,
  unique (grupo_id, ano_id)
);
create index on lista_espera_config(updated_at);
create trigger lista_espera_config_updated_at before update on lista_espera_config for each row execute function set_updated_at();
alter table lista_espera_config enable row level security;

create table lista_espera (
  id uuid primary key,
  grupo_id uuid not null references grupos(id),
  ano_id uuid not null references anos(id),
  chave text not null,                       -- identifica a mesma pessoa ao ler a planilha de novo
  linha int not null,                        -- linha na planilha: é a ordem da fila
  nome text not null,
  data_nascimento date,
  nascimento_escrito text,                   -- o que a pessoa escreveu e não deu para ler
  telefone text,
  responsavel_nome text,
  responsavel_telefone text,
  chamada_em date,                           -- quando avisaram que abriu vaga
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  deleted_at timestamptz,                    -- tirada da lista: ler a planilha não traz de volta
  updated_by uuid,
  unique (grupo_id, ano_id, chave)
);
create index on lista_espera(updated_at);
create trigger lista_espera_updated_at before update on lista_espera for each row execute function set_updated_at();
alter table lista_espera enable row level security;
