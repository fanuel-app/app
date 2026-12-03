-- "Irmãos" passa a ser um tipo de par conferido: alguém confirmou que são irmãos (e o app mostra a família junta).
alter table pares_conferidos drop constraint pares_conferidos_tipo_check;
alter table pares_conferidos add constraint pares_conferidos_tipo_check check (tipo in ('pessoas_diferentes','nao_sao_irmaos','irmaos'));
