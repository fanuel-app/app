// Salinhas da catequese no adaptador local. Nada é apagado de verdade (deleted_at), e toda mudança devolve como estava (Desfazer).
import type { PGlite } from '@electric-sql/pglite';
import { normalizar, observacaoRelevante } from '../importacao/texto';
import { TURMA } from './pglite-chamada';
import { idDoAno, idDoGrupo, type Banco } from './pglite-pessoas';
import { ErroAmigavel, TURMA_DO_GRUPO, type AnotacaoSalinha, type Grupinho, type LugarNaSalinha, type SalinhasDoAno, type SlugGrupo, type VoltaSalinha } from './tipos';

/** $1 = grupo, $2 = ano. */
const DO_ANO = `s.grupo_id = (select id from grupos where slug = $1) and s.ano_id = (select id from anos where ano = $2) and s.deleted_at is null`;

export async function salinhasDoAno(db: Banco, grupo: SlugGrupo, ano: number): Promise<SalinhasDoAno> {
  const salinhas = await db.query<SalinhasDoAno['salinhas'][number]>(`select s.id, s.nome, s.vagas, s.mais_velhos as "maisVelhos" from salinhas s where ${DO_ANO} order by s.nome`, [grupo, ano]);
  const crismandos = await db.query<Omit<SalinhasDoAno['crismandos'][number], 'naSalinha'> & { resumo: string | null }>(
    `with ${TURMA},
     lugar as (
       select distinct on (m.pessoa_id) m.pessoa_id, m.salinha_id from salinha_membros m join salinhas s on s.id = m.salinha_id
       where ${DO_ANO} and m.funcao = 'crismando' and m.deleted_at is null order by m.pessoa_id, m.created_at desc
     )
     select p.id, p.nome, p.nome_busca as "nomeBusca", extract(year from age(p.data_nascimento))::int as idade, p.genero, p.escola, l.salinha_id as "salinhaId",
       p.observacoes as observacao, p.salinha_resumo as resumo, coalesce(p.salinha_obs_lida = p.observacoes, false) as ajustada
     from turma t join pessoas p on p.id = t.pessoa_id and p.deleted_at is null left join lugar l on l.pessoa_id = p.id
     where not t.saiu order by p.nome_busca`, [grupo, ano, TURMA_DO_GRUPO[grupo]]);
  const servos = await db.query<SalinhasDoAno['servos'][number]>(
    `select p.id as "pessoaId", p.nome, m.salinha_id as "salinhaId", m.funcao from salinha_membros m join salinhas s on s.id = m.salinha_id
     join pessoas p on p.id = m.pessoa_id and p.deleted_at is null
     where ${DO_ANO} and m.funcao in ('catequista', 'apoio') and m.deleted_at is null order by p.nome_busca`, [grupo, ano]);
  const equipe = await db.query<SalinhasDoAno['equipe'][number]>(
    `select p.id as "pessoaId", p.nome, coalesce(bool_or(mi.tipo = 'catequese'), false) as catequese
     from equipe_membros em join pessoas p on p.id = em.pessoa_id and p.deleted_at is null left join ministerios mi on mi.id = em.ministerio_id
     where em.grupo_id = (select id from grupos where slug = $1) and em.ano_id = (select id from anos where ano = $2) and em.deleted_at is null
     group by p.id, p.nome, p.nome_busca order by p.nome_busca`, [grupo, ano]);
  const antes = await db.query<{ nome: string }>(`select s.nome from salinhas s where ${DO_ANO} order by s.nome`, [grupo, ano - 1]);
  const grupinhos = await db.query<Grupinho>(
    `select s.id, s.regra, array_agg(x.pessoa_id::text order by p.nome_busca) as pessoas
     from salinha_grupinhos s join salinha_grupinho_pessoas x on x.grupinho_id = s.id and x.deleted_at is null join pessoas p on p.id = x.pessoa_id
     where ${DO_ANO} group by s.id order by s.created_at, s.id`, [grupo, ano]);
  const naTurma = new Set(crismandos.rows.map((p) => p.id));
  const comObservacao = crismandos.rows.map(({ resumo, ...p }) => {
    const observacao = observacaoRelevante(p.observacao);
    return { ...p, observacao, naSalinha: observacao && p.ajustada ? resumo : observacao };
  });
  return {
    salinhas: salinhas.rows, crismandos: comObservacao, servos: servos.rows, equipe: equipe.rows, nomesAnoAnterior: antes.rows.map((x) => x.nome),
    // Quem saiu da turma deixa de contar; se sobrar uma pessoa só, não há mais regra.
    grupinhos: grupinhos.rows.map((g) => ({ ...g, pessoas: g.pessoas.filter((id) => naTurma.has(id)) })).filter((g) => g.pessoas.length > 1),
  };
}

