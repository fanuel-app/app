// Análise das linhas de uma planilha, usada pela importação de arquivo e pelas planilhas conectadas.
import type { RepositorioDados } from '../../core/dados/repositorio';
import type { DecisaoLinha, PessoaParecida } from '../../core/dados/tipos';
import type { Planilha } from '../../core/importacao/planilha';
import { normalizar } from '../../core/importacao/texto';
import { converterLinha, type CampoFicha, type LinhaConvertida } from './campos';

export interface Analise {
  linhas: LinhaConvertida[];
  parecidas: PessoaParecida[][];
  /** Linha repetida dentro da própria planilha: índice da última ocorrência (a que vale). */
  repetidaNaPlanilha: (number | null)[];
}

export const MOTIVO: Record<PessoaParecida['motivo'], string> = {
  cpf: 'mesmo CPF', nome_nascimento: 'mesmo nome e nascimento', cpf_outro_nome: 'mesmo CPF, nome diferente', nome: 'nome parecido',
};
/** Dúvida: o app não junta sozinho, a pessoa decide. */
export const ehDuvida = (p: PessoaParecida) => p.motivo === 'nome' || p.motivo === 'cpf_outro_nome';

/** Duas respostas com a mesma chave são da mesma pessoa. */
export const chaveResposta = (l: Pick<LinhaConvertida, 'dados'>) => (l.dados.cpf ? `cpf:${l.dados.cpf}|${normalizar(l.dados.nome).split(' ')[0]}` : `nome:${normalizar(l.dados.nome)}|${l.dados.dataNascimento ?? ''}`);

/** Impressão digital da resposta (só dos campos usados). Mudou a resposta, muda a impressão. */
export async function impressaoDe(valores: string[], cabecalhos: string[], mapa: Record<string, string>): Promise<string> {
  const usados = cabecalhos.map((c, i) => [mapa[c], valores[i] ?? '']).filter(([c]) => c && c !== 'ignorar').sort(([a], [b]) => a.localeCompare(b));
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(usados)));
  return Array.from(new Uint8Array(h), (b) => b.toString(16).padStart(2, '0')).join('');
}

/** `indices`: só estas linhas da planilha (posição em `planilha.linhas`); sem isso, todas. */
export async function analisarLinhas(dados: Pick<RepositorioDados, 'pessoasParecidas'>, planilha: Planilha, mapa: Record<string, CampoFicha>, indices?: number[]): Promise<Analise> {
  const linhas = (indices ?? planilha.linhas.map((_, i) => i)).map((i) => converterLinha(planilha.linhas[i], planilha.cabecalhos, mapa, planilha.linhaTitulos + 1 + i));
  const parecidas = await dados.pessoasParecidas(linhas.map((l) => l.dados));
  // A pessoa respondeu o formulário duas vezes: fica a última resposta.
  const chave = chaveResposta;
  const ultima = new Map<string, number>();
  linhas.forEach((l, i) => { if (!l.erro) ultima.set(chave(l), i); });
  const repetidaNaPlanilha = linhas.map((l, i) => (!l.erro && ultima.get(chave(l)) !== i ? ultima.get(chave(l))! : null));
  return { linhas, parecidas, repetidaNaPlanilha };
}

export function decisoesIniciais(a: Analise): DecisaoLinha[] {
  return a.linhas.map((l, i): DecisaoLinha => {
    if (l.erro || a.repetidaNaPlanilha[i] != null) return { tipo: 'ignorar' };
    const p = a.parecidas[i][0];
    return p && !ehDuvida(p) ? { tipo: 'atualizar', pessoaId: p.pessoaId } : { tipo: 'nova' };
  });
}
