-- Reuniões (de servos, de pais, da coordenação) também entram no cronograma do grupo.
alter table public.eventos drop constraint eventos_tipo_check;
alter table public.eventos add constraint eventos_tipo_check check (tipo in ('encontro','retiro','acao','celebracao','reuniao'));
