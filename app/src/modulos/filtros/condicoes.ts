// Condições dos filtros por histórico ("caminho do servo"), usadas em Filtros e em Montar a equipe.
import { doGrupo, nomeDoGrupo, type Condicao, type FiltroSalvo, type ModoFiltro, type RetiroInfo, type SlugGrupo } from '../../core/dados/tipos';

export type { FiltroSalvo };

/** Tipos que aparecem no montador. Os antigos (um retiro pelo nome) não aparecem mais: viram estes ao abrir. */
export const TIPOS: { valor: Condicao['tipo']; texto: string }[] = [
  { valor: 'crismou', texto: 'Crismou' },
  { valor: 'participou_retiros', texto: 'Foi aos retiros' },
  { valor: 'serviu_retiros', texto: 'Serviu nos retiros' },
  { valor: 'na_celula', texto: 'Frequentou célula' },
  { valor: 'conduziu_celula', texto: 'Foi líder de célula' },
  { valor: 'na_equipe', texto: 'Está na equipe de' },
  { valor: 'sem_equipe', texto: 'Não está em nenhuma equipe' },
  { valor: 'no_ministerio', texto: 'Serviu no ministério' },
];

/** Quantos retiros o grupo teve no ano (os nomes mudam todo ano; a quantidade é o que conta). Sem retiro cadastrado, 2. */
export function retirosNoAno(retiros: RetiroInfo[], grupo: SlugGrupo, ano: number): number {
  return retiros.filter((r) => r.grupo === grupo && r.ano === ano).length || 2;
}

/** As caixinhas de "quantos retiros": do maior para o menor. */
export function opcoesQuantos(total: number): [number, string][] {
  const l: [number, string][] = [];
  for (let n = total; n >= 0; n--) {
    l.push([n, n === 0 ? 'Em nenhum' : n === total && total === 2 ? 'Nos dois' : n === total && total > 2 ? `Em todos (${total})` : n === 1 ? (total > 1 ? 'Só em um' : 'Em um') : `Em ${n}`]);
  }
  return l;
}

function frasesQuantos(verbo: 'foi' | 'serviu', quantos: number[], total: number): string {
  const q = [...new Set(quantos)].sort((a, b) => a - b);
  const em = verbo === 'foi' ? 'a' : 'em';
  const aos = verbo === 'foi' ? 'aos' : 'nos';
  const v = verbo === 'foi' ? 'Foi' : 'Serviu';
  if (q.length === 0) return `${v} ${em} … retiros`;
  if (q.length === 1 && q[0] === 0) return `${verbo === 'foi' ? 'Não foi a' : 'Não serviu em'} nenhum retiro`;
  const todosMenosZero = q[0] === 1 && q.length === total && q.every((n, i) => n === i + 1);
  if (todosMenosZero && total > 1) return `${v} ${em} pelo menos um retiro`;
  if (q.length === 1 && q[0] === total) return total === 2 ? `${v} ${aos} dois retiros` : total === 1 ? `${v} ${em} o retiro` : `${v} ${aos} ${total} retiros`;
  if (q.length === 1 && q[0] === 1) return `${v} ${em} um retiro só`;
  if (q.length === total + 1) return `${v} ou não ${aos} retiros`;
  return `${v} ${em} ${q.map((n) => (n === 0 ? 'nenhum' : String(n))).join(' ou ')} ${q[q.length - 1] > 1 ? 'retiros' : 'retiro'}`;
}

/** A condição em frase, como aparece na tela. */
export function descreverCondicao(c: Condicao, retiros: RetiroInfo[]): string {
  switch (c.tipo) {
    case 'crismou': return c.ano == null ? 'Crismou (em qualquer ano)' : `Crismou em ${c.ano}`;
    case 'conduziu_celula': return `Foi líder de célula em ${c.ano}`;
    case 'na_celula': return `Frequentou célula ${doGrupo(c.grupo)} em ${c.ano}`;
    case 'na_equipe': return `Está na equipe ${doGrupo(c.grupo)} em ${c.ano}`;
    case 'sem_equipe': return `Não está em nenhuma equipe em ${c.ano}`;
    case 'no_ministerio': return `Serviu no ministério ${c.ministerio || '…'} (${c.grupo === 'todos' ? 'todos os grupos' : nomeDoGrupo(c.grupo)}) em ${c.ano}`;
    case 'participou_retiros':
    case 'serviu_retiros':
      return `${frasesQuantos(c.tipo === 'participou_retiros' ? 'foi' : 'serviu', c.quantos, retirosNoAno(retiros, c.grupo, c.ano))} ${doGrupo(c.grupo)} em ${c.ano}`;
    default: {
      const VERBO = { participou: 'Participou de', serviu: 'Serviu em', nao_participou: 'Não participou de', nao_serviu: 'Não serviu em' } as const;
      const nome = c.serie === 'qualquer'
        ? `qualquer retiro ${doGrupo(c.grupo)}`
        : `${retiros.find((r) => r.grupo === c.grupo && r.serie === c.serie)?.nome ?? c.serie} (${nomeDoGrupo(c.grupo)})`;
      return `${VERBO[c.tipo]} ${nome} em ${c.ano}`;
    }
  }
}

