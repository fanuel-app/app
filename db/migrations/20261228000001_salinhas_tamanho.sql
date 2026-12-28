-- Salinhas têm tamanhos diferentes, e costuma haver uma só dos mais velhos.
alter table salinhas add column vagas integer check (vagas is null or vagas > 0); -- vazio = divide o que sobrar
alter table salinhas add column mais_velhos boolean not null default false;
