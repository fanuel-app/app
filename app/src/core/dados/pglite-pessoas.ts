// Pessoas, ficha e importação guiada no adaptador local (PGlite). Usado por RepositorioPGliteLocal.
// Regras: nada é apagado de verdade (deleted_at); toda importação guarda o que fez, para poder desfazer.
import { idadeEm } from '../datas';
import type {
 PGlite, Transaction } from '@electric-sql/pglite';
import { situacaoDaPessoa } from './pglite-faltas';
import { vazio } from '../../modulos/pessoas/comparar';
import { mesclar } from '../../modulos/pessoas/mesclar';
import { NAO_ACEITA, guardarEsperando, naoFoiAceita } from './pglite-inscricoes';
import { preencherEncontros, statusDeFalta } from './base';
import { normalizar, observacaoRelevante, semelhancaNomes } from '../importacao/texto';
import {
  ErroAmigavel, TURMA_DO_GRUPO, temChamada,
  type FotoAjuste, type PessoaCarometro, type Comparacao, type PessoaComparavel, type TipoConferencia, type Ficha, type ItemHistorico, type PedidoImportacao, type PessoaEntrada, type PessoaLista, type PessoaParecida,
  type ResponsavelEntrada, type RespostaInscricao, type ResumoImportacao, type SlugGrupo, type TipoImportacao, type ComoEntra, type ConfigGrupo,
} from './tipos';

export type Banco = PGlite | Transaction;
export interface Criado { tabela: string; id: string }
/** Valores de uma linha antes da importação mudar, para "Desfazer" voltar como estava (histórico). */
export interface Voltar { tabela: 'crisma_matriculas' | 'grupo_participantes'; id: string; valores: { status: string; data_saida: string | null; motivo_saida: string | null } }
export interface Antes {
  /** Só quando a importação mudou a ficha (inscrições). O histórico não mexe na ficha. */
  pessoa?: Record<string, unknown>;
  cpf?: string | null;
  tinhaDocumento?: boolean;
  responsaveisApagados?: string[];
  consentimentosApagados?: string[];
  /** Respostas da inscrição trocadas pela planilha (cópias antigas não têm). */
  respostasApagadas?: string[];
  /** Histórico: linhas que a importação apagou (ex.: casa antiga) e voltam no "Desfazer". */
  reativar?: Criado[];
  voltar?: Voltar[];
}


export async function idDoGrupo(db: Banco, grupo: SlugGrupo): Promise<string> {
  const r = await db.query<{ id: string }>(`select id from grupos where slug = $1`, [grupo]);
  if (!r.rows[0]) throw new Error(`Grupo não encontrado: ${grupo}`);
  return r.rows[0].id;
}

/** Id do ano; cria o ano se ainda não existir (ex.: importar a turma do ano que vem). */
export async function idDoAno(db: Banco, ano: number): Promise<string> {
  const r = await db.query<{ id: string }>(`select id from anos where ano = $1`, [ano]);
  if (r.rows[0]) return r.rows[0].id;
  const id = crypto.randomUUID();
  await db.query(`insert into anos (id, ano, ativo) values ($1, $2, false)`, [id, ano]);
  await preencherEncontros(db);
  return id;
}

// ---------------- Lista ----------------

export async function pessoasDoGrupo(db: Banco, grupo: SlugGrupo, ano: number): Promise<PessoaLista[]> {
  const r = await db.query<Omit<PessoaLista, 'idade'> & { nasc: string | null }>(
    `with g as (select id from grupos where slug = $1),
     a as (select id from anos where ano = $2),
     turma as (
       select cm.pessoa_id, case when cm.status in ('desistente','intercambio') then 'saiu' else cm.status end as situacao, cm.data_saida, cm.motivo_saida
       from crisma_matriculas cm where $3 = 'matricula_crisma' and cm.ano_id = (select id from a) and cm.deleted_at is null
       union all
       select gp.pessoa_id, gp.status, gp.data_saida, gp.motivo_saida from grupo_participantes gp
       where $3 = 'participantes' and gp.grupo_id = (select id from g) and gp.ano_id = (select id from a) and gp.deleted_at is null
     ),
     equipe as (
       select em.pessoa_id, coalesce(array_agg(distinct m.nome) filter (where m.nome is not null and m.tipo <> 'coordenacao'), '{}') as ministerios
       from equipe_membros em left join ministerios m on m.id = em.ministerio_id
       where em.grupo_id = (select id from g) and em.ano_id = (select id from a) and em.deleted_at is null
       group by em.pessoa_id
     ),
     retiro as (
       select distinct pa.pessoa_id from participacoes pa join eventos e on e.id = pa.evento_id
       where e.grupo_id = (select id from g) and e.ano_id = (select id from a) and e.tipo = 'retiro' and pa.tipo = 'participante'
         and pa.deleted_at is null and coalesce(pa.status_inscricao, '') <> 'cancelado' and not ${NAO_ACEITA('pa.pessoa_id', '(select id from g)', '(select id from a)')}
     ),
     celula as (
       select distinct m.pessoa_id from celula_membros m join celulas c on c.id = m.celula_id join ministerios mi on mi.id = c.ministerio_id
       where $3 = 'participantes' and mi.grupo_id = (select id from g) and c.ano_id = (select id from a) and m.funcao = 'participante'
         and m.saiu_em is null and m.deleted_at is null and c.deleted_at is null
     ),
     ids as (select pessoa_id from turma union select pessoa_id from equipe union select pessoa_id from retiro union select pessoa_id from celula),
     escolar as (
       select distinct on (ir.pessoa_id) ir.pessoa_id, ir.resposta
       from inscricao_respostas ir
       where ir.grupo_id = (select id from g) and ir.ano_id = (select id from a) and ir.campo = 'ano_escolar' and ir.deleted_at is null
       order by ir.pessoa_id, ir.evento_id nulls first, ir.created_at desc
     )
     select p.id, p.nome, p.nome_busca as "nomeBusca", p.apelido, to_char(p.data_nascimento, 'YYYY-MM-DD') as nasc, p.telefone,
       array_remove(array[
         case when t.pessoa_id is not null then 'turma' end,
         case when e.pessoa_id is not null then 'equipe' end,
         case when r.pessoa_id is not null then 'retiro' end,
         case when ce.pessoa_id is not null then 'celula' end], null) as vinculos,
       t.situacao, case when t.situacao = 'saiu' then json_build_object('data', to_char(t.data_saida, 'YYYY-MM-DD'), 'motivo', t.motivo_saida) end as saida, coalesce(e.ministerios, '{}') as ministerios,
       es.resposta as "anoEscolar"
     from ids join pessoas p on p.id = ids.pessoa_id
     left join (select distinct on (pessoa_id) * from turma) t on t.pessoa_id = p.id
     left join equipe e on e.pessoa_id = p.id
     left join retiro r on r.pessoa_id = p.id
     left join celula ce on ce.pessoa_id = p.id
     left join escolar es on es.pessoa_id = p.id
     where p.deleted_at is null
     order by p.nome_busca`,
    [grupo, ano, TURMA_DO_GRUPO[grupo]],
  );
  return r.rows.map(({ nasc, ...p }) => ({ ...p, idade: idadeEm(nasc) }));
}

