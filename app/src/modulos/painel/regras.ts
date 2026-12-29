// Contas do painel, sem tela. Cada indicador tem teste contra contagem independente.
import { tituloDoRetiro, type DadosPainel, type PessoaPainel } from '../../core/dados/tipos';
import { normalizar } from '../../core/importacao/texto';

export interface Item { chave: string; rotulo: string; valor: number; detalhe?: string }

export interface PresencaEncontro { id: string; data: string; retiro: boolean; titulo: string; vieram: number; total: number; pct: number }
/** Encontros com chamada salva, do mais antigo para o mais novo. */
export function presencaPorEncontro(d: DadosPainel): PresencaEncontro[] {
  return d.eventos.filter((e) => e.total > 0).map((e) => ({
    id: e.id, data: e.data, retiro: e.tipo === 'retiro', titulo: e.tipo === 'retiro' ? tituloDoRetiro(e.nome) : e.conteudo || e.nome, vieram: e.vieram, total: e.total, pct: e.vieram / e.total,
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

export const turma = (d: DadosPainel) => {
  const n = (s: PessoaPainel['situacao']) => d.pessoas.filter((p) => p.situacao === s).length;
  return { entraram: d.pessoas.length, atual: n('ativo') + n('crismado'), sairam: n('saiu'), crismaram: n('crismado') };
};

const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
/** Saídas por mês, de janeiro até o mês de hoje (ou dezembro, em anos passados). */
export function saidasPorMes(d: DadosPainel, ano: number): { meses: Item[]; semData: number } {
  const s = sairam(d);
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
const sairam = (d: DadosPainel) => d.pessoas.filter((p) => p.situacao === 'saiu');
export interface Idades { itens: Item[]; semIdade: number }
function porIdade(l: (number | null)[]): Idades {
  const com = l.filter((i): i is number => i != null);
  if (!com.length) return { itens: [], semIdade: l.length };
  const [min, max] = [Math.min(...com), Math.max(...com)];
  return { itens: Array.from({ length: max - min + 1 }, (_, i) => ({ chave: String(min + i), rotulo: String(min + i), valor: com.filter((x) => x === min + i).length })), semIdade: l.length - com.length };
}
export const idades = (d: DadosPainel) => porIdade(atuais(d).map((p) => p.idade));
export const idadesAoSair = (d: DadosPainel) => porIdade(sairam(d).map((p) => p.idadeAoSair));
const NOME_GENERO = { feminino: 'Meninas', masculino: 'Meninos' };
export const generos = (d: DadosPainel) => agrupar(atuais(d).map((p) => p.genero && NOME_GENERO[p.genero]));
export const escolas = (d: DadosPainel) => agrupar(atuais(d).map((p) => p.escola));
export const bairros = (d: DadosPainel) => agrupar(atuais(d).map((p) => p.bairro));
export const motivos = (d: DadosPainel) => agrupar(sairam(d).map((p) => p.motivo), 6, 'Não informou');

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

/**
 * Faltas de quem saiu. `media` só conta quem teve alguma marca na chamada.
 * Retiro: de quem ainda estava na turma quando um retiro aconteceu (`pegaramRetiro`), quantos não foram a algum (`faltaramRetiro`).
 * Quem saiu no dia do retiro, ou sem data, só entra se foi: não dá para dizer que faltou. Retiro sem ninguém marcado também não.
 */
export function faltasDeQuemSaiu(d: DadosPainel): { media: number | null; pegaramRetiro: number; faltaramRetiro: number } {
  const faltas = sairam(d).map((p) => p.faltas).filter((f): f is number => f != null);
  const comLista = d.eventos.filter((e) => e.tipo === 'retiro' && e.data <= d.hoje && d.pessoas.some((p) => p.retiros.includes(e.id)));
  const pegaram = sairam(d).map((p) => ({ p, seus: comLista.filter((e) => p.retiros.includes(e.id) || (p.saiuEm != null && e.data < p.saiuEm)) })).filter((x) => x.seus.length);
  return {
    media: faltas.length ? faltas.reduce((s, f) => s + f, 0) / faltas.length : null,
    pegaramRetiro: pegaram.length, faltaramRetiro: pegaram.filter((x) => x.seus.some((e) => !x.p.retiros.includes(e.id))).length,
  };
}
