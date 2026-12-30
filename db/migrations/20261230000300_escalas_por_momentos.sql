-- As escalas do dia acontecem em momentos ("Almoço"), sem hora marcada: em turno com `nome`, `inicio` e `fim` só dão a ordem e não aparecem na tela.
-- Por isso, a regra dos minutos livres entre as escalas vira "nada de dois momentos seguidos", sem número.
alter table public.escala_regras drop constraint escala_regras_tipo_check;
alter table public.escala_regras drop constraint escala_regras_valor;
update public.escala_regras set tipo = 'seguidas', valor = null where tipo = 'intervalo';
alter table public.escala_regras add constraint escala_regras_tipo_check check (tipo in ('so', 'nao', 'fora', 'sem_madrugada', 'max_retiro', 'max_dia', 'exclui', 'seguidas', 'descanso', 'genero'));
alter table public.escala_regras add constraint escala_regras_valor check ((tipo in ('max_retiro', 'max_dia')) = (valor is not null));
