-- Ônibus e carros de um retiro. Dos ônibus só se conta quanta gente vai: nunca há lista de passageiros. Só os líderes têm nome.
-- Acesso (fase B, RLS): vê quem vê a equipe do retiro; mudam a coordenação geral do grupo, a do Fanuel, a da secretaria e a da Acolhida.
-- Os servos da secretaria e quem controla os ônibus pelo link de convidado (fase B) mexem só em `onibus_contagens` e na hora de saída.
create table public.onibus (
  id uuid primary key,
  evento_id uuid not null references public.eventos(id),
  numero int not null check (numero > 0),
  lugares int not null check (lugares > 0),
  saiu_ida timestamptz,
  saiu_volta timestamptz,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create unique index on public.onibus(evento_id, numero) where deleted_at is null;
-- Um toque, uma linha: o total é a soma. Assim, dois celulares contando juntos não apagam a conta um do outro.
create table public.onibus_contagens (
  id uuid primary key,
  onibus_id uuid not null references public.onibus(id),
  sentido text not null check (sentido in ('ida', 'volta')),
  quantos int not null check (quantos <> 0),       -- 1 = entrou um; -1 = correção
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create index on public.onibus_contagens(onibus_id);
create table public.onibus_lideres (
  id uuid primary key,
  onibus_id uuid not null references public.onibus(id),
  pessoa_id uuid not null references public.pessoas(id),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid,
  unique (onibus_id, pessoa_id)
);
create index on public.onibus_lideres(pessoa_id);
-- Como cada servo vai e volta. Sem linha na ida: ônibus. Sem linha na volta: igual à ida.
create table public.transporte_servos (
  id uuid primary key,
  evento_id uuid not null references public.eventos(id),
  pessoa_id uuid not null references public.pessoas(id),
  sentido text not null check (sentido in ('ida', 'volta')),
  como text not null check (como in ('onibus', 'dirige', 'carona')),
  carro_de uuid references public.pessoas(id),     -- carona: quem dirige; vazio = ainda sem carro
  dia int,                                         -- conta do primeiro dia do retiro (0); -1 = um dia antes
  hora text check (hora ~ '^[0-2][0-9]:[0-5][0-9]$'),
  lugar text,                                      -- na ida, de onde sai; na volta, para onde vai
  lugares int check (lugares >= 0),                -- dirige: quantas pessoas leva, sem contar quem dirige
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid,
  unique (evento_id, pessoa_id, sentido),
  check (como = 'carona' or carro_de is null),
  check (como = 'dirige' or lugares is null),
  check (carro_de <> pessoa_id)
);
create index on public.transporte_servos(pessoa_id);
create index on public.transporte_servos(carro_de);
-- O participante que sai mais cedo ou volta com os pais.
alter table public.credenciamento_pessoas add column nao_volta_de_onibus boolean not null default false;

do $$ declare t text; begin
  foreach t in array array['onibus', 'onibus_contagens', 'onibus_lideres', 'transporte_servos'] loop
    execute format('create index on public.%I(updated_at)', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t || '_updated_at', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
