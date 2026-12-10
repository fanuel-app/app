// Equipe do ano e ministérios de cada grupo, no adaptador local (usada pela aba Equipe).
// Nada é apagado de verdade: encerrar ministério e tirar da equipe preenchem deleted_at, e toda mudança devolve como estava (Desfazer).
import type { PGlite } from '@electric-sql/pglite';
import { normalizar } from '../importacao/texto';
import { idDoAno, idDoGrupo, type Banco } from './pglite-pessoas';
import {
  ErroAmigavel, MINISTERIOS_FIXOS, type CandidatoEquipe, type EquipeDoGrupo, type LinhaEquipe, type MembroEquipe, type MinisterioEquipe,
  type NovoMembro, type PapelEquipe, type PessoaMontagem, type PessoaParaEquipe, type Recomendacao, type ResumoEquipe, type SlugGrupo,
} from './tipos';

const PAPEIS_DO_GRUPO: PapelEquipe[] = ['coord_geral', 'coord_ministerio', 'servo'];

export async function equipeDoGrupo(db: Banco, grupo: SlugGrupo, ano: number): Promise<EquipeDoGrupo> {
  const grupoId = await idDoGrupo(db, grupo);
  const m = await db.query<{ id: string; nome: string; tipo: string; encerrado: boolean }>(
    `select id, nome, tipo, deleted_at is not null as encerrado from ministerios where grupo_id = $1 order by ordem, nome`, [grupoId]);
  const membros = await db.query<MembroEquipe>(
    `select em.id, p.id as "pessoaId", p.nome, extract(year from age(p.data_nascimento))::int as idade, em.papel, em.ministerio_id as "ministerioId"
     from equipe_membros em join pessoas p on p.id = em.pessoa_id and p.deleted_at is null
     where em.grupo_id = $1 and em.ano_id = (select id from anos where ano = $2) and em.deleted_at is null and em.papel = any($3::text[])
     order by p.nome_busca`, [grupoId, ano, PAPEIS_DO_GRUPO]);
  // Todos, inclusive os encerrados: a tela decide o que mostrar (encerrado só aparece onde ainda tem gente, e na lista para reabrir).
  const ministerios: MinisterioEquipe[] = m.rows.map((x) => ({ ...x, fixo: MINISTERIOS_FIXOS.includes(x.tipo) }));
  return { ministerios, membros: membros.rows };
}

const limpar = (nome: string) => nome.trim().replace(/\s+/g, ' ');

async function conferirNome(db: Banco, grupoId: string, nome: string, exceto?: string) {
  if (!nome) throw new ErroAmigavel('Escreva o nome do ministério.');
  const r = await db.query<{ nome: string }>(`select nome from ministerios where grupo_id = $1 and deleted_at is null and ($2::uuid is null or id <> $2)`, [grupoId, exceto ?? null]);
  if (r.rows.some((x) => normalizar(x.nome) === normalizar(nome))) throw new ErroAmigavel('Já existe um ministério com esse nome.');
}

export async function criarMinisterio(db: PGlite, grupo: SlugGrupo, nomeDigitado: string): Promise<string> {
  const nome = limpar(nomeDigitado);
  const grupoId = await idDoGrupo(db, grupo);
  await conferirNome(db, grupoId, nome);
  const id = crypto.randomUUID();
  await db.query(
    `insert into ministerios (id, grupo_id, nome, tipo, ordem) values ($1, $2, $3, 'outro', (select coalesce(max(ordem), 0) + 1 from ministerios where grupo_id = $2))`, [id, grupoId, nome]);
  return id;
}

export async function renomearMinisterio(db: PGlite, id: string, nomeDigitado: string): Promise<void> {
  const nome = limpar(nomeDigitado);
  const r = await db.query<{ grupo_id: string }>(`select grupo_id from ministerios where id = $1`, [id]);
  if (!r.rows[0]) throw new ErroAmigavel('Não achei este ministério.');
  await conferirNome(db, r.rows[0].grupo_id, nome, id);
  await db.query(`update ministerios set nome = $2 where id = $1`, [id, nome]);
}

