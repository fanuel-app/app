// Cronograma do grupo no adaptador local: as datas do ano (encontros, retiros, celebrações, ações e reuniões).
import { hojeIso, periodo } from '../datas';
import { idDoAno, idDoGrupo, serieDoRetiro, type Banco } from './pglite-pessoas';
import { ErroAmigavel, FERIAS, type DataDoCronograma, type NovaData, type SlugGrupo } from './tipos';

const COM_CHAMADA = `exists (select 1 from presencas x where x.evento_id = e.id and x.deleted_at is null)`;
/** O encontro vale: não caiu num retiro nem num dia "sem encontro" do grupo (com chamada feita, vale sempre). `e` é o evento. */
export const VALE = `(e.tipo <> 'encontro' or ${COM_CHAMADA} or not exists (
  select 1 from eventos s where s.grupo_id = e.grupo_id and s.ano_id = e.ano_id and s.tipo in ('sem_encontro','retiro') and s.deleted_at is null
    and e.data_inicio between s.data_inicio and coalesce(s.data_fim, s.data_inicio)))`;
/** Tem chamada, inscrição ou planilha ligada: apagar a data sumiria com isso. */
const EM_USO = `(${['presencas', 'participacoes', 'planilhas_conectadas', 'inscricoes', 'inscricao_respostas']
  .map((t) => `exists (select 1 from ${t} x where x.evento_id = e.id and x.deleted_at is null)`).join(' or ')})`;

/** As datas do grupo no ano, da primeira para a última. */
export async function cronograma(db: Banco, grupo: SlugGrupo, ano: number): Promise<DataDoCronograma[]> {
  const r = await db.query<DataDoCronograma>(
    `select e.id, e.tipo, e.formato, e.nome, e.conteudo, e.pregador, e.local, e.comentario,
            to_char(e.data_inicio, 'YYYY-MM-DD') as data, to_char(e.data_fim, 'YYYY-MM-DD') as "dataFim", ${EM_USO} as "emUso"
     from eventos e join grupos g on g.id = e.grupo_id join anos a on a.id = e.ano_id
     where g.slug = $1 and a.ano = $2 and e.deleted_at is null and ${VALE} order by e.data_inicio, e.created_at`, [grupo, ano]);
  return r.rows;
}

/** Cria a data ou, com `id`, muda a que já existe (o tipo não muda). */
export async function salvarData(db: Banco, n: NovaData, id?: string): Promise<string> {
  const grupoId = await idDoGrupo(db, n.grupo);
  const anoId = await idDoAno(db, n.ano);
  const fim = n.dataFim && n.dataFim > n.data ? n.dataFim : null;
  const outra = `select 1 from eventos where grupo_id = $1 and ano_id = $2 and tipo = $3 and deleted_at is null and ($4::uuid is null or id <> $4::uuid)`;
  if (n.tipo === 'sem_encontro') {
    // Férias não se cruzam com outro período. Um feriado já marcado pode ficar dentro delas. Editar sem mudar os dias pode.
    const [ferias] = (await db.query<{ de: string; ate: string }>(
      `select to_char(data_inicio, 'YYYY-MM-DD') as de, to_char(coalesce(data_fim, data_inicio), 'YYYY-MM-DD') as ate from eventos
       where grupo_id = $1 and ano_id = $2 and tipo = 'sem_encontro' and nome = $3 and deleted_at is null and ($4::uuid is null or id <> $4::uuid)
         and data_inicio <= $6::date and coalesce(data_fim, data_inicio) >= $5::date
         and not exists (select 1 from eventos x where x.id = $4::uuid and x.data_inicio = $5::date and coalesce(x.data_fim, x.data_inicio) = $6::date)
       order by data_inicio limit 1`, [grupoId, anoId, FERIAS, id ?? null, n.data, fim ?? n.data])).rows;
    if (ferias) throw new ErroAmigavel(`Já tem férias marcadas: ${periodo(ferias.de, ferias.ate)}. Para mudar os dias, toque nelas na lista.`);
  }
  if (n.tipo === 'encontro' || n.tipo === 'sem_encontro') {
    // Num dia já marcado como retiro ou sem encontro, o encontro ficaria escondido. Editar sem mudar o dia pode.
    const cobre = await db.query<{ tipo: string }>(
      `select tipo from eventos where grupo_id = $1 and ano_id = $2 and tipo = any($3) and deleted_at is null and ($4::uuid is null or id <> $4::uuid)
         and $5::date between data_inicio and coalesce(data_fim, data_inicio) and not exists (select 1 from eventos x where x.id = $4::uuid and x.data_inicio = $5::date) limit 1`,
      [grupoId, anoId, n.tipo === 'encontro' ? ['sem_encontro', 'retiro'] : ['sem_encontro'], id ?? null, n.data]);
    if (cobre.rows[0]) throw new ErroAmigavel(cobre.rows[0].tipo === 'retiro' ? 'Nesse dia o grupo está em retiro.' : 'Esse dia já está marcado como sem encontro.');
  }
  if (n.tipo === 'encontro' && (await db.query(`${outra} and data_inicio = $5::date`, [grupoId, anoId, n.tipo, id ?? null, n.data])).rows.length) {
    throw new ErroAmigavel('Já existe um encontro nesse dia.');
  }
  if (n.tipo === 'retiro' && (await db.query(`${outra} and (lower(nome) = lower($5) or serie = $6)`, [grupoId, anoId, n.tipo, id ?? null, n.nome.trim(), serieDoRetiro(n.nome)])).rows.length) {
    throw new ErroAmigavel('Já existe um retiro com esse nome neste ano.');
  }
  const campos = [n.formato ?? null, n.nome.trim(), n.conteudo || null, n.pregador || null, n.local || null, n.data, fim, n.comentario || null];
  if (id) {
    if (n.data > hojeIso() && (await db.query(`select 1 from eventos e where e.id = $1 and ${COM_CHAMADA}`, [id])).rows.length) {
      throw new ErroAmigavel('Esta data já tem chamada, então não dá para passar para um dia que ainda não chegou.');
    }
    await db.query(`update eventos set formato = $2, nome = $3, conteudo = $4, pregador = $5, local = $6, data_inicio = $7, data_fim = $8, comentario = $9 where id = $1`, [id, ...campos]);
    // O retiro ainda sem nome ganha a série quando o grupo escolhe o nome. Depois disso, ela não muda mais.
    if (n.tipo === 'retiro') await db.query(`update eventos set serie = $2 where id = $1 and serie ~ '^retiro_[12].?_semestre$'`, [id, serieDoRetiro(n.nome)]);
    return id;
  }
  const novo = crypto.randomUUID();
  await db.query(
    `insert into eventos (id, grupo_id, ano_id, tipo, serie, formato, nome, conteudo, pregador, local, data_inicio, data_fim, comentario)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13)`,
    [novo, grupoId, anoId, n.tipo, n.tipo === 'retiro' ? serieDoRetiro(n.nome) : null, ...campos]);
  return novo;
}

/** Só apaga data sem chamada nem inscrição, para não sumir com elas. */
export async function apagarData(db: Banco, id: string, apagar: boolean): Promise<void> {
  if (apagar && (await db.query(`select 1 from eventos e where e.id = $1 and ${EM_USO}`, [id])).rows.length) {
    throw new ErroAmigavel('Esta data já tem chamada ou inscrições, então não dá para apagar.');
  }
  await db.query(`update eventos set deleted_at = ${apagar ? 'now()' : 'null'} where id = $1`, [id]);
}
