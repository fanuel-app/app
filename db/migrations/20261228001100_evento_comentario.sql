-- Comentário opcional sobre o encontro ou a reunião (ex.: "Trazer a Bíblia"), à parte do tema. Quem vê o cronograma do grupo lê; só quem edita as datas escreve.
alter table public.eventos add column if not exists comentario text;
