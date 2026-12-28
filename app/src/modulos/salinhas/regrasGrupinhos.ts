// Grupinhos: quem fica junto, separado ou em duplas nas salinhas. Só contas, sem tela.
import type { CrismandoSalinha, Grupinho } from '../../core/dados/tipos';
import { formatarIdade } from '../pessoas/formato';

export const idadeEEscola = (p: CrismandoSalinha) => [p.idade != null && formatarIdade(p.idade), p.escola].filter(Boolean).join(' · ');

/** Em qual salinha está cada pessoa. */
export type Lugares = Map<string, string>;
export const lugaresDe = (crismandos: CrismandoSalinha[]): Lugares => new Map(crismandos.flatMap((p) => (p.salinhaId ? [[p.id, p.salinhaId] as const] : [])));

/** Menos que isso, a regra não faz sentido: dupla só separa a partir de 4. */
export const minimoDe = (regra: Grupinho['regra']) => (regra === 'duplas' ? 4 : 2);

/** O grupinho está fora da regra agora? Quem ainda não tem salinha não conta contra. */
export function foraDaRegra(g: Grupinho, lugares: Lugares): boolean {
  const quantos = new Map<string, number>();
  for (const id of g.pessoas) { const s = lugares.get(id); if (s) quantos.set(s, (quantos.get(s) ?? 0) + 1); }
  const n = [...quantos.values()];
  if (g.regra === 'juntos') return n.length > 1;
  if (g.regra === 'separar') return n.some((x) => x > 1);
  const todosTem = g.pessoas.every((id) => lugares.has(id));
  // Número ímpar tem um trio.
  return n.some((x) => x > 3) || n.filter((x) => x === 3).length > g.pessoas.length % 2 || (todosTem && n.includes(1));
}

/** Os que cumpriam a regra e deixam de cumprir com a mudança. */
export const passamAFicarFora = (grupinhos: Grupinho[], antes: Lugares, depois: Lugares) =>
  grupinhos.filter((g) => !foraDaRegra(g, antes) && foraDaRegra(g, depois));

/** O que o app respeita ao dividir e ao sugerir trocas. `familias`: irmãos que devem ficar separados. */
export interface Vinculos { familias: string[][]; grupinhos: Grupinho[] }

/** Irmãos postos em “Ficar juntos” deixam de ser separados. */
export function vinculosDe(familias: string[][], grupinhos: Grupinho[]): Vinculos {
  const juntos = (a: string, b: string) => grupinhos.some((g) => g.regra === 'juntos' && g.pessoas.includes(a) && g.pessoas.includes(b));
  const pares = familias.flatMap((f) => f.flatMap((a, i) => f.slice(i + 1).filter((b) => !juntos(a, b)).map((b) => [a, b])));
  return { familias: pares, grupinhos };
}

/** De dois em dois, aproveitando quem já está numa salinha; se sobrar um, ele entra numa das duplas. */
function emDuplas(pessoas: string[], lugares: Lugares): string[][] {
  const porSalinha = new Map<string, string[]>();
  for (const id of pessoas) { const s = lugares.get(id); if (s) porSalinha.set(s, [...(porSalinha.get(s) ?? []), id]); }
  const livres = pessoas.filter((id) => !lugares.has(id));
  const prontas = [...porSalinha.values()].map((d) => (d.length === 1 && livres.length ? [...d, livres.shift()!] : d));
  const novas: string[][] = [];
  while (livres.length > 1) novas.push(livres.splice(0, 2));
  if (livres.length) {
    const cabe = [...novas, ...prontas].find((d) => d.length === 2);
    if (cabe) cabe.push(livres[0]); else novas.push(livres);
  }
  return [...prontas, ...novas];
}

/**
 * Traduz os grupinhos para a divisão: blocos que andam juntos e, para cada pessoa, de quem ela fica longe.
 * `pessoas`: a turma, na ordem em que as duplas devem ser formadas.
 */
export function blocosELonges(grupinhos: Grupinho[], pessoas: string[], lugares: Lugares) {
  const blocoDe = new Map<string, string[]>();
  const longe = new Map<string, Set<string>>();
  const unir = (ids: string[]) => {
    const bloco = [...new Set(ids.flatMap((id) => blocoDe.get(id) ?? [id]))];
    for (const id of bloco) blocoDe.set(id, bloco);
  };
  const afastar = (a: string, b: string) => {
    if (a === b) return;
    longe.set(a, (longe.get(a) ?? new Set()).add(b));
    longe.set(b, (longe.get(b) ?? new Set()).add(a));
  };
  const posicao = new Map(pessoas.map((id, i) => [id, i]));
  for (const g of grupinhos) {
    const ids = g.pessoas.filter((id) => posicao.has(id)).sort((a, b) => posicao.get(a)! - posicao.get(b)!);
    if (g.regra === 'juntos') unir(ids);
    else {
      const partes = g.regra === 'duplas' ? emDuplas(ids, lugares) : ids.map((id) => [id]);
      partes.forEach((parte, i) => { unir(parte); for (const outra of partes.slice(i + 1)) for (const a of parte) for (const b of outra) afastar(a, b); });
    }
  }
  return { blocoDe, longe };
}
