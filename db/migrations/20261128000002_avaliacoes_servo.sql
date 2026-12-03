-- Avaliação de servos (proposta, a definir com o Núcleo).
-- Feita pela coordenação geral do grupo ao fim do ano (ou quando quiser) para planejar o ano seguinte.
-- Sem nota numérica: uma recomendação + textos curtos.
-- Acesso (fase B, RLS): Núcleo e a coordenação geral do grupo avaliado. O servo NÃO vê.

create table avaliacoes_servo (
  id uuid primary key,
  pessoa_id uuid not null references pessoas(id),
  grupo_id uuid not null references grupos(id),
  ano_id uuid not null references anos(id),
  avaliador_pessoa_id uuid references pessoas(id),
  recomendacao text not null check (recomendacao in ('continuar','trocar_grupo','trocar_ministerio','pausar')),
  pontos_fortes text,
  a_desenvolver text,
  observacao text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid,
  unique (pessoa_id, grupo_id, ano_id)
);
create index on avaliacoes_servo(pessoa_id);

create trigger avaliacoes_servo_updated_at before update on avaliacoes_servo for each row execute function set_updated_at();
