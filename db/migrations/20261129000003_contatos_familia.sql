-- Contatos com o crismando ou a família (P2): ligações e mensagens, por causa de faltas e outros motivos.
-- Acesso (fase B, RLS): secretaria e coordenação geral do grupo, coordenação geral do Fanuel. Servo não vê.
create table contatos_familia (
  id uuid primary key,
  pessoa_id uuid not null references pessoas(id),
  grupo_id uuid not null references grupos(id),
  ano_id uuid not null references anos(id),
  evento_id uuid references eventos(id),
  motivo text not null default 'faltas' check (motivo in ('faltas','retiro','entrega_pendente','outro')),
  meio text check (meio in ('ligacao','whatsapp','pessoalmente')),
  quem_atendeu text check (quem_atendeu in ('crismando','responsavel_1','responsavel_2')),
  resultado text not null check (resultado in ('feito','sem_resposta','retornar','dispensado')),
  observacao text,
  feito_por_nome text,                    -- fase A: sem login. Na fase B passa a ser updated_by
  faltas_na_epoca int not null default 0, -- se faltar mais depois, a pessoa volta para a lista
  data date not null,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create index on contatos_familia(pessoa_id, ano_id);
create trigger contatos_familia_updated_at before update on contatos_familia for each row execute function set_updated_at();