// ---------------- Carômetro ----------------

type Detalhe = { id: string; nome: string; nomeBusca: string; apelido: string | null; foto: string | null; ajuste: FotoAjuste | null; salinha: string | null; celula: string | null; ministerios: string[] };

/** Apelido, foto, salinha, célula e ministérios no ano. `grupo` null = em qualquer grupo (carômetro do Núcleo). */
async function detalhesCarometro(db: Banco, ids: string[], ano: number, grupo: SlugGrupo | null): Promise<Map<string, Detalhe>> {
  if (!ids.length) return new Map();
  const r = await db.query<Detalhe>(
    `with a as (select id from anos where ano = $2), g as (select id from grupos where slug = $3)
     select p.id, p.nome, p.nome_busca as "nomeBusca", p.apelido, p.foto_drive_id as foto,
       case when p.foto_zoom is null then null else json_build_object('zoom', p.foto_zoom, 'x', p.foto_x, 'y', p.foto_y) end as ajuste,
       (select s.nome from salinha_membros m join salinhas s on s.id = m.salinha_id
         where m.pessoa_id = p.id and ($3::text is null or s.grupo_id = (select id from g)) and s.ano_id = (select id from a) and m.deleted_at is null and s.deleted_at is null
         order by s.nome limit 1) as salinha,
       (select 'Célula ' || c.numero || coalesce(' · ' || c.regiao, '')
         from celula_membros m join celulas c on c.id = m.celula_id join ministerios mi on mi.id = c.ministerio_id
         where m.pessoa_id = p.id and ($3::text is null or mi.grupo_id = (select id from g)) and c.ano_id = (select id from a)
           and m.deleted_at is null and c.deleted_at is null and m.saiu_em is null
         order by c.numero limit 1) as celula,
       coalesce((select array_agg(distinct mi.nome) from equipe_membros em join ministerios mi on mi.id = em.ministerio_id
         where em.pessoa_id = p.id and ($3::text is null or em.grupo_id = (select id from g)) and em.ano_id = (select id from a) and em.deleted_at is null), '{}') as ministerios
     from pessoas p where p.id = any($1::uuid[]) and p.deleted_at is null`,
    [ids, ano, grupo]);
  return new Map(r.rows.map((x) => [x.id, x]));
}

const cartao = (d: Detalhe, vinculos: PessoaCarometro['vinculos'], situacao: PessoaCarometro['situacao']): PessoaCarometro => ({
  id: d.id, nome: d.nome, nomeBusca: d.nomeBusca, apelido: d.apelido, fotoDriveId: d.foto, fotoAjuste: d.ajuste, vinculos, situacao,
  salinha: d.salinha, celula: d.celula, ministerios: d.ministerios,
});

export async function carometro(db: Banco, grupo: SlugGrupo, ano: number): Promise<PessoaCarometro[]> {
  const lista = await pessoasDoGrupo(db, grupo, ano);
  const det = await detalhesCarometro(db, lista.map((x) => x.id), ano, grupo);
  return lista.flatMap((x) => { const d = det.get(x.id); return d ? [cartao(d, x.vinculos, x.situacao)] : []; });
}

/** Carômetro de uma lista escolhida (ex.: Filtros do Núcleo), em qualquer grupo, no ano. */
export async function carometroDePessoas(db: Banco, ids: string[], ano: number): Promise<PessoaCarometro[]> {
  const det = await detalhesCarometro(db, ids, ano, null);
  return [...det.values()].map((d) => cartao(d, [], null));
}

// ---------------- Ficha ----------------

const NOME_STATUS_CRISMA: Record<string, string> = {
  ativo: 'Crismando', crismado: 'Crismou', desistente: 'Saiu da Crisma', intercambio: 'Saiu (intercâmbio)',
};

