-- "Não vai ter encontro" (feriado, férias): um dia ou um período em que o grupo não se encontra. O motivo fica em `nome`.
alter table public.eventos drop constraint eventos_tipo_check;
alter table public.eventos add constraint eventos_tipo_check check (tipo in ('encontro','retiro','acao','celebracao','reuniao','sem_encontro'));
