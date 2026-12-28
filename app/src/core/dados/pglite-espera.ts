// Lista de espera no adaptador local. Quem espera não tem ficha: fica só o que respondeu no formulário da espera.
import type { PGlite } from '@electric-sql/pglite';
import { normalizar } from '../importacao/texto';
import { idDoAno, idDoGrupo } from './pglite-pessoas';
import type { SlugGrupo } from './tipos';
import type { ConfigEspera, Espera, NovaEspera, PessoaEspera } from './tipos-espera';

const DO_ANO = `grupo_id = (select id from grupos where slug = $1) and ano_id = (select id from anos where ano = $2) and deleted_at is null`;
const COLUNAS_CONFIG: Record<keyof ConfigEspera, string> = {
  vagas: 'vagas', linkFormulario: 'link_formulario', mensagemResponsavel: 'mensagem_responsavel', mensagemParticipante: 'mensagem_participante', googleId: 'google_id', gid: 'aba_gid', nomePlanilha: 'nome_planilha', lidaEm: 'lida_em',
};
const SEM_CONFIG: ConfigEspera = { vagas: null, linkFormulario: null, mensagemResponsavel: null, mensagemParticipante: null, googleId: null, gid: null, nomePlanilha: null, lidaEm: null };

export async function listaEspera(db: PGlite, grupo: SlugGrupo, ano: number): Promise<Espera> {
  const config = await db.query<ConfigEspera>(
    `select vagas, link_formulario as "linkFormulario", mensagem_responsavel as "mensagemResponsavel", mensagem_participante as "mensagemParticipante", google_id as "googleId", aba_gid::int as gid, nome_planilha as "nomePlanilha", to_char(lida_em, 'YYYY-MM-DD') as "lidaEm"
     from lista_espera_config where ${DO_ANO}`, [grupo, ano]);
  const pessoas = await db.query<PessoaEspera>(
    `select id, linha, nome, to_char(data_nascimento, 'YYYY-MM-DD') as "dataNascimento", nascimento_escrito as "nascimentoEscrito", telefone,
       responsavel_nome as "responsavelNome", responsavel_telefone as "responsavelTelefone", to_char(chamada_em, 'YYYY-MM-DD') as "chamadaEm"
     from lista_espera where ${DO_ANO} order by linha, nome`, [grupo, ano]);
  return { config: config.rows[0] ?? SEM_CONFIG, pessoas: pessoas.rows };
}

export async function salvarEspera(db: PGlite, grupo: SlugGrupo, ano: number, mudancas: Partial<ConfigEspera>): Promise<void> {
  const campos = Object.keys(mudancas) as (keyof ConfigEspera)[];
  if (!campos.length) return;
  const colunas = campos.map((c) => COLUNAS_CONFIG[c]);
  await db.transaction(async (tx) => {
    await tx.query(
      `insert into lista_espera_config (id, grupo_id, ano_id, ${colunas.join(', ')}) values ($1, $2, $3, ${colunas.map((_, i) => `$${i + 4}`).join(', ')})
       on conflict (grupo_id, ano_id) do update set ${colunas.map((c) => `${c} = excluded.${c}`).join(', ')}, deleted_at = null`,
      [crypto.randomUUID(), await idDoGrupo(tx, grupo), await idDoAno(tx, ano), ...campos.map((c) => mudancas[c])]);
  });
}

/** A mesma pessoa: nome e nascimento (sem ele, o celular). */
const chave = (p: NovaEspera) => `${normalizar(p.nome)}|${p.dataNascimento ?? p.responsavelTelefone ?? p.telefone ?? ''}`;

export async function guardarEspera(db: PGlite, grupo: SlugGrupo, ano: number, pessoas: NovaEspera[], nomePlanilha: string): Promise<number> {
  // Quem respondeu mais de uma vez fica no lugar da primeira resposta, com os dados da última.
  const unicas = new Map<string, NovaEspera>();
  for (const p of pessoas) unicas.set(chave(p), { ...p, linha: unicas.get(chave(p))?.linha ?? p.linha });
  return db.transaction(async (tx) => {
    const grupoId = await idDoGrupo(tx, grupo);
    const anoId = await idDoAno(tx, ano);
    const ja = new Set((await tx.query<{ chave: string }>(`select chave from lista_espera where grupo_id = $1 and ano_id = $2`, [grupoId, anoId])).rows.map((x) => x.chave));
    for (const [k, p] of unicas) {
      await tx.query(
        `insert into lista_espera (id, grupo_id, ano_id, chave, linha, nome, data_nascimento, nascimento_escrito, telefone, responsavel_nome, responsavel_telefone)
         values ($1, $2, $3, $4, $5, $6, $7::date, $8, $9, $10, $11)
         on conflict (grupo_id, ano_id, chave) do update set linha = excluded.linha, nome = excluded.nome, data_nascimento = excluded.data_nascimento,
           nascimento_escrito = excluded.nascimento_escrito, telefone = excluded.telefone, responsavel_nome = excluded.responsavel_nome, responsavel_telefone = excluded.responsavel_telefone`,
        [crypto.randomUUID(), grupoId, anoId, k, p.linha, p.nome, p.dataNascimento, p.nascimentoEscrito, p.telefone, p.responsavelNome, p.responsavelTelefone]);
    }
    await tx.query(
      `insert into lista_espera_config (id, grupo_id, ano_id, nome_planilha, lida_em) values ($1, $2, $3, $4, now())
       on conflict (grupo_id, ano_id) do update set nome_planilha = excluded.nome_planilha, lida_em = now(), deleted_at = null`,
      [crypto.randomUUID(), grupoId, anoId, nomePlanilha]);
    return [...unicas.keys()].filter((k) => !ja.has(k)).length;
  });
}

export async function marcarChamada(db: PGlite, id: string, dia: string | null): Promise<void> {
  await db.query(`update lista_espera set chamada_em = $2::date where id = $1`, [id, dia]);
}

export async function tirarDaEspera(db: PGlite, id: string, tirar: boolean): Promise<void> {
  await db.query(`update lista_espera set deleted_at = ${tirar ? 'now()' : 'null'} where id = $1`, [id]);
}
