// Condições dos filtros por histórico ("caminho do servo"), usadas em Filtros e em Montar o ano.
import { nomeDoGrupo, type Condicao, type RetiroInfo } from '../../core/dados/tipos';

export const TIPOS: { valor: Condicao['tipo']; texto: string }[] = [
  { valor: 'crismou', texto: 'Crismou em' },
  { valor: 'conduziu_celula', texto: 'Foi líder de célula em' },
  { valor: 'participou', texto: 'Participou do retiro' },
  { valor: 'serviu', texto: 'Serviu no retiro' },
  { valor: 'nao_participou', texto: 'Não participou do retiro' },
  { valor: 'nao_serviu', texto: 'Não serviu no retiro' },
  { valor: 'na_equipe', texto: 'Está na equipe de' },
  { valor: 'no_ministerio', texto: 'Serviu no ministério' },
];

/** A condição em frase, como aparece na tela. */
export function descreverCondicao(c: Condicao, retiros: RetiroInfo[]): string {
  if (c.tipo === 'crismou') return `Crismou em ${c.ano}`;
  if (c.tipo === 'conduziu_celula') return `Foi líder de célula em ${c.ano}`;
  if (c.tipo === 'na_equipe') return `Está na equipe de ${nomeDoGrupo(c.grupo)} em ${c.ano}`;
  if (c.tipo === 'no_ministerio') return `Serviu no ministério ${c.ministerio || '…'} (${c.grupo === 'todos' ? 'todos os grupos' : nomeDoGrupo(c.grupo)}) em ${c.ano}`;
  const VERBO = { participou: 'Participou de', serviu: 'Serviu em', nao_participou: 'Não participou de', nao_serviu: 'Não serviu em' } as const;
  const nome = c.serie === 'qualquer'
    ? `qualquer retiro de ${nomeDoGrupo(c.grupo)}`
    : `${retiros.find((r) => r.grupo === c.grupo && r.serie === c.serie)?.nome ?? c.serie} (${nomeDoGrupo(c.grupo)})`;
  return `${VERBO[c.tipo]} ${nome} em ${c.ano}`;
}

/** Filtro guardado neste aparelho. Os mesmos aparecem em Filtros e em Montar a equipe. */
export interface FiltroSalvo { id: string; nome: string; descricao: string; condicoes: Condicao[]; meu?: boolean }
const CHAVE_SALVOS = 'fanuel.filtrosSalvos';
export function lerSalvos(): FiltroSalvo[] {
  try { return JSON.parse(localStorage.getItem(CHAVE_SALVOS) ?? '[]') as FiltroSalvo[]; } catch { return []; }
}
export function gravarSalvos(l: FiltroSalvo[]) {
  try { localStorage.setItem(CHAVE_SALVOS, JSON.stringify(l)); } catch { /* sem armazenamento */ }
}