export async function ficha(db: Banco, pessoaId: string, ano: number, grupo: SlugGrupo): Promise<Ficha | null> {
  const p = await db.query<Record<string, string | null> & { atualizado: string }>(
    `select p.*, to_char(p.data_nascimento, 'YYYY-MM-DD') as nasc,
            to_char(p.updated_at, 'YYYY-MM-DD"T"HH24:MI:SS') as atualizado, d.cpf
     from pessoas p left join pessoas_documentos d on d.pessoa_id = p.id and d.deleted_at is null
     where p.id = $1 and p.deleted_at is null`, [pessoaId]);
  const x = p.rows[0];
  if (!x) return null;

  const resp = await db.query<{ ordem: number; nome: string; parentesco: string | null; telefone: string | null }>(
    `select ordem, nome, parentesco, telefone from responsaveis where pessoa_id = $1 and deleted_at is null order by ordem`, [pessoaId]);
  const cons = await db.query<{ tipo: 'dados' | 'imagem'; concedido: boolean; data: string | null }>(
    `select tipo, concedido, to_char(data, 'YYYY-MM-DD') as data from consentimentos where pessoa_id = $1 and deleted_at is null order by created_at`, [pessoaId]);

  const ag = await db.query<{ casa: Ficha['casa']; salinha: string | null; celula: string | null }>(
    `with a as (select id from anos where ano = $2)
     select
       (select json_build_object('nome', c.nome, 'cor', c.cor, 'subdivisao', c.subdivisao) from casa_membros m join casas c on c.id = m.casa_id
         where m.pessoa_id = $1 and c.ano_id = (select id from a) and m.deleted_at is null limit 1) as casa,
       (select s.nome from salinha_membros m join salinhas s on s.id = m.salinha_id
         where m.pessoa_id = $1 and s.ano_id = (select id from a) and m.deleted_at is null limit 1) as salinha,
       (select 'Célula ' || c.numero || coalesce(' · ' || c.regiao, '') || coalesce(' (' || c.dia_semana || ')', '')
          || case when m.funcao = 'conduz' then ' · líder da célula' else '' end
         from celula_membros m join celulas c on c.id = m.celula_id
         where m.pessoa_id = $1 and c.ano_id = (select id from a) and m.deleted_at is null and m.saiu_em is null limit 1) as celula`,
    [pessoaId, ano]);

  let presenca: Ficha['presenca'] = null;
  if (temChamada(grupo)) {
    const g = await db.query<{ config: ConfigGrupo | null }>(`select config from grupos where slug = $1`, [grupo]);
    const contam = statusDeFalta(grupo, ano, g.rows[0]?.config);
    const pr = await db.query<{ presentes: number; atrasos: number; faltas: number; justificadas: number }>(
      `select count(*) filter (where pr.status = 'presente')::int as presentes, count(*) filter (where pr.status = 'atraso')::int as atrasos,
              count(*) filter (where pr.status = any($4::text[]))::int as faltas, count(*) filter (where pr.status = 'justificada')::int as justificadas
       from presencas pr join eventos e on e.id = pr.evento_id join grupos g on g.id = e.grupo_id join anos a on a.id = e.ano_id
       where pr.pessoa_id = $1 and g.slug = $2 and a.ano = $3 and pr.deleted_at is null`, [pessoaId, grupo, ano, contam]);
    const c = pr.rows[0];
    if (c.presentes + c.atrasos + c.faltas + c.justificadas > 0) presenca = { ...c, justificadaConta: contam.includes('justificada') };
  }

  const hist = await db.query<ItemHistorico>(
    `select a.ano, 'crisma' as grupo, 'turma' as tipo, cm.status as descricao
       from crisma_matriculas cm join anos a on a.id = cm.ano_id where cm.pessoa_id = $1 and cm.deleted_at is null
     union all
     select a.ano, g.slug, 'turma', case when gp.status = 'saiu' then 'Saiu do grupo' else 'Participante' end
       from grupo_participantes gp join anos a on a.id = gp.ano_id join grupos g on g.id = gp.grupo_id where gp.pessoa_id = $1 and gp.deleted_at is null
     union all
     select a.ano, g.slug, 'equipe',
            case when bool_or(em.papel = 'coord_geral_fanuel') then 'Coordenação geral do Fanuel'
                 when bool_or(em.papel = 'coord_geral') then 'Coordenação geral'
                 else (case when bool_or(em.papel = 'coord_ministerio') then 'Coordenação de ' else 'Servo · ' end)
                      || coalesce(string_agg(distinct m.nome, ', ') filter (where m.tipo <> 'coordenacao'), 'equipe') end
       from equipe_membros em join anos a on a.id = em.ano_id join grupos g on g.id = em.grupo_id left join ministerios m on m.id = em.ministerio_id
       where em.pessoa_id = $1 and em.deleted_at is null group by a.ano, g.slug
     union all
     select a.ano, g.slug, case when pa.tipo = 'servo' then 'retiro_servo' else 'retiro_participante' end,
            case when pa.tipo = 'servo' then 'Serviu no ' || e.nome || coalesce(' · ' || (select string_agg(coalesce(m.nome, f.funcao), ', ' order by coalesce(m.nome, f.funcao)) from participacao_funcoes f
              left join ministerios m on m.id = f.ministerio_id where f.participacao_id = pa.id and f.deleted_at is null), '') else 'Fez o ' || e.nome end
       from participacoes pa join eventos e on e.id = pa.evento_id join anos a on a.id = e.ano_id join grupos g on g.id = e.grupo_id
       where pa.pessoa_id = $1 and pa.deleted_at is null and e.tipo = 'retiro' and coalesce(pa.status_inscricao, '') <> 'cancelado'`,
    [pessoaId]);
  const ordemTipo = { turma: 0, equipe: 1, retiro_participante: 2, retiro_servo: 3 };
  const historico = hist.rows
    .map((h) => (h.tipo === 'turma' && h.grupo === 'crisma' ? { ...h, descricao: NOME_STATUS_CRISMA[h.descricao] ?? h.descricao } : h))
    .sort((a, b) => b.ano - a.ano || ordemTipo[a.tipo] - ordemTipo[b.tipo] || a.descricao.localeCompare(b.descricao, 'pt-BR'));

  // Grupo com paróquia fixa (ex.: Crisma): vale para quem já foi da turma dele.
  const comTurma = Object.entries(TURMA_DO_GRUPO).filter(([, t]) => t === 'matricula_crisma').map(([g]) => g);
  const fixa = await db.query<{ paroquia: string }>(
    `select g.config->>'paroquia' as paroquia from grupos g where g.config->>'paroquia' is not null and (
       exists (select 1 from grupo_participantes gp where gp.pessoa_id = $1 and gp.grupo_id = g.id and gp.deleted_at is null)
       or (g.slug = any($2) and exists (select 1 from crisma_matriculas cm where cm.pessoa_id = $1 and cm.deleted_at is null)))
     limit 1`, [pessoaId, comTurma]);
  const logico = (v: unknown) => v as boolean | null;

  // Respostas das inscrições: ano escolar primeiro, depois as perguntas na ordem em que entraram.
  const insc = await db.query<{ titulo: string; respostas: RespostaInscricao[] }>(
    `select 'Inscrição · ' || coalesce(e.nome, g.nome) || ' ' || a.ano as titulo,
            json_agg(json_build_object('campo', ir.campo, 'pergunta', ir.pergunta, 'resposta', ir.resposta)
                     order by ir.campo nulls last, ir.created_at, ir.pergunta) as respostas
     from inscricao_respostas ir join grupos g on g.id = ir.grupo_id join anos a on a.id = ir.ano_id left join eventos e on e.id = ir.evento_id
     where ir.pessoa_id = $1 and ir.deleted_at is null
     group by a.ano, g.nome, e.nome, e.data_inicio
     order by a.ano desc, e.data_inicio nulls first`, [pessoaId]);

  return {
    id: pessoaId, nome: x.nome!, apelido: x.apelido, dataNascimento: x.nasc, idade: idadeEm(x.nasc), telefone: x.telefone,
    genero: x.genero as Ficha['genero'], escola: x.escola, bairro: x.bairro, rua: x.rua,
    paroquia: fixa.rows[0]?.paroquia ?? x.paroquia, paroquiaFixa: !!fixa.rows[0],
    batizado: logico(x.batizado), batismoParoquia: x.batismo_paroquia,
    primeiraComunhao: logico(x.primeira_comunhao), comunhaoParoquia: x.primeira_comunhao_paroquia,
    observacoes: observacaoRelevante(x.observacoes), fotoDriveId: x.foto_drive_id,
    fotoAjuste: x.foto_zoom == null ? null : { zoom: Number(x.foto_zoom), x: Number(x.foto_x), y: Number(x.foto_y) },
    cpf: x.cpf, responsaveis: resp.rows, consentimentos: cons.rows,
    inscricoes: insc.rows,
    casa: ag.rows[0]?.casa ?? null, salinha: ag.rows[0]?.salinha ?? null, celula: ag.rows[0]?.celula ?? null,
    turma: await situacaoDaPessoa(db, pessoaId, grupo, ano), presenca, historico, atualizadoEm: x.atualizado,
  };
}

// ---------------- Criar, atualizar, apagar ----------------

