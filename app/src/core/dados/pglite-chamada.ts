// Encontros e chamada no adaptador local. Nada é apagado de verdade (deleted_at).
import type { PGlite } from '@electric-sql/pglite';
import { idDoAno, idDoGrupo, type Banco } from './pglite-pessoas';
import { NAO_ACEITA } from './pglite-inscricoes';
import { statusDeFalta } from './base';
import { ErroAmigavel, TURMA_DO_GRUPO, type Chamada, type ConfigGrupo, type Encontro, type Marca, type NovoEncontro, type PessoaChamada, type SlugGrupo } from './tipos';


/** Quem é da turma do grupo no ano. $1 = grupo, $2 = ano, $3 = onde fica a turma. */
export const TURMA = `turma as (
  select cm.pessoa_id, cm.status in ('desistente','intercambio') as saiu from crisma_matriculas cm join anos a on a.id = cm.ano_id
  where $3 = 'matricula_crisma' and a.ano = $2 and cm.deleted_at is null
  union all
  select gp.pessoa_id, gp.status = 'saiu' from grupo_participantes gp join anos a on a.id = gp.ano_id join grupos g on g.id = gp.grupo_id
  where $3 = 'participantes' and g.slug = $1 and a.ano = $2 and gp.deleted_at is null
)`;

/** Casa, salinha e célula de cada pessoa no ano. */
export const AGRUPAMENTOS = `casa as (
       select distinct on (m.pessoa_id) m.pessoa_id, c.nome, replace(c.cor, '-escuro', '') as cor, c.subdivisao
       from casa_membros m join casas c on c.id = m.casa_id join anos a on a.id = c.ano_id join grupos g on g.id = c.grupo_id
       where g.slug = $1 and a.ano = $2 and m.deleted_at is null and c.deleted_at is null order by m.pessoa_id, m.created_at desc
     ),
     salinha as (
       select distinct on (m.pessoa_id) m.pessoa_id, s.nome from salinha_membros m join salinhas s on s.id = m.salinha_id
       join anos a on a.id = s.ano_id join grupos g on g.id = s.grupo_id
       where g.slug = $1 and a.ano = $2 and m.funcao = 'crismando' and m.deleted_at is null order by m.pessoa_id, m.created_at desc
     ),
     celula as (
       select distinct on (m.pessoa_id) m.pessoa_id, 'Célula ' || c.numero as nome from celula_membros m join celulas c on c.id = m.celula_id
       join anos a on a.id = c.ano_id join ministerios mi on mi.id = c.ministerio_id join grupos g on g.id = mi.grupo_id
       where g.slug = $1 and a.ano = $2 and m.funcao = 'participante' and m.saiu_em is null and m.deleted_at is null order by m.pessoa_id, m.created_at desc
     )`;

/** Colunas divisao, cor e apoio; `p` é o parâmetro com a divisão da chamada. */
export const divisaoSql = (p: string) => `case ${p} when 'casa' then coalesce(ca.nome, 'Sem casa') when 'salinha' then coalesce(s.nome, 'Sem salinha')
                    when 'celula' then coalesce(ce.nome, 'Sem célula') else 'Turma' end as divisao,
            case when ${p} = 'casa' then ca.cor end as cor,
            array_remove(array[
              case when ${p} = 'casa' then initcap(ca.subdivisao) end, case when ${p} <> 'celula' then ce.nome end, case when ${p} = 'turma' then s.nome end], null) as apoio`;

/** Encontros do ano (e retiros, quando contam como encontro), do mais novo para o mais antigo. */
export async function encontros(db: Banco, grupo: SlugGrupo, ano: number): Promise<Encontro[]> {
  const r = await db.query<Encontro>(
    `with ${TURMA},
     ativos as (select p.id from turma t join pessoas p on p.id = t.pessoa_id where not t.saiu and p.deleted_at is null),
     contagem as (
       select pr.evento_id, count(*) filter (where pr.status in ('presente','atraso'))::int as presentes, count(*)::int as marcados,
              count(*) filter (where exists (select 1 from ativos x where x.id = pr.pessoa_id))::int as ativos_marcados
       from presencas pr join pessoas p on p.id = pr.pessoa_id and p.deleted_at is null join eventos ev on ev.id = pr.evento_id
       where pr.deleted_at is null and not ${NAO_ACEITA('pr.pessoa_id', 'ev.grupo_id', 'ev.ano_id')} group by pr.evento_id
     )
     select e.id, to_char(e.data_inicio, 'YYYY-MM-DD') as data, e.tipo, e.formato, e.nome, e.conteudo,
            coalesce(c.presentes, 0) as presentes, coalesce(c.marcados, 0) as marcados,
            greatest((select count(*) from ativos)::int - coalesce(c.ativos_marcados, 0), 0) as "semMarcar"
     from eventos e join grupos g on g.id = e.grupo_id join anos a on a.id = e.ano_id left join contagem c on c.evento_id = e.id
     where g.slug = $1 and a.ano = $2 and e.deleted_at is null
       and (e.tipo = 'encontro' or (e.tipo = 'retiro' and coalesce((g.config->>'retiro_conta_como_encontro')::boolean, false)))
     order by e.data_inicio desc`, [grupo, ano, TURMA_DO_GRUPO[grupo]]);
  return r.rows;
}

