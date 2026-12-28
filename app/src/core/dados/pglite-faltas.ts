// Saída da turma, faixas de faltas e contatos com a família no adaptador local.
import type { PGlite } from '@electric-sql/pglite';
import { AGRUPAMENTOS, TURMA, divisaoSql } from './pglite-chamada';
import { idDoAno, idDoGrupo, type Banco } from './pglite-pessoas';
import { statusDeFalta } from './base';
import { ErroAmigavel, TURMA_DO_GRUPO, type Atribuicao, type ConfigGrupo, type Contato, type FaltasPessoa, type NovoContato, type PainelFaltas, type Saida, type ServoSecretaria, type SituacaoTurma, type SlugGrupo } from './tipos';

/** `null` = volta para a turma. Quem já crismou não muda. */
export async function situacaoNaTurma(db: PGlite, pessoaId: string, grupo: SlugGrupo, ano: number, s: Saida | null): Promise<void> {
  const anoId = await idDoAno(db, ano);
  const data = s?.data ?? null;
  const motivo = s?.motivo?.trim() || null;
  const r = TURMA_DO_GRUPO[grupo] === 'matricula_crisma'
    ? await db.query(
      `update crisma_matriculas set status = $3, data_saida = $4::date, motivo_saida = $5, faltas_na_saida = $6 where pessoa_id = $1 and ano_id = $2 and deleted_at is null and status <> 'crismado' returning id`,
      [pessoaId, anoId, s ? (s.intercambio ? 'intercambio' : 'desistente') : 'ativo', data, s?.intercambio ? null : motivo,
        s?.intercambio && data ? await faltasAte(db, pessoaId, grupo, ano, data) : null])
    : await db.query(
      `update grupo_participantes set status = $4, data_saida = $5::date, motivo_saida = $6 where pessoa_id = $1 and ano_id = $2 and grupo_id = $3 and deleted_at is null returning id`,
      [pessoaId, anoId, await idDoGrupo(db, grupo), s ? 'saiu' : 'ativo', data, motivo]);
  if (!r.rows.length) throw new ErroAmigavel('Esta pessoa não está na turma deste ano.');
}

/** Faltas da pessoa até um dia, com a mesma regra da tela Faltas (que marcas contam e se o retiro conta como encontro). */
async function faltasAte(db: Banco, pessoaId: string, grupo: SlugGrupo, ano: number, dia: string): Promise<number> {
  const g = await db.query<{ config: ConfigGrupo | null }>(`select config from grupos where slug = $1`, [grupo]);
  const r = await db.query<{ faltas: number }>(
    `select count(*)::int as faltas from presencas x join eventos ev on ev.id = x.evento_id join grupos g on g.id = ev.grupo_id join anos a on a.id = ev.ano_id
     where x.pessoa_id = $1 and g.slug = $2 and a.ano = $3 and ev.data_inicio <= $4::date and x.deleted_at is null and ev.deleted_at is null and x.status = any($5::text[])
       and (ev.tipo = 'encontro' or (ev.tipo = 'retiro' and coalesce((g.config->>'retiro_conta_como_encontro')::boolean, false)))`,
    [pessoaId, grupo, ano, dia, statusDeFalta(grupo, ano, g.rows[0]?.config)]);
  return r.rows[0].faltas;
}

export async function situacaoDaPessoa(db: Banco, pessoaId: string, grupo: SlugGrupo, ano: number): Promise<SituacaoTurma | null> {
  const r = await db.query<SituacaoTurma>(
    `select case when status in ('desistente','intercambio') then 'saiu' else status end as situacao, status = 'intercambio' as intercambio, to_char(data_saida, 'YYYY-MM-DD') as data, motivo_saida as motivo, faltas_na_saida as faltas
     from crisma_matriculas where $4 = 'matricula_crisma' and pessoa_id = $1 and ano_id = (select id from anos where ano = $3) and deleted_at is null
     union all
     select status, false, to_char(data_saida, 'YYYY-MM-DD'), motivo_saida, null::int from grupo_participantes
     where $4 = 'participantes' and pessoa_id = $1 and grupo_id = (select id from grupos where slug = $2) and ano_id = (select id from anos where ano = $3) and deleted_at is null
     limit 1`, [pessoaId, grupo, ano, TURMA_DO_GRUPO[grupo]]);
  return r.rows[0] ?? null;
}

