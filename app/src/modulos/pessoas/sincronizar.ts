// Sincronização das planilhas conectadas. Só lê a planilha; nunca escreve nela.
// Entra sozinho: resposta de gente nova, ou de quem já existe e não contradiz a ficha.
// Espera alguém conferir: "parece ser a mesma pessoa?" e resposta diferente do que está na ficha.
// Nos grupos com a tela Inscrições, as respostas da turma passam pela triagem e esperam lá (inscricoes/triagem.ts).
import { temInscricoes } from '../../core/dados/base';
import type { RepositorioDados } from '../../core/dados/repositorio';
import { ErroAmigavel, type LinhaImportacao, type NovaInscricao, type PessoaEntrada, type PessoaParecida, type PlanilhaConectada, type RespostaInscricao } from '../../core/dados/tipos';
import type { Planilha } from '../../core/importacao/planilha';
import { confirmarProntas, type RepoInscricoes } from '../inscricoes/carregar';
import { reler, triar } from '../inscricoes/triagem';
import { analisarLinhas, chaveResposta, ehDuvida, impressaoDe } from './analise';
import { assinatura, converterLinha, type CampoFicha } from './campos';
import { diferencas, soVazios, type Diferenca } from './comparar';

type Repo = Pick<RepositorioDados, 'pessoasParecidas' | 'respostasTratadas' | 'registrarSincronizacao' | 'entradaDaPessoa' | 'importar'>;
type RepoSync = Repo & RepoInscricoes & Pick<RepositorioDados, 'anotarInscricoes'>;
export type Leitor = (googleId: string, gid: number | null) => Promise<{ nome: string; planilha: Planilha }>;
export interface Pendente { linha: number; impressao: string; dados: PessoaEntrada; respostas: RespostaInscricao[]; parecidas: PessoaParecida[]; diferencas: Diferenca[]; avisos: string[] }
export interface ResultadoSync { novas: number; atualizadas: number; pendentes: Pendente[]; semNome: number; avisos: number; repetidas: string[]; /** Foram para Inscrições › Para conferir. */ esperando: number }

const pedido = (c: PlanilhaConectada, linhas: LinhaImportacao[], impressoes: string[], esperam?: NovaInscricao[]) => ({
  grupo: c.grupo, ano: c.ano, arquivo: c.nome, assinatura: assinatura(Object.keys(c.mapeamento)), mapeamento: c.mapeamento, linhas,
  tipo: c.tipo, retiro: c.retiro, conexao: { id: c.id, impressoes }, esperam,
});

/** Nomes de quem aparece em mais de uma resposta da planilha (mesmo CPF, ou mesmo nome e nascimento). */
export function respondeuMaisDeUmaVez(planilha: Planilha, mapa: Record<string, CampoFicha>): string[] {
  const vezes = new Map<string, { nome: string; n: number }>();
  planilha.linhas.forEach((l, i) => {
    const x = converterLinha(l, planilha.cabecalhos, mapa, planilha.linhaTitulos + 1 + i);
    if (x.erro) return;
    const k = chaveResposta(x);
    vezes.set(k, { nome: x.dados.nome, n: (vezes.get(k)?.n ?? 0) + 1 });
  });
  return [...vezes.values()].filter((v) => v.n > 1).map((v) => `${v.nome} (${v.n} vezes)`);
}

/** Turma de um grupo com a tela Inscrições: o que tem problema espera lá, sem entrar na turma. */
async function sincronizarInscricoes(dados: RepoSync, c: PlanilhaConectada, planilha: Planilha, impressoes: string[], tratadas: Set<string>, r: ResultadoSync) {
  if (c.inscricoesConferidas && impressoes.every((h) => tratadas.has(h))) return;
  const a = await analisarLinhas(dados, planilha, c.mapeamento as Record<string, CampoFicha>);
  const anotacoes = c.inscricoesConferidas ? [] : await reler(dados, c.grupo, c.ano, a, impressoes, tratadas);
  const t = await triar(dados, c.grupo, c.ano, a, impressoes, (i) => tratadas.has(impressoes[i]));
  a.linhas.forEach((l, i) => { if (!tratadas.has(impressoes[i]) && a.repetidaNaPlanilha[i] == null && l.erro) r.semNome++; });
  if (t.usadas.length) {
    const imp = await dados.importar(pedido(c, t.entram, t.usadas.map((i) => impressoes[i]), t.esperam));
    r.novas = imp.criadas;
    r.atualizadas = imp.atualizadas;
    r.esperando = imp.esperando;
    const { entraram } = t.esperam.some((n) => n.substitui) ? await confirmarProntas(dados, c.grupo, c.ano) : { entraram: 0 };
    r.novas += entraram;
    r.esperando -= entraram;
  }
  if (!c.inscricoesConferidas || t.jaDecididas.length) await dados.anotarInscricoes(c.id, anotacoes, t.jaDecididas.map((i) => impressoes[i]));
}

