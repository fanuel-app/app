// Regras da chamada, sem tela. Configuração do grupo: chamada_por, limite_faltas, alertas_faltas.
import type { Marca, PessoaChamada, StatusPresenca } from '../../core/dados/tipos';
import { plural } from '../../core/plural';

/** Marca-se quem FALTOU: um toque em quem está sem marca ou presente → falta. Tocar de novo desfaz:
 *  volta a ficar sem marca se a lista ainda não foi salva, ou presente se já foi. */
export const aoTocar = (s: StatusPresenca | null, salva: boolean): StatusPresenca | null => (s === null || s === 'presente' ? 'falta' : salva ? 'presente' : null);
/** Ao salvar, quem ficou sem marca veio. Antes de salvar ninguém conta como presente. */
export const AO_SALVAR: StatusPresenca = 'presente';

export interface AlertaFaltas { texto: string; nivel: 'nada' | 'atencao' | 'grave' }
/** Faltas antes deste encontro. No limite (ou seguidas demais) é atenção; acima do limite é grave. */
export function alertaFaltas(p: Pick<PessoaChamada, 'faltas' | 'seguidas'>, limite: number | null, seguidas: number | null): AlertaFaltas | null {
  if (p.faltas === 0) return null;
  const muitasSeguidas = seguidas != null && p.seguidas >= seguidas;
  const texto = `${plural(p.faltas, 'falta', 'faltas')}${muitasSeguidas ? ` (${p.seguidas} seguidas)` : ''}`;
  if (limite != null && p.faltas > limite) return { texto, nivel: 'grave' };
  if ((limite != null && p.faltas === limite) || muitasSeguidas) return { texto, nivel: 'atencao' };
  return { texto, nivel: 'nada' };
}

export interface Resumo { total: number; presentes: number; faltas: number; justificadas: number; semMarcar: number }
/** Presentes inclui atrasos. Quem saiu só conta se tiver marca. */
export function resumir(pessoas: PessoaChamada[]): Resumo {
  const n = (...s: (StatusPresenca | null)[]) => pessoas.filter((p) => s.includes(p.status)).length;
  return { total: pessoas.length, presentes: n('presente', 'atraso'), faltas: n('falta'), justificadas: n('justificada'), semMarcar: n(null) };
}

/** Divisões (casas, salinhas...) em ordem, com "Sem casa" e parecidos no fim. */
export function divisoes(pessoas: PessoaChamada[]): { nome: string; cor: string | null }[] {
  const m = new Map<string, string | null>();
  for (const p of pessoas) if (!m.has(p.divisao)) m.set(p.divisao, p.cor);
  const fim = (s: string) => (s.startsWith('Sem ') ? 1 : 0);
  return [...m].map(([nome, cor]) => ({ nome, cor })).sort((a, b) => fim(a.nome) - fim(b.nome) || a.nome.localeCompare(b.nome, 'pt-BR', { numeric: true }));
}

/** Junta marcas da mesma pessoa, valendo a última. */
export function juntar(fila: Marca[], novas: Marca[]): Marca[] {
  const m = new Map(fila.map((x) => [x.pessoaId, x]));
  for (const x of novas) m.set(x.pessoaId, x);
  return [...m.values()];
}