/** O filtro todo em uma frase curta (cartão da lista). */
export function descreverFiltro(f: Pick<FiltroSalvo, 'condicoes' | 'modo'>, retiros: RetiroInfo[]): string {
  return f.condicoes.map((c) => descreverCondicao(c, retiros)).join(f.modo === 'alguma' ? ' ou ' : ' · ');
}

/**
 * Condição guardada no formato antigo (um retiro pelo nome) vira "quantos retiros".
 * "Qualquer retiro" = pelo menos um; um retiro pelo nome também vira "pelo menos um", porque os nomes mudam todo ano.
 */
export function atualizarCondicao(c: Condicao): Condicao {
  if (c.tipo === 'participou' || c.tipo === 'serviu') return { tipo: c.tipo === 'participou' ? 'participou_retiros' : 'serviu_retiros', grupo: c.grupo, quantos: [1, 2], ano: c.ano };
  if (c.tipo === 'nao_participou' || c.tipo === 'nao_serviu') return { tipo: c.tipo === 'nao_participou' ? 'participou_retiros' : 'serviu_retiros', grupo: c.grupo, quantos: [0], ano: c.ano };
  return c;
}

/** Filtro pronto: vem do app (não dá para apagar), recalculado para o ano escolhido. */
interface FiltroPronto extends FiltroSalvo { pronto: true; descricao: string }

/**
 * Filtros prontos para planejar o ano escolhido (`ano`): olham o que aconteceu no ano anterior.
 * Ex.: com 2027 escolhido, "Podem dar célula de Crisma em 2027" = serviram na Persê em 2026.
 */
export function filtrosProntos(ano: number): FiltroPronto[] {
  const antes = ano - 1;
  const f = (id: string, nome: string, descricao: string, condicoes: Condicao[]): FiltroPronto => ({ id, nome, descricao, condicoes, modo: 'todas' as ModoFiltro, pronto: true });
  return [
    f('servir-perse', `Podem servir na Persê em ${ano}`,
      `Crismaram, foram aos dois retiros do Goff em ${antes} e não serviram na Persê em ${antes}.`,
      [{ tipo: 'crismou', ano: null }, { tipo: 'participou_retiros', grupo: 'goff', quantos: [2], ano: antes }, { tipo: 'serviu_retiros', grupo: 'perse', quantos: [0], ano: antes }]),
    f('celula-crisma', `Podem dar célula de Crisma em ${ano}`,
      `Serviram em pelo menos um retiro da Persê em ${antes}.`,
      [{ tipo: 'serviu_retiros', grupo: 'perse', quantos: [1, 2], ano: antes }]),
    f('dois-perse', `Serviram nos dois retiros da Persê em ${antes}`,
      'Mude as caixinhas para ver quem serviu em um só.',
      [{ tipo: 'serviu_retiros', grupo: 'perse', quantos: [2], ano: antes }]),
    f('dois-crisma', `Foram aos dois retiros da Crisma em ${antes}`,
      `Kerigma e Jovens Sarados de ${antes}.`,
      [{ tipo: 'participou_retiros', grupo: 'crisma', quantos: [2], ano: antes }]),
    f('lideres-livres', `Líderes de célula sem equipe em ${ano}`,
      `Foram líderes de célula em ${antes} e ainda não estão em nenhuma equipe de ${ano}.`,
      [{ tipo: 'conduziu_celula', ano: antes }, { tipo: 'sem_equipe', ano }]),
    f('crismou-sumiu', 'Crismaram e não voltaram',
      `Crismaram em ${antes - 1} e não foram a nenhum retiro do Goff em ${antes}. Para convidar a voltar.`,
      [{ tipo: 'crismou', ano: antes - 1 }, { tipo: 'participou_retiros', grupo: 'goff', quantos: [0], ano: antes }]),
  ];
}

// ---------- Filtros guardados no aparelho (antes do banco) ----------
// Eles passam para o banco na primeira vez que a tela abre (ver `carregarFiltrosSalvos`).
const CHAVE_SALVOS = 'fanuel.filtrosSalvos';

/** Os filtros que ficaram guardados no aparelho, já no formato novo. */
function filtrosDoAparelho(): FiltroSalvo[] {
  try {
    const l = JSON.parse(localStorage.getItem(CHAVE_SALVOS) ?? '[]') as { id: string; nome: string; condicoes: Condicao[] }[];
    return l.map((f) => ({ id: f.id, nome: f.nome, condicoes: f.condicoes.map(atualizarCondicao), modo: 'todas' }));
  } catch {
    return [];
  }
}

/** Filtros salvos do banco. Na primeira vez, traz os que estavam só no aparelho (e só depois limpa o aparelho). */
export async function carregarFiltrosSalvos(dados: { filtrosSalvos(): Promise<FiltroSalvo[]>; salvarFiltro(f: FiltroSalvo): Promise<void> }): Promise<FiltroSalvo[]> {
  const doAparelho = filtrosDoAparelho();
  for (const f of doAparelho) await dados.salvarFiltro(f);
  if (doAparelho.length) try { localStorage.removeItem(CHAVE_SALVOS); } catch { /* sem armazenamento */ }
  return (await dados.filtrosSalvos()).map((f) => ({ ...f, condicoes: f.condicoes.map(atualizarCondicao) }));
}
