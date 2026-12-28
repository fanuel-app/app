-- O texto de chamada da lista de espera, escrito por quem usa. Vazio: vale o texto padrão do app. Só acrescenta colunas.
alter table public.lista_espera_config add column mensagem_responsavel text;
alter table public.lista_espera_config add column mensagem_participante text;