/** Encerra o ministério (some das listas; o histórico de quem serviu fica). Só se não tiver ninguém neste ano. */
export async function encerrarMinisterio(db: PGlite, id: string, ano: number): Promise<void> {
  const r = await db.query<{ tipo: string; n: number }>(
    `select m.tipo, (select count(*) from equipe_membros em where em.ministerio_id = m.id and em.deleted_at is null and em.ano_id = (select id from anos where ano = $2))::int as n
     from ministerios m where m.id = $1`, [id, ano]);
  const m = r.rows[0];
  if (!m) throw new ErroAmigavel('Não achei este ministério.');
  if (MINISTERIOS_FIXOS.includes(m.tipo)) throw new ErroAmigavel('Este ministério não pode ser encerrado, porque outras telas do app dependem dele. Você pode mudar o nome.');
  if (m.n > 0) throw new ErroAmigavel(`Ainda há ${m.n} ${m.n === 1 ? 'pessoa' : 'pessoas'} neste ministério em ${ano}. Mude ${m.n === 1 ? 'a pessoa' : 'as pessoas'} de ministério antes de encerrar.`);
  await db.query(`update ministerios set deleted_at = now() where id = $1`, [id]);
}

export async function reabrirMinisterio(db: PGlite, id: string): Promise<void> {
  await db.query(`update ministerios set deleted_at = null where id = $1`, [id]);
}

interface Linha { id: string; pessoa_id: string; ministerio_id: string | null; papel: PapelEquipe }
const aLinha = (l: Linha, apagada = false): LinhaEquipe => ({ id: l.id, ministerioId: l.ministerio_id, papel: l.papel, apagada });

async function linhasAtivas(db: Banco, grupoId: string, anoId: string, pessoas?: string[], ids?: string[]): Promise<Linha[]> {
  const r = await db.query<Linha>(
    `select id, pessoa_id, ministerio_id, papel from equipe_membros
     where grupo_id = $1 and ano_id = $2 and deleted_at is null and papel = any($3::text[])
       and ($4::uuid[] is null or pessoa_id = any($4::uuid[])) and ($5::uuid[] is null or id = any($5::uuid[]))`,
    [grupoId, anoId, PAPEIS_DO_GRUPO, pessoas ?? null, ids ?? null]);
  return r.rows;
}

/** Põe pessoas na equipe. Quem já está (no mesmo ministério) é ignorado; quem estava "sem ministério" ganha o ministério. */
export async function adicionarNaEquipe(db: PGlite, grupo: SlugGrupo, ano: number, itens: NovoMembro[]): Promise<LinhaEquipe[]> {
  return db.transaction(async (tx) => {
    const grupoId = await idDoGrupo(tx, grupo);
    const anoId = await idDoAno(tx, ano);
    await tx.query(`update anos set equipe_aberta = true where id = $1`, [anoId]);
    const antes: LinhaEquipe[] = [];
    for (const it of itens) {
      if (!PAPEIS_DO_GRUPO.includes(it.papel)) throw new ErroAmigavel('Papel inválido.');
      const dela = await linhasAtivas(tx, grupoId, anoId, [it.pessoaId]);
      if (dela.some((l) => l.ministerio_id === it.ministerioId)) continue;
      const semMinisterio = it.ministerioId ? dela.find((l) => l.ministerio_id === null) : undefined;
      if (semMinisterio) {
        antes.push(aLinha(semMinisterio));
        await tx.query(`update equipe_membros set ministerio_id = $2, papel = $3 where id = $1`, [semMinisterio.id, it.ministerioId, it.papel]);
        continue;
      }
      if (!it.ministerioId && dela.length) continue; // já serve em algum ministério
      const id = crypto.randomUUID();
      await tx.query(`insert into equipe_membros (id, pessoa_id, grupo_id, ano_id, ministerio_id, papel) values ($1, $2, $3, $4, $5, $6)`, [id, it.pessoaId, grupoId, anoId, it.ministerioId, it.papel]);
      antes.push({ id, ministerioId: null, papel: it.papel, apagada: true });
    }
    return antes;
  });
}