function colunasPessoa(d: PessoaEntrada) {
  return {
    nome: d.nome.trim(), nome_busca: normalizar(d.nome), apelido: d.apelido || null, data_nascimento: d.dataNascimento || null,
    telefone: d.telefone || null, genero: d.genero || null, escola: d.escola || null,
    bairro: d.bairro || null, rua: d.rua || null, paroquia: d.paroquia || null, observacoes: d.observacoes || null,
    batizado: d.batizado ?? null, batismo_paroquia: d.batismoParoquia || null,
    primeira_comunhao: d.primeiraComunhao ?? null, primeira_comunhao_paroquia: d.comunhaoParoquia || null,
    foto_drive_id: d.fotoDriveId || null,
  };
}

type ColunaPessoa = keyof ReturnType<typeof colunasPessoa>;
/** Colunas gravadas na ficha, numa ordem só para criar, atualizar e desfazer. */
const COLUNAS = Object.keys(colunasPessoa({ nome: '' })) as ColunaPessoa[];
const ATRIBUIR = COLUNAS.map((c, i) => `${c} = $${i + 2}`).join(', ');

async function inserirResponsaveis(db: Banco, pessoaId: string, lista: ResponsavelEntrada[], criados: Criado[]) {
  for (const [i, r] of lista.filter((x) => !vazio(x.nome)).slice(0, 2).entries()) {
    const id = crypto.randomUUID();
    await db.query(`insert into responsaveis (id, pessoa_id, ordem, nome, parentesco, telefone) values ($1, $2, $3, $4, $5, $6)`,
      [id, pessoaId, i + 1, r.nome.trim(), r.parentesco || null, r.telefone || null]);
    criados.push({ tabela: 'responsaveis', id });
  }
}

async function inserirConsentimento(db: Banco, pessoaId: string, tipo: 'dados' | 'imagem', concedido: boolean, origem: string, criados: Criado[]) {
  const id = crypto.randomUUID();
  await db.query(`insert into consentimentos (id, pessoa_id, tipo, concedido, data, origem) values ($1, $2, $3, $4, current_date, $5)`,
    [id, pessoaId, tipo, concedido, origem]);
  criados.push({ tabela: 'consentimentos', id });
}

/** Cria a ficha. Devolve o id e as linhas criadas nas outras tabelas. */
export async function inserirFicha(db: Banco, d: PessoaEntrada, origem: 'manual' | 'importacao'): Promise<{ id: string; criados: Criado[] }> {
  const id = crypto.randomUUID();
  const c = colunasPessoa(d);
  const criados: Criado[] = [];
  await db.query(
    `insert into pessoas (id, ${COLUNAS.join(', ')}) values ($1, ${COLUNAS.map((_, i) => `$${i + 2}`).join(', ')})`,
    [id, ...COLUNAS.map((k) => c[k])]);
  if (d.cpf) {
    const doc = crypto.randomUUID();
    await db.query(`insert into pessoas_documentos (id, pessoa_id, cpf, origem) values ($1, $2, $3, $4)`, [doc, id, d.cpf, origem]);
    criados.push({ tabela: 'pessoas_documentos', id: doc });
  }
  await inserirResponsaveis(db, id, d.responsaveis ?? [], criados);
  if (d.consentimentoDados != null) await inserirConsentimento(db, id, 'dados', d.consentimentoDados, origem, criados);
  if (d.consentimentoImagem != null) await inserirConsentimento(db, id, 'imagem', d.consentimentoImagem, origem, criados);
  return { id, criados };
}

/** Põe a pessoa na turma do grupo no ano, se ainda não estiver. */
export async function porNaTurma(db: Banco, pessoaId: string, grupo: SlugGrupo, ano: number): Promise<Criado | null> {
  const anoId = await idDoAno(db, ano);
  // Quem não foi aceito não volta por outra importação: só por Inscrições › Voltar atrás.
  if (await naoFoiAceita(db, pessoaId, await idDoGrupo(db, grupo), anoId)) return null;
  const id = crypto.randomUUID();
  if (TURMA_DO_GRUPO[grupo] === 'matricula_crisma') {
    // Matrícula apagada (ex.: importação desfeita) volta como ativa; matrícula existente fica como está.
    const r = await db.query<{ id: string }>(
      `insert into crisma_matriculas as t (id, pessoa_id, ano_id, status) values ($1, $2, $3, 'ativo')
       on conflict (pessoa_id, ano_id) do update set deleted_at = null, status = 'ativo', data_saida = null, motivo_saida = null
       where t.deleted_at is not null returning t.id`, [id, pessoaId, anoId]);
    return r.rows[0] ? { tabela: 'crisma_matriculas', id: r.rows[0].id } : null;
  }
  const r = await db.query<{ id: string }>(
    `insert into grupo_participantes as t (id, pessoa_id, grupo_id, ano_id) values ($1, $2, $3, $4)
     on conflict (pessoa_id, grupo_id, ano_id) do update set deleted_at = null, status = 'ativo', data_saida = null, motivo_saida = null
     where t.deleted_at is not null returning t.id`, [id, pessoaId, await idDoGrupo(db, grupo), anoId]);
  return r.rows[0] ? { tabela: 'grupo_participantes', id: r.rows[0].id } : null;
}

/** As fichas no formato de entrada (para mesclar com a planilha e para as Inscrições). */
export async function entradasAtuais(db: Banco, ids: string[]): Promise<Map<string, PessoaEntrada>> {
  const r = await db.query<Record<string, string | null> & { id: string }>(
    `select p.*, to_char(p.data_nascimento, 'YYYY-MM-DD') as nasc, d.cpf
     from pessoas p left join pessoas_documentos d on d.pessoa_id = p.id and d.deleted_at is null where p.id = any($1::uuid[])`, [ids]);
  const resp = await db.query<ResponsavelEntrada & { pessoa_id: string }>(
    `select pessoa_id, nome, parentesco, telefone from responsaveis where pessoa_id = any($1::uuid[]) and deleted_at is null order by ordem`, [ids]);
  const responsaveis = new Map<string, ResponsavelEntrada[]>();
  for (const { pessoa_id, ...x } of resp.rows) responsaveis.set(pessoa_id, [...(responsaveis.get(pessoa_id) ?? []), x]);
  return new Map(r.rows.map((x) => [x.id, {
    nome: x.nome!, apelido: x.apelido, dataNascimento: x.nasc, telefone: x.telefone, genero: x.genero as PessoaEntrada['genero'],
    escola: x.escola, bairro: x.bairro, rua: x.rua, paroquia: x.paroquia, observacoes: x.observacoes, cpf: x.cpf, responsaveis: responsaveis.get(x.id) ?? [],
    batizado: x.batizado as unknown as boolean | null, batismoParoquia: x.batismo_paroquia,
    primeiraComunhao: x.primeira_comunhao as unknown as boolean | null, comunhaoParoquia: x.primeira_comunhao_paroquia,
    fotoDriveId: x.foto_drive_id,
  }]));
}
export const entradaAtual = async (db: Banco, pessoaId: string): Promise<PessoaEntrada> => (await entradasAtuais(db, [pessoaId])).get(pessoaId)!;

