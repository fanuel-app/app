-- Vagas e lista de espera de um retiro: as mesmas tabelas da espera da turma, agora com o retiro (vazio = a turma).
-- Quem cancelou e respondeu o formulário de novo fica marcado, para alguém decidir.
-- Acesso (fase B, RLS): igual ao da espera da turma.
alter table public.lista_espera_config add column evento_id uuid references public.eventos(id);
alter table public.lista_espera_config add column vagas_femininas int check (vagas_femininas >= 0); -- das vagas do retiro, quantas são para meninas; vazio = não divide
alter table public.lista_espera add column evento_id uuid references public.eventos(id);
alter table public.lista_espera add column genero text check (genero in ('feminino', 'masculino'));
create index on public.lista_espera_config(evento_id);
create index on public.lista_espera(evento_id);

alter table public.lista_espera_config drop constraint lista_espera_config_grupo_id_ano_id_key;
create unique index lista_espera_config_unica on public.lista_espera_config(grupo_id, ano_id, coalesce(evento_id, '00000000-0000-0000-0000-000000000000'::uuid));
alter table public.lista_espera drop constraint lista_espera_grupo_id_ano_id_chave_key;
create unique index lista_espera_unica on public.lista_espera(grupo_id, ano_id, coalesce(evento_id, '00000000-0000-0000-0000-000000000000'::uuid), chave);

alter table public.participacoes add column reinscrita_em date;
