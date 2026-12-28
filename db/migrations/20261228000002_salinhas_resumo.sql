-- Resumo curto da observação, mostrado nas salinhas. A observação inteira continua em `observacoes`.
alter table public.pessoas add column salinha_resumo text;
-- A observação que já foi lida: se ela mudar, a pessoa volta para a lista de leitura.
alter table public.pessoas add column salinha_obs_lida text;
