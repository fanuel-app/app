-- Tipo de cada importação: qual formulário (inscrição no grupo, num retiro ou de servos)
-- ou qual modelo do histórico (planilhas antigas, já organizadas). RLS entra na fase B.
alter table importacoes drop constraint importacoes_tipo_check;
update importacoes set tipo = 'turma' where tipo = 'inscricoes';
alter table importacoes alter column tipo set default 'turma';
alter table importacoes add constraint importacoes_tipo_check check (tipo in (
  'turma', 'retiro', 'servos',
  'historico_divisoes', 'historico_situacao', 'historico_presencas', 'historico_retiros'
));
-- Retiro da inscrição (só no tipo 'retiro'), para a lista de importações feitas dizer qual foi.
alter table importacoes add column evento_id uuid references eventos(id);

-- Planilha conectada também pode ser a inscrição de servos (entra na equipe do grupo no ano).
alter table planilhas_conectadas add column destino text not null default 'turma' check (destino in ('turma','retiro','servos'));
update planilhas_conectadas set destino = 'retiro' where evento_id is not null;
