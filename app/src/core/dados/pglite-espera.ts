// Lista de espera no adaptador local. Quem espera não tem ficha: fica só o que respondeu no formulário da espera.
import type { PGlite } from '@electric-sql/pglite';
import { normalizar } from '../importacao/texto';
import { idDoAno, idDoGrupo } from './pglite-pessoas';
import type { SlugGrupo } from './tipos';
import type { ConfigEspera, Espera, EsperaConectada, NovaEspera, PessoaEspera } from './tipos-espera';

const DO_ANO = `grupo_id = (select id from grupos where slug = $1) and ano_id = (select id from anos where ano = $2) and evento_id is not distinct from $3 and deleted_at is null`;
const UNICA = `grupo_id, ano_id, coalesce(evento_id, '00000000-0000-0000-0000-000000000000'::uuid)`;
const COLUNAS_CONFIG: Record<keyof ConfigEspera, string> = {
  vagas: 'vagas', vagasFemininas: 'vagas_femininas', linkFormulario: 'link_formulario', mensagemResponsavel: 'mensagem_responsavel', mensagemParticipante: 'mensagem_participante', googleId: 'google_id', gid: 'aba_gid', nomePlanilha: 'nome_planilha', lidaEm: 'lida_em',
};
const SEM_CONFIG: ConfigEspera = { vagas: null, vagasFemininas: null, linkFormulario: null, mensagemResponsavel: null, mensagemParticipante: null, googleId: null, gid: null, nomePlanilha: null, lidaEm: null };

const CONFIG = `x.vagas, x.vagas_femininas as "vagasFemininas", x.link_formulario as "linkFormulario", x.mensagem_responsavel as "mensagemResponsavel", x.mensagem_participante as "mensagemParticipante",
  x.google_id as "googleId", x.aba_gid::int as gid, x.nome_planilha as "nomePlanilha", to_char(x.lida_em, 'YYYY-MM-DD') as "lidaEm"`;

export async function esperasConectadas(db: PGlite, grupo: SlugGrupo): Promise<EsperaConectada[]> {
  const r = await db.query<EsperaConectada>(
    `select ${CONFIG}, a.ano, case when e.id is not null then json_build_object('id', e.id, 'nome', e.nome) end as retiro
     from lista_espera_config x join grupos g on g.id = x.grupo_id join anos a on a.id = x.ano_id left join eventos e on e.id = x.evento_id
     where g.slug = $1 and x.google_id is not null and x.deleted_at is null and e.deleted_at is null order by a.ano desc, e.data_inicio nulls first`, [grupo]);
  return r.rows;
}

export async function listaEspera(db: PGlite, grupo: SlugGrupo, ano: number, eventoId: string | null = null): Promise<Espera> {
  const config = await db.query<ConfigEspera>(
    `select ${CONFIG} from lista_espera_config x where ${DO_ANO}`, [grupo, ano, eventoId]);
  const pessoas = await db.query<PessoaEspera>(
    `select id, linha, nome, to_char(data_nascimento, 'YYYY-MM-DD') as "dataNascimento", nascimento_escrito as "nascimentoEscrito", genero, telefone,
       responsavel_nome as "responsavelNome", responsavel_telefone as "responsavelTelefone", to_char(chamada_em, 'YYYY-MM-DD') as "chamadaEm"
     from lista_espera where ${DO_ANO} order by linha, nome`, [grupo, ano, eventoId]);
  return { config: config.rows[0] ?? SEM_CONFIG, pessoas: pessoas.rows };
}

export async function salvarEspera(db: PGlite, grupo: SlugGrupo, ano: number, mudancas: Partial<ConfigEspera>, eventoId: string | null = null): Promise<void> {
  const campos = Object.keys(mudancas) as (keyof ConfigEspera)[];
  if (!campos.length) return;
  const colunas = campos.map((c) => COLUNAS_CONFIG[c]);
  await db.transaction(async (tx) => {
    await tx.query(
      `insert into lista_espera_config (id, grupo_id, ano_id, evento_id, ${colunas.join(', ')}) values ($1, $2, $3, $4, ${colunas.map((_, i) => `$${i + 5}`).join(', ')})
       on conflict (${UNICA}) do update set ${colunas.map((c) => `${c} = excluded.${c}`).join(', ')}, deleted_at = null`,
      [crypto.randomUUID(), await idDoGrupo(tx, grupo), await idDoAno(tx, ano), eventoId, ...campos.map((c) => mudancas[c])]);
  });
}

/** A mesma pessoa: nome e nascimento (sem ele, o celular). */
const chave = (p: NovaEspera) => `${normalizar(p.nome)}|${p.dataNascimento ?? p.responsavelTelefone ?? p.telefone ?? ''}`;

export async function guardarEspera(db: PGlite, grupo: SlugGrupo, ano: number, pessoas: NovaEspera[], nomePlanilha: string, eventoId: string | null = null): Promise<number> {
  // Quem respondeu mais de uma vez fica no lugar da primeira resposta, com os dados da última.
  const unicas = new Map<string, NovaEspera>();
  for (const p of pessoas) unicas.set(chave(p), { ...p, linha: unicas.get(chave(p))?.linha ?? p.linha });
  return db.transaction(async (tx) => {
    const grupoId = await idDoGrupo(tx, grupo);
    const anoId = await idDoAno(tx, ano);
    const ja = new Set((await tx.query<{ chave: string }>(`select chave from lista_espera where grupo_id = $1 and ano_id = $2 and evento_id is not distinct from $3`, [grupoId, anoId, eventoId])).rows.map((x) => x.chave));
    for (const [k, p] of unicas) {
      await tx.query(
        `insert into lista_espera (id, grupo_id, ano_id, chave, linha, nome, data_nascimento, nascimento_escrito, telefone, responsavel_nome, responsavel_telefone, genero, evento_id)
         values ($1, $2, $3, $4, $5, $6, $7::date, $8, $9, $10, $11, $12, $13)
         on conflict (${UNICA}, chave) do update set linha = excluded.linha, nome = excluded.nome, data_nascimento = excluded.data_nascimento,
           nascimento_escrito = excluded.nascimento_escrito, telefone = excluded.telefone, responsavel_nome = excluded.responsavel_nome, responsavel_telefone = excluded.responsavel_telefone, genero = excluded.genero`,
        [crypto.randomUUID(), grupoId, anoId, k, p.linha, p.nome, p.dataNascimento, p.nascimentoEscrito, p.telefone, p.responsavelNome, p.responsavelTelefone, p.genero, eventoId]);
    }
    await tx.query(
      `insert into lista_espera_config (id, grupo_id, ano_id, nome_planilha, evento_id, lida_em) values ($1, $2, $3, $4, $5, now())
       on conflict (${UNICA}) do update set nome_planilha = excluded.nome_planilha, lida_em = now(), deleted_at = null`,
      [crypto.randomUUID(), grupoId, anoId, nomePlanilha, eventoId]);
    return [...unicas.keys()].filter((k) => !ja.has(k)).length;
  });
}

export async function marcarChamada(db: PGlite, id: string, dia: string | null): Promise<void> {
  await db.query(`update lista_espera set chamada_em = $2::date where id = $1`, [id, dia]);
}

export async function tirarDaEspera(db: PGlite, id: string, tirar: boolean): Promise<void> {
  await db.query(`update lista_espera set deleted_at = ${tirar ? 'now()' : 'null'} where id = $1`, [id]);
}
