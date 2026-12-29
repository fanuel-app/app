-- Famílias de um retiro. Quem participa e quem serve (os pais de família) apontam para a família pela participação.
-- Acesso (fase B, RLS): vê quem vê a equipe do retiro; muda a coordenação geral do grupo, a do Fanuel e as coordenações da secretaria e da Acolhida do grupo.
create table public.retiro_familias (
  id uuid primary key,
  evento_id uuid not null references public.eventos(id),
  ordem int not null,
  nome text not null check (trim(nome) <> ''),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid
);
create index on public.retiro_familias(evento_id);
create index on public.retiro_familias(updated_at);
create trigger retiro_familias_updated_at before update on public.retiro_familias for each row execute function public.set_updated_at();
alter table public.retiro_familias enable row level security;

alter table public.participacoes add column familia_id uuid references public.retiro_familias(id);
create index on public.participacoes(familia_id);
