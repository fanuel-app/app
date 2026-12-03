// Faixas de faltas e situação do acompanhamento, sem tela. As faixas vêm de grupos.config.alertas_faltas.
import type { FaltasPessoa, ResultadoContato } from '../../core/dados/tipos';

export interface Faixa { chave: string; nome: string; nivel: 'atencao' | 'grave'; inclui: (p: Pick<FaltasPessoa, 'faltas' | 'seguidas'>) => boolean }

/** Da mais grave para a mais leve. Com faixas [5, 10] e 3 seguidas: mais de 10 · mais de 5 · 5 faltas · 3 seguidas. */
export function faixasDe(faixas: number[], seguidas: number | null): Faixa[] {
  const f = [...faixas].sort((a, b) => a - b);
  const r: Faixa[] = [];
  [...f].reverse().forEach((n) => r.push({ chave: `mais${n}`, nome: `Mais de ${n}`, nivel: 'grave', inclui: (p) => p.faltas > n }));
  if (f.length) r.push({ chave: `igual${f[0]}`, nome: `${f[0]} faltas`, nivel: 'atencao', inclui: (p) => p.faltas === f[0] });
  if (seguidas) r.push({ chave: 'seguidas', nome: `${seguidas} seguidas`, nivel: 'atencao', inclui: (p) => p.seguidas >= seguidas });
  return r;
}

/** Cada pessoa fica só na faixa mais grave. */
export const faixaDe = (p: Pick<FaltasPessoa, 'faltas' | 'seguidas'>, faixas: Faixa[]): Faixa | null => faixas.find((x) => x.inclui(p)) ?? null;

export type Acompanhamento = 'contatar' | 'de_novo' | 'tentar' | 'contatado' | 'dispensado';
export const NOME_ACOMPANHAMENTO: Record<Acompanhamento, string> = {
  contatar: 'Falta contato', de_novo: 'Faltou de novo', tentar: 'Tentar de novo', contatado: 'Contatado', dispensado: 'Não acompanhar',
};
/** Quem faltou mais depois do contato volta para a lista. "Não acompanhar" não volta. */
export function acompanhamento(p: Pick<FaltasPessoa, 'faltas' | 'ultimoContato'>): Acompanhamento {
  const c = p.ultimoContato;
  if (!c) return 'contatar';
  if (c.resultado === 'dispensado') return 'dispensado';
  if (c.resultado !== 'feito') return 'tentar';
  return p.faltas > c.faltasNaEpoca ? 'de_novo' : 'contatado';
}
export const precisaContato = (a: Acompanhamento) => a === 'contatar' || a === 'de_novo' || a === 'tentar';

export const NOME_RESULTADO: Record<ResultadoContato, string> = { feito: 'Conversei', sem_resposta: 'Não respondeu', retornar: 'Falar de novo depois', dispensado: 'Não precisa acompanhar' };
