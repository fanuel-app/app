// Retiros no adaptador local: a lista do ano, quem se inscreveu e quem serve em cada um.
import type { PGlite } from '@electric-sql/pglite';
import { idadeEm } from '../datas';
import { NAO_ACEITA } from './pglite-inscricoes';
import type { Banco } from './pglite-pessoas';
import { normalizar, observacaoRelevante } from '../importacao/texto';
import { ErroAmigavel, PAI_DE_FAMILIA, TURMA_DO_GRUPO, type FuncaoNoRetiro, type LugarNoRetiro, type PessoaNoRetiro, type PessoaParaRetiro, type RetiroComInscritos, type RetiroInfo, type ServoNoRetiro, type StatusInscricaoRetiro } from './tipos';

/** Participação que vale: não foi cancelada, e a pessoa ainda tem ficha e lugar no grupo. `pa` é a participação e `e`, o evento. */
export const VALE = `pa.deleted_at is null and coalesce(pa.status_inscricao, '') <> 'cancelado'
  and exists (select 1 from pessoas p where p.id = pa.pessoa_id and p.deleted_at is null) and not ${NAO_ACEITA('pa.pessoa_id', 'e.grupo_id', 'e.ano_id')}`;

/** Intercede no retiro. `pa` é a participação. */
const INTERCEDE = `exists (select 1 from participacao_funcoes f where f.participacao_id = pa.id and f.funcao = 'Intercessão' and f.deleted_at is null)`;
/** É líder de célula do grupo, no ano do retiro. `pa` é a participação. */
const LIDER = `exists (select 1 from celula_membros cm join celulas c on c.id = cm.celula_id join ministerios m on m.id = c.ministerio_id join eventos ev on ev.id = pa.evento_id
  where cm.pessoa_id = pa.pessoa_id and cm.funcao = 'conduz' and cm.saiu_em is null and cm.deleted_at is null and c.deleted_at is null and c.ano_id = ev.ano_id and m.grupo_id = ev.grupo_id)`;
/** Pai ou mãe de família: marcado na equipe, ou líder de célula que ninguém desmarcou. `pa` é a participação. */
export const E_PAI = `case when ${LIDER} then not pa.lider_nao_e_pai
  else exists (select 1 from participacao_funcoes f where f.participacao_id = pa.id and f.funcao = '${PAI_DE_FAMILIA}' and f.deleted_at is null) end`;
/** Funções da participação `pa`, como lista. */
const FUNCOES = `coalesce((select json_agg(json_build_object('ministerioId', x.id, 'nome', x.nome) order by x.nome) from (
  select f.ministerio_id as id, coalesce(m.nome, f.funcao) as nome from participacao_funcoes f left join ministerios m on m.id = f.ministerio_id
    where f.participacao_id = pa.id and f.deleted_at is null and f.funcao is distinct from '${PAI_DE_FAMILIA}'
  union all select null, '${PAI_DE_FAMILIA}' where ${E_PAI}) x), '[]')`;
/** Grupos em que a pessoa `p` serve no ano do parâmetro. */
const serveEm = (anoId: string) => `coalesce((select json_agg(distinct g.slug) from equipe_membros em join grupos g on g.id = em.grupo_id
  where em.pessoa_id = p.id and em.ano_id = ${anoId} and em.deleted_at is null), '[]')`;

export async function retiros(db: Banco): Promise<RetiroInfo[]> {
  const contar = (quem: string) => `(select count(*) from participacoes pa where pa.evento_id = e.id and ${quem} and ${VALE})::int`;
  const r = await db.query<RetiroInfo>(
    `select e.id, g.slug || ':' || e.serie || ':' || a.ano as chave, g.slug as grupo, e.serie, e.nome, a.ano,
            to_char(e.data_inicio, 'YYYY-MM-DD') as data, to_char(e.data_fim, 'YYYY-MM-DD') as "dataFim",
            ${contar(`pa.tipo = 'participante'`)} as participantes,
            (select count(*) from retiro_familias f where f.evento_id = e.id and f.deleted_at is null)::int as familias,
            exists (select 1 from escalas_config ec where ec.evento_id = e.id and ec.deleted_at is null) as "temEscalas",
            ${contar(`pa.tipo = 'servo' and not ${INTERCEDE}`)} as servos,
            ${contar(`pa.tipo = 'servo' and ${INTERCEDE}`)} as intercessores
     from eventos e join grupos g on g.id = e.grupo_id join anos a on a.id = e.ano_id
     where e.tipo = 'retiro' and e.serie is not null and e.deleted_at is null
     order by a.ano desc, e.data_inicio`);
  return r.rows;
}

