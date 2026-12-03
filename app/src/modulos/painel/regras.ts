// Contas do painel, sem tela. Cada indicador tem teste contra contagem independente.
import type { DadosPainel, EncontroPainel, PessoaPainel } from '../../core/dados/tipos';
import { normalizar } from '../../core/importacao/texto';

export interface Item { chave: string; rotulo: string; valor: number; detalhe?: string }

export function filtrar(d: DadosPainel, divisao: string | null): DadosPainel {
  if (!divisao) return d;
  return {
    ...d, pessoas: d.pessoas.filter((p) => p.divisao === divisao),
    eventos: d.eventos.map((e) => ({ ...e, divisoes: e.divisoes[divisao] ? { [divisao]: e.divisoes[divisao] } : {} })),
  };
}

const somar = (e: EncontroPainel) => Object.values(e.divisoes).reduce((s, x) => ({ vieram: s.vieram + x.vieram, total: s.total + x.total }), { vieram: 0, total: 0 });
export interface PresencaEncontro { id: string; data: string; retiro: boolean; titulo: string; vieram: number; total: number; pct: number }
/** Encontros com chamada salva, do mais antigo para o mais novo. */
export function presencaPorEncontro(d: DadosPainel): PresencaEncontro[] {
  return d.eventos.map((e) => ({ e, s: somar(e) })).filter((x) => x.s.total > 0).map(({ e, s }) => ({
    id: e.id, data: e.data, retiro: e.tipo === 'retiro', titulo: e.tipo === 'retiro' ? `Retiro ${e.nome}` : e.conteudo || e.nome, ...s, pct: s.vieram / s.total,
  }));
}
/** Média dos encontros (sem retiros), contando pessoas. Igual à "presença recente" do início. */
export function media(l: PresencaEncontro[]): number | null {
  const e = l.filter((x) => !x.retiro);
  const total = e.reduce((s, x) => s + x.total, 0);
  return total ? e.reduce((s, x) => s + x.vieram, 0) / total : null;
}
/** Últimos `n` encontros e os `n` anteriores. */
export function recente(l: PresencaEncontro[], n = 4): { agora: number | null; antes: number | null } {
  const e = l.filter((x) => !x.retiro);
  return { agora: media(e.slice(-n)), antes: e.length >= 2 * n ? media(e.slice(-2 * n, -n)) : null };
}

/** Média de presença por casa nos últimos `n` encontros. */
export function presencaPorDivisao(d: DadosPainel, n = 4): (Item & { cor: string | null })[] {
  const ult = d.eventos.filter((e) => e.tipo === 'encontro' && Object.keys(e.divisoes).length).slice(-n);
  const nomes = [...new Set(d.pessoas.map((p) => p.divisao))].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
  return nomes.map((nome) => {
    const s = ult.reduce((x, e) => ({ v: x.v + (e.divisoes[nome]?.vieram ?? 0), t: x.t + (e.divisoes[nome]?.total ?? 0) }), { v: 0, t: 0 });
    return { chave: nome, rotulo: nome, valor: s.t ? s.v / s.t : 0, detalhe: s.t ? undefined : 'sem chamada', cor: d.pessoas.find((p) => p.divisao === nome)?.cor ?? null };
  });
}

export const turma = (d: DadosPainel) => {
  const n = (s: PessoaPainel['situacao']) => d.pessoas.filter((p) => p.situacao === s).length;
  return { entraram: d.pessoas.length, atual: n('ativo') + n('crismado'), sairam: n('saiu'), crismaram: n('crismado') };
};

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
/** Saídas por mês, de janeiro até o mês de hoje (ou dezembro, em anos passados). */
export function saidasPorMes(d: DadosPainel, ano: number): { meses: Item[]; semData: number } {
  const s = d.pessoas.filter((p) => p.situacao === 'saiu');
  const ate = d.hoje.startsWith(String(ano)) ? Number(d.hoje.slice(5, 7)) : 12;
  const meses = MESES.slice(0, ate).map((m, i) => ({ chave: m, rotulo: m, valor: s.filter((p) => p.saiuEm?.startsWith(`${ano}-${String(i + 1).padStart(2, '0')}`)).length }));
  return { meses, semData: s.length - meses.reduce((t, m) => t + m.valor, 0) };
}

