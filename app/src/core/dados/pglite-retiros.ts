// Retiros no adaptador local: a lista do ano e quem se inscreveu em cada um.
import type { PGlite } from '@electric-sql/pglite';
import { idadeEm } from '../datas';
import { observacaoRelevante } from '../importacao/texto';
import { NAO_ACEITA } from './pglite-inscricoes';
import type { Banco } from './pglite-pessoas';
import { ErroAmigavel, TURMA_DO_GRUPO, type PessoaNoRetiro, type RetiroComInscritos, type RetiroInfo, type StatusInscricaoRetiro } from './tipos';

/** Participação que vale: não foi cancelada, e a pessoa ainda tem ficha e lugar no grupo. `pa` é a participação e `e`, o evento. */
const VALE = `pa.deleted_at is null and coalesce(pa.status_inscricao, '') <> 'cancelado'
  and exists (select 1 from pessoas p where p.id = pa.pessoa_id and p.deleted_at is null) and not ${NAO_ACEITA('pa.pessoa_id', 'e.grupo_id', 'e.ano_id')}`;

export async function retiros(db: Banco): Promise<RetiroInfo[]> {
  const contar = (quem: string) => `(select count(*) from participacoes pa where pa.evento_id = e.id and ${quem} and ${VALE})::int`;
  const r = await db.query<RetiroInfo>(
    `select e.id, g.slug || ':' || e.serie || ':' || a.ano as chave, g.slug as grupo, e.serie, e.nome, a.ano,
            to_char(e.data_inicio, 'YYYY-MM-DD') as data, to_char(e.data_fim, 'YYYY-MM-DD') as "dataFim",
            ${contar(`pa.tipo = 'participante'`)} as participantes,
            ${contar(`pa.tipo = 'servo' and coalesce(pa.funcao, '') <> 'Intercessão'`)} as servos,
            ${contar(`pa.tipo = 'servo' and pa.funcao = 'Intercessão'`)} as intercessores
     from eventos e join grupos g on g.id = e.grupo_id join anos a on a.id = e.ano_id
     where e.tipo = 'retiro' and e.serie is not null and e.deleted_at is null
     order by a.ano desc, e.data_inicio`);
  return r.rows;
}

export async function retiro(db: Banco, id: string): Promise<RetiroComInscritos | null> {
  const ev = await db.query<Omit<RetiroComInscritos, 'inscritos' | 'semInscricao'> & { grupoId: string; anoId: string }>(
    `select e.id, g.slug as grupo, a.ano, e.nome, to_char(e.data_inicio, 'YYYY-MM-DD') as data, to_char(e.data_fim, 'YYYY-MM-DD') as "dataFim",
            g.id as "grupoId", a.id as "anoId"
     from eventos e join grupos g on g.id = e.grupo_id join anos a on a.id = e.ano_id
     where e.id = $1 and e.tipo = 'retiro' and e.deleted_at is null`, [id]);
  if (!ev.rows[0]) return null;
  const { grupoId, anoId, ...dados } = ev.rows[0];

  const inscritos = await db.query<{ id: string }>(
    `select pa.pessoa_id as id from participacoes pa join eventos e on e.id = pa.evento_id where e.id = $1 and pa.tipo = 'participante' and ${VALE}`, [id]);
  // Só a turma fixa diz quem deveria ir. Quem serve no retiro não falta se inscrever.
  const comTurma = TURMA_DO_GRUPO[dados.grupo] === 'matricula_crisma';
  const faltam = comTurma ? await db.query<{ id: string }>(
    `select cm.pessoa_id as id from crisma_matriculas cm
     where cm.ano_id = $2 and cm.status in ('ativo','crismado') and cm.deleted_at is null and not ${NAO_ACEITA('cm.pessoa_id', '$3', '$2')}
       and not exists (select 1 from participacoes pa where pa.evento_id = $1 and pa.pessoa_id = cm.pessoa_id and pa.deleted_at is null and coalesce(pa.status_inscricao, '') <> 'cancelado')`,
    [id, anoId, grupoId]) : null;
  return {
    ...dados,
    inscritos: await pessoasNoRetiro(db, id, inscritos.rows.map((x) => x.id)),
    semInscricao: faltam && await pessoasNoRetiro(db, id, faltam.rows.map((x) => x.id)),
  };
}

async function pessoasNoRetiro(db: Banco, eventoId: string, ids: string[]): Promise<PessoaNoRetiro[]> {
  const r = await db.query<Omit<PessoaNoRetiro, 'idade'> & { nasc: string | null }>(
    `select p.id, p.nome, p.nome_busca as "nomeBusca", to_char(p.data_nascimento, 'YYYY-MM-DD') as nasc, p.telefone, p.observacoes,
            coalesce((select json_agg(json_build_object('nome', r.nome, 'parentesco', r.parentesco, 'telefone', r.telefone) order by r.ordem)
                      from responsaveis r where r.pessoa_id = p.id and r.deleted_at is null), '[]') as responsaveis,
            coalesce((select json_agg(json_build_object('campo', ir.campo, 'pergunta', ir.pergunta, 'resposta', ir.resposta) order by ir.created_at, ir.pergunta)
                      from inscricao_respostas ir where ir.pessoa_id = p.id and ir.evento_id = $1 and ir.deleted_at is null), '[]') as respostas,
            exists (select 1 from participacoes pa where pa.evento_id = $1 and pa.pessoa_id = p.id and pa.status_inscricao = 'cancelado' and pa.deleted_at is null) as cancelou
     from pessoas p where p.id = any($2::uuid[]) and p.deleted_at is null order by p.nome_busca`, [eventoId, ids]);
  return r.rows.map(({ nasc, ...p }) => ({ ...p, idade: idadeEm(nasc), observacoes: observacaoRelevante(p.observacoes) }));
}

/** `status: null` tira a inscrição. Devolve como estava, para o "Desfazer". */
export async function mudarInscricaoNoRetiro(db: PGlite, eventoId: string, pessoaId: string, status: StatusInscricaoRetiro | null): Promise<StatusInscricaoRetiro | null> {
  return db.transaction(async (tx) => {
    const r = await tx.query<{ id: string; tipo: string; status: StatusInscricaoRetiro | null; apagada: boolean }>(
      `select id, tipo, status_inscricao as status, deleted_at is not null as apagada from participacoes where evento_id = $1 and pessoa_id = $2`, [eventoId, pessoaId]);
    const atual = r.rows[0];
    if (atual && !atual.apagada && atual.tipo === 'servo') throw new ErroAmigavel('Esta pessoa está na equipe do retiro.');
    if (!atual) {
      if (status) await tx.query(`insert into participacoes (id, evento_id, pessoa_id, tipo, status_inscricao) values ($1, $2, $3, 'participante', $4)`, [crypto.randomUUID(), eventoId, pessoaId, status]);
    } else if (status) {
      await tx.query(`update participacoes set tipo = 'participante', status_inscricao = $2, deleted_at = null where id = $1`, [atual.id, status]);
    } else {
      await tx.query(`update participacoes set deleted_at = now() where id = $1`, [atual.id]);
    }
    return atual && !atual.apagada ? atual.status ?? 'inscrito' : null;
  });
}
