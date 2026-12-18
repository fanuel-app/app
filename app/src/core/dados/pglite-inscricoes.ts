// Inscrições no adaptador local: quem espera, quem não foi aceito e a regra de idade (ADR-0012).
// Quem espera não tem ficha: a ficha e a matrícula nascem quando a inscrição entra na turma.
// Toda mudança devolve como as linhas estavam, para o "Desfazer".
import type { PGlite } from '@electric-sql/pglite';
import {
  aplicarAtualizacao, conferirPar, entradaAtual, entradasAtuais, gravarRespostas, idDoAno, idDoGrupo, inserirFicha, porNaTurma,
  type Banco,
} from './pglite-pessoas';
import { mesclar } from '../../modulos/pessoas/mesclar';
import {
  ErroAmigavel, TURMA_DO_GRUPO,
  type AlvoInscricao, type AnotacaoInscricao, type DecisaoInscricao, type Inscricao, type InscricaoPronta, type InscricoesDoAno, type NaoAceitaPorIdade, type NovaInscricao,
  type PessoaEntrada, type RegraInscricao, type RespostaInscricao, type SlugGrupo, type VoltaInscricoes,
} from './tipos';

/** Condição SQL: a pessoa não foi aceita no grupo e ano. As marcas de chamada dela não contam. */
export const NAO_ACEITA = (pessoa: string, grupo: string, ano: string) =>
  `exists (select 1 from inscricoes ina where ina.pessoa_id = ${pessoa} and ina.grupo_id = ${grupo} and ina.ano_id = ${ano} and ina.evento_id is null and ina.decisao = 'nao_aceita' and ina.deleted_at is null)`;

export async function naoFoiAceita(db: Banco, pessoaId: string, grupoId: string, anoId: string): Promise<boolean> {
  return (await db.query<{ sim: boolean }>(`select ${NAO_ACEITA('$1', '$2', '$3')} as sim`, [pessoaId, grupoId, anoId])).rows[0].sim;
}

// ---------------- Ler ----------------

interface LinhaInscricao {
  id: string; pessoa_id: string | null; impressao: string | null; linha: number | null; dados: PessoaEntrada; atual: PessoaEntrada; respostas: RespostaInscricao[];
  lidos: Inscricao['lidos']; anteriores: PessoaEntrada[]; diferentes_de: string[]; entrou_em: string | null;
  decisao: 'aceita' | 'nao_aceita' | 'juntada' | 'apagada' | null; motivo: Inscricao['motivo']; motivo_texto: string | null; decidida: string | null; estava_na_turma: boolean;
}
const COLUNAS = `id, pessoa_id, impressao, linha, dados, atual, respostas, lidos, anteriores, diferentes_de, entrou_em, decisao, motivo, motivo_texto, to_char(decidida_em, 'YYYY-MM-DD') as decidida, estava_na_turma`;

const paraTela = (x: LinhaInscricao): Inscricao => ({
  id: x.id, pessoaId: x.pessoa_id, naTurma: false, ativa: false, linha: x.linha, impressao: x.impressao, dados: x.atual, lidos: x.lidos, anteriores: x.anteriores,
  diferentesDe: x.diferentes_de, original: x.dados, decisao: x.decisao === 'aceita' || x.decisao === 'nao_aceita' ? x.decisao : null,
  motivo: x.motivo, motivoTexto: x.motivo_texto, decididaEm: x.decidida,
});

type Regra = RegraInscricao & { ano: number };
const regras = (db: Banco, grupo: SlugGrupo, ano: number) => db.query<Regra>(
  `select a.ano, r.idade_minima as "idadeMinima", r.idade_maxima as "idadeMaxima", to_char(r.idade_completa_ate, 'YYYY-MM-DD') as "idadeCompletaAte"
   from regras_inscricao r join grupos g on g.id = r.grupo_id join anos a on a.id = r.ano_id
   where g.slug = $1 and a.ano <= $2 and r.evento_id is null and r.deleted_at is null order by a.ano desc`, [grupo, ano]);

