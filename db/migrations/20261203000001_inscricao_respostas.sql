-- Respostas da inscrição: o que a pessoa respondeu no formulário e não é campo da ficha.
-- Ex.: ano escolar, "já participou do Fanuel?", outras observações. Vale para um grupo num ano (ou um retiro).
-- campo: preenchido quando o app usa a resposta (filtro, coluna); vazio = só para ler na ficha.
-- Fase B: pode ter dado sensível (ex.: saúde). O acesso deve ser restrito como em pessoas_documentos.
create table inscricao_respostas (
  id uuid primary key,
  pessoa_id uuid not null references pessoas(id),
  grupo_id uuid not null references grupos(id),
  ano_id uuid not null references anos(id),
  evento_id uuid references eventos(id),     -- retiro; vazio = turma do ano
  campo text check (campo in ('ano_escolar')),
  pergunta text not null,                    -- título da coluna na planilha
  resposta text not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create index on inscricao_respostas(pessoa_id);
create index on inscricao_respostas(grupo_id, ano_id);
create trigger inscricao_respostas_updated_at before update on inscricao_respostas for each row execute function set_updated_at();
