// Escalas de um retiro no adaptador local.
import type { PGlite } from '@electric-sql/pglite';
import type { Banco } from './pglite-pessoas';
import { VALE } from './pglite-retiros';
import type { EscalaDoRetiro, EscalasDoRetiro, RegraDaEscala } from './tipos';

export async function escalasDoRetiro(db: Banco, eventoId: string): Promise<EscalasDoRetiro | null> {
  const config = await db.query<Omit<EscalasDoRetiro, 'escalas' | 'regras'>>(
    `select montada from escalas_config where evento_id = $1 and deleted_at is null`, [eventoId]);
  if (!config.rows[0]) return null;
  // Quem saiu da equipe some da escala, e o lugar fica vazio.
  const escalas = await db.query<EscalaDoRetiro>(
    `select x.id, x.nome, x.ligada, coalesce((select json_agg(json_build_object('id', t.id, 'dia', t.dia, 'inicio', t.inicio, 'fim', t.fim, 'nome', t.nome, 'lugar', t.lugar,
              'pessoas', t.pessoas, 'pontos', t.pontos, 'genero', t.genero, 'quem', coalesce((select json_agg(ep.pessoa_id order by p.nome_busca) from escala_pessoas ep join pessoas p on p.id = ep.pessoa_id
                where ep.turno_id = t.id and ep.deleted_at is null and exists (select 1 from participacoes pa join eventos e on e.id = pa.evento_id
                  where pa.evento_id = x.evento_id and pa.pessoa_id = ep.pessoa_id and pa.tipo = 'servo' and ${VALE})), '[]'))
              order by t.dia, t.inicio, t.ordem) from escala_turnos t where t.escala_id = x.id and t.deleted_at is null), '[]') as turnos
     from escalas x where x.evento_id = $1 and x.deleted_at is null order by x.ordem`, [eventoId]);
  const regras = await db.query<RegraDaEscala>(
    `select r.id, case when r.ministerio_id is null and r.funcao is null then null else json_build_object('ministerioId', r.ministerio_id, 'nome', coalesce(m.nome, r.funcao)) end as funcao,
            r.dia, r.tipo, r.escala_id as "escalaId", r.outra_escala_id as "outraEscalaId", r.valor
     from escala_regras r left join ministerios m on m.id = r.ministerio_id where r.evento_id = $1 and r.deleted_at is null order by r.ordem`, [eventoId]);
  return { ...config.rows[0], escalas: escalas.rows, regras: regras.rows };
}

/** Troca tudo de uma vez. `null` apaga a configuração. Devolve como estava, para o "Desfazer". */
export async function guardarEscalas(db: PGlite, eventoId: string, novas: EscalasDoRetiro | null): Promise<EscalasDoRetiro | null> {
  return db.transaction(async (tx) => {
    const antes = await escalasDoRetiro(tx, eventoId);
    await tx.query(`update escala_pessoas set deleted_at = now() where deleted_at is null and turno_id in (select t.id from escala_turnos t join escalas x on x.id = t.escala_id where x.evento_id = $1)`, [eventoId]);
    await tx.query(`update escala_turnos set deleted_at = now() where deleted_at is null and escala_id in (select id from escalas where evento_id = $1)`, [eventoId]);
    for (const t of ['escala_regras', 'escalas', 'escalas_config']) await tx.query(`update ${t} set deleted_at = now() where deleted_at is null and evento_id = $1`, [eventoId]);
    if (!novas) return antes;
    await tx.query(
      `insert into escalas_config (id, evento_id, montada) values ($1, $2, $3)
       on conflict (evento_id) do update set montada = excluded.montada, deleted_at = null`,
      [crypto.randomUUID(), eventoId, novas.montada]);
    await tx.query(
      `insert into escalas (id, evento_id, ordem, nome, ligada) select x.id, $1, x.ordem, trim(x.nome), x.ligada from json_to_recordset($2::json) as x(id uuid, ordem int, nome text, ligada boolean)
       on conflict (id) do update set ordem = excluded.ordem, nome = excluded.nome, ligada = excluded.ligada, deleted_at = null`,
      [eventoId, JSON.stringify(novas.escalas.map((x, ordem) => ({ id: x.id, ordem, nome: x.nome, ligada: x.ligada })))]);
    const turnos = novas.escalas.flatMap((x) => x.turnos.map((t, ordem) => ({ ...t, ordem, escala: x.id })));
    await tx.query(
      `insert into escala_turnos (id, escala_id, ordem, dia, inicio, fim, nome, lugar, pessoas, pontos, genero)
       select t.id, t.escala, t.ordem, t.dia, t.inicio, t.fim, t.nome, t.lugar, t.pessoas, t.pontos, t.genero
       from json_to_recordset($1::json) as t(id uuid, escala uuid, ordem int, dia int, inicio int, fim int, nome text, lugar text, pessoas int, pontos int, genero text)
       on conflict (id) do update set ordem = excluded.ordem, dia = excluded.dia, inicio = excluded.inicio, fim = excluded.fim, nome = excluded.nome, lugar = excluded.lugar,
         pessoas = excluded.pessoas, pontos = excluded.pontos, genero = excluded.genero, deleted_at = null`, [JSON.stringify(turnos)]);
    await tx.query(
      `insert into escala_pessoas (id, turno_id, pessoa_id) select x.id, x.turno, x.pessoa from json_to_recordset($1::json) as x(id uuid, turno uuid, pessoa uuid)
       on conflict (turno_id, pessoa_id) do update set deleted_at = null`,
      [JSON.stringify(turnos.flatMap((t) => t.quem.map((pessoa) => ({ id: crypto.randomUUID(), turno: t.id, pessoa }))))]);
    await tx.query(
      `insert into escala_regras (id, evento_id, ordem, ministerio_id, funcao, dia, tipo, escala_id, outra_escala_id, valor)
       select r.id, $1, r.ordem, r.ministerio, r.funcao, r.dia, r.tipo, r.escala, r.outra, r.valor from json_to_recordset($2::json) as r(id uuid, ordem int, ministerio uuid, funcao text, dia int, tipo text, escala uuid, outra uuid, valor int)
       on conflict (id) do update set ordem = excluded.ordem, ministerio_id = excluded.ministerio_id, funcao = excluded.funcao, dia = excluded.dia, tipo = excluded.tipo, escala_id = excluded.escala_id,
         outra_escala_id = excluded.outra_escala_id, valor = excluded.valor, deleted_at = null`,
      [eventoId, JSON.stringify(novas.regras.map((r, ordem) => ({ id: r.id, ordem, ministerio: r.funcao?.ministerioId ?? null, funcao: r.funcao && !r.funcao.ministerioId ? r.funcao.nome : null, dia: r.dia, tipo: r.tipo, escala: r.escalaId, outra: r.outraEscalaId, valor: r.valor })))]);
    return antes;
  });
}

export async function trocarNaEscala(db: PGlite, turnoId: string, sai: string | null, entra: string | null): Promise<void> {
  await db.transaction(async (tx) => {
    if (sai) await tx.query(`update escala_pessoas set deleted_at = now() where turno_id = $1 and pessoa_id = $2`, [turnoId, sai]);
    if (entra) await tx.query(`insert into escala_pessoas (id, turno_id, pessoa_id) values ($1, $2, $3) on conflict (turno_id, pessoa_id) do update set deleted_at = null`, [crypto.randomUUID(), turnoId, entra]);
  });
}
