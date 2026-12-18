// Separa as respostas de uma planilha: o que entra direto na turma e o que espera alguém conferir em Inscrições.
// Usada pelas planilhas conectadas e pela importação de arquivo, só nos grupos com a tela Inscrições.
import type { AnotacaoInscricao, DecisaoLinha, Inscricao, LinhaImportacao, NovaInscricao, PessoaEntrada, SlugGrupo } from '../../core/dados/tipos';
import { chaveResposta, ehDuvida, type Analise } from '../pessoas/analise';
import type { LinhaConvertida } from '../pessoas/campos';
import { diferencas, soVazios, vazio } from '../pessoas/comparar';
import { montarContexto, type RepoInscricoes } from './carregar';
import { avaliar } from './regras';

export interface Triagem {
  entram: LinhaImportacao[];
  esperam: NovaInscricao[];
  /** Posições (na análise) do que entrou ou espera. */
  usadas: number[];
  /** Posições de respostas de quem não foi aceito, sem nada de novo: não voltam. */
  jaDecididas: number[];
}

/** Compara uma resposta com a inscrição que já existe. Campo igual ao original, ou já corrigido no app, não é novidade. */
function trazNovidade(i: Inscricao, l: LinhaConvertida): boolean {
  const original = i.original;
  if (diferencas(i.dados, l.dados, original).length) return true;
  const campos = Object.keys(l.dados) as (keyof PessoaEntrada)[];
  return campos.some((c) => c !== 'responsaveis' && c !== 'consentimentoDados' && c !== 'consentimentoImagem' && !vazio(l.dados[c]) && vazio(i.dados[c]))
    || (!i.dados.responsaveis?.some((r) => r.telefone) && !!l.dados.responsaveis?.some((r) => r.telefone));
}

/** Respostas anteriores da mesma pessoa, na mesma planilha, com algum dado diferente da última. */
function respostasAnteriores(a: Analise, indice: number, ignorar: (i: number) => boolean): PessoaEntrada[] {
  return a.linhas.filter((_, i) => a.repetidaNaPlanilha[i] === indice && !ignorar(i)).map((l) => l.dados).filter((d) => diferencas(d, a.linhas[indice].dados).length > 0);
}

/**
 * `impressoes`: impressão digital de cada linha. `pular`: linhas já tratadas.
 * `decisoes`: o que a pessoa escolheu na importação de arquivo (na planilha conectada não há escolha).
 */
