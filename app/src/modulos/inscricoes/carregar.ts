// Busca tudo o que a conferência das inscrições precisa e confirma quem não tem mais nenhum problema.
import { confereTurma } from '../../core/dados/base';
import type { RepositorioDados } from '../../core/dados/repositorio';
import type { Inscricao, InscricoesDoAno, SlugGrupo, VoltaInscricoes } from '../../core/dados/tipos';
import { acharRepetidas, avaliar, chaveDe, prontasParaEntrar, type Contexto, type ItemInscricao } from './regras';

export type RepoInscricoes = Pick<RepositorioDados, 'inscricoes' | 'comparacao' | 'pessoasParecidas' | 'entradaDaPessoa' | 'entrarNaTurma'>;
export interface Conferencia extends InscricoesDoAno { itens: ItemInscricao[]; contexto: Contexto }

export async function montarContexto(dados: RepoInscricoes, grupo: SlugGrupo, ano: number, inscricoes: Inscricao[]): Promise<Contexto> {
  const esperando = inscricoes.filter((i) => !i.naTurma && !i.decisao);
  const [comparacao, achadas] = await Promise.all([dados.comparacao(grupo, ano), esperando.length ? dados.pessoasParecidas(esperando.map((i) => i.dados)) : []]);
  const parecidas = new Map(esperando.map((i, n) => [chaveDe(i), achadas[n]]));
  const repetidas = acharRepetidas(inscricoes, comparacao);
  // Fichas de fora da turma que aparecem em alguma comparação.
  const daTurma = new Set(inscricoes.flatMap((i) => [i.id, i.pessoaId]));
  const fora = new Set([...achadas.flat().map((p) => p.pessoaId), ...repetidas.flatMap(({ a, b }) => [a.id, b.id])].filter((id) => !daTurma.has(id)));
  const fichas = new Map(await Promise.all([...fora].map(async (id) => [id, await dados.entradaDaPessoa(id)] as const)));
  return { repetidas, parecidas, fichas, confereTurma: confereTurma(grupo, ano) };
}

export async function conferencia(dados: RepoInscricoes, grupo: SlugGrupo, ano: number): Promise<Conferencia> {
  const doAno = await dados.inscricoes(grupo, ano);
  const contexto = await montarContexto(dados, grupo, ano, doAno.inscricoes);
  return { ...doAno, contexto, itens: avaliar(doAno.inscricoes, doAno.regra, contexto) };
}

/** Põe na turma quem esperava e não tem mais nenhum problema. Chamada depois de toda decisão, mudança de regra e leitura da planilha. */
export async function confirmarProntas(dados: RepoInscricoes, grupo: SlugGrupo, ano: number): Promise<{ entraram: number; volta: VoltaInscricoes | null }> {
  const prontas = prontasParaEntrar((await conferencia(dados, grupo, ano)).itens);
  return { entraram: prontas.length, volta: prontas.length ? await dados.entrarNaTurma(grupo, ano, prontas) : null };
}
