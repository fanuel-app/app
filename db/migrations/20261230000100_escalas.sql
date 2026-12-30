-- Escalas de um retiro: o que cada um configurou (escalas, turnos, pontos e regras) e quem ficou em cada turno.
-- Os dias contam a partir do primeiro dia do retiro (0): se a data mudar, as escalas vão junto.
-- Acesso (fase B, RLS): vê quem vê a equipe do retiro; muda a coordenação geral do grupo, a do Fanuel e as coordenações da secretaria e da Acolhida do grupo.
create table public.escalas_config (
  id uuid primary key,
  evento_id uuid not null unique references public.eventos(id),
  descanso boolean not null default true,
  por_genero boolean not null default true,
  montada boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create table public.escalas (
  id uuid primary key,
  evento_id uuid not null references public.eventos(id),
  ordem int not null,
  nome text not null check (trim(nome) <> ''),
  ligada boolean not null default true,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create index on public.escalas(evento_id);
-- Um turno é um horário num lugar. `inicio` e `fim` são minutos desde a meia-noite do dia: 1560 é 2h da manhã seguinte, ainda na "noite de sexta".
create table public.escala_turnos (
  id uuid primary key,
  escala_id uuid not null references public.escalas(id),
  ordem int not null default 0,
  dia int not null check (dia >= 0),
  inicio int not null check (inicio >= 0),
  fim int not null,
  nome text,
  lugar text,
  pessoas int not null check (pessoas between 1 and 99),
  pontos int not null check (pontos between 1 and 9),
  genero text check (genero in ('feminino', 'masculino')),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid,
  check (fim > inicio)
);
create index on public.escala_turnos(escala_id);
create table public.escala_pessoas (
  id uuid primary key,
  turno_id uuid not null references public.escala_turnos(id),
  pessoa_id uuid not null references public.pessoas(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid,
  unique (turno_id, pessoa_id)
);
create index on public.escala_pessoas(pessoa_id);
-- Regra de um ministério ou de uma função do retiro. Sem `dia`, vale em todos.
create table public.escala_regras (
  id uuid primary key,
  evento_id uuid not null references public.eventos(id),
  ordem int not null,
  ministerio_id uuid references public.ministerios(id),
  funcao text,
  dia int check (dia >= 0),
  tipo text not null check (tipo in ('so', 'nao', 'fora', 'sem_madrugada')),
  escala_id uuid references public.escalas(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid,
  check ((ministerio_id is null) <> (funcao is null)),
  check ((tipo in ('so', 'nao')) = (escala_id is not null))
);
create index on public.escala_regras(evento_id);
create index on public.escala_regras(ministerio_id);
create index on public.escala_regras(escala_id);

do $$ declare t text; begin
  foreach t in array array['escalas_config', 'escalas', 'escala_turnos', 'escala_pessoas', 'escala_regras'] loop
    execute format('create index on public.%I(updated_at)', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t || '_updated_at', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
