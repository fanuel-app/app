-- P1: participantes dos grupos e importação guiada.
-- Regras do projeto: id uuid gerado no cliente, colunas padrão, soft delete. RLS entra na fase B.

-- Participantes de um grupo num ano (Persê, Goff, Master, Inter, Acorda).
-- A Crisma usa crisma_matriculas, que tem regras próprias (status, saída, crismado).
-- Qual tabela cada grupo usa é configuração: TURMA_DO_GRUPO em app/src/core/dados/tipos.ts.
create table grupo_participantes (
  id uuid primary key,
  pessoa_id uuid not null references pessoas(id),
  grupo_id uuid not null references grupos(id),
  ano_id uuid not null references anos(id),
  status text not null default 'ativo' check (status in ('ativo','saiu')),
  data_saida date,
  motivo_saida text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid,
  unique (pessoa_id, grupo_id, ano_id)
);
create index on grupo_participantes(grupo_id, ano_id);
create trigger grupo_participantes_updated_at before update on grupo_participantes for each row execute function set_updated_at();

-- Cada importação de planilha (respostas de um Google Form, por exemplo).
-- `assinatura` = as colunas da planilha, normalizadas: na próxima planilha com as mesmas colunas,
-- o app lembra como cada coluna foi ligada aos campos da ficha.
create table importacoes (
  id uuid primary key,
  grupo_id uuid not null references grupos(id),
  ano_id uuid not null references anos(id),
  tipo text not null default 'inscricoes' check (tipo in ('inscricoes')),
  arquivo text not null,
  assinatura text not null,
  mapeamento jsonb not null,               -- {"Nome completo": "nome", "Celular": "telefone", ...}
  linhas int not null,
  criadas int not null default 0,
  atualizadas int not null default 0,
  ignoradas int not null default 0,
  desfeita_em timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create index on importacoes(assinatura);
create trigger importacoes_updated_at before update on importacoes for each row execute function set_updated_at();

-- O que a importação fez em cada linha, para o relatório e para "Desfazer importação".
create table importacao_itens (
  id uuid primary key,
  importacao_id uuid not null references importacoes(id),
  linha int not null,                      -- linha da planilha (a 1ª linha de respostas é a 2)
  pessoa_id uuid references pessoas(id),
  acao text not null check (acao in ('criada','atualizada','ignorada')),
  antes jsonb,                             -- como a ficha estava antes (só em 'atualizada')
  criados jsonb not null default '[]',     -- linhas criadas em outras tabelas: [{"tabela": "...", "id": "..."}]
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create index on importacao_itens(importacao_id);
create index on importacao_itens(pessoa_id);
create trigger importacao_itens_updated_at before update on importacao_itens for each row execute function set_updated_at();
