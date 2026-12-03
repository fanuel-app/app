// Divisão dos crismandos entre os servos da secretaria, sem tela.
import type { Atribuicao, FaltasPessoa } from '../../core/dados/tipos';

type P = Pick<FaltasPessoa, 'id' | 'nomeBusca' | 'servoId'>;

/**
 * Divide por igual: cada pessoa vai para o servo escolhido com menos gente no total.
 * Quem já tem servo fica com ele, a não ser que `refazer`. Devolve só o que muda.
 */
export function dividir(daLista: P[], todos: P[], servos: string[], refazer = false): Atribuicao[] {
  if (!servos.length) return [];
  const entra = [...daLista].filter((p) => refazer || !p.servoId).sort((a, b) => a.nomeBusca.localeCompare(b.nomeBusca));
  const ids = new Set(entra.map((p) => p.id));
  const carga = new Map(servos.map((s) => [s, todos.filter((p) => p.servoId === s && !ids.has(p.id)).length]));
  const r: Atribuicao[] = [];
  for (const p of entra) {
    const s = servos.reduce((m, x) => (carga.get(x)! < carga.get(m)! ? x : m));
    carga.set(s, carga.get(s)! + 1);
    if (p.servoId !== s) r.push({ pessoaId: p.id, servoId: s });
  }
  return r;
}

/** Servos que já acompanham alguém desta lista. */
export const servosDaLista = (daLista: P[]) => [...new Set(daLista.flatMap((p) => (p.servoId ? [p.servoId] : [])))];
