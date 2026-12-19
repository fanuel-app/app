import { LogoChamas } from '../../design-system/componentes';
import { NOME_EXIBIDO, type SlugGrupo } from '../../core/dados/tipos';

/** Primeira página do carômetro impresso, na cor do grupo (sem grupo, a do Fanuel). Não aparece na tela. */
export function CapaImpressao({ grupo, ano, recorte }: { grupo: SlugGrupo | null; ano: number; recorte: string }) {
  return (
    <div className="carometro__capa" style={grupo ? { ['--grupo' as string]: `var(--grupo-${grupo})` } : undefined}>
      <LogoChamas className="carometro__capa-logo" alt="" />
      <p className="carometro__capa-titulo">Carômetro</p>
      <p className={grupo ? `carometro__capa-grupo fnl-nome-${grupo}` : 'carometro__capa-grupo'}>{grupo ? NOME_EXIBIDO[grupo] : 'Fanuel'}</p>
      <p className="carometro__capa-ano">{ano}</p>
      <p className="carometro__capa-recorte">{recorte}</p>
    </div>
  );
}