/** Pessoas da secretaria. $1 = grupo, $2 = ano. */
const SECRETARIA = `secretaria as (
  select distinct em.pessoa_id from equipe_membros em join ministerios m on m.id = em.ministerio_id join grupos g on g.id = em.grupo_id join anos a on a.id = em.ano_id
  join pessoas p on p.id = em.pessoa_id and p.deleted_at is null
  where g.slug = $1 and a.ano = $2 and m.tipo = 'secretaria' and em.deleted_at is null
)`;

export async function secretaria(db: Banco, grupo: SlugGrupo, ano: number): Promise<ServoSecretaria[]> {
  const r = await db.query<ServoSecretaria>(`with ${SECRETARIA} select p.id, p.nome from secretaria s join pessoas p on p.id = s.pessoa_id order by p.nome_busca`, [grupo, ano]);
  return r.rows;
}

export async function atribuir(db: PGlite, grupo: SlugGrupo, ano: number, itens: Atribuicao[]): Promise<void> {
  if (!itens.length) return;
  await db.transaction(async (tx) => {
    const grupoId = await idDoGrupo(tx, grupo);
    const anoId = await idDoAno(tx, ano);
    const dados = JSON.stringify(itens.map((x) => ({ id: crypto.randomUUID(), pessoa: x.pessoaId, servo: x.servoId })));
    await tx.query(
      `insert into carteira_acompanhamento (id, servo_pessoa_id, pessoa_id, grupo_id, ano_id)
       select x.id, x.servo, x.pessoa, $1, $2 from json_to_recordset($3::json) as x(id uuid, pessoa uuid, servo uuid) where x.servo is not null
       on conflict (pessoa_id, grupo_id, ano_id, contexto) do update set servo_pessoa_id = excluded.servo_pessoa_id, deleted_at = null`, [grupoId, anoId, dados]);
    await tx.query(
      `update carteira_acompanhamento set deleted_at = now() where grupo_id = $1 and ano_id = $2 and contexto = 'geral' and deleted_at is null
         and pessoa_id in (select x.pessoa from json_to_recordset($3::json) as x(pessoa uuid, servo uuid) where x.servo is null)`, [grupoId, anoId, dados]);
  });
}

