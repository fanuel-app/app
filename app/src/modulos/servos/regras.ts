// Regras da tela de servos do Núcleo: quem passa na busca e nos filtros.
import { buscaCombina, normalizar } from '../../core/importacao/texto';
import type { PapelEquipe, ServicoNoGrupo, ServoResumo, SlugGrupo } from '../../core/dados/tipos';

export interface FiltrosServos { busca: string; grupo: 'todos' | SlugGrupo; ministerio: string; papel: 'todos' | PapelEquipe; variosGrupos: boolean }
export const INICIAL: FiltrosServos = { busca: '', grupo: 'todos', ministerio: 'todos', papel: 'todos', variosGrupos: false };

/** O serviço (num grupo) passa nos filtros de grupo, ministério e papel? */
export function servicoPassa(s: ServicoNoGrupo, f: FiltrosServos): boolean {
  if (f.grupo !== 'todos' && s.grupo !== f.grupo) return false;
  if (f.ministerio !== 'todos' && !s.ministerios.includes(f.ministerio)) return false;
  if (f.papel !== 'todos' && s.papel !== f.papel) return false;
  return true;
}

/** Os filtros de grupo, ministério e papel precisam bater no mesmo serviço da pessoa. */
export const filtrarServos = (servos: ServoResumo[], f: FiltrosServos) => servos.filter((s) =>
  buscaCombina(f.busca, normalizar(s.nome)) &&
  (!f.variosGrupos || s.servicos.length > 1) &&
  s.servicos.some((x) => servicoPassa(x, f)));
