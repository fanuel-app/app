// Planilhas do Google conectadas, no adaptador local. Guarda o que acompanhar, nunca a chave do Google.
import { acharOuCriarRetiro, idDoAno, idDoGrupo, type Banco } from './pglite-pessoas';
import type { NovaConexao, PlanilhaConectada, SlugGrupo } from './tipos';

export async function planilhasConectadas(db: Banco, grupo: SlugGrupo): Promise<PlanilhaConectada[]> {
  const r = await db.query<PlanilhaConectada>(
    `select p.id, g.slug as grupo, a.ano, p.nome, p.google_id as "googleId", p.aba_gid::float8 as gid, p.mapeamento, p.destino as tipo,
            case when e.id is null then null else json_build_object('eventoId', e.id, 'nome', e.nome, 'tipo', p.tipo_inscricao) end as retiro,
            to_char(p.sincronizada_em at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') as "sincronizadaEm", p.inscricoes_conferidas_em is not null as "inscricoesConferidas"
     from planilhas_conectadas p join grupos g on g.id = p.grupo_id join anos a on a.id = p.ano_id left join eventos e on e.id = p.evento_id
     where g.slug = $1 and p.deleted_at is null order by p.created_at desc`, [grupo]);
  return r.rows;
}

export async function conectarPlanilha(db: Banco, c: NovaConexao): Promise<string> {
  const id = crypto.randomUUID();
  const [grupoId, anoId] = [await idDoGrupo(db, c.grupo), await idDoAno(db, c.ano)];
  const retiro = c.retiroNovo
    ? { eventoId: await acharOuCriarRetiro(db, grupoId, anoId, c.retiroNovo.nome, c.retiroNovo.data, []), tipo: c.retiroNovo.tipo }
    : c.retiro;
  await db.query(
    `insert into planilhas_conectadas (id, grupo_id, ano_id, destino, evento_id, tipo_inscricao, nome, google_id, aba_gid, mapeamento) values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [id, grupoId, anoId, c.tipo, retiro?.eventoId ?? null, retiro?.tipo ?? 'participante', c.nome, c.googleId, c.gid, JSON.stringify(c.mapeamento)]);
  return id;
}

export async function desconectarPlanilha(db: Banco, id: string): Promise<void> {
  await db.query(`update planilhas_conectadas set deleted_at = now() where id = $1`, [id]);
}

export async function respostasTratadas(db: Banco, id: string): Promise<Set<string>> {
  const r = await db.query<{ impressao: string }>(`select impressao from planilha_respostas where planilha_id = $1 and deleted_at is null`, [id]);
  return new Set(r.rows.map((x) => x.impressao));
}

export async function registrarSincronizacao(db: Banco, id: string): Promise<void> {
  await db.query(`update planilhas_conectadas set sincronizada_em = now() where id = $1`, [id]);
}
