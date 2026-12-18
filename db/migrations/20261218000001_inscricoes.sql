-- Inscrições: conferir quem se inscreveu antes de entrar na turma (hoje, só na Crisma).
-- Só cria: nenhuma ficha, matrícula ou planilha que já existe muda. Quem já está na turma e não tem linha aqui
-- é uma inscrição confirmada; os problemas são calculados na hora (app/src/modulos/inscricoes/regras.ts). Ver ADR-0012.
-- Acesso (fase B, RLS): secretaria e coordenação geral do grupo, e coordenação geral do Fanuel.

-- Regra de idade, por grupo e ano. Tudo em branco = não confere a idade.
-- evento_id: espaço para a regra de um retiro (ainda sem tela); vazio = turma do ano.
create table regras_inscricao (
  id uuid primary key,
  grupo_id uuid not null references grupos(id),
  ano_id uuid not null references anos(id),
  evento_id uuid references eventos(id),
  idade_minima int check (idade_minima between 0 and 120),
  idade_maxima int check (idade_maxima between 0 and 120),
  idade_completa_ate date,                   -- a idade é contada neste dia
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid,
  check (idade_minima is null or idade_maxima is null or idade_minima <= idade_maxima),
  check ((idade_minima is null and idade_maxima is null) or idade_completa_ate is not null)
);
create unique index regras_inscricao_unica on regras_inscricao(grupo_id, ano_id, coalesce(evento_id, '00000000-0000-0000-0000-000000000000'::uuid));
create index on regras_inscricao(updated_at);
create trigger regras_inscricao_updated_at before update on regras_inscricao for each row execute function set_updated_at();
alter table regras_inscricao enable row level security;

-- Uma linha por inscrição que precisou (ou precisa) de alguém. Quem espera ainda não tem ficha: o que respondeu fica aqui.
create table inscricoes (
  id uuid primary key,
  grupo_id uuid not null references grupos(id),
  ano_id uuid not null references anos(id),
  evento_id uuid references eventos(id),     -- espaço para retiros; vazio = turma do ano
  pessoa_id uuid references pessoas(id),     -- vazio enquanto não há ficha
  planilha_id uuid references planilhas_conectadas(id),
  impressao text,                            -- impressão digital da resposta: a mesma resposta não volta
  linha int,
  dados jsonb not null default '{}',         -- o que a pessoa respondeu
  atual jsonb not null default '{}',         -- com as correções feitas no app
  respostas jsonb not null default '[]',     -- perguntas que não são campo da ficha
  lidos jsonb not null default '[]',         -- o que não deu para aproveitar: [{"campo": "cpf", "valor": "123"}]
  anteriores jsonb not null default '[]',    -- respostas anteriores da mesma pessoa, com algo diferente
  diferentes_de jsonb not null default '[]', -- ids (ficha ou inscrição) que alguém disse que são outra pessoa
  entrou_em timestamptz,                     -- quando entrou na turma; vazio = ainda espera
  decisao text check (decisao in ('aceita','nao_aceita','juntada','apagada')), -- vazio = ninguém decidiu à mão
  motivo text check (motivo in ('novo_demais','passou_da_idade','repetida','outro')),
  motivo_texto text,
  decidida_em timestamptz,
  estava_na_turma boolean not null default false, -- ao voltar atrás, a pessoa volta para a turma
  convite_enviado_em date,
  convite_ano int,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid,
  check (decisao is distinct from 'nao_aceita' or motivo is not null)
);
create index on inscricoes(grupo_id, ano_id);
create index on inscricoes(pessoa_id);
create index on inscricoes(updated_at);
create trigger inscricoes_updated_at before update on inscricoes for each row execute function set_updated_at();
alter table inscricoes enable row level security;

-- Planilhas conectadas antes desta tela são relidas uma vez, para achar os dados errados de quem já entrou.
alter table planilhas_conectadas add column inscricoes_conferidas_em timestamptz;
