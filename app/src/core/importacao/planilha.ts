// Formato das planilhas que o app lê (só pelo link do Google, ADR-0014) e a lista em CSV que ele deixa baixar.

import { ErroAmigavel } from '../dados/tipos';
import { normalizar } from './texto';

export interface Planilha {
  cabecalhos: string[];
  /** Número da linha dos títulos na planilha (1 = a primeira). */
  linhaTitulos: number;
  /** Todas as linhas como vieram, para planilhas com os títulos em mais de uma linha (a chamada do grupo). */
  tabela: string[][];
  /** Uma lista por linha de respostas, na mesma ordem dos cabeçalhos. */
  linhas: string[][];
}

const preenchidas = (l: string[]) => l.filter((c) => c.trim() !== '').length;
const ehColunaDeNome = (c: string) => /^(nome\b|crismando$)/.test(normalizar(c));

/**
 * Onde estão os títulos: na primeira linha preenchida, a não ser que acima da linha com a coluna do nome só haja
 * um cabeçalho (linhas com menos coisas escritas que ela).
 */
function linhaDosTitulos(tabela: string[][]): number {
  const nome = tabela.slice(0, 8).findIndex((l) => l.some(ehColunaDeNome));
  if (nome > 0 && tabela.slice(0, nome).every((l) => preenchidas(l) < preenchidas(tabela[nome]))) return nome;
  return tabela.findIndex((l) => preenchidas(l) > 0);
}

/** Separa cabeçalho e linhas, tira linhas vazias e completa colunas faltando. */
export function montar(tabela: string[][]): Planilha {
  const inicio = linhaDosTitulos(tabela);
  if (inicio < 0) throw new ErroAmigavel('A planilha está vazia.');
  const cab = tabela[inicio];
  const resto = tabela.slice(inicio + 1).filter((l) => preenchidas(l) > 0);
  // Colunas sem nome ganham "Coluna N"; nomes repetidos ganham um número.
  const vistos = new Map<string, number>();
  const cabecalhos = cab.map((c, i) => {
    const base = c.trim() || `Coluna ${i + 1}`;
    const n = (vistos.get(base) ?? 0) + 1;
    vistos.set(base, n);
    return n > 1 ? `${base} (${n})` : base;
  });
  const linhas = resto.map((l) => cabecalhos.map((_, i) => (l[i] ?? '').trim()));
  return { cabecalhos, linhas, linhaTitulos: inicio + 1, tabela };
}

/** Gera CSV para baixar. Usa ";" e BOM para abrir certo no Excel em português e no Google Planilhas. */
export function gerarCsv(cabecalhos: string[], linhas: (string | number | null | undefined)[][]): string {
  const cel = (v: string | number | null | undefined) => {
    const s = v == null ? '' : String(v);
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\uFEFF' + [cabecalhos, ...linhas].map((l) => l.map(cel).join(';')).join('\r\n');
}