/** Matrículas (ou participantes) do grupo no ano, sem as apagadas. $1 = grupo, $2 = ano, $3 = onde fica a turma. */
const NA_TURMA = `select cm.pessoa_id, cm.status from crisma_matriculas cm join anos a on a.id = cm.ano_id where $3 = 'matricula_crisma' and a.ano = $2 and cm.deleted_at is null
  union all
  select gp.pessoa_id, gp.status from grupo_participantes gp join anos a on a.id = gp.ano_id join grupos g on g.id = gp.grupo_id where $3 = 'participantes' and g.slug = $1 and a.ano = $2 and gp.deleted_at is null`;

export async function inscricoes(db: Banco, grupo: SlugGrupo, ano: number): Promise<InscricoesDoAno> {
  const todas = await db.query<LinhaInscricao>(
    `select ${COLUNAS}
     from inscricoes where grupo_id = (select id from grupos where slug = $1) and ano_id = (select id from anos where ano = $2) and evento_id is null and deleted_at is null
     order by created_at, linha, id`, [grupo, ano]);
  const turma = await db.query<{ pessoa_id: string; status: string }>(
    `select t.pessoa_id, t.status from (${NA_TURMA}) t join pessoas p on p.id = t.pessoa_id where p.deleted_at is null order by p.nome_busca`, [grupo, ano, TURMA_DO_GRUPO[grupo]]);
  const fichas = await entradasAtuais(db, turma.rows.map((t) => t.pessoa_id));
  const daPessoa = new Map<string, LinhaInscricao>();
  for (const x of todas.rows) if (x.pessoa_id && x.entrou_em && (x.decisao === null || x.decisao === 'aceita')) daPessoa.set(x.pessoa_id, x);
  const naTurma = turma.rows.map((t): Inscricao => {
    const x = daPessoa.get(t.pessoa_id);
    const dados = fichas.get(t.pessoa_id)!;
    const base: Inscricao = x ? { ...paraTela(x), dados } : {
      id: null, pessoaId: t.pessoa_id, naTurma: true, ativa: true, linha: null, impressao: null, dados, lidos: [], anteriores: [], diferentesDe: [], original: null,
      decisao: null, motivo: null, motivoTexto: null, decididaEm: null,
    };
    return { ...base, naTurma: true, ativa: t.status === 'ativo' };
  });
  const fora = todas.rows.filter((x) => x.decisao === 'nao_aceita' || (x.decisao === null && !x.entrou_em)).map(paraTela);
  const r = (await regras(db, grupo, ano)).rows;
  const semAno = ({ ano: _ano, ...x }: Regra): RegraInscricao => { void _ano; return x; };
  const doAno = r.find((x) => x.ano === ano);
  const antes = r.find((x) => x.ano < ano && x.idadeCompletaAte);
  return {
    regra: doAno ? semAno(doAno) : null, regraAnterior: antes ? { ano: antes.ano, regra: semAno(antes) } : null,
    inscricoes: [...fora, ...naTurma], impressoes: todas.rows.flatMap((x) => (x.impressao ? [x.impressao] : [])),
  };
}

// ---------------- Guardar o que veio da planilha ----------------

/** Guarda uma inscrição com problema, sem ficha e fora da turma. Usada pela importação, na mesma transação. */
export async function guardarEsperando(db: Banco, grupoId: string, anoId: string, planilhaId: string | null, n: NovaInscricao): Promise<string> {
  let diferentes = n.diferentesDe;
  if (n.substitui) {
    const r = await db.query<{ diferentes_de: string[] }>(`update inscricoes set decisao = 'juntada', decidida_em = now() where id = $1 returning diferentes_de`, [n.substitui]);
    diferentes = [...diferentes, ...(r.rows[0]?.diferentes_de ?? [])];
  }
  const id = crypto.randomUUID();
  await db.query(
    `insert into inscricoes (id, grupo_id, ano_id, planilha_id, impressao, linha, pessoa_id, dados, atual, respostas, lidos, anteriores, diferentes_de)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $8, $9, $10, $11, $12)`,
    [id, grupoId, anoId, planilhaId, n.impressao, n.linha, n.pessoaId ?? null, JSON.stringify(n.dados), JSON.stringify(n.respostas), JSON.stringify(n.lidos), JSON.stringify(n.anteriores), JSON.stringify(diferentes)]);
  return id;
}