export async function triar(dados: RepoInscricoes, grupo: SlugGrupo, ano: number, a: Analise, impressoes: string[], pular: (i: number) => boolean, decisoes?: DecisaoLinha[]): Promise<Triagem> {
  const r: Triagem = { entram: [], esperam: [], usadas: [], jaDecididas: [] };
  const doAno = await dados.inscricoes(grupo, ano);
  const conhecidas = new Set(doAno.impressoes);
  const tratada = (i: number) => pular(i) || conhecidas.has(impressoes[i]);
  const chaveDaInscricao = (i: Inscricao) => chaveResposta({ dados: i.original ?? i.dados });
  const esperando = new Map(doAno.inscricoes.filter((i) => !i.naTurma && !i.decisao).map((i) => [chaveDaInscricao(i), i]));
  const recusadas = new Map(doAno.inscricoes.filter((i) => i.decisao === 'nao_aceita').flatMap((i) => [[chaveDaInscricao(i), i], ...(i.pessoaId ? [[i.pessoaId, i]] : [])] as [string, Inscricao][]));
  const naTurma = new Set(doAno.inscricoes.filter((i) => i.naTurma).map((i) => i.pessoaId));

  const novas: { indice: number; n: NovaInscricao; inscricao: Inscricao }[] = [];
  for (const [i, l] of a.linhas.entries()) {
    if (l.erro || a.repetidaNaPlanilha[i] != null || decisoes?.[i].tipo === 'ignorar') continue;
    if (tratada(i)) { if (!pular(i)) r.jaDecididas.push(i); continue; }
    const certa = a.parecidas[i].find((p) => !ehDuvida(p));
    const recusada = recusadas.get(chaveResposta(l)) ?? (certa && recusadas.get(certa.pessoaId));
    if (recusada && !trazNovidade(recusada, l)) { r.jaDecididas.push(i); continue; }
    // Só conta como escolha o que o app perguntou (dúvida); a ficha certa o app achou sozinho.
    const d = decisoes?.[i];
    const escolhida = d?.tipo === 'atualizar' && d.pessoaId !== certa?.pessoaId ? d.pessoaId : null;
    const antes = esperando.get(chaveResposta(l));
    const anteriores = [
      ...(certa && naTurma.has(certa.pessoaId) ? [] : respostasAnteriores(a, i, tratada)),
      ...(antes ? [...antes.anteriores, ...(diferencas(antes.dados, l.dados, antes.original).length ? [antes.dados] : [])] : []),
    ];
    const n: NovaInscricao = {
      linha: l.linha, impressao: impressoes[i], dados: l.dados, respostas: l.respostas, lidos: l.lidos, anteriores,
      diferentesDe: d?.tipo === 'nova' ? a.parecidas[i].map((p) => p.pessoaId) : [], pessoaId: escolhida, substitui: antes?.id,
    };
    novas.push({
      indice: i, n,
      inscricao: {
        ...n, id: `nova:${i}`, pessoaId: escolhida, diferentesDe: [...n.diferentesDe, ...(antes?.diferentesDe ?? [])], naTurma: false, ativa: false, original: null,
        decisao: null, motivo: null, motivoTexto: null, decididaEm: null,
      },
    });
  }

  const trocadas = new Set(novas.map((x) => x.n.substitui));
  const todas = [...doAno.inscricoes.filter((i) => !i.id || !trocadas.has(i.id)), ...novas.map((x) => x.inscricao)];
  const itens = new Map(novas.length ? avaliar(todas, doAno.regra, await montarContexto(dados, grupo, ano, todas)).map((x) => [x.chave, x]) : []);
  for (const { indice, n, inscricao } of novas) {
    const item = itens.get(inscricao.id!)!;
    r.usadas.push(indice);
    // Quem já esperava é trocado pela resposta nova e, se não sobrou problema, entra logo em seguida.
    if (item.problemas.length || n.substitui) { r.esperam.push(n); continue; }
    const base = { linha: n.linha!, respostas: n.respostas };
    if (n.pessoaId) r.entram.push({ ...base, dados: n.dados, decisao: { tipo: 'atualizar', pessoaId: n.pessoaId } });
    else if (item.fichaId) r.entram.push({ ...base, dados: soVazios(await dados.entradaDaPessoa(item.fichaId), n.dados), decisao: { tipo: 'atualizar', pessoaId: item.fichaId } });
    else r.entram.push({ ...base, dados: n.dados, decisao: { tipo: 'nova' }, diferentesDe: n.diferentesDe });
  }
  return r;
}

/**
 * Planilha conectada antes da tela Inscrições: relê as respostas que já entraram, uma vez só, e anota os dados errados e as
 * respostas repetidas de quem está na turma. Ninguém sai da turma.
 */
export async function reler(dados: RepoInscricoes, grupo: SlugGrupo, ano: number, a: Analise, impressoes: string[], tratadas: Set<string>): Promise<AnotacaoInscricao[]> {
  const naTurma = new Map((await dados.inscricoes(grupo, ano)).inscricoes.filter((i) => i.naTurma && !i.id).map((i) => [i.pessoaId!, i]));
  return a.linhas.flatMap((l, i) => {
    if (l.erro || a.repetidaNaPlanilha[i] != null || !tratadas.has(impressoes[i])) return [];
    const ficha = naTurma.get(a.parecidas[i].find((p) => !ehDuvida(p))?.pessoaId ?? '');
    if (!ficha) return [];
    const anteriores = respostasAnteriores(a, i, () => false).filter((d) => diferencas(ficha.dados, d).length > 0);
    return l.lidos.length || anteriores.length ? [{ pessoaId: ficha.pessoaId!, linha: l.linha, impressao: impressoes[i], lidos: l.lidos, anteriores }] : [];
  });
}
