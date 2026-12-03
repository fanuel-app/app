-- "Meus crismandos": quem da secretaria acompanha cada pessoa da turma no ano.
-- Acesso (fase B, RLS): secretaria e coordenação geral do grupo, coordenação geral do Fanuel.
create table carteira_acompanhamento (
  id uuid primary key,
  servo_pessoa_id uuid not null references pessoas(id),
  pessoa_id uuid not null references pessoas(id),
  grupo_id uuid not null references grupos(id),
  ano_id uuid not null references anos(id),
  contexto text not null default 'geral' check (contexto in ('geral','faltas','retiro','celebracao')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid,
  unique (pessoa_id, grupo_id, ano_id, contexto)
);
create index on carteira_acompanhamento(servo_pessoa_id, ano_id);
create trigger carteira_acompanhamento_updated_at before update on carteira_acompanhamento for each row execute function set_updated_at();
