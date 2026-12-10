// Regras da aba Equipe: agrupar por ministério, contar e escolher quem vem marcado ao trazer o ano anterior.
import { ErroAmigavel, type CandidatoEquipe, type EquipeDoGrupo, type LinhaEquipe, type MembroEquipe, type MinisterioEquipe, type PapelEquipe } from '../../core/dados/tipos';

/** Roda uma mudança na equipe; mostra o "Desfazer" se algo mudou. Devolve se deu certo. */
export type Executar = (acao: () => Promise<LinhaEquipe[]>, texto: string) => Promise<boolean>;

/** Texto de erro para a tela: as mensagens nossas já são simples; qualquer outra vira uma frase genérica. */
export const textoDoErro = (e: unknown) => (e instanceof ErroAmigavel ? e.message : 'Não consegui salvar. Nada mudou; tente de novo.');

export const PAPEIS_ESCOLHA: PapelEquipe[] = ['servo', 'coord_ministerio', 'coord_geral'];

export interface Secao { ministerio: MinisterioEquipe | null; nome: string; membros: MembroEquipe[] }

/** "Sem ministério" primeiro (é o que falta resolver), depois cada ministério na ordem do grupo. Encerrado só aparece se ainda tem gente. */
export function secoes(eq: EquipeDoGrupo): Secao[] {
  const sem = eq.membros.filter((m) => m.ministerioId === null);
  const lista: Secao[] = [];
  if (sem.length) lista.push({ ministerio: null, nome: 'Sem ministério', membros: sem });
  for (const m of eq.ministerios) {
    const membros = eq.membros.filter((x) => x.ministerioId === m.id);
    if (m.encerrado && !membros.length) continue;
    lista.push({ ministerio: m, nome: m.encerrado ? `${m.nome} (encerrado)` : m.nome, membros });
  }
  return lista;
}

export function resumo(eq: EquipeDoGrupo) {
  const pessoas = new Set(eq.membros.map((m) => m.pessoaId));
  const sem = new Set(eq.membros.filter((m) => m.ministerioId === null).map((m) => m.pessoaId));
  return { servos: pessoas.size, semMinisterio: sem.size, ministerios: eq.ministerios.filter((m) => !m.encerrado).length };
}

/** Quem vem marcado ao trazer a equipe do ano anterior: todos, menos quem a coordenação recomendou pausar ou trocar de grupo. */
export const vemMarcado = (c: CandidatoEquipe) => c.recomendacao !== 'pausar' && c.recomendacao !== 'trocar_grupo';
