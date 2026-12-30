// Regras do cronograma, sem tela.
import { dataEscrita, periodo } from '../../core/datas';
import { FERIAS, tituloDoRetiro, type DataDoCronograma, type TipoData } from '../../core/dados/tipos';

export const NOME_TIPO: Record<TipoData, string> = { encontro: 'Encontro', retiro: 'Retiro', celebracao: 'Celebração', acao: 'Ação', reuniao: 'Reunião equipe', sem_encontro: 'Não vai ter encontro' };

export const ehFerias = (d: Pick<DataDoCronograma, 'tipo' | 'nome'>) => d.tipo === 'sem_encontro' && d.nome === FERIAS;

/** Encontro que o app criou no dia do grupo e a coordenação ainda não completou. */
export const semTema = (d: Pick<DataDoCronograma, 'tipo' | 'conteudo' | 'pregador'>) => d.tipo === 'encontro' && !d.conteudo && !d.pregador;

/** O que vai acontecer: o tema do encontro, o nome do retiro... */
export function tituloDaData(d: Pick<DataDoCronograma, 'tipo' | 'nome' | 'conteudo' | 'pregador'>): string {
  if (d.tipo === 'encontro') return d.conteudo || (d.pregador ? 'Pregação' : d.nome);
  if (d.tipo === 'sem_encontro') return ehFerias(d) ? FERIAS : 'Sem encontro';
  return d.tipo === 'retiro' ? tituloDoRetiro(d.nome) : d.nome;
}

/** Linha de apoio: quem conduz, até quando vai, onde é. O tipo só entra quando o título não diz. */
export function apoioDaData(d: DataDoCronograma): string {
  if (d.tipo === 'sem_encontro') return [d.nome !== tituloDaData(d) && d.nome, d.dataFim && `até ${dataEscrita(d.dataFim, 'diaMes')}`].filter(Boolean).join(' · ');
  const tipo = d.tipo === 'encontro' || d.tipo === 'retiro' || d.nome.toLowerCase().startsWith(NOME_TIPO[d.tipo].split(' ')[0].toLowerCase()) ? null : NOME_TIPO[d.tipo];
  return [tipo, d.pregador, d.dataFim && `até ${dataEscrita(d.dataFim, 'diaMes')}`, d.local].filter(Boolean).join(' · ');
}

/** Apoio de uma data de vários dias na lista: o período inteiro. O lugar fica de fora, para caber em duas linhas. */
export const apoioDoPeriodo = (d: Pick<DataDoCronograma, 'tipo' | 'nome' | 'conteudo' | 'pregador' | 'data' | 'dataFim'>) =>
  [d.tipo === 'sem_encontro' && d.nome !== tituloDaData(d) && d.nome, periodo(d.data, d.dataFim)].filter(Boolean).join(' · ');

/** O último dia da data: é ele que diz se já passou. */
export const ultimoDia = (d: Pick<DataDoCronograma, 'data' | 'dataFim'>) => d.dataFim ?? d.data;

/** O que falta acontecer (hoje entra), da mais próxima à mais distante, e o que já passou, da mais recente à mais antiga. */
export function separar(datas: DataDoCronograma[], hoje: string): { proximas: DataDoCronograma[]; passadas: DataDoCronograma[] } {
  return { proximas: datas.filter((d) => ultimoDia(d) >= hoje), passadas: datas.filter((d) => ultimoDia(d) < hoje).reverse() };
}

/** A data que ganha destaque, a mesma do Início: a primeira que não é reunião nem dia sem encontro. */
export const emDestaque = (proximas: DataDoCronograma[]) => proximas.find((d) => d.tipo !== 'reuniao' && d.tipo !== 'sem_encontro');

/** Junta as datas por mês, na ordem em que vieram. */
export function porMes(datas: DataDoCronograma[]): { mes: string; datas: DataDoCronograma[] }[] {
  const m = new Map<string, DataDoCronograma[]>();
  for (const d of datas) m.set(d.data.slice(0, 7), [...(m.get(d.data.slice(0, 7)) ?? []), d]);
  return [...m].map(([mes, lista]) => ({ mes, datas: lista }));
}

/** O nome do retiro que ainda não tem nome. Sem a data, vazio. */
export const nomeDoSemestre = (data: string) => (data ? `Retiro ${Number(data.slice(5, 7)) <= 6 ? 1 : 2}º semestre` : '');

type Formato = DataDoCronograma['formato'];
/** Na Crisma, o tema é guardado com o formato na frente ("Pregação: Igreja"), como na planilha de chamadas. */
export function conteudoDoEncontro(formato: Formato, tema: string): string | null {
  const t = tema.trim();
  if (formato === 'salinhas') return t ? `Salinha: ${t}` : 'Salinha';
  return formato === 'pregacao' && t ? `Pregação: ${t}` : t || null;
}
/** O tema sem o formato na frente, para editar. */
export const temaDoEncontro = (conteudo: string | null) => (conteudo ?? '').replace(/^(Pregação|Salinha)(: |$)/, '');
