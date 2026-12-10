-- Equipe do ano: o Núcleo pode abrir um ano novo (ex.: 2027) para montar a equipe antes de haver turma ou encontros.
-- Sem isto o ano só aparece no seletor depois de ter algum dado.
alter table anos add column equipe_aberta boolean not null default false;
