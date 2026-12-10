-- Montar a equipe do ano: o Núcleo marca quando terminou de montar. Até lá, o início do Núcleo mostra o atalho para montar;
-- depois, os ajustes seguem em Servos › Todos os grupos e na aba Equipe de cada grupo. Nulo = ainda montando.
alter table anos add column montagem_concluida_em timestamptz;