/** Agrupa textos livres ignorando acento e maiúsculas, com o resto em "Outros". Vazios vão por último. */
export function agrupar(valores: (string | null)[], max = 8, vazio = 'Não informado'): Item[] {
  const m = new Map<string, Item>();
  let semValor = 0;
  for (const v of valores) {
    const k = normalizar(v ?? '');
    if (!k || k === normalizar(vazio)) { semValor++; continue; }
    const x = m.get(k) ?? { chave: k, rotulo: v!.trim(), valor: 0 };
    x.valor++;
    m.set(k, x);
  }
  const l = [...m.values()].sort((a, b) => b.valor - a.valor || a.rotulo.localeCompare(b.rotulo, 'pt-BR'));
  const r = l.length > max + 1 ? l.slice(0, max) : l;
  const resto = l.slice(r.length);
  if (resto.length) r.push({ chave: 'outros*', rotulo: 'Outros', valor: resto.reduce((s, x) => s + x.valor, 0), detalhe: `${resto.length} diferentes` });
  if (semValor) r.push({ chave: 'vazio*', rotulo: vazio, valor: semValor });
  return r;
}

const atuais = (d: DadosPainel) => d.pessoas.filter((p) => p.situacao !== 'saiu');
export function idades(d: DadosPainel): { itens: Item[]; semIdade: number } {
  const l = atuais(d);
  const com = l.map((p) => p.idade).filter((i): i is number => i != null);
  if (!com.length) return { itens: [], semIdade: l.length };
  const [min, max] = [Math.min(...com), Math.max(...com)];
  return { itens: Array.from({ length: max - min + 1 }, (_, i) => ({ chave: String(min + i), rotulo: String(min + i), valor: com.filter((x) => x === min + i).length })), semIdade: l.length - com.length };
}
export const bairros = (d: DadosPainel) => agrupar(atuais(d).map((p) => p.bairro));
export const motivos = (d: DadosPainel) => agrupar(d.pessoas.filter((p) => p.situacao === 'saiu').map((p) => p.motivo), 6, 'Não informou');

export interface SituacaoRetiros { nomes: string[]; futuros: string[]; itens: (Item & { pessoas: PessoaPainel[] })[] }
/** Só retiros que já aconteceram. "Fez todos", "Só o X", "Nenhum". */
export function retiros(d: DadosPainel): SituacaoRetiros {
  const todos = d.eventos.filter((e) => e.tipo === 'retiro');
  const feitos = todos.filter((e) => e.data <= d.hoje);
  const grupos = new Map<string, { rotulo: string; pessoas: PessoaPainel[]; n: number; ordem: number }>();
  for (const p of atuais(d)) {
    const fez = feitos.filter((e) => p.retiros.includes(e.id));
    const rotulo = fez.length === 0 ? 'Nenhum' : fez.length === feitos.length ? (feitos.length === 1 ? `Fez o ${feitos[0].nome}` : feitos.length === 2 ? 'Fez os dois' : 'Fez todos') : `Só ${fez.map((e) => e.nome).join(' e ')}`;
    const g = grupos.get(rotulo) ?? { rotulo, pessoas: [], n: fez.length, ordem: fez.length ? feitos.indexOf(fez[0]) : 0 };
    g.pessoas.push(p);
    grupos.set(rotulo, g);
  }
  return {
    nomes: feitos.map((e) => e.nome), futuros: todos.filter((e) => e.data > d.hoje).map((e) => e.nome),
    itens: feitos.length ? [...grupos.values()].sort((a, b) => b.n - a.n || a.ordem - b.ordem).map((g) => ({ chave: g.rotulo, rotulo: g.rotulo, valor: g.pessoas.length, pessoas: g.pessoas })) : [],
  };
}
