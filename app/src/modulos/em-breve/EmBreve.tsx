import { EstadoVazio } from '../../design-system/componentes';
import type { NomeIcone } from '../../design-system/icones';

/** Telas que chegam nas próximas versões do protótipo (ver docs/roadmap.md). */
export function EmBreve({ titulo, versao, icone, children }: { titulo: string; versao: string; icone: NomeIcone; children: string }) {
  return (
    <div className="tela">
      <h1 className="titulo-1" style={{ margin: 0 }}>{titulo}</h1>
      <EstadoVazio icone={icone} titulo={`Chega na versão ${versao}`}>{children}</EstadoVazio>
    </div>
  );
}