/** Muda as linhas de ministério. Se a pessoa já está no destino (ou vai para "sem ministério" e serve em outro), a linha some. */
export async function moverMembros(db: PGlite, grupo: SlugGrupo, ano: number, ids: string[], ministerioId: string | null): Promise<LinhaEquipe[]> {
  return db.transaction(async (tx) => {
    const grupoId = await idDoGrupo(tx, grupo);
    const anoId = await idDoAno(tx, ano);
    const alvo = await linhasAtivas(tx, grupoId, anoId, undefined, ids);
    const antes: LinhaEquipe[] = [];
    for (const l of alvo) {
      const dela = (await linhasAtivas(tx, grupoId, anoId, [l.pessoa_id])).filter((x) => x.id !== l.id);
      antes.push(aLinha(l));
      const repetida = dela.some((x) => x.ministerio_id === ministerioId) || (ministerioId === null && dela.length > 0);
      if (repetida) await tx.query(`update equipe_membros set deleted_at = now() where id = $1`, [l.id]);
      else await tx.query(`update equipe_membros set ministerio_id = $2 where id = $1`, [l.id, ministerioId]);
    }
    return antes;
  });
}

export async function definirPapel(db: PGlite, grupo: SlugGrupo, ano: number, ids: string[], papel: PapelEquipe): Promise<LinhaEquipe[]> {
  if (!PAPEIS_DO_GRUPO.includes(papel)) throw new ErroAmigavel('Papel inválido.');
  const grupoId = await idDoGrupo(db, grupo);
  const anoId = await idDoAno(db, ano);
  const alvo = await linhasAtivas(db, grupoId, anoId, undefined, ids);
  await db.query(`update equipe_membros set papel = $2 where id = any($1::uuid[])`, [alvo.map((l) => l.id), papel]);
  return alvo.map((l) => aLinha(l));
}

/** Tira a pessoa da equipe do ano (todas as linhas dela). A ficha, a avaliação e os anos passados ficam. */
export async function tirarDaEquipe(db: PGlite, grupo: SlugGrupo, ano: number, pessoaIds: string[]): Promise<LinhaEquipe[]> {
  const grupoId = await idDoGrupo(db, grupo);
  const anoId = await idDoAno(db, ano);
  const alvo = await linhasAtivas(db, grupoId, anoId, pessoaIds);
  await db.query(`update equipe_membros set deleted_at = now() where id = any($1::uuid[])`, [alvo.map((l) => l.id)]);
  return alvo.map((l) => aLinha(l));
}

/** Devolve as linhas ao estado guardado (usado pelo "Desfazer" de qualquer mudança acima). */
export async function restaurarEquipe(db: PGlite, linhas: LinhaEquipe[]): Promise<void> {
  await db.transaction(async (tx) => {
    for (const l of linhas) {
      await tx.query(
        `update equipe_membros set ministerio_id = $2, papel = $3, deleted_at = case when $4 then coalesce(deleted_at, now()) else null end where id = $1`,
        [l.id, l.ministerioId, l.papel, l.apagada]);
    }
  });
}