export async function sincronizar(dados: RepoSync, c: PlanilhaConectada, ler: Leitor): Promise<ResultadoSync> {
  const { planilha } = await ler(c.googleId, c.gid);
  const faltando = Object.entries(c.mapeamento).filter(([k, v]) => v !== 'ignorar' && !planilha.cabecalhos.includes(k)).map(([k]) => k);
  if (faltando.length) throw new ErroAmigavel(`As colunas da planilha mudaram. Não achei: ${faltando.join(', ')}. Desconecte e conecte de novo para conferir as colunas.`);

  const tratadas = await dados.respostasTratadas(c.id);
  const impressoes = await Promise.all(planilha.linhas.map((l) => impressaoDe(l, planilha.cabecalhos, c.mapeamento)));
  const r: ResultadoSync = { novas: 0, atualizadas: 0, pendentes: [], semNome: 0, avisos: 0, esperando: 0, repetidas: respondeuMaisDeUmaVez(planilha, c.mapeamento as Record<string, CampoFicha>) };
  if (c.tipo === 'turma' && temInscricoes(c.grupo)) await sincronizarInscricoes(dados, c, planilha, impressoes, tratadas, r);
  else if (impressoes.some((h) => !tratadas.has(h))) {
    // Analisa a planilha inteira para saber qual é a última resposta de cada pessoa.
    const a = await analisarLinhas(dados, planilha, c.mapeamento as Record<string, CampoFicha>);
    const entram: LinhaImportacao[] = [];
    const marcar: string[] = [];
    for (const [i, l] of a.linhas.entries()) {
      if (tratadas.has(impressoes[i]) || a.repetidaNaPlanilha[i] != null) continue;
      if (l.erro) { r.semNome++; continue; }
      if (l.avisos.length) r.avisos++;
      const p = a.parecidas[i][0];
      const atual = p ? await dados.entradaDaPessoa(p.pessoaId) : null;
      const dif = p && atual && !ehDuvida(p) ? diferencas(atual, l.dados) : [];
      if (p && (ehDuvida(p) || dif.length)) {
        r.pendentes.push({ linha: l.linha, impressao: impressoes[i], dados: l.dados, respostas: l.respostas, parecidas: a.parecidas[i], diferencas: dif, avisos: l.avisos });
        continue;
      }
      entram.push({
        linha: l.linha, dados: p && atual ? soVazios(atual, l.dados) : l.dados,
        decisao: p ? { tipo: 'atualizar', pessoaId: p.pessoaId } : { tipo: 'nova' }, respostas: l.respostas,
      });
      marcar.push(impressoes[i]);
    }
    if (entram.length) {
      const imp = await dados.importar(pedido(c, entram, marcar));
      r.novas = imp.criadas;
      r.atualizadas = imp.atualizadas;
    }
  }
  await dados.registrarSincronizacao(c.id);
  return r;
}

/** nova = outra pessoa; planilha = vale a planilha; app = só completa o que falta; ignorar = não importar. */
export type Escolha = { tipo: 'nova' | 'ignorar' } | { tipo: 'planilha' | 'app'; pessoaId: string };

export async function resolverPendentes(dados: Repo, c: PlanilhaConectada, escolhidas: { pendente: Pendente; escolha: Escolha }[]): Promise<void> {
  const linhas: LinhaImportacao[] = [];
  for (const { pendente: p, escolha: e } of escolhidas) {
    if (e.tipo === 'planilha' || e.tipo === 'app') {
      const d = e.tipo === 'planilha' ? p.dados : soVazios(await dados.entradaDaPessoa(e.pessoaId), p.dados);
      linhas.push({ linha: p.linha, dados: d, decisao: { tipo: 'atualizar', pessoaId: e.pessoaId }, respostas: p.respostas });
    } else linhas.push({ linha: p.linha, dados: p.dados, decisao: { tipo: e.tipo }, respostas: p.respostas });
  }
  if (linhas.length) await dados.importar(pedido(c, linhas, escolhidas.map((x) => x.pendente.impressao)));
}