/** Depois de reler a planilha: anota o que achou de quem já está na turma e marca respostas que não precisam de mais nada. Ninguém sai da turma. */
export async function anotarInscricoes(db: PGlite, planilhaId: string, pessoas: AnotacaoInscricao[], tratadas: string[]): Promise<void> {
  await db.transaction(async (tx) => {
    const c = (await tx.query<{ grupo_id: string; ano_id: string }>(`select grupo_id, ano_id from planilhas_conectadas where id = $1`, [planilhaId])).rows[0];
    if (!c) return;
    for (const p of pessoas) {
      const ja = await tx.query(`select 1 from inscricoes where pessoa_id = $1 and grupo_id = $2 and ano_id = $3 and evento_id is null and deleted_at is null and decisao is distinct from 'juntada'`, [p.pessoaId, c.grupo_id, c.ano_id]);
      if (ja.rows.length) continue;
      const atual = JSON.stringify(await entradaAtual(tx, p.pessoaId));
      await tx.query(
        `insert into inscricoes (id, grupo_id, ano_id, pessoa_id, planilha_id, impressao, linha, dados, atual, lidos, anteriores, entrou_em) values ($1, $2, $3, $4, $5, $6, $7, $8, $8, $9, $10, now())`,
        [crypto.randomUUID(), c.grupo_id, c.ano_id, p.pessoaId, planilhaId, p.impressao, p.linha, atual, JSON.stringify(p.lidos), JSON.stringify(p.anteriores)]);
    }
    for (const h of tratadas) await tx.query(`insert into planilha_respostas (id, planilha_id, impressao) values ($1, $2, $3) on conflict do nothing`, [crypto.randomUUID(), planilhaId, h]);
    await tx.query(`update planilhas_conectadas set inscricoes_conferidas_em = coalesce(inscricoes_conferidas_em, now()) where id = $1`, [planilhaId]);
  });
}

// ---------------- Desfazer ----------------

/** Tabelas que uma decisão pode mudar e como achar as linhas da pessoa ($1 = pessoas). */
const DA_PESSOA: Record<string, string> = {
  pessoas: 'id = any($1::uuid[])', pessoas_documentos: 'pessoa_id = any($1::uuid[])', responsaveis: 'pessoa_id = any($1::uuid[])', consentimentos: 'pessoa_id = any($1::uuid[])',
  crisma_matriculas: 'pessoa_id = any($1::uuid[])', grupo_participantes: 'pessoa_id = any($1::uuid[])', inscricao_respostas: 'pessoa_id = any($1::uuid[])',
  pares_conferidos: '(pessoa_a = any($1::uuid[]) or pessoa_b = any($1::uuid[]))',
};

async function fotografar(db: Banco, pessoas: string[], ids: string[], grupoId: string, anoId: string): Promise<VoltaInscricoes['tabelas']> {
  const t: VoltaInscricoes['tabelas'] = {};
  const ler = async (tabela: string, onde: string, params: unknown[]) => {
    t[tabela] = (await db.query<{ linhas: Record<string, unknown>[] }>(`select coalesce(json_agg(x), '[]'::json) as linhas from ${tabela} x where ${onde}`, params)).rows[0].linhas;
  };
  for (const [tabela, onde] of Object.entries(DA_PESSOA)) await ler(tabela, onde, [pessoas]);
  await ler('inscricoes', '(pessoa_id = any($1::uuid[]) or id = any($2::uuid[])) and grupo_id = $3 and ano_id = $4', [pessoas, ids, grupoId, anoId]);
  await ler('regras_inscricao', 'grupo_id = $1 and ano_id = $2', [grupoId, anoId]);
  return t;
}

/** Faz a mudança numa transação e devolve como tudo estava. `acao` devolve as fichas novas que criou. */
async function comVolta(db: PGlite, grupo: SlugGrupo, ano: number, pessoas: string[], ids: string[], acao: (tx: Banco, grupoId: string, anoId: string) => Promise<string[]>): Promise<VoltaInscricoes> {
  return db.transaction(async (tx) => {
    const grupoId = await idDoGrupo(tx, grupo);
    const anoId = await idDoAno(tx, ano);
    const ligadas = await tx.query<{ pessoa_id: string }>(`select distinct pessoa_id from inscricoes where id = any($1::uuid[]) and pessoa_id is not null`, [ids]);
    const todas = [...new Set([...pessoas, ...ligadas.rows.map((x) => x.pessoa_id)])];
    const tabelas = await fotografar(tx, todas, ids, grupoId, anoId);
    const novas = await acao(tx, grupoId, anoId);
    return { pessoas: [...todas, ...novas], inscricoes: ids, grupo, ano, tabelas };
  });
}