/** Quem serviu no grupo no ano anterior e ainda não está na equipe deste ano. */
export async function equipeDoAnoAnterior(db: Banco, grupo: SlugGrupo, ano: number): Promise<CandidatoEquipe[]> {
  const r = await db.query<{ pessoaId: string; nome: string; ministerioId: string | null; papel: PapelEquipe; encerrado: boolean | null; recomendacao: Recomendacao | null }>(
    `with g as (select id from grupos where slug = $1),
     ant as (select id from anos where ano = $2 - 1)
     select p.id as "pessoaId", p.nome, em.ministerio_id as "ministerioId", em.papel, m.deleted_at is not null as encerrado,
            (select a.recomendacao from avaliacoes_servo a where a.pessoa_id = p.id and a.grupo_id = em.grupo_id and a.ano_id = em.ano_id and a.deleted_at is null limit 1) as recomendacao
     from equipe_membros em
     join pessoas p on p.id = em.pessoa_id and p.deleted_at is null
     left join ministerios m on m.id = em.ministerio_id
     where em.grupo_id = (select id from g) and em.ano_id = (select id from ant) and em.deleted_at is null and em.papel = any($3::text[])
       and not exists (select 1 from equipe_membros x where x.pessoa_id = em.pessoa_id and x.grupo_id = em.grupo_id and x.ano_id = (select id from anos where ano = $2) and x.deleted_at is null)
     order by p.nome_busca`, [grupo, ano, PAPEIS_DO_GRUPO]);
  const por = new Map<string, CandidatoEquipe>();
  for (const x of r.rows) {
    const c = por.get(x.pessoaId) ?? { pessoaId: x.pessoaId, nome: x.nome, linhas: [], recomendacao: x.recomendacao };
    // Ministério encerrado não volta: a pessoa vem sem ministério, para ser distribuída.
    c.linhas.push({ ministerioId: x.encerrado ? null : x.ministerioId, papel: x.papel });
    por.set(x.pessoaId, c);
  }
  return [...por.values()];
}

/** Pessoas do app que ainda não estão na equipe do grupo no ano (para "Adicionar pessoas"). */
export async function buscarParaEquipe(db: Banco, grupo: SlugGrupo, ano: number, texto: string): Promise<PessoaParaEquipe[]> {
  const busca = normalizar(texto).trim();
  if (busca.length < 2) return [];
  const r = await db.query<PessoaParaEquipe>(
    `select p.id, p.nome, extract(year from age(p.data_nascimento))::int as idade from pessoas p
     where p.deleted_at is null and (p.nome_busca like '%' || $3 || '%' or lower(coalesce(p.apelido, '')) like '%' || $3 || '%')
       and not exists (select 1 from equipe_membros em where em.pessoa_id = p.id and em.deleted_at is null
         and em.grupo_id = (select id from grupos where slug = $1) and em.ano_id = (select id from anos where ano = $2))
     order by p.nome_busca limit 30`, [grupo, ano, busca]);
  return r.rows;
}

/** Abre o ano para montar a equipe (aparece no seletor de ano mesmo sem turma ou encontros). */
export async function comecarAno(db: PGlite, ano: number): Promise<void> {
  const id = await idDoAno(db, ano);
  await db.query(`update anos set equipe_aberta = true where id = $1`, [id]);
}

export async function montagemConcluida(db: Banco, ano: number): Promise<boolean> {
  const r = await db.query<{ ok: boolean }>(`select montagem_concluida_em is not null as ok from anos where ano = $1 and deleted_at is null`, [ano]);
  return r.rows[0]?.ok ?? false;
}

export async function concluirMontagem(db: Banco, ano: number, concluida: boolean): Promise<void> {
  const id = await idDoAno(db, ano);
  await db.query(`update anos set montagem_concluida_em = ${concluida ? 'now()' : 'null'}, updated_at = now() where id = $1`, [id]);
}

/**
 * Pessoas para montar a equipe do ano, de todos os grupos: quem serviu no ano anterior, quem conduziu célula no ano anterior
 * e quem já está numa equipe do ano. Com `ids`, só essas pessoas (resultado de um filtro).
 */
