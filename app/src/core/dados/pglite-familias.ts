// Famílias de um retiro no adaptador local.
import type { PGlite } from '@electric-sql/pglite';
import { idadeEm } from '../datas';
import type { Banco } from './pglite-pessoas';
import { E_PAI, VALE } from './pglite-retiros';
import { type FamiliaComPessoas, type FamiliaDoRetiro, type FamiliasDoRetiro, type PessoaDaFamilia } from './tipos';

/** Número da célula da pessoa `p` no grupo e ano do evento `e`. */
const celula = (funcao: 'participante' | 'conduz') => `(select min(c.numero) from celula_membros cm join celulas c on c.id = cm.celula_id join ministerios m on m.id = c.ministerio_id
  where cm.pessoa_id = p.id and cm.funcao = '${funcao}' and cm.saiu_em is null and cm.deleted_at is null and c.deleted_at is null and c.ano_id = e.ano_id and m.grupo_id = e.grupo_id)`;

export async function familiasDoRetiro(db: Banco, eventoId: string): Promise<FamiliasDoRetiro> {
  const familias = await db.query<FamiliaDoRetiro>(
    `select id, nome, idade_de as "idadeDe", idade_ate as "idadeAte" from retiro_familias where evento_id = $1 and deleted_at is null order by ordem`, [eventoId]);
  const r = await db.query<Omit<PessoaDaFamilia, 'idade'> & { tipo: string; pai: boolean }>(
    `select p.id, p.nome, pa.tipo,
            ${E_PAI} as pai, to_char(p.data_nascimento, 'YYYY-MM-DD') as nasc, p.genero, p.escola, f.id as "familiaId",
            case when pa.tipo = 'servo' then ${celula('conduz')} else ${celula('participante')} end as celula
     from participacoes pa join eventos e on e.id = pa.evento_id join pessoas p on p.id = pa.pessoa_id
     left join retiro_familias f on f.id = pa.familia_id and f.deleted_at is null
     where e.id = $1 and ${VALE} order by p.nome_busca`, [eventoId]);
  const participantes: FamiliasDoRetiro['participantes'] = [];
  const servos: FamiliasDoRetiro['servos'] = [];
  for (const { tipo, pai, ...linha } of r.rows) {
    const p = { ...linha, idade: idadeEm(linha.nasc) };
    if (tipo === 'participante') participantes.push(p);
    else if (tipo === 'servo') servos.push({ ...p, pai });
  }
  return { familias: familias.rows, participantes, servos };
}

/** Troca todas as famílias do retiro. Devolve as que estavam, para o "Desfazer". */
export async function guardarFamilias(db: PGlite, eventoId: string, novas: FamiliaComPessoas[]): Promise<FamiliaComPessoas[]> {
  return db.transaction(async (tx) => {
    const antes = await tx.query<FamiliaComPessoas>(
      `select f.id, f.nome, f.idade_de as "idadeDe", f.idade_ate as "idadeAte", coalesce((select json_agg(pa.pessoa_id) from participacoes pa where pa.familia_id = f.id), '[]') as pessoas
       from retiro_familias f where f.evento_id = $1 and f.deleted_at is null order by f.ordem`, [eventoId]);
    await tx.query(`update participacoes set familia_id = null where evento_id = $1 and familia_id is not null`, [eventoId]);
    await tx.query(`update retiro_familias set deleted_at = now() where evento_id = $1 and deleted_at is null`, [eventoId]);
    for (const [ordem, f] of novas.entries()) {
      await tx.query(
        `insert into retiro_familias (id, evento_id, ordem, nome, idade_de, idade_ate) values ($1, $2, $3, $4, $5, $6)
         on conflict (id) do update set ordem = excluded.ordem, nome = excluded.nome, idade_de = excluded.idade_de, idade_ate = excluded.idade_ate, deleted_at = null`, [f.id, eventoId, ordem, f.nome, f.idadeDe, f.idadeAte]);
      await tx.query(`update participacoes set familia_id = $2 where evento_id = $1 and pessoa_id = any($3::uuid[])`, [eventoId, f.id, f.pessoas]);
    }
    return antes.rows;
  });
}

/** `familiaId: null` deixa a pessoa sem família. */
export async function mudarDeFamilia(db: PGlite, eventoId: string, itens: { pessoaId: string; familiaId: string | null }[]): Promise<void> {
  await db.transaction(async (tx) => {
    for (const { pessoaId, familiaId } of itens) await tx.query(`update participacoes set familia_id = $3 where evento_id = $1 and pessoa_id = $2`, [eventoId, pessoaId, familiaId]);
  });
}

export async function renomearFamilia(db: Banco, id: string, nome: string): Promise<void> {
  await db.query(`update retiro_familias set nome = $2 where id = $1`, [id, nome.trim()]);
}