export async function desfazerInscricoes(db: PGlite, v: VoltaInscricoes): Promise<void> {
  await db.transaction(async (tx) => {
    const grupoId = await idDoGrupo(tx, v.grupo);
    const anoId = await idDoAno(tx, v.ano);
    const agora = await fotografar(tx, v.pessoas, v.inscricoes, grupoId, anoId);
    for (const [tabela, antes] of Object.entries(v.tabelas)) {
      // Primeiro apaga tudo o que está valendo, para o que volta não esbarrar em valor único (ex.: o CPF).
      const valendo = agora[tabela].filter((x) => !x.deleted_at).map((x) => x.id);
      await tx.query(`update ${tabela} set deleted_at = now() where id = any($1::uuid[])`, [valendo]);
      if (!antes.length) continue;
      const colunas = Object.keys(antes[0]);
      await tx.query(
        `insert into ${tabela} (${colunas.join(', ')}) select ${colunas.join(', ')} from json_populate_recordset(null::${tabela}, $1)
         on conflict (id) do update set ${colunas.filter((c) => c !== 'id').map((c) => `${c} = excluded.${c}`).join(', ')}`, [JSON.stringify(antes)]);
    }
  });
}

// ---------------- Regra de idade ----------------

export function salvarRegra(db: PGlite, grupo: SlugGrupo, ano: number, r: RegraInscricao): Promise<VoltaInscricoes> {
  return comVolta(db, grupo, ano, [], [], async (tx, grupoId, anoId) => {
    await tx.query(
      `insert into regras_inscricao (id, grupo_id, ano_id, idade_minima, idade_maxima, idade_completa_ate) values ($1, $2, $3, $4, $5, $6::date)
       on conflict (grupo_id, ano_id, coalesce(evento_id, '00000000-0000-0000-0000-000000000000'::uuid))
       do update set idade_minima = excluded.idade_minima, idade_maxima = excluded.idade_maxima, idade_completa_ate = excluded.idade_completa_ate, deleted_at = null`,
      [crypto.randomUUID(), grupoId, anoId, r.idadeMinima, r.idadeMaxima, r.idadeCompletaAte]);
    return [];
  });
}

// ---------------- Decidir ----------------

const tabelaDaTurma = (grupo: SlugGrupo) => (TURMA_DO_GRUPO[grupo] === 'matricula_crisma' ? 'crisma_matriculas' : 'grupo_participantes');
const doGrupoNoAno = (grupo: SlugGrupo) => `pessoa_id = $1 and ano_id = $2${TURMA_DO_GRUPO[grupo] === 'matricula_crisma' ? ' and $3::uuid is not null' : ' and grupo_id = $3'}`;

async function estaNaTurma(db: Banco, pessoaId: string, grupo: SlugGrupo, grupoId: string, anoId: string): Promise<boolean> {
  return (await db.query(`select 1 from ${tabelaDaTurma(grupo)} where ${doGrupoNoAno(grupo)} and deleted_at is null`, [pessoaId, anoId, grupoId])).rows.length > 0;
}
const mudarTurma = (db: Banco, pessoaId: string, grupo: SlugGrupo, grupoId: string, anoId: string, dentro: boolean) =>
  db.query(`update ${tabelaDaTurma(grupo)} set deleted_at = ${dentro ? 'null' : 'now()'} where ${doGrupoNoAno(grupo)}`, [pessoaId, anoId, grupoId]);

async function lerLinha(db: Banco, id: string): Promise<LinhaInscricao> {
  const r = await db.query<LinhaInscricao>(`select ${COLUNAS} from inscricoes where id = $1 and deleted_at is null`, [id]);
  if (!r.rows[0]) throw new ErroAmigavel('Esta inscrição mudou. Abra a tela de novo.');
  return r.rows[0];
}