const limpar = (nome: string) => nome.trim().replace(/\s+/g, ' ');

/** Cria as salinhas cujos nomes ainda não existem no ano. Devolve os ids criados. */
export async function criarSalinhas(db: PGlite, grupo: SlugGrupo, ano: number, nomes: string[]): Promise<string[]> {
  return db.transaction(async (tx) => {
    const grupoId = await idDoGrupo(tx, grupo);
    const anoId = await idDoAno(tx, ano);
    const ja = await tx.query<{ nome: string }>(`select s.nome from salinhas s where ${DO_ANO}`, [grupo, ano]);
    const usados = new Set(ja.rows.map((x) => normalizar(x.nome)));
    const ids: string[] = [];
    for (const nome of nomes.map(limpar)) {
      if (!nome || usados.has(normalizar(nome))) continue;
      usados.add(normalizar(nome));
      const id = crypto.randomUUID();
      await tx.query(`insert into salinhas (id, grupo_id, ano_id, nome) values ($1, $2, $3, $4)`, [id, grupoId, anoId, nome]);
      ids.push(id);
    }
    if (!ids.length) throw new ErroAmigavel(nomes.some((n) => limpar(n)) ? 'Já existe uma salinha com esse nome.' : 'Escreva o nome da salinha.');
    return ids;
  });
}

export async function renomearSalinha(db: PGlite, id: string, nomeDigitado: string): Promise<void> {
  const nome = limpar(nomeDigitado);
  if (!nome) throw new ErroAmigavel('Escreva o nome da salinha.');
  const r = await db.query<{ nome: string }>(
    `select o.nome from salinhas s join salinhas o on o.grupo_id = s.grupo_id and o.ano_id = s.ano_id and o.id <> s.id and o.deleted_at is null where s.id = $1`, [id]);
  if (r.rows.some((x) => normalizar(x.nome) === normalizar(nome))) throw new ErroAmigavel('Já existe uma salinha com esse nome.');
  await db.query(`update salinhas set nome = $2 where id = $1`, [id, nome]);
}

/** Quantos cabem em cada salinha e qual é a dos mais velhos (no máximo uma no ano). */
export async function ajustarSalinha(db: PGlite, id: string, ajuste: { vagas?: number | null; maisVelhos?: boolean }): Promise<void> {
  await db.transaction(async (tx) => {
    if (ajuste.vagas !== undefined) {
      if (ajuste.vagas !== null && !(Number.isInteger(ajuste.vagas) && ajuste.vagas > 0)) throw new ErroAmigavel('Escreva um número maior que zero, ou deixe em branco.');
      await tx.query(`update salinhas set vagas = $2 where id = $1`, [id, ajuste.vagas]);
    }
    if (ajuste.maisVelhos !== undefined) {
      if (ajuste.maisVelhos) {
        await tx.query(`update salinhas o set mais_velhos = false from salinhas s where s.id = $1 and o.grupo_id = s.grupo_id and o.ano_id = s.ano_id and o.id <> s.id`, [id]);
      }
      await tx.query(`update salinhas set mais_velhos = $2 where id = $1`, [id, ajuste.maisVelhos]);
    }
  });
}

/** Apaga a salinha e tira quem estava nela (as outras telas olham só quem está em cada salinha). */
export async function apagarSalinha(db: PGlite, id: string): Promise<VoltaSalinha> {
  return db.transaction(async (tx) => {
    const m = await tx.query<{ id: string }>(`update salinha_membros set deleted_at = now() where salinha_id = $1 and deleted_at is null returning id`, [id]);
    await tx.query(`update salinhas set deleted_at = now() where id = $1`, [id]);
    return { salinhaId: id, membros: m.rows.map((x) => x.id) };
  });
}

export async function restaurarSalinha(db: PGlite, volta: VoltaSalinha): Promise<void> {
  await db.transaction(async (tx) => {
    await tx.query(`update salinhas set deleted_at = null where id = $1`, [volta.salinhaId]);
    await tx.query(`update salinha_membros set deleted_at = null where id = any($1::uuid[])`, [volta.membros]);
  });
}

