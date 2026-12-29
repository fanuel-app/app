-- O que cada servo faz num retiro. Uma pessoa pode ter várias funções: um ministério do grupo ou uma função só do retiro (ex.: Cozinha).
-- Acesso (fase B, RLS): vê quem vê a equipe do retiro; muda a coordenação geral do grupo, a do Fanuel e a coordenação da secretaria do grupo.
create table public.participacao_funcoes (
  id uuid primary key,
  participacao_id uuid not null references public.participacoes(id),
  ministerio_id uuid references public.ministerios(id),
  funcao text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz, updated_by uuid,
  constraint participacao_funcoes_uma check (num_nonnulls(ministerio_id, funcao) = 1)
);
create unique index participacao_funcoes_sem_repetir on public.participacao_funcoes (participacao_id, coalesce(ministerio_id::text, lower(funcao))) where deleted_at is null;
create index on public.participacao_funcoes(ministerio_id);
create index on public.participacao_funcoes(updated_at);
create trigger participacao_funcoes_updated_at before update on public.participacao_funcoes for each row execute function public.set_updated_at();
alter table public.participacao_funcoes enable row level security;

-- `participacoes.funcao` guardava uma função só. Ela vira linha na tabela nova e fica vazia.
-- É uma função do banco porque vale também para cópias de segurança antigas e para o histórico importado.
create function public.separar_funcoes_do_retiro() returns void language sql as $$
  insert into public.participacao_funcoes (id, participacao_id, ministerio_id, funcao)
  select gen_random_uuid(), pa.id, mi.id, case when mi.id is null then trim(pa.funcao) end
  from public.participacoes pa
  join public.eventos e on e.id = pa.evento_id
  left join lateral (
    select m.id from public.ministerios m where m.grupo_id = e.grupo_id and lower(m.nome) = lower(trim(pa.funcao)) order by m.deleted_at desc nulls first limit 1
  ) mi on true
  where pa.tipo = 'servo' and trim(pa.funcao) <> ''
    and not exists (select 1 from public.participacao_funcoes f where f.participacao_id = pa.id and f.deleted_at is null);
  update public.participacoes set funcao = null where funcao is not null;
$$;
select public.separar_funcoes_do_retiro();