export async function chamada(db: Banco, eventoId: string): Promise<Chamada | null> {
  const ev = await db.query<{ id: string; grupoId: string; anoId: string; grupo: SlugGrupo; ano: number; data: string; nome: string; conteudo: string | null; config: ConfigGrupo | null }>(
    `select e.id, g.id as "grupoId", a.id as "anoId", g.slug as grupo, a.ano, to_char(e.data_inicio, 'YYYY-MM-DD') as data, e.nome, e.conteudo, g.config
     from eventos e join grupos g on g.id = e.grupo_id join anos a on a.id = e.ano_id where e.id = $1 and e.deleted_at is null`, [eventoId]);
  const e = ev.rows[0];
  if (!e) return null;
  const por = e.config?.chamada_por ?? 'turma';
  const r = await db.query<PessoaChamada>(
    `with ${TURMA},
     pr as (select pessoa_id, status, motivo_justificativa from presencas x where evento_id = $4 and deleted_at is null and not ${NAO_ACEITA('x.pessoa_id', '$8', '$9')}),
     ids as (select pessoa_id from turma where not saiu union select pessoa_id from pr),
     ${AGRUPAMENTOS},
     antes as (
       select x.pessoa_id, x.status, ev.data_inicio as dia from presencas x join eventos ev on ev.id = x.evento_id join grupos g on g.id = ev.grupo_id join anos a on a.id = ev.ano_id
       where g.slug = $1 and a.ano = $2 and ev.id <> $4 and ev.data_inicio < $5::date and x.deleted_at is null and ev.deleted_at is null
     ),
     ultima as (select pessoa_id, max(dia) filter (where status in ('presente','atraso')) as dia from antes group by pessoa_id),
     faltas as (
       select n.pessoa_id, count(*) filter (where n.status = any($7::text[]))::int as total,
              count(*) filter (where n.status = any($7::text[]) and (u.dia is null or n.dia > u.dia))::int as seguidas
       from antes n join ultima u on u.pessoa_id = n.pessoa_id group by n.pessoa_id
     )
     select p.id, p.nome, p.nome_busca as "nomeBusca", coalesce(t.saiu, true) as saiu, pr.status, pr.motivo_justificativa as motivo,
            coalesce(f.total, 0) as faltas, coalesce(f.seguidas, 0) as seguidas,
            ${divisaoSql('$6')}
     from ids join pessoas p on p.id = ids.pessoa_id
     left join turma t on t.pessoa_id = p.id left join pr on pr.pessoa_id = p.id left join casa ca on ca.pessoa_id = p.id
     left join salinha s on s.pessoa_id = p.id left join celula ce on ce.pessoa_id = p.id left join faltas f on f.pessoa_id = p.id
     where p.deleted_at is null order by p.nome_busca`,
    [e.grupo, e.ano, TURMA_DO_GRUPO[e.grupo], eventoId, e.data, por, statusDeFalta(e.grupo, e.ano, e.config), e.grupoId, e.anoId]);
  return {
    id: e.id, grupo: e.grupo, ano: e.ano, data: e.data, nome: e.nome, conteudo: e.conteudo, por,
    limiteFaltas: e.config?.limite_faltas ?? null, alertaSeguidas: e.config?.alertas_faltas?.seguidas ?? null, pessoas: r.rows,
  };
}

/** Grava várias marcas de uma vez. `status: null` tira a marcação. */
export async function marcarPresencas(db: PGlite, eventoId: string, marcas: Marca[]): Promise<void> {
  if (!marcas.length) return;
  await db.transaction(async (tx) => {
    const dados = JSON.stringify(marcas.map((m) => ({ id: crypto.randomUUID(), pessoa_id: m.pessoaId, status: m.status, motivo: m.motivo ?? null })));
    await tx.query(
      `insert into presencas (id, evento_id, pessoa_id, status, motivo_justificativa)
       select x.id, $1, x.pessoa_id, x.status, x.motivo from json_to_recordset($2::json) as x(id uuid, pessoa_id uuid, status text, motivo text) where x.status is not null
       on conflict (evento_id, pessoa_id) do update set status = excluded.status, motivo_justificativa = excluded.motivo_justificativa, deleted_at = null`,
      [eventoId, dados]);
    await tx.query(
      `update presencas set deleted_at = now() where evento_id = $1 and deleted_at is null
         and pessoa_id in (select x.pessoa_id from json_to_recordset($2::json) as x(pessoa_id uuid, status text) where x.status is null)`, [eventoId, dados]);
  });
}

export async function criarEncontro(db: Banco, n: NovoEncontro): Promise<string> {
  const grupoId = await idDoGrupo(db, n.grupo);
  const anoId = await idDoAno(db, n.ano);
  const repetido = await db.query(`select 1 from eventos where grupo_id = $1 and ano_id = $2 and tipo = 'encontro' and data_inicio = $3::date and deleted_at is null`, [grupoId, anoId, n.data]);
  if (repetido.rows.length) throw new ErroAmigavel('Já existe um encontro nesse dia.');
  const id = crypto.randomUUID();
  await db.query(
    `insert into eventos (id, grupo_id, ano_id, tipo, formato, nome, conteudo, data_inicio) values ($1, $2, $3, 'encontro', $4, $5, $6, $7)`,
    [id, grupoId, anoId, n.formato, n.nome, n.conteudo || null, n.data]);
  return id;
}

/** Só apaga encontro sem chamada, para não sumir com as presenças. */
export async function apagarEncontro(db: Banco, id: string, apagar: boolean): Promise<void> {
  if (apagar) {
    const c = await db.query(`select 1 from presencas where evento_id = $1 and deleted_at is null limit 1`, [id]);
    if (c.rows.length) throw new ErroAmigavel('Este encontro já tem chamada.');
  }
  await db.query(`update eventos set deleted_at = ${apagar ? 'now()' : 'null'} where id = $1 and tipo = 'encontro'`, [id]);
}