/** Todos da turma, com faltas, quem acompanha e o último contato por causa de faltas. */
export async function painelFaltas(db: Banco, grupo: SlugGrupo, ano: number, hoje: string): Promise<PainelFaltas> {
  const g = await db.query<{ config: ConfigGrupo | null }>(`select config from grupos where slug = $1`, [grupo]);
  const c = g.rows[0]?.config;
  const por = c?.chamada_por ?? 'turma';
  const contam = statusDeFalta(grupo, ano, c);
  const r = await db.query<FaltasPessoa>(
    `with ${TURMA},
     ${AGRUPAMENTOS},
     marcas as (
       select x.pessoa_id, x.status, ev.data_inicio as dia from presencas x join eventos ev on ev.id = x.evento_id join grupos g on g.id = ev.grupo_id join anos a on a.id = ev.ano_id
       where g.slug = $1 and a.ano = $2 and ev.data_inicio <= $4::date and x.deleted_at is null and ev.deleted_at is null
         and (ev.tipo = 'encontro' or (ev.tipo = 'retiro' and coalesce((g.config->>'retiro_conta_como_encontro')::boolean, false)))
     ),
     ultima as (select pessoa_id, max(dia) filter (where status in ('presente','atraso')) as dia from marcas group by pessoa_id),
     conta as (
       select m.pessoa_id, count(*) filter (where m.status = any($6::text[]))::int as faltas, count(*) filter (where m.status = 'atraso')::int as atrasos,
              count(*) filter (where m.status = 'justificada')::int as justificadas,
              count(*) filter (where m.status = any($6::text[]) and (u.dia is null or m.dia > u.dia))::int as seguidas
       from marcas m join ultima u on u.pessoa_id = m.pessoa_id group by m.pessoa_id
     ),
     ${SECRETARIA},
     carteira as (
       select c.pessoa_id, c.servo_pessoa_id from carteira_acompanhamento c join grupos g on g.id = c.grupo_id join anos a on a.id = c.ano_id
       where g.slug = $1 and a.ano = $2 and c.contexto = 'geral' and c.deleted_at is null and c.servo_pessoa_id in (select pessoa_id from secretaria)
     ),
     contato as (
       select distinct on (cf.pessoa_id) cf.pessoa_id, json_build_object('data', to_char(cf.data, 'YYYY-MM-DD'), 'resultado', cf.resultado, 'faltasNaEpoca', cf.faltas_na_epoca, 'feitoPor', cf.feito_por_nome) as ultimo
       from contatos_familia cf join grupos g on g.id = cf.grupo_id join anos a on a.id = cf.ano_id
       where g.slug = $1 and a.ano = $2 and cf.motivo = 'faltas' and cf.deleted_at is null order by cf.pessoa_id, cf.data desc, cf.created_at desc
     )
     select p.id, p.nome, p.nome_busca as "nomeBusca", coalesce(k.faltas, 0) as faltas, coalesce(k.seguidas, 0) as seguidas, coalesce(k.atrasos, 0) as atrasos,
            coalesce(k.justificadas, 0) as justificadas, cr.servo_pessoa_id as "servoId", ct.ultimo as "ultimoContato",
            ce.nome as celula, ${divisaoSql('$5')}
     from turma t join pessoas p on p.id = t.pessoa_id left join conta k on k.pessoa_id = p.id
     left join casa ca on ca.pessoa_id = p.id left join salinha s on s.pessoa_id = p.id left join celula ce on ce.pessoa_id = p.id left join contato ct on ct.pessoa_id = p.id left join carteira cr on cr.pessoa_id = p.id
     where not t.saiu and p.deleted_at is null order by coalesce(k.faltas, 0) desc, p.nome_busca`,
    [grupo, ano, TURMA_DO_GRUPO[grupo], hoje, por, contam]);
  return { por, justificadaConta: contam.includes('justificada'), seguidas: c?.alertas_faltas?.seguidas ?? null, faixas: c?.alertas_faltas?.faixas ?? [], pessoas: r.rows };
}

export async function contatos(db: Banco, pessoaId: string, grupo: SlugGrupo, ano: number): Promise<Contato[]> {
  const r = await db.query<Contato>(
    `select cf.id, to_char(cf.data, 'YYYY-MM-DD') as data, cf.meio, cf.quem_atendeu as quem, cf.resultado, cf.observacao, cf.feito_por_nome as "feitoPor", cf.faltas_na_epoca as "faltasNaEpoca"
     from contatos_familia cf join grupos g on g.id = cf.grupo_id join anos a on a.id = cf.ano_id
     where cf.pessoa_id = $1 and g.slug = $2 and a.ano = $3 and cf.motivo = 'faltas' and cf.deleted_at is null order by cf.data desc, cf.created_at desc`, [pessoaId, grupo, ano]);
  return r.rows;
}

export async function registrarContato(db: Banco, c: NovoContato): Promise<string> {
  const id = crypto.randomUUID();
  await db.query(
    `insert into contatos_familia (id, pessoa_id, grupo_id, ano_id, motivo, meio, quem_atendeu, resultado, observacao, feito_por_nome, faltas_na_epoca, data)
     values ($1, $2, $3, $4, 'faltas', $5, $6, $7, $8, $9, $10, $11)`,
    [id, c.pessoaId, await idDoGrupo(db, c.grupo), await idDoAno(db, c.ano), c.meio, c.quem, c.resultado, c.observacao?.trim() || null, c.feitoPor?.trim() || null, c.faltasNaEpoca, c.data]);
  return id;
}

export async function apagarContato(db: Banco, id: string): Promise<void> {
  await db.query(`update contatos_familia set deleted_at = now() where id = $1`, [id]);
}
