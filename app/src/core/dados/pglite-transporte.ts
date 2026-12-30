// Ônibus e carros de um retiro no adaptador local.
import type { PGlite } from '@electric-sql/pglite';
import type { Banco } from './pglite-pessoas';
import type { OnibusDoRetiro, Sentido, Transporte, Trecho } from './tipos-transporte';

const TRECHO = `como, carro_de as "carroDe", dia, hora, lugar, lugares`;
const SAIU = { ida: 'saiu_ida', volta: 'saiu_volta' } as const;

export async function transporte(db: Banco, eventoId: string): Promise<Transporte> {
  const entraram = (s: Sentido) => `coalesce((select sum(c.quantos) from onibus_contagens c where c.onibus_id = o.id and c.sentido = '${s}' and c.deleted_at is null), 0)::int`;
  const onibus = await db.query<OnibusDoRetiro>(
    `select o.id, o.numero, o.lugares, json_build_object('ida', ${entraram('ida')}, 'volta', ${entraram('volta')}) as entraram,
            json_build_object('ida', o.saiu_ida, 'volta', o.saiu_volta) as saiu,
            coalesce((select json_agg(l.pessoa_id) from onibus_lideres l where l.onibus_id = o.id and l.deleted_at is null), '[]') as lideres
     from onibus o where o.evento_id = $1 and o.deleted_at is null order by o.numero`, [eventoId]);
  const trechos = await db.query<Transporte['trechos'][number]>(
    `select pessoa_id as "pessoaId", sentido, ${TRECHO} from transporte_servos where evento_id = $1 and deleted_at is null`, [eventoId]);
  return { onibus: onibus.rows, trechos: trechos.rows };
}

/** Como o servo vai ou volta. `null`: na ida, ônibus; na volta, igual à ida. */
export async function mudarTransporte(db: Banco, eventoId: string, pessoaId: string, sentido: Sentido, t: Trecho | null): Promise<void> {
  if (!t) { await db.query(`update transporte_servos set deleted_at = now() where evento_id = $1 and pessoa_id = $2 and sentido = $3 and deleted_at is null`, [eventoId, pessoaId, sentido]); return; }
  await db.query(
    `insert into transporte_servos (id, evento_id, pessoa_id, sentido, como, carro_de, dia, hora, lugar, lugares) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
     on conflict (evento_id, pessoa_id, sentido) do update set como = excluded.como, carro_de = excluded.carro_de, dia = excluded.dia, hora = excluded.hora, lugar = excluded.lugar, lugares = excluded.lugares, deleted_at = null`,
    [crypto.randomUUID(), eventoId, pessoaId, sentido, t.como, t.como === 'carona' ? t.carroDe : null, t.dia, t.hora || null, t.lugar?.trim() || null, t.como === 'dirige' ? t.lugares : null]);
}

/** Adiciona o próximo ônibus do retiro. */
export async function adicionarOnibus(db: Banco, eventoId: string, lugares: number): Promise<void> {
  await db.query(
    `insert into onibus (id, evento_id, numero, lugares) select $1, $2, coalesce(max(numero), 0) + 1, $3 from onibus where evento_id = $2 and deleted_at is null`, [crypto.randomUUID(), eventoId, lugares]);
}
export async function mudarLugaresDoOnibus(db: Banco, onibusId: string, lugares: number): Promise<void> {
  await db.query(`update onibus set lugares = $2 where id = $1`, [onibusId, lugares]);
}
export async function tirarOnibus(db: Banco, onibusId: string, tirar: boolean): Promise<void> {
  await db.query(`update onibus set deleted_at = ${tirar ? 'now()' : 'null'} where id = $1`, [onibusId]);
}

/** Guarda um toque: quantos entraram (ou saíram, negativo). Nunca deixa o ônibus com menos de zero. */
export async function contarNoOnibus(db: Banco, onibusId: string, sentido: Sentido, quantos: number): Promise<void> {
  if (quantos === 0) return;
  await db.query(
    `insert into onibus_contagens (id, onibus_id, sentido, quantos) select $1, $2, $3, $4::int
     where $4::int > 0 or coalesce((select sum(quantos) from onibus_contagens where onibus_id = $2 and sentido = $3 and deleted_at is null), 0) + $4::int >= 0`,
    [crypto.randomUUID(), onibusId, sentido, quantos]);
}
/** `quando: null` = ainda não saiu. */
export async function marcarSaidaDoOnibus(db: Banco, onibusId: string, sentido: Sentido, quando: string | null): Promise<void> {
  await db.query(`update onibus set ${SAIU[sentido]} = $2 where id = $1`, [onibusId, quando]);
}

/** A pessoa lidera um ônibus só. `null`: não é líder. */
export async function liderarOnibus(db: PGlite, eventoId: string, pessoaId: string, onibusId: string | null): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.query(`update onibus_lideres set deleted_at = now() where pessoa_id = $1 and deleted_at is null and onibus_id in (select id from onibus where evento_id = $2)`, [pessoaId, eventoId]);
    if (onibusId) await tx.query(`insert into onibus_lideres (id, onibus_id, pessoa_id) values ($1, $2, $3) on conflict (onibus_id, pessoa_id) do update set deleted_at = null`, [crypto.randomUUID(), onibusId, pessoaId]);
  });
}
