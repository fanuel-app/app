-- Ficha: endereço (rua e número) e sacramentos. Paróquia fixa por grupo (configuração).
-- A coluna pessoas.email fica no banco, mas o app deixou de usar.
alter table pessoas add column rua text;
alter table pessoas add column batizado boolean;
alter table pessoas add column batismo_paroquia text;
alter table pessoas add column primeira_comunhao boolean;
alter table pessoas add column primeira_comunhao_paroquia text;

update grupos set config = coalesce(config, '{}'::jsonb) || '{"paroquia": "Paróquia Bom Jesus do Vale"}'::jsonb where slug = 'crisma';