export async function montagemDoAno(db: Banco, ano: number, ids?: string[]): Promise<PessoaMontagem[]> {
  const r = await db.query<{ lista: PessoaMontagem[] | null }>(
    `with ant as (select id from anos where ano = $1 - 1),
     cur as (select id from anos where ano = $1),
     conduziu as (
       select distinct m.pessoa_id from celula_membros m join celulas c on c.id = m.celula_id
       where m.funcao = 'conduz' and m.deleted_at is null and c.deleted_at is null and c.ano_id = (select id from ant)),
     antes as (
       select em.pessoa_id, g.slug as grupo,
              (array_agg(em.papel order by case em.papel when 'coord_geral' then 1 when 'coord_ministerio' then 2 else 3 end))[1] as papel,
              coalesce(bool_and(m.tipo = 'celulas'), false) as so_celulas,
              (select a.recomendacao from avaliacoes_servo a where a.pessoa_id = em.pessoa_id and a.grupo_id = em.grupo_id and a.ano_id = em.ano_id and a.deleted_at is null limit 1) as recomendacao
       from equipe_membros em join grupos g on g.id = em.grupo_id left join ministerios m on m.id = em.ministerio_id
       where em.ano_id = (select id from ant) and em.deleted_at is null and em.papel = any($3::text[])
       group by em.pessoa_id, g.slug, em.grupo_id, em.ano_id),
     agora as (
       select em.pessoa_id, g.slug as grupo, bool_and(em.ministerio_id is null) as sem
       from equipe_membros em join grupos g on g.id = em.grupo_id
       where em.ano_id = (select id from cur) and em.deleted_at is null and em.papel = any($3::text[])
       group by em.pessoa_id, g.slug)
     select json_agg(json_build_object(
              'pessoaId', p.id, 'nome', p.nome, 'idade', extract(year from age(p.data_nascimento))::int,
              'antes', coalesce((select json_agg(json_build_object('grupo', a.grupo, 'papel', a.papel, 'recomendacao', a.recomendacao) order by a.grupo) from antes a where a.pessoa_id = p.id), '[]'),
              'conduziuCelula', exists (select 1 from conduziu c where c.pessoa_id = p.id),
              'novo', exists (select 1 from conduziu c where c.pessoa_id = p.id) and not exists (select 1 from antes a where a.pessoa_id = p.id and not a.so_celulas),
              'agora', coalesce((select json_agg(json_build_object('grupo', x.grupo, 'semMinisterio', x.sem) order by x.grupo) from agora x where x.pessoa_id = p.id), '[]')
            ) order by p.nome_busca) as lista
     from pessoas p
     where p.deleted_at is null and (
       ($2::uuid[] is not null and p.id = any($2::uuid[]))
       or ($2::uuid[] is null and (exists (select 1 from antes a where a.pessoa_id = p.id) or exists (select 1 from conduziu c where c.pessoa_id = p.id)
                                   or exists (select 1 from agora x where x.pessoa_id = p.id))))`,
    [ano, ids ?? null, PAPEIS_DO_GRUPO]);
  return r.rows[0]?.lista ?? [];
}

/** Quantos servos cada grupo já tem no ano, e quantos ainda estão sem ministério. */
export async function resumoEquipes(db: Banco, ano: number): Promise<ResumoEquipe[]> {
  const r = await db.query<ResumoEquipe>(
    `select g.slug as grupo,
            count(distinct em.pessoa_id)::int as servos,
            count(distinct em.pessoa_id) filter (where em.ministerio_id is null and not exists (
              select 1 from equipe_membros o where o.pessoa_id = em.pessoa_id and o.grupo_id = em.grupo_id and o.ano_id = em.ano_id and o.ministerio_id is not null and o.deleted_at is null))::int as "semMinisterio"
     from grupos g left join equipe_membros em on em.grupo_id = g.id and em.deleted_at is null and em.papel = any($2::text[])
       and em.ano_id = (select id from anos where ano = $1)
     group by g.slug`, [ano, PAPEIS_DO_GRUPO]);
  return r.rows;
}
