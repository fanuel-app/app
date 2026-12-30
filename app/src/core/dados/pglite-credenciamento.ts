// Credenciamento de um retiro no adaptador local.
import type { PGlite } from '@electric-sql/pglite';
import type { Banco } from './pglite-pessoas';
import { pessoasNoRetiro, VALE } from './pglite-retiros';
import { SEM_MARCA, type ConfigCredenciamento, type Credenciamento, type MarcaCredenciamento, type PessoaNoCredenciamento } from './tipos';

const CONFIG = `select por, inicios, avisa_remedio as "avisaRemedio" from credenciamento_config where evento_id = $1 and deleted_at is null`;
const MARCA = `m.chegou, m.vai_direto as "vaiDireto", m.chega_dia as "chegaDia", m.falta_autorizacao as "faltaAutorizacao", m.pagamento_pendente as "pagamentoPendente", m.nao_volta_de_onibus as "naoVoltaDeOnibus", m.recado`;
type Linha = { [K in keyof MarcaCredenciamento]: MarcaCredenciamento[K] | null };
/** Sem linha guardada, vale a marca em branco. */
const marcaDe = (x: Linha | undefined): MarcaCredenciamento => (x?.chegou == null ? SEM_MARCA : (x as MarcaCredenciamento));

export async function credenciamento(db: Banco, eventoId: string): Promise<Credenciamento> {
  const config = await db.query<ConfigCredenciamento>(CONFIG, [eventoId]);
  const extras = await db.query<Linha & { id: string; familia: PessoaNoCredenciamento['familia']; casa: string | null }>(
    `select pa.pessoa_id as id, case when f.id is not null then json_build_object('numero', f.ordem + 1, 'nome', f.nome) end as familia, ${MARCA},
            (select c.nome from casa_membros cm join casas c on c.id = cm.casa_id where cm.pessoa_id = pa.pessoa_id and c.grupo_id = e.grupo_id and c.ano_id = e.ano_id and cm.deleted_at is null and c.deleted_at is null limit 1) as casa
     from participacoes pa join eventos e on e.id = pa.evento_id
     left join retiro_familias f on f.id = pa.familia_id and f.deleted_at is null
     left join credenciamento_pessoas m on m.evento_id = pa.evento_id and m.pessoa_id = pa.pessoa_id and m.deleted_at is null
     where e.id = $1 and pa.tipo = 'participante' and (${VALE} or (pa.status_inscricao = 'cancelado' and pa.deleted_at is null))`, [eventoId]);
  const de = new Map(extras.rows.map(({ id, familia, casa, ...m }) => [id, { familia, casa, ...marcaDe(m) }]));
  const pessoas = await pessoasNoRetiro(db, eventoId, [...de.keys()]);
  return { config: config.rows[0] ?? null, pessoas: pessoas.map((p) => ({ ...p, ...de.get(p.id)! })) };
}

/** Troca tudo o que está marcado para a pessoa. Devolve como estava, para o "Desfazer". */
export async function marcarNoCredenciamento(db: PGlite, eventoId: string, pessoaId: string, x: MarcaCredenciamento): Promise<MarcaCredenciamento> {
  return db.transaction(async (tx) => {
    const antes = await tx.query<Linha>(`select ${MARCA} from credenciamento_pessoas m where m.evento_id = $1 and m.pessoa_id = $2 and m.deleted_at is null`, [eventoId, pessoaId]);
    await tx.query(
      `insert into credenciamento_pessoas (id, evento_id, pessoa_id, chegou, vai_direto, chega_dia, falta_autorizacao, pagamento_pendente, nao_volta_de_onibus, recado) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
       on conflict (evento_id, pessoa_id) do update set chegou = excluded.chegou, vai_direto = excluded.vai_direto, chega_dia = excluded.chega_dia, falta_autorizacao = excluded.falta_autorizacao,
         pagamento_pendente = excluded.pagamento_pendente, nao_volta_de_onibus = excluded.nao_volta_de_onibus, recado = excluded.recado, deleted_at = null`,
      [crypto.randomUUID(), eventoId, pessoaId, x.chegou, x.vaiDireto, x.vaiDireto ? x.chegaDia : null, x.faltaAutorizacao, x.pagamentoPendente, x.naoVoltaDeOnibus, x.recado?.trim() || null]);
    return marcaDe(antes.rows[0]);
  });
}

/** `null` volta ao padrão do grupo. Devolve como estava, para o "Desfazer". */
export async function configurarCredenciamento(db: PGlite, eventoId: string, nova: ConfigCredenciamento | null): Promise<ConfigCredenciamento | null> {
  return db.transaction(async (tx) => {
    const antes = await tx.query<ConfigCredenciamento>(CONFIG, [eventoId]);
    if (!nova) await tx.query(`update credenciamento_config set deleted_at = now() where evento_id = $1`, [eventoId]);
    else await tx.query(
      `insert into credenciamento_config (id, evento_id, por, inicios, avisa_remedio) values ($1, $2, $3, $4, $5)
       on conflict (evento_id) do update set por = excluded.por, inicios = excluded.inicios, avisa_remedio = excluded.avisa_remedio, deleted_at = null`,
      [crypto.randomUUID(), eventoId, nova.por, nova.inicios, nova.avisaRemedio]);
    return antes.rows[0] ?? null;
  });
}