/**
 * Põe cada pessoa na salinha indicada (ou tira, com `salinhaId` nulo). Uma salinha por pessoa em cada ano.
 * Devolve como estava, no mesmo formato: chamar de novo com o retorno desfaz.
 */
export async function porNaSalinha(db: PGlite, grupo: SlugGrupo, ano: number, itens: LugarNaSalinha[]): Promise<LugarNaSalinha[]> {
  return db.transaction(async (tx) => {
    const antes: LugarNaSalinha[] = [];
    for (const it of itens) {
      const r = await tx.query<{ id: string; salinha_id: string; funcao: LugarNaSalinha['funcao'] }>(
        `select m.id, m.salinha_id, m.funcao from salinha_membros m join salinhas s on s.id = m.salinha_id
         where ${DO_ANO} and m.pessoa_id = $3 and m.deleted_at is null order by m.created_at desc`, [grupo, ano, it.pessoaId]);
      const atual = r.rows[0];
      if (atual ? r.rows.length === 1 && atual.salinha_id === it.salinhaId && atual.funcao === it.funcao : !it.salinhaId) continue;
      antes.push({ pessoaId: it.pessoaId, salinhaId: atual?.salinha_id ?? null, funcao: atual?.funcao ?? it.funcao });
      if (atual) await tx.query(`update salinha_membros set deleted_at = now() where id = any($1::uuid[])`, [r.rows.map((x) => x.id)]);
      if (it.salinhaId) {
        await tx.query(`insert into salinha_membros (id, salinha_id, pessoa_id, funcao) values ($1, $2, $3, $4)`, [crypto.randomUUID(), it.salinhaId, it.pessoaId, it.funcao]);
      }
    }
    return antes;
  });
}

/**
 * Muda o texto que a salinha mostra, esconde, ou volta para a resposta da pessoa.
 * Devolve como estava, no mesmo formato: chamar de novo com o retorno desfaz.
 */
export async function anotarParaSalinha(db: PGlite, pessoaId: string, anotacao: AnotacaoSalinha): Promise<AnotacaoSalinha> {
  return db.transaction(async (tx) => {
    const antes = await tx.query<AnotacaoSalinha>(
      `select salinha_resumo as texto, coalesce(salinha_obs_lida = observacoes, false) as ajustada from pessoas where id = $1`, [pessoaId]);
    await tx.query(`update pessoas set salinha_resumo = $2, salinha_obs_lida = case when $3 then observacoes end where id = $1`,
      [pessoaId, anotacao.texto?.trim() || null, anotacao.ajustada]);
    return antes.rows[0];
  });
}

/** Cria ou muda um grupinho (regra e pessoas). Devolve o id. */
export async function salvarGrupinho(db: PGlite, grupo: SlugGrupo, ano: number, g: Omit<Grupinho, 'id'> & { id?: string }): Promise<string> {
  const pessoas = [...new Set(g.pessoas)];
  if (pessoas.length < 2) throw new ErroAmigavel('Escolha pelo menos 2 pessoas.');
  return db.transaction(async (tx) => {
    const id = g.id ?? crypto.randomUUID();
    if (g.id) await tx.query(`update salinha_grupinhos set regra = $2 where id = $1`, [id, g.regra]);
    else await tx.query(`insert into salinha_grupinhos (id, grupo_id, ano_id, regra) values ($1, $2, $3, $4)`, [id, await idDoGrupo(tx, grupo), await idDoAno(tx, ano), g.regra]);
    await tx.query(`update salinha_grupinho_pessoas set deleted_at = now() where grupinho_id = $1 and deleted_at is null and pessoa_id <> all($2::uuid[])`, [id, pessoas]);
    const ja = await tx.query<{ pessoa_id: string }>(`select pessoa_id from salinha_grupinho_pessoas where grupinho_id = $1 and deleted_at is null`, [id]);
    for (const pessoaId of pessoas) {
      if (!ja.rows.some((x) => x.pessoa_id === pessoaId)) await tx.query(`insert into salinha_grupinho_pessoas (id, grupinho_id, pessoa_id) values ($1, $2, $3)`, [crypto.randomUUID(), id, pessoaId]);
    }
    return id;
  });
}

export async function apagarGrupinho(db: PGlite, id: string): Promise<void> {
  await db.query(`update salinha_grupinhos set deleted_at = now() where id = $1`, [id]);
}

export async function restaurarGrupinho(db: PGlite, id: string): Promise<void> {
  await db.query(`update salinha_grupinhos set deleted_at = null where id = $1`, [id]);
}
