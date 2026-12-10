// Resumo da "Caminhada no Fanuel" (histórico da ficha): função pura sobre os itens do histórico.
import type { ItemHistorico, SlugGrupo } from '../../core/dados/tipos';

export interface ResumoCaminhada { anos: number; retiros: number; anosServindo: number }

/** Anos com algum registro, retiros (feitos ou servidos) e anos em que a pessoa esteve numa equipe. */
export function resumoCaminhada(historico: ItemHistorico[]): ResumoCaminhada {
  const anos = (f: (h: ItemHistorico) => boolean) => new Set(historico.filter(f).map((h) => h.ano)).size;
  return {
    anos: anos(() => true),
    retiros: historico.filter((h) => h.tipo === 'retiro_participante' || h.tipo === 'retiro_servo').length,
    anosServindo: anos((h) => h.tipo === 'equipe'),
  };
}

/** O que a pessoa é no grupo e no ano da tela: a turma primeiro, senão a equipe. */
export function papelNoAno(historico: ItemHistorico[], grupo: SlugGrupo, ano: number): ItemHistorico | undefined {
  const doAno = historico.filter((h) => h.ano === ano && h.grupo === grupo);
  return doAno.find((h) => h.tipo === 'turma') ?? doAno.find((h) => h.tipo === 'equipe');
}

/** Os itens agrupados por ano, do mais recente para o mais antigo (o histórico já vem nessa ordem). */
export function porAno(historico: ItemHistorico[]): [number, ItemHistorico[]][] {
  return [...new Set(historico.map((h) => h.ano))].map((a) => [a, historico.filter((h) => h.ano === a)]);
}