/** A linha da inscrição; quem está na turma sem nenhuma ganha uma, para guardar a decisão. */
async function linhaDe(db: Banco, alvo: AlvoInscricao, grupoId: string, anoId: string): Promise<LinhaInscricao> {
  if (alvo.id) return lerLinha(db, alvo.id);
  const id = crypto.randomUUID();
  await db.query(`insert into inscricoes (id, grupo_id, ano_id, pessoa_id, dados, atual, entrou_em) values ($1, $2, $3, $4, $5, $5, now())`,
    [id, grupoId, anoId, alvo.pessoaId, JSON.stringify(await entradaAtual(db, alvo.pessoaId!))]);
  return lerLinha(db, id);
}

/** Grava os dados na ficha. CPF que já é de outra ficha (ex.: irmãos com o CPF da mãe) fica de fora. */
async function gravarNaFicha(db: Banco, pessoaId: string, dados: PessoaEntrada) {
  const ficha = await entradaAtual(db, pessoaId);
  const final = { ...ficha, ...dados };
  await aplicarAtualizacao(db, pessoaId, { ...final, cpf: await cpfLivre(db, final.cpf, pessoaId) }, 'importacao', JSON.stringify(final.responsaveis) !== JSON.stringify(ficha.responsaveis));
}
async function cpfLivre(db: Banco, cpf: string | null | undefined, pessoaId: string | null): Promise<string | null> {
  if (!cpf) return null;
  const r = await db.query(`select 1 from pessoas_documentos where cpf = $1 and deleted_at is null and pessoa_id is distinct from $2::uuid`, [cpf, pessoaId]);
  return r.rows.length ? null : cpf;
}

/** Cria (ou completa) a ficha e põe a pessoa na turma. Devolve a ficha nova, se criou. */
async function entrar(db: Banco, x: LinhaInscricao, fichaId: string | null, grupo: SlugGrupo, ano: number, grupoId: string, anoId: string): Promise<string[]> {
  const existente = x.pessoa_id ?? fichaId;
  let pessoaId: string;
  if (existente) {
    pessoaId = existente;
    const ficha = await entradaAtual(db, pessoaId);
    // Ficha escolhida por alguém: valem os dados conferidos. Achada pelo app (sem diferenças): só completa o que falta.
    await gravarNaFicha(db, pessoaId, x.pessoa_id ? mesclar(ficha, x.atual) : mesclar(x.atual, ficha));
    await db.query(`update pessoas set deleted_at = null where id = $1`, [pessoaId]);
  } else {
    pessoaId = (await inserirFicha(db, { ...x.atual, cpf: await cpfLivre(db, x.atual.cpf, null) }, 'importacao')).id;
    for (const outro of x.diferentes_de) {
      const ficha = (await db.query<{ id: string }>(`select id from pessoas where id = $1 union select pessoa_id from inscricoes where id = $1 and pessoa_id is not null`, [outro])).rows[0]?.id;
      if (ficha && ficha !== pessoaId) await conferirPar(db, pessoaId, ficha, 'pessoas_diferentes');
    }
  }
  // Uma inscrição anterior da mesma pessoa que não foi aceita deixa de valer.
  await db.query(`update inscricoes set decisao = 'juntada', motivo = null where pessoa_id = $1 and grupo_id = $2 and ano_id = $3 and decisao = 'nao_aceita' and id <> $4`, [pessoaId, grupoId, anoId, x.id]);
  const jaEstava = await estaNaTurma(db, pessoaId, grupo, grupoId, anoId);
  if (!jaEstava) await porNaTurma(db, pessoaId, grupo, ano);
  await gravarRespostas(db, pessoaId, grupoId, anoId, null, x.respostas, [], []);
  await db.query(`update inscricoes set pessoa_id = $2, entrou_em = now(), decisao = case when $3 then 'juntada' else decisao end where id = $1`, [x.id, pessoaId, jaEstava]);
  return existente ? [] : [pessoaId];
}

