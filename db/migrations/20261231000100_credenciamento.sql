-- Credenciamento de um retiro: como as mesas se dividem e o que aconteceu com cada inscrito no dia.
-- Fica fora de `participacoes` para que quem ajuda numa mesa (fase B, pelo link) mexa só aqui e no cancelamento.
-- Quem cancela continua em `participacoes.status_inscricao = 'cancelado'`.
-- Acesso (fase B, RLS): vê quem vê a equipe do retiro; marca a secretaria do grupo e as coordenações gerais.
create table public.credenciamento_config (
  id uuid primary key,
  evento_id uuid not null unique references public.eventos(id),
  por text not null check (por in ('letra', 'casa')),
  inicios text[] not null default '{}',   -- por letra: a primeira letra de cada mesa
  avisa_remedio boolean not null default false,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create table public.credenciamento_pessoas (
  id uuid primary key,
  evento_id uuid not null references public.eventos(id),
  pessoa_id uuid not null references public.pessoas(id),
  chegou boolean not null default false,
  vai_direto boolean not null default false,       -- não passa no credenciamento: chega direto na casa de retiro
  chega_dia int check (chega_dia >= 0),            -- conta do primeiro dia do retiro (0); só com vai_direto
  falta_autorizacao boolean not null default false,
  pagamento_pendente boolean not null default false,
  recado text,                                     -- o que a mesa precisa saber: "sai domingo às 12h"
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid,
  unique (evento_id, pessoa_id),
  check (vai_direto or chega_dia is null)
);
create index on public.credenciamento_pessoas(pessoa_id);

do $$ declare t text; begin
  foreach t in array array['credenciamento_config', 'credenciamento_pessoas'] loop
    execute format('create index on public.%I(updated_at)', t);
    execute format('create trigger %I before update on public.%I for each row execute function public.set_updated_at()', t || '_updated_at', t);
    execute format('alter table public.%I enable row level security', t);
  end loop;
end $$;
