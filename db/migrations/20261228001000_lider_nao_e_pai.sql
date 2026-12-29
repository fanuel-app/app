-- Nos retiros, líder de célula é pai de família por padrão, sem linha em participacao_funcoes. Aqui fica a exceção, marcada à mão.
alter table public.participacoes add column lider_nao_e_pai boolean not null default false;