/** Põe na turma quem não tem mais nenhum problema. */
export function entrarNaTurma(db: PGlite, grupo: SlugGrupo, ano: number, prontas: InscricaoPronta[]): Promise<VoltaInscricoes> {
  return comVolta(db, grupo, ano, prontas.flatMap((p) => (p.fichaId ? [p.fichaId] : [])), prontas.map((p) => p.id), async (tx, grupoId, anoId) => {
    const novas: string[] = [];
    for (const p of prontas) novas.push(...await entrar(tx, await lerLinha(tx, p.id), p.fichaId, grupo, ano, grupoId, anoId));
    return novas;
  });
}

/** Vínculos da pessoa no Fanuel além da turma deste grupo e ano. */
async function temOutraHistoria(db: Banco, pessoaId: string, grupo: SlugGrupo, grupoId: string, anoId: string): Promise<boolean> {
  const r = await db.query(
    `select 1 from equipe_membros where pessoa_id = $1 and deleted_at is null
     union all select 1 from crisma_matriculas where pessoa_id = $1 and deleted_at is null and not ($4 and ano_id = $3)
     union all select 1 from grupo_participantes where pessoa_id = $1 and deleted_at is null and not (grupo_id = $2 and ano_id = $3)
     union all select 1 from participacoes x join eventos e on e.id = x.evento_id where x.pessoa_id = $1 and x.deleted_at is null and not (e.grupo_id = $2 and e.ano_id = $3)
     union all select 1 from presencas x join eventos e on e.id = x.evento_id where x.pessoa_id = $1 and x.deleted_at is null and not (e.grupo_id = $2 and e.ano_id = $3)
     union all select 1 from inscricoes where pessoa_id = $1 and deleted_at is null and not (grupo_id = $2 and ano_id = $3)
     limit 1`, [pessoaId, grupoId, anoId, TURMA_DO_GRUPO[grupo] === 'matricula_crisma']);
  return r.rows.length > 0;
}
/** Já tem presença ou retiro no ano: a ficha não pode sumir numa junção. */
async function temChamadaNoAno(db: Banco, pessoaId: string, grupoId: string, anoId: string): Promise<boolean> {
  const r = await db.query(
    `select 1 from presencas x join eventos e on e.id = x.evento_id where x.pessoa_id = $1 and e.grupo_id = $2 and e.ano_id = $3 and x.deleted_at is null
     union all select 1 from participacoes x join eventos e on e.id = x.evento_id where x.pessoa_id = $1 and e.grupo_id = $2 and e.ano_id = $3 and x.deleted_at is null limit 1`, [pessoaId, grupoId, anoId]);
  return r.rows.length > 0;
}

/** Duas fichas da mesma pessoa: fica a que tem história (ou a mais antiga) com os dados escolhidos, e a outra é apagada. */
async function juntarFichas(db: Banco, a: string, b: string, dados: PessoaEntrada, grupo: SlugGrupo, ano: number, grupoId: string, anoId: string) {
  const historia = async (p: string) => (await temOutraHistoria(db, p, grupo, grupoId, anoId)) || (await temChamadaNoAno(db, p, grupoId, anoId));
  const [deA, deB] = [await historia(a), await historia(b)];
  if (deA && deB) throw new ErroAmigavel('As duas fichas já têm história no Fanuel (equipe, retiro ou presença), e o app não junta sozinho. Abra as duas e apague a que estiver sobrando.');
  const maisAntiga = (await db.query<{ id: string }>(`select id from pessoas where id = any($1::uuid[]) order by created_at, id limit 1`, [[a, b]])).rows[0].id;
  const fica = deA ? a : deB ? b : maisAntiga;
  const sobra = fica === a ? b : a;
  const linha = await linhaDaPessoa(db, sobra, grupoId, anoId);
  await db.query(`update pessoas_documentos set deleted_at = now() where pessoa_id = $1`, [sobra]);
  await gravarNaFicha(db, fica, dados);
  await porNaTurma(db, fica, grupo, ano);
  await mudarTurma(db, sobra, grupo, grupoId, anoId, false);
  await db.query(`update pessoas set deleted_at = now() where id = $1`, [sobra]);
  await db.query(`update inscricoes set decisao = 'juntada', decidida_em = now(), pessoa_id = $2 where id = $1`, [linha.id, fica]);
}
async function linhaDaPessoa(db: Banco, pessoaId: string, grupoId: string, anoId: string): Promise<LinhaInscricao> {
  const r = await db.query<{ id: string }>(`select id from inscricoes where pessoa_id = $1 and grupo_id = $2 and ano_id = $3 and evento_id is null and deleted_at is null and decisao is distinct from 'juntada' limit 1`, [pessoaId, grupoId, anoId]);
  return linhaDe(db, { id: r.rows[0]?.id ?? null, pessoaId }, grupoId, anoId);
}

