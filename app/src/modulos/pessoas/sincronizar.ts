// Sincronização das planilhas conectadas. Só lê a planilha; nunca escreve nela.
// Entra sozinho: resposta de gente nova, ou de quem já existe e não contradiz a ficha.
// Espera alguém conferir: "parece ser a mesma pessoa?" e resposta diferente do que está na ficha.
import type { RepositorioDados } from '../../core/dados/repositorio';
import type { LinhaImportacao, PessoaEntrada, PessoaParecida, PlanilhaConectada, RespostaInscricao } from '../../core/dados/tipos';
import type { Planilha } from '../../core/importacao/planilha';
import { normalizar } from '../../core/importacao/texto';
import { analisarLinhas, chaveResposta, ehDuvida } from './analise';
import { assinatura, converterLinha, type CampoFicha } from './campos';

type Repo = Pick<RepositorioDados, 'pessoasParecidas' | 'respostasTratadas' | 'registrarSincronizacao' | 'entradaDaPessoa' | 'importar'>;
export type Leitor = (googleId: string, gid: number | null) => Promise<{ nome: string; planilha: Planilha }>;
export interface Diferenca { campo: keyof PessoaEntrada; noApp: string; naPlanilha: string }
export interface Pendente { linha: number; impressao: string; dados: PessoaEntrada; respostas: RespostaInscricao[]; parecidas: PessoaParecida[]; diferencas: Diferenca[]; avisos: string[] }
export interface ResultadoSync { novas: number; atualizadas: number; pendentes: Pendente[]; semNome: number; avisos: number; repetidas: string[] }

const vazio = (v: unknown) => v == null || v === '';

/** Impressão digital da resposta (só dos campos usados). Mudou a resposta, muda a impressão. */
async function impressaoDe(valores: string[], cabecalhos: string[], mapa: Record<string, string>): Promise<string> {
  const usados = cabecalhos.map((c, i) => [mapa[c], valores[i] ?? '']).filter(([c]) => c && c !== 'ignorar').sort(([a], [b]) => a.localeCompare(b));
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(usados)));
  return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** O que a planilha diz de diferente da ficha (os dois preenchidos). Responsáveis: vale o que está no app. */
export function diferencas(atual: PessoaEntrada, nova: PessoaEntrada): Diferenca[] {
  const r: Diferenca[] = [];
  for (const campo of Object.keys(nova) as (keyof PessoaEntrada)[]) {
    // Foto diferente não vira dúvida: fica a do app, e a da planilha só entra se a ficha não tiver.
    if (campo === 'nome' || campo === 'responsaveis' || campo === 'fotoDriveId') continue;
    const a = atual[campo];
    const n = nova[campo];
    if (vazio(a) || vazio(n) || normalizar(String(a)) === normalizar(String(n))) continue;
    r.push({ campo, noApp: String(a), naPlanilha: String(n) });
  }
  return r;
}

/** Só o que falta na ficha. Nada do que já está no app muda. */
function soVazios(atual: PessoaEntrada, nova: PessoaEntrada): PessoaEntrada {
  const r: PessoaEntrada = { nome: atual.nome };
  for (const [k, v] of Object.entries(nova) as [keyof PessoaEntrada, unknown][]) {
    if (k === 'nome' || k === 'responsaveis' || vazio(v) || !vazio(atual[k])) continue;
    (r as unknown as Record<string, unknown>)[k] = v;
  }
  if (!atual.responsaveis?.length && nova.responsaveis?.length) r.responsaveis = nova.responsaveis;
  return r;
}

const pedido = (c: PlanilhaConectada, linhas: LinhaImportacao[], impressoes: string[]) => ({
  grupo: c.grupo, ano: c.ano, arquivo: c.nome, assinatura: assinatura(Object.keys(c.mapeamento)), mapeamento: c.mapeamento, linhas,
  tipo: c.tipo, retiro: c.retiro, conexao: { id: c.id, impressoes },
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

export async function sincronizar(dados: Repo, c: PlanilhaConectada, ler: Leitor): Promise<ResultadoSync> {
  const { planilha } = await ler(c.googleId, c.gid);
  const faltando = Object.entries(c.mapeamento).filter(([k, v]) => v !== 'ignorar' && !planilha.cabecalhos.includes(k)).map(([k]) => k);
  if (faltando.length) throw new Error(`As colunas da planilha mudaram. Não achei: ${faltando.join(', ')}. Desconecte e conecte de novo para conferir as colunas.`);

  const tratadas = await dados.respostasTratadas(c.id);
  const impressoes = await Promise.all(planilha.linhas.map((l) => impressaoDe(l, planilha.cabecalhos, c.mapeamento)));
  const r: ResultadoSync = { novas: 0, atualizadas: 0, pendentes: [], semNome: 0, avisos: 0, repetidas: respondeuMaisDeUmaVez(planilha, c.mapeamento as Record<string, CampoFicha>) };
  if (impressoes.some((h) => !tratadas.has(h))) {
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
