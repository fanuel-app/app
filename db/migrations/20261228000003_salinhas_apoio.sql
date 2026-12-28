-- Os outros servos da equipe podem ficar numa salinha como apoio, além dos catequistas.
alter table public.salinha_membros drop constraint salinha_membros_funcao_check;
alter table public.salinha_membros add constraint salinha_membros_funcao_check check (funcao in ('catequista', 'crismando', 'apoio'));