export function decidirInscricao(db: PGlite, grupo: SlugGrupo, ano: number, alvo: AlvoInscricao, d: DecisaoInscricao): Promise<VoltaInscricoes> {
  const com = 'com' in d ? d.com : null;
  const pessoas = [alvo.pessoaId, com?.pessoaId].filter((x) => x != null);
  const ids = [alvo.id, com?.id].filter((x) => x != null);
  return comVolta(db, grupo, ano, pessoas, ids, async (tx, grupoId, anoId) => {
    const x = await linhaDe(tx, alvo, grupoId, anoId);
    const naTurma = !!x.pessoa_id && !!x.entrou_em && await estaNaTurma(tx, x.pessoa_id, grupo, grupoId, anoId);
    const gravar = async (dados: PessoaEntrada) => {
      if (naTurma) await gravarNaFicha(tx, x.pessoa_id!, dados);
      await tx.query(`update inscricoes set atual = $2, anteriores = '[]' where id = $1`, [x.id, JSON.stringify({ ...x.atual, ...dados })]);
    };
    switch (d.tipo) {
      case 'aceitar': {
        // `pessoaId` do alvo: a ficha que o app achou para quem ainda espera.
        const novas = naTurma ? [] : await entrar(tx, x, alvo.pessoaId, grupo, ano, grupoId, anoId);
        await tx.query(`update inscricoes set decisao = 'aceita', decidida_em = now() where id = $1 and decisao is distinct from 'juntada'`, [x.id]);
        return novas;
      }
      case 'nao_aceitar': {
        if (naTurma) await mudarTurma(tx, x.pessoa_id!, grupo, grupoId, anoId, false);
        const atual = naTurma ? await entradaAtual(tx, x.pessoa_id!) : x.atual;
        await tx.query(`update inscricoes set decisao = 'nao_aceita', motivo = $2, motivo_texto = $3, decidida_em = now(), estava_na_turma = $4, atual = $5 where id = $1`,
          [x.id, d.motivo, d.texto?.trim() || null, naTurma, JSON.stringify(atual)]);
        return [];
      }
      case 'voltar':
        await tx.query(`update inscricoes set decisao = null, motivo = null, motivo_texto = null, decidida_em = null, estava_na_turma = false, convite_enviado_em = null, convite_ano = null where id = $1`, [x.id]);
        if (x.estava_na_turma && x.pessoa_id) {
          await mudarTurma(tx, x.pessoa_id, grupo, grupoId, anoId, true);
          await tx.query(`update pessoas set deleted_at = null where id = $1`, [x.pessoa_id]);
        }
        return [];
      case 'corrigir':
        await gravar(d.dados);
        return [];
      case 'outra_pessoa':
        if (naTurma && d.com.pessoaId) await conferirPar(tx, x.pessoa_id!, d.com.pessoaId, 'pessoas_diferentes');
        else await tx.query(`update inscricoes set diferentes_de = diferentes_de || $2::jsonb where id = $1`, [x.id, JSON.stringify([d.com.id, d.com.pessoaId].filter(Boolean))]);
        return [];
      case 'mesma_pessoa': {
        if (naTurma) {
          await juntarFichas(tx, x.pessoa_id!, d.com.pessoaId!, d.dados, grupo, ano, grupoId, anoId);
          return [];
        }
        const ficha = d.com.pessoaId;
        if (ficha && await estaNaTurma(tx, ficha, grupo, grupoId, anoId)) {
          await gravarNaFicha(tx, ficha, d.dados);
          await gravarRespostas(tx, ficha, grupoId, anoId, null, x.respostas, [], []);
          await tx.query(`update inscricoes set decisao = 'juntada', decidida_em = now(), pessoa_id = $2 where id = $1`, [x.id, ficha]);
          return [];
        }
        await gravar(d.dados);
        if (ficha) await tx.query(`update inscricoes set pessoa_id = $2 where id = $1`, [x.id, ficha]);
        else await tx.query(`update inscricoes set decisao = 'juntada', decidida_em = now() where id = $1`, [d.com.id]);
        return [];
      }
    }
  });
}