export async function entradaDaPessoa(db: Banco, pessoaId: string): Promise<PessoaEntrada> {
  const e = await entradaAtual(db, pessoaId);
  const c = await db.query<{ tipo: 'dados' | 'imagem'; concedido: boolean }>(
    `select distinct on (tipo) tipo, concedido from consentimentos where pessoa_id = $1 and deleted_at is null order by tipo, created_at desc`, [pessoaId]);
  for (const x of c.rows) e[x.tipo === 'dados' ? 'consentimentoDados' : 'consentimentoImagem'] = x.concedido;
  return e;
}

/** Inscreve no retiro, se ainda não estiver. Inscrição apagada (ex.: importação desfeita) volta. */
async function porNoRetiro(db: Banco, pessoaId: string, eventoId: string, tipo: 'participante' | 'servo'): Promise<Criado | null> {
  const r = await db.query<{ id: string }>(
    `insert into participacoes as t (id, evento_id, pessoa_id, tipo, status_inscricao) values ($1, $2, $3, $4, 'inscrito')
     on conflict (evento_id, pessoa_id) do update set deleted_at = null, tipo = excluded.tipo, status_inscricao = 'inscrito'
     where t.deleted_at is not null returning t.id`, [crypto.randomUUID(), eventoId, pessoaId, tipo]);
  // Tinha cancelado e respondeu de novo: não volta sozinho, mas a tela do retiro avisa.
  if (!r.rows[0] && tipo === 'participante') {
    await db.query(`update participacoes set reinscrita_em = current_date where evento_id = $1 and pessoa_id = $2 and tipo = 'participante' and status_inscricao = 'cancelado'`, [eventoId, pessoaId]);
  }
  return r.rows[0] ? { tabela: 'participacoes', id: r.rows[0].id } : null;
}

/** Põe a pessoa na equipe do grupo no ano, como servo (ainda sem ministério), se ainda não estiver. */
async function porNaEquipe(db: Banco, pessoaId: string, grupoId: string, anoId: string): Promise<Criado | null> {
  const ja = await db.query<{ id: string; apagada: boolean }>(
    `select id, deleted_at is not null as apagada from equipe_membros where pessoa_id = $1 and grupo_id = $2 and ano_id = $3
     order by deleted_at nulls first limit 1`, [pessoaId, grupoId, anoId]);
  if (ja.rows[0] && !ja.rows[0].apagada) return null;
  if (ja.rows[0]) {
    await db.query(`update equipe_membros set deleted_at = null where id = $1`, [ja.rows[0].id]);
    return { tabela: 'equipe_membros', id: ja.rows[0].id };
  }
  const id = crypto.randomUUID();
  await db.query(`insert into equipe_membros (id, pessoa_id, grupo_id, ano_id, papel) values ($1, $2, $3, $4, 'servo')`, [id, pessoaId, grupoId, anoId]);
  return { tabela: 'equipe_membros', id };
}

/** Identifica o retiro que se repete todo ano com o mesmo nome (`eventos.serie`). "Retiro Kerigma" e "Kerigma" são o mesmo. */
export const serieDoRetiro = (nome: string) => normalizar(nome).replace(/^retiro\s+(?=[a-z])/, '').replace(/\s+/g, '_');

/** Retiro do grupo no ano com esse nome. Se não existir, cria (e põe em `criados`, para o "Desfazer" apagar). */
export async function acharOuCriarRetiro(db: Banco, grupoId: string, anoId: string, nome: string, data: string, criados: Criado[]): Promise<string> {
  const serie = serieDoRetiro(nome);
  const r = await db.query<{ id: string }>(
    `select id from eventos where grupo_id = $1 and ano_id = $2 and tipo = 'retiro' and deleted_at is null
     and (serie = $3 or lower(nome) = lower($4)) order by data_inicio limit 1`, [grupoId, anoId, serie, nome.trim()]);
  if (r.rows[0]) return r.rows[0].id;
  const id = crypto.randomUUID();
  await db.query(`insert into eventos (id, grupo_id, ano_id, tipo, serie, nome, data_inicio) values ($1, $2, $3, 'retiro', $4, $5, $6)`,
    [id, grupoId, anoId, serie, nome.trim(), data]);
  criados.push({ tabela: 'eventos', id });
  return id;
}

/**
 * Grava as respostas da inscrição. Resposta igual à que já está fica como está; diferente substitui a anterior
 * (a anterior é apagada e volta se a importação for desfeita).
 */
