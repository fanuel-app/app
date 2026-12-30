-- Regras das escalas que valem para todos (sem ministerio_id e sem funcao), na mesma lista das regras dos ministérios.
-- `valor`: número do limite (max_retiro, max_dia) ou minutos livres (intervalo). `outra_escala_id`: a que não combina com escala_id (exclui).
alter table public.escala_regras add column valor int check (valor > 0);
alter table public.escala_regras add column outra_escala_id uuid references public.escalas(id);
create index on public.escala_regras(outra_escala_id);
alter table public.escala_regras drop constraint escala_regras_check;
alter table public.escala_regras drop constraint escala_regras_check1;
alter table public.escala_regras drop constraint escala_regras_tipo_check;
alter table public.escala_regras add constraint escala_regras_tipo_check check (tipo in ('so', 'nao', 'fora', 'sem_madrugada', 'max_retiro', 'max_dia', 'exclui', 'intervalo', 'descanso', 'genero'));
alter table public.escala_regras add constraint escala_regras_quem check (ministerio_id is null or funcao is null);
alter table public.escala_regras add constraint escala_regras_escala check ((tipo in ('so', 'nao', 'exclui')) = (escala_id is not null) and (tipo = 'exclui') = (outra_escala_id is not null));
alter table public.escala_regras add constraint escala_regras_valor check ((tipo in ('max_retiro', 'max_dia', 'intervalo')) = (valor is not null));

-- As duas regras que eram de ligar e desligar passam para a lista.
insert into public.escala_regras (id, evento_id, ordem, tipo) select gen_random_uuid(), evento_id, -2, 'descanso' from public.escalas_config where descanso and deleted_at is null;
insert into public.escala_regras (id, evento_id, ordem, tipo) select gen_random_uuid(), evento_id, -1, 'genero' from public.escalas_config where por_genero and deleted_at is null;
alter table public.escalas_config drop column descanso;
alter table public.escalas_config drop column por_genero;