// ---------------- Apagar de vez ----------------

/**
 * Apaga de verdade os dados de quem não foi aceito (LGPD, ADR-0012). Fica só a impressão digital da resposta, para ela não voltar da planilha.
 * Quem tem outra história no Fanuel continua com a ficha. Devolve se a ficha ficou.
 */
export async function apagarInscricaoDeVez(db: PGlite, id: string): Promise<boolean> {
  return db.transaction(async (tx) => {
    const r = await tx.query<{ pessoa_id: string | null; grupo_id: string; ano_id: string; slug: SlugGrupo }>(
      `select i.pessoa_id, i.grupo_id, i.ano_id, g.slug from inscricoes i join grupos g on g.id = i.grupo_id where i.id = $1 and i.decisao = 'nao_aceita'`, [id]);
    const x = r.rows[0];
    if (!x) throw new ErroAmigavel('Só dá para apagar de vez uma inscrição não aceita.');
    const limpar = (onde: string, params: unknown[]) => tx.query(
      `update inscricoes set pessoa_id = null, dados = '{}', atual = '{}', respostas = '[]', lidos = '[]', anteriores = '[]', diferentes_de = '[]', motivo = null, motivo_texto = null,
         decisao = 'apagada', decidida_em = now(), convite_enviado_em = null, convite_ano = null where ${onde}`, params);
    if (!x.pessoa_id) { await limpar('id = $1', [id]); return false; }
    const ficou = await temOutraHistoria(tx, x.pessoa_id, x.slug, x.grupo_id, x.ano_id);
    await limpar('pessoa_id = $1 and grupo_id = $2 and ano_id = $3', [x.pessoa_id, x.grupo_id, x.ano_id]);
    if (ficou) {
      await tx.query(`delete from inscricao_respostas where pessoa_id = $1 and grupo_id = $2 and ano_id = $3 and evento_id is null`, [x.pessoa_id, x.grupo_id, x.ano_id]);
      return true;
    }
    // Tudo o que aponta para a ficha, inclusive tabelas criadas depois desta função.
    const ligadas = await tx.query<{ tabela: string; coluna: string }>(
      `select c.conrelid::regclass::text as tabela, a.attname as coluna from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
       where c.contype = 'f' and c.confrelid = 'pessoas'::regclass`);
    for (const { tabela, coluna } of ligadas.rows) {
      if (tabela === 'importacao_itens') await tx.query(`update importacao_itens set pessoa_id = null, antes = null, criados = '[]' where pessoa_id = $1`, [x.pessoa_id]);
      else await tx.query(`delete from ${tabela} where ${coluna} = $1`, [x.pessoa_id]);
    }
    await tx.query(`delete from pessoas where id = $1`, [x.pessoa_id]);
    return false;
  });
}

// ---------------- Convidar no ano seguinte ----------------

/** Quem não foi aceito no ano anterior a `ano` por ser novo demais. Quem já cabe na regra nova é conta de `quemConvidar`. */
export async function naoAceitasPorIdade(db: Banco, grupo: SlugGrupo, ano: number): Promise<NaoAceitaPorIdade[]> {
  const r = await db.query<NaoAceitaPorIdade>(
    `select i.id, i.atual as dados, case when i.convite_ano = $2 then to_char(i.convite_enviado_em, 'YYYY-MM-DD') end as "conviteEnviadoEm"
     from inscricoes i join grupos g on g.id = i.grupo_id join anos a on a.id = i.ano_id
     where g.slug = $1 and a.ano = $2 - 1 and i.evento_id is null and i.decisao = 'nao_aceita' and i.motivo = 'novo_demais' and i.deleted_at is null
     order by i.atual->>'nome'`, [grupo, ano]);
  return r.rows;
}

/** `dia: null` desmarca. */
export async function marcarConvite(db: Banco, id: string, ano: number, dia: string | null): Promise<void> {
  await db.query(`update inscricoes set convite_enviado_em = $2::date, convite_ano = $3 where id = $1`, [id, dia, dia ? ano : null]);
}