export async function retiro(db: Banco, id: string): Promise<RetiroComInscritos | null> {
  const ev = await db.query<Omit<RetiroComInscritos, 'inscritos' | 'voltaram' | 'semInscricao' | 'equipe'> & { grupoId: string; anoId: string }>(
    `select e.id, g.slug as grupo, a.ano, e.nome, e.serie, to_char(e.data_inicio, 'YYYY-MM-DD') as data, to_char(e.data_fim, 'YYYY-MM-DD') as "dataFim",
            (select count(*) from retiro_familias f where f.evento_id = e.id and f.deleted_at is null)::int as familias,
            (select count(*) from escalas x join escalas_config ec on ec.evento_id = x.evento_id where x.evento_id = e.id and ec.montada and x.ligada and x.deleted_at is null and ec.deleted_at is null)::int as escalas,
            (select count(*) from credenciamento_pessoas m join participacoes pa on pa.evento_id = m.evento_id and pa.pessoa_id = m.pessoa_id where m.evento_id = e.id and m.chegou and m.deleted_at is null and pa.tipo = 'participante' and ${VALE})::int as chegaram, g.id as "grupoId", a.id as "anoId"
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
  const equipe = await db.query<Omit<ServoNoRetiro, 'idade' | 'convidado'> & { nasc: string | null }>(
    `select p.id, p.nome, to_char(p.data_nascimento, 'YYYY-MM-DD') as nasc, p.genero, ${FUNCOES} as funcoes, ${serveEm('e.ano_id')} as "serveEm"
     from participacoes pa join eventos e on e.id = pa.evento_id join pessoas p on p.id = pa.pessoa_id
     where e.id = $1 and pa.tipo = 'servo' and ${VALE} order by p.nome_busca`, [id]);
  const voltaram = await db.query<{ id: string; nome: string }>(
    `select p.id, p.nome from participacoes pa join pessoas p on p.id = pa.pessoa_id
     where pa.evento_id = $1 and pa.tipo = 'participante' and pa.status_inscricao = 'cancelado' and pa.reinscrita_em is not null and pa.deleted_at is null and p.deleted_at is null order by p.nome_busca`, [id]);
  return {
    ...dados,
    voltaram: voltaram.rows,
    equipe: equipe.rows.map(({ nasc, ...p }) => ({ ...p, idade: idadeEm(nasc), convidado: !p.serveEm.includes(dados.grupo) })),
    inscritos: await pessoasNoRetiro(db, id, inscritos.rows.map((x) => x.id)),
    semInscricao: faltam && await pessoasNoRetiro(db, id, faltam.rows.map((x) => x.id)),
  };
}

export async function pessoasNoRetiro(db: Banco, eventoId: string, ids: string[]): Promise<PessoaNoRetiro[]> {
  const r = await db.query<Omit<PessoaNoRetiro, 'idade' | 'dataNascimento'> & { nasc: string | null }>(
    `select p.id, p.nome, p.nome_busca as "nomeBusca", to_char(p.data_nascimento, 'YYYY-MM-DD') as nasc, p.genero, p.telefone, p.observacoes,
            coalesce((select json_agg(json_build_object('nome', r.nome, 'parentesco', r.parentesco, 'telefone', r.telefone) order by r.ordem)
                      from responsaveis r where r.pessoa_id = p.id and r.deleted_at is null), '[]') as responsaveis,
            coalesce((select json_agg(json_build_object('campo', ir.campo, 'pergunta', ir.pergunta, 'resposta', ir.resposta) order by ir.created_at, ir.pergunta)
                      from inscricao_respostas ir where ir.pessoa_id = p.id and ir.evento_id = $1 and ir.deleted_at is null), '[]') as respostas,
            exists (select 1 from participacoes pa where pa.evento_id = $1 and pa.pessoa_id = p.id and pa.tipo = 'participante' and pa.status_inscricao = 'cancelado' and pa.deleted_at is null) as cancelou
     from pessoas p where p.id = any($2::uuid[]) and p.deleted_at is null order by p.nome_busca`, [eventoId, ids]);
  return r.rows.map(({ nasc, ...p }) => ({ ...p, idade: idadeEm(nasc), dataNascimento: nasc, observacoes: observacaoRelevante(p.observacoes) }));
}

/** `status: null` tira a inscrição. Devolve como estava, para o "Desfazer". */
export async function mudarInscricaoNoRetiro(db: PGlite, eventoId: string, pessoaId: string, status: StatusInscricaoRetiro | null): Promise<StatusInscricaoRetiro | null> {
  return db.transaction(async (tx) => {
    const r = await tx.query<{ id: string; tipo: string; status: StatusInscricaoRetiro | null; apagada: boolean }>(
      `select id, tipo, status_inscricao as status, deleted_at is not null as apagada from participacoes where evento_id = $1 and pessoa_id = $2`, [eventoId, pessoaId]);
    const atual = r.rows[0];
    if (atual && !atual.apagada && atual.tipo === 'servo' && atual.status !== 'cancelado') throw new ErroAmigavel('Esta pessoa está na equipe do retiro.');
    if (!atual) {
      if (status) await tx.query(`insert into participacoes (id, evento_id, pessoa_id, tipo, status_inscricao) values ($1, $2, $3, 'participante', $4)`, [crypto.randomUUID(), eventoId, pessoaId, status]);
    } else if (status) {
      await tx.query(`update participacoes set familia_id = case when tipo = 'participante' then familia_id end, tipo = 'participante', status_inscricao = $2, reinscrita_em = null, deleted_at = null where id = $1`, [atual.id, status]);
    } else {
      await tx.query(`update participacoes set deleted_at = now() where id = $1`, [atual.id]);
    }
    return atual && !atual.apagada && atual.tipo === 'participante' ? atual.status ?? 'inscrito' : null;
  });
}

/**
 * Coloca na equipe do retiro, troca as funções ou tira (`funcoes: null`). Devolve como estava, para o "Desfazer".
 * Quem sai fica como `cancelado`: a releitura da planilha não traz de volta.
 */
export async function mudarEquipeDoRetiro(db: PGlite, eventoId: string, itens: LugarNoRetiro[]): Promise<LugarNoRetiro[]> {
  return db.transaction(async (tx) => {
    const antes: LugarNoRetiro[] = [];
    for (const { pessoaId, funcoes } of itens) {
      const r = await tx.query<{ id: string; tipo: string; vale: boolean; lider: boolean; nome: string; funcoes: FuncaoNoRetiro[] }>(
        `select pa.id, pa.tipo, pa.deleted_at is null and coalesce(pa.status_inscricao, '') <> 'cancelado' as vale, ${LIDER} as lider, p.nome, ${FUNCOES} as funcoes
         from participacoes pa join pessoas p on p.id = pa.pessoa_id where pa.evento_id = $1 and pa.pessoa_id = $2`, [eventoId, pessoaId]);
      const atual = r.rows[0];
      if (atual?.vale && atual.tipo === 'participante') throw new ErroAmigavel(`${atual.nome} está entre os participantes do retiro. Cancele a inscrição antes.`);
      antes.push({ pessoaId, funcoes: atual?.vale ? atual.funcoes : null });
      if (!funcoes) {
        if (atual) await tx.query(`update participacoes set status_inscricao = 'cancelado' where id = $1`, [atual.id]);
        continue;
      }
      const id = atual?.id ?? crypto.randomUUID();
      if (!atual) await tx.query(`insert into participacoes (id, evento_id, pessoa_id, tipo, status_inscricao) values ($1, $2, $3, 'servo', 'confirmado')`, [id, eventoId, pessoaId]);
      else if (!atual.vale) await tx.query(`update participacoes set familia_id = case when tipo = 'servo' then familia_id end, tipo = 'servo', status_inscricao = 'confirmado', deleted_at = null where id = $1`, [id]);
      // Quem acaba de entrar na equipe segue o padrão; desmarcar é para quem já está nela.
      if (atual?.vale && atual.lider) await tx.query(`update participacoes set lider_nao_e_pai = $2 where id = $1`, [id, !funcoes.some((f) => f.nome === PAI_DE_FAMILIA)]);
      const ministerios = funcoes.flatMap((f) => f.ministerioId ?? []);
      const outras = funcoes.filter((f) => !f.ministerioId).map((f) => f.nome);
      await tx.query(
        `update participacao_funcoes set deleted_at = now() where participacao_id = $1 and deleted_at is null
         and not coalesce(ministerio_id = any($2::uuid[]), false) and not coalesce(funcao = any($3::text[]), false)`, [id, ministerios, outras]);
      for (const f of funcoes) {
        await tx.query(`insert into participacao_funcoes (id, participacao_id, ministerio_id, funcao) values ($1, $2, $3, $4) on conflict do nothing`,
          [crypto.randomUUID(), id, f.ministerioId, f.ministerioId ? null : f.nome]);
      }
    }
    return antes;
  });
}

/** Pessoas de todo o Fanuel que ainda não estão no retiro (nem na equipe, nem inscritas). */
export async function buscarParaRetiro(db: Banco, eventoId: string, texto: string): Promise<PessoaParaRetiro[]> {
  const busca = normalizar(texto).trim();
  if (busca.length < 2) return [];
  const r = await db.query<Omit<PessoaParaRetiro, 'idade'> & { nasc: string | null }>(
    `select p.id, p.nome, to_char(p.data_nascimento, 'YYYY-MM-DD') as nasc, ${serveEm('(select ano_id from eventos where id = $1)')} as "serveEm" from pessoas p
     where p.deleted_at is null and (p.nome_busca like '%' || $2 || '%' or lower(coalesce(p.apelido, '')) like '%' || $2 || '%')
       and not exists (select 1 from participacoes pa where pa.pessoa_id = p.id and pa.evento_id = $1 and pa.deleted_at is null and coalesce(pa.status_inscricao, '') <> 'cancelado')
     order by p.nome_busca limit 20`, [eventoId, busca]);
  return r.rows.map(({ nasc, ...p }) => ({ ...p, idade: idadeEm(nasc) }));
}