export async function gravarRespostas(db: Banco, pessoaId: string, grupoId: string, anoId: string, eventoId: string | null,
  respostas: RespostaInscricao[], criados: Criado[], apagadas: string[]) {
  for (const r of respostas) {
    const atual = await db.query<{ id: string; resposta: string; campo: string | null }>(
      `select id, resposta, campo from inscricao_respostas where pessoa_id = $1 and grupo_id = $2 and ano_id = $3
       and evento_id is not distinct from $4 and pergunta = $5 and deleted_at is null`, [pessoaId, grupoId, anoId, eventoId, r.pergunta]);
    if (atual.rows.length === 1 && atual.rows[0].resposta === r.resposta && atual.rows[0].campo === r.campo) continue;
    for (const a of atual.rows) {
      await db.query(`update inscricao_respostas set deleted_at = now() where id = $1`, [a.id]);
      apagadas.push(a.id);
    }
    const id = crypto.randomUUID();
    await db.query(
      `insert into inscricao_respostas (id, pessoa_id, grupo_id, ano_id, evento_id, campo, pergunta, resposta) values ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [id, pessoaId, grupoId, anoId, eventoId, r.campo, r.pergunta, r.resposta]);
    criados.push({ tabela: 'inscricao_respostas', id });
  }
}

/** Planilha por cima da ficha: o que veio preenchido na planilha vale; o que veio vazio mantém o que já existia. */

/** Atualiza a ficha. Devolve como estava antes e o que foi criado, para poder desfazer. */
export async function aplicarAtualizacao(db: Banco, pessoaId: string, d: PessoaEntrada, origem: 'manual' | 'importacao', trocarResponsaveis: boolean) {
  const antesP = await db.query<Record<string, unknown>>(
    `select ${COLUNAS.map((c) => (c === 'data_nascimento' ? `to_char(data_nascimento, 'YYYY-MM-DD') as data_nascimento` : c)).join(', ')}, deleted_at
     from pessoas where id = $1`, [pessoaId]);
  const doc = await db.query<{ cpf: string | null; deleted_at: string | null }>(`select cpf, deleted_at from pessoas_documentos where pessoa_id = $1`, [pessoaId]);
  const antes: Antes = {
    pessoa: antesP.rows[0], cpf: doc.rows[0] && !doc.rows[0].deleted_at ? doc.rows[0].cpf : null, tinhaDocumento: !!doc.rows[0] && !doc.rows[0].deleted_at,
    responsaveisApagados: [], consentimentosApagados: [],
  };
  const criados: Criado[] = [];
  const c = colunasPessoa(d);
  await db.query(
    `update pessoas set ${ATRIBUIR} where id = $1`, [pessoaId, ...COLUNAS.map((k) => c[k])]);

  if ((d.cpf || null) !== antes.cpf) {
    if (d.cpf) {
      await db.query(
        `insert into pessoas_documentos (id, pessoa_id, cpf, origem) values ($1, $2, $3, $4)
         on conflict (pessoa_id) do update set cpf = excluded.cpf, deleted_at = null`, [crypto.randomUUID(), pessoaId, d.cpf, origem]);
    } else {
      await db.query(`update pessoas_documentos set deleted_at = now() where pessoa_id = $1`, [pessoaId]);
    }
  }

  if (trocarResponsaveis) {
    const atuais = await db.query<{ id: string }>(`update responsaveis set deleted_at = now() where pessoa_id = $1 and deleted_at is null returning id`, [pessoaId]);
    antes.responsaveisApagados = atuais.rows.map((x) => x.id);
    await inserirResponsaveis(db, pessoaId, d.responsaveis ?? [], criados);
  }
  for (const [tipo, valor] of [['dados', d.consentimentoDados], ['imagem', d.consentimentoImagem]] as const) {
    if (valor == null) continue;
    const atual = await db.query<{ id: string; concedido: boolean }>(`select id, concedido from consentimentos where pessoa_id = $1 and tipo = $2 and deleted_at is null`, [pessoaId, tipo]);
    if (atual.rows.length === 1 && atual.rows[0].concedido === valor) continue;
    const apagados = await db.query<{ id: string }>(`update consentimentos set deleted_at = now() where pessoa_id = $1 and tipo = $2 and deleted_at is null returning id`, [pessoaId, tipo]);
    antes.consentimentosApagados!.push(...apagados.rows.map((x) => x.id));
    await inserirConsentimento(db, pessoaId, tipo, valor, origem, criados);
  }
  return { antes, criados };
}

/** `como`: a ficha nova entra como participante ou como servo, ainda sem ministério. */
export async function criarPessoa(db: PGlite, d: PessoaEntrada, grupo: SlugGrupo, ano: number, como: ComoEntra = 'participante'): Promise<string> {
  return db.transaction(async (tx) => {
    const { id } = await inserirFicha(tx, d, 'manual');
    if (como === 'participante') await porNaTurma(tx, id, grupo, ano);
    else if (como === 'servo') await tx.query(`insert into equipe_membros (id, pessoa_id, grupo_id, ano_id, papel) values ($1, $2, $3, $4, 'servo')`, [crypto.randomUUID(), id, await idDoGrupo(tx, grupo), await idDoAno(tx, ano)]);
    return id;
  });
}

export async function atualizarPessoa(db: PGlite, pessoaId: string, d: PessoaEntrada): Promise<void> {
  await db.transaction(async (tx) => {
    // Sem a foto na entrada, a que já existe fica. O formulário manda `null` para remover.
    const foto = d.fotoDriveId === undefined ? (await entradaAtual(tx, pessoaId)).fotoDriveId : d.fotoDriveId;
    await aplicarAtualizacao(tx, pessoaId, { ...d, fotoDriveId: foto }, 'manual', d.responsaveis !== undefined);
  });
}

/** Só o enquadramento: não passa pela ficha nem pela importação. `null` volta à foto como veio. */
export async function ajustarFoto(db: Banco, pessoaId: string, a: FotoAjuste | null): Promise<void> {
  await db.query(`update pessoas set foto_zoom = $2, foto_x = $3, foto_y = $4 where id = $1`,
    [pessoaId, a?.zoom ?? null, a?.x ?? null, a?.y ?? null]);
}

export async function apagarPessoa(db: Banco, pessoaId: string, apagar: boolean): Promise<void> {
  await db.query(`update pessoas set deleted_at = ${apagar ? 'now()' : 'null'} where id = $1`, [pessoaId]);
}

// ---------------- Importação ----------------

export async function mapeamentoLembrado(db: Banco, assinatura: string): Promise<Record<string, string> | null> {
  const r = await db.query<{ mapeamento: Record<string, string> }>(
    `select mapeamento from importacoes where assinatura = $1 and deleted_at is null order by created_at desc limit 1`, [assinatura]);
  return r.rows[0]?.mapeamento ?? null;
}

export async function pessoasParecidas(db: Banco, linhas: PessoaEntrada[]): Promise<PessoaParecida[][]> {
  const r = await db.query<{ id: string; nome: string; nome_busca: string; nasc: string | null; cpf: string | null }>(
    `select p.id, p.nome, p.nome_busca, to_char(p.data_nascimento, 'YYYY-MM-DD') as nasc, d.cpf
     from pessoas p left join pessoas_documentos d on d.pessoa_id = p.id and d.deleted_at is null where p.deleted_at is null`);
  const porCpf = new Map<string, (typeof r.rows)[number][]>();
  const porPrimeiro = new Map<string, (typeof r.rows)[number][]>();
  const porNascimento = new Map<string, (typeof r.rows)[number][]>();
  for (const p of r.rows) {
    if (p.cpf) porCpf.set(p.cpf, [...(porCpf.get(p.cpf) ?? []), p]);
    const k = p.nome_busca.slice(0, 2);
    porPrimeiro.set(k, [...(porPrimeiro.get(k) ?? []), p]);
    if (p.nasc) porNascimento.set(p.nasc, [...(porNascimento.get(p.nasc) ?? []), p]);
  }
  const parecida = (p: (typeof r.rows)[number], motivo: PessoaParecida['motivo']): PessoaParecida => ({ pessoaId: p.id, nome: p.nome, dataNascimento: p.nasc, motivo });

  return linhas.map((l) => {
    const achadas = new Map<string, PessoaParecida>();
    const nome = normalizar(l.nome);
    for (const p of l.cpf ? porCpf.get(l.cpf) ?? [] : []) {
      achadas.set(p.id, parecida(p, semelhancaNomes(nome, p.nome_busca) >= 0.85 ? 'cpf' : 'cpf_outro_nome'));
    }
    // Mesmo nascimento: aceita nomes um pouco diferentes (apelido, sobrenome a mais).
    for (const p of l.dataNascimento ? porNascimento.get(l.dataNascimento) ?? [] : []) {
      if (achadas.has(p.id)) continue;
      const s = semelhancaNomes(nome, p.nome_busca);
      if (s === 1) achadas.set(p.id, parecida(p, 'nome_nascimento'));
      else if (s >= 0.7) achadas.set(p.id, parecida(p, 'nome'));
    }
    // Nome muito parecido (erro de digitação), com nascimento igual ou desconhecido.
    for (const p of porPrimeiro.get(nome.slice(0, 2)) ?? []) {
      if (achadas.has(p.id)) continue;
      if (l.dataNascimento && p.nasc && l.dataNascimento !== p.nasc) continue;
      if (Math.abs(p.nome_busca.length - nome.length) > 6) continue;
      if (semelhancaNomes(nome, p.nome_busca) >= 0.88) achadas.set(p.id, parecida(p, 'nome'));
    }
    const ordem = { cpf: 0, nome_nascimento: 1, cpf_outro_nome: 2, nome: 3 };
    return [...achadas.values()].sort((a, b) => ordem[a.motivo] - ordem[b.motivo]).slice(0, 3);
  });
}

export async function comparacao(db: Banco, grupo: SlugGrupo, ano: number): Promise<Comparacao> {
  const turma = new Set((await pessoasDoGrupo(db, grupo, ano)).filter((p) => p.vinculos.includes('turma')).map((p) => p.id));
  const p = await db.query<Omit<PessoaComparavel, 'naTurma' | 'responsaveis'>>(
    `select p.id, p.nome, to_char(p.data_nascimento, 'YYYY-MM-DD') as "dataNascimento", p.telefone, d.cpf
     from pessoas p left join pessoas_documentos d on d.pessoa_id = p.id and d.deleted_at is null where p.deleted_at is null`);
  const r = await db.query<{ pessoa_id: string; nome: string; telefone: string | null }>(
    `select pessoa_id, nome, telefone from responsaveis where deleted_at is null order by ordem`);
  const resp = new Map<string, PessoaComparavel['responsaveis']>();
  for (const { pessoa_id, ...x } of r.rows) resp.set(pessoa_id, [...(resp.get(pessoa_id) ?? []), x]);
  const c = await db.query<Comparacao['conferidos'][number]>(`select pessoa_a as a, pessoa_b as b, tipo from pares_conferidos where deleted_at is null`);
  return { pessoas: p.rows.map((x) => ({ ...x, responsaveis: resp.get(x.id) ?? [], naTurma: turma.has(x.id) })), conferidos: c.rows };
}

export async function conferirPar(db: Banco, x: string, y: string, tipo: TipoConferencia): Promise<void> {
  const [a, b] = x < y ? [x, y] : [y, x];
  // "São irmãos" e "não são irmãos" se anulam: a última resposta vale.
  if (tipo === 'irmaos' || tipo === 'nao_sao_irmaos') {
    await db.query(`update pares_conferidos set deleted_at = now() where pessoa_a = $1 and pessoa_b = $2 and tipo = $3 and deleted_at is null`,
      [a, b, tipo === 'irmaos' ? 'nao_sao_irmaos' : 'irmaos']);
  }
  await db.query(`insert into pares_conferidos (id, pessoa_a, pessoa_b, tipo) values ($1, $2, $3, $4)
    on conflict (pessoa_a, pessoa_b, tipo) do update set deleted_at = null`, [crypto.randomUUID(), a, b, tipo]);
}

export async function desfazerConferencia(db: Banco, x: string, y: string, tipo: TipoConferencia): Promise<void> {
  const [a, b] = x < y ? [x, y] : [y, x];
  await db.query(`update pares_conferidos set deleted_at = now() where pessoa_a = $1 and pessoa_b = $2 and tipo = $3 and deleted_at is null`, [a, b, tipo]);
}

export async function importar(db: PGlite, pedido: PedidoImportacao): Promise<ResumoImportacao> {
  return db.transaction(async (tx) => {
    const id = crypto.randomUUID();
    const grupoId = await idDoGrupo(tx, pedido.grupo);
    const anoId = await idDoAno(tx, pedido.ano);
    const tipo = pedido.tipo ?? (pedido.retiro ? 'retiro' : 'turma');
    const retiro = pedido.retiro ?? null;
    if (tipo === 'retiro' && !retiro) throw new ErroAmigavel('Escolha o retiro.');
    const eventoId = tipo === 'retiro' ? retiro!.eventoId : null;
    const vincular = (pessoaId: string) => (tipo === 'retiro' ? porNoRetiro(tx, pessoaId, retiro!.eventoId, retiro!.tipo)
      : tipo === 'servos' ? porNaEquipe(tx, pessoaId, grupoId, anoId) : porNaTurma(tx, pessoaId, pedido.grupo, pedido.ano));
    const itens: unknown[][] = [];
    let criadas = 0;
    let atualizadas = 0;
    let ignoradas = 0;
    for (const l of pedido.linhas) {
      if (l.decisao.tipo === 'ignorar') {
        ignoradas++;
        itens.push([crypto.randomUUID(), id, l.linha, null, 'ignorada', null, '[]']);
      } else if (l.decisao.tipo === 'nova') {
        const f = await inserirFicha(tx, l.dados, 'importacao');
        const t = await vincular(f.id);
        if (t) f.criados.push(t);
        for (const outra of l.diferentesDe ?? []) await conferirPar(tx, f.id, outra, 'pessoas_diferentes');
        await gravarRespostas(tx, f.id, grupoId, anoId, eventoId, l.respostas ?? [], f.criados, []);
        criadas++;
        itens.push([crypto.randomUUID(), id, l.linha, f.id, 'criada', null, JSON.stringify(f.criados)]);
      } else {
        const pessoaId = l.decisao.pessoaId;
        const mesclada = mesclar(await entradaAtual(tx, pessoaId), l.dados);
        const trocar = !!l.dados.responsaveis?.some((x) => !vazio(x.nome));
        const { antes, criados } = await aplicarAtualizacao(tx, pessoaId, mesclada, 'importacao', trocar);
        // A pessoa pode ter sido apagada antes: a planilha diz que ela está no grupo, então a ficha volta.
        await tx.query(`update pessoas set deleted_at = null where id = $1`, [pessoaId]);
        const t = await vincular(pessoaId);
        if (t) criados.push(t);
        antes.respostasApagadas = [];
        await gravarRespostas(tx, pessoaId, grupoId, anoId, eventoId, l.respostas ?? [], criados, antes.respostasApagadas);
        atualizadas++;
        itens.push([crypto.randomUUID(), id, l.linha, pessoaId, 'atualizada', JSON.stringify(antes), JSON.stringify(criados)]);
      }
    }
    for (const n of pedido.esperam ?? []) {
      const inscricao = await guardarEsperando(tx, grupoId, anoId, pedido.conexao?.id ?? null, n);
      itens.push([crypto.randomUUID(), id, n.linha ?? 0, null, 'ignorada', null, JSON.stringify([{ tabela: 'inscricoes', id: inscricao }])]);
    }
    await registrarImportacao(tx, {
      id, grupoId, anoId, tipo, eventoId, arquivo: pedido.arquivo, assinatura: pedido.assinatura, mapeamento: pedido.mapeamento,
      linhas: pedido.linhas.length + (pedido.esperam?.length ?? 0), criadas, atualizadas, ignoradas, itens,
    });
    for (const h of pedido.conexao?.impressoes ?? []) {
      await tx.query(`insert into planilha_respostas (id, planilha_id, impressao) values ($1, $2, $3) on conflict do nothing`, [crypto.randomUUID(), pedido.conexao!.id, h]);
    }
    return (await listarImportacoes(tx, pedido.grupo, id))[0];
  });
}

/** Grava a importação e o que ela fez em cada linha (para o relatório e o "Desfazer"). */
export async function registrarImportacao(db: Banco, i: {
  id: string; grupoId: string; anoId: string; tipo: TipoImportacao; eventoId: string | null; arquivo: string; assinatura: string;
  mapeamento: Record<string, string>; linhas: number; criadas: number; atualizadas: number; ignoradas: number; itens: unknown[][];
}): Promise<void> {
  await db.query(
    `insert into importacoes (id, grupo_id, ano_id, tipo, evento_id, arquivo, assinatura, mapeamento, linhas, criadas, atualizadas, ignoradas)
     values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12)`,
    [i.id, i.grupoId, i.anoId, i.tipo, i.eventoId, i.arquivo, i.assinatura, JSON.stringify(i.mapeamento), i.linhas, i.criadas, i.atualizadas, i.ignoradas]);
  for (const it of i.itens) {
    await db.query(`insert into importacao_itens (id, importacao_id, linha, pessoa_id, acao, antes, criados) values ($1, $2, $3, $4, $5, $6, $7)`, it);
  }
}

async function listarImportacoes(db: Banco, grupo: SlugGrupo, id?: string): Promise<ResumoImportacao[]> {
  const r = await db.query<ResumoImportacao>(
    `select i.id, g.slug as grupo, a.ano, i.tipo, e.nome as retiro, i.arquivo, to_char(i.created_at, 'YYYY-MM-DD"T"HH24:MI:SS') as "feitaEm", i.linhas, i.criadas, i.atualizadas, i.ignoradas,
            (select count(*)::int from importacao_itens it where it.importacao_id = i.id and it.criados @> '[{"tabela": "inscricoes"}]') as esperando,
            to_char(i.desfeita_em, 'YYYY-MM-DD"T"HH24:MI:SS') as "desfeitaEm"
     from importacoes i join grupos g on g.id = i.grupo_id join anos a on a.id = i.ano_id left join eventos e on e.id = i.evento_id
     where g.slug = $1 and i.deleted_at is null and ($2::uuid is null or i.id = $2::uuid)
     order by i.created_at desc`, [grupo, id ?? null]);
  return r.rows;
}
export const importacoes = (db: Banco, grupo: SlugGrupo) => listarImportacoes(db, grupo);
export const importacaoFeita = async (db: Banco, grupo: SlugGrupo, id: string) => (await listarImportacoes(db, grupo, id))[0];

const TABELAS_DESFAZIVEIS = new Set([
  'pessoas_documentos', 'responsaveis', 'consentimentos', 'crisma_matriculas', 'grupo_participantes', 'participacoes', 'inscricao_respostas',
  'equipe_membros', 'eventos', 'presencas', 'casas', 'casa_membros', 'salinhas', 'salinha_membros',
  'celulas', 'celula_membros', 'inscricoes',
]);

export async function desfazerImportacao(db: PGlite, importacaoId: string): Promise<void> {
  await db.transaction(async (tx) => {
    const imp = await tx.query<{ desfeita_em: string | null }>(`select desfeita_em from importacoes where id = $1`, [importacaoId]);
    if (!imp.rows[0]) throw new ErroAmigavel('Importação não encontrada.');
    if (imp.rows[0].desfeita_em) return;
    // Da última linha para a primeira, para desfazer na ordem inversa.
    const itens = await tx.query<{ pessoa_id: string | null; acao: string; antes: Antes | null; criados: Criado[] }>(
      `select pessoa_id, acao, antes, criados from importacao_itens where importacao_id = $1 order by linha desc`, [importacaoId]);
    for (const it of itens.rows) {
      for (const c of it.criados) {
        if (!TABELAS_DESFAZIVEIS.has(c.tabela)) continue;
        await tx.query(`update ${c.tabela} set deleted_at = now() where id = $1`, [c.id]);
      }
      for (const c of it.antes?.reativar ?? []) {
        if (TABELAS_DESFAZIVEIS.has(c.tabela)) await tx.query(`update ${c.tabela} set deleted_at = null where id = $1`, [c.id]);
      }
      for (const v of it.antes?.voltar ?? []) {
        if (v.tabela !== 'crisma_matriculas' && v.tabela !== 'grupo_participantes') continue;
        await tx.query(`update ${v.tabela} set status = $2, data_saida = $3::date, motivo_saida = $4 where id = $1`, [v.id, v.valores.status, v.valores.data_saida, v.valores.motivo_saida]);
      }
      if (it.acao === 'criada' && it.pessoa_id) {
        await tx.query(`update pessoas set deleted_at = now() where id = $1`, [it.pessoa_id]);
      } else if (it.acao === 'atualizada' && it.pessoa_id && it.antes?.pessoa) {
        const a = it.antes;
        const p = a.pessoa!;
        await tx.query(
          // Cópia antiga pode não ter as colunas novas: elas não existiam, então voltam vazias.
          `update pessoas set ${ATRIBUIR}, deleted_at = $${COLUNAS.length + 2} where id = $1`,
          [it.pessoa_id, ...COLUNAS.map((k) => p[k] ?? null), p.deleted_at]);
        if (a.tinhaDocumento) await tx.query(`update pessoas_documentos set cpf = $2, deleted_at = null where pessoa_id = $1`, [it.pessoa_id, a.cpf]);
        else await tx.query(`update pessoas_documentos set deleted_at = now() where pessoa_id = $1`, [it.pessoa_id]);
        for (const r of a.responsaveisApagados ?? []) await tx.query(`update responsaveis set deleted_at = null where id = $1`, [r]);
        for (const c of a.consentimentosApagados ?? []) await tx.query(`update consentimentos set deleted_at = null where id = $1`, [c]);
        for (const r of a.respostasApagadas ?? []) await tx.query(`update inscricao_respostas set deleted_at = null where id = $1`, [r]);
      }
    }
    await tx.query(`update importacoes set desfeita_em = now() where id = $1`, [importacaoId]);
  });
}
