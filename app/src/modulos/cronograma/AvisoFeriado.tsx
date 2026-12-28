import { Icone } from '../../design-system/icones';
import { hojeIso } from '../../core/datas';
import { feriadosPerto } from '../../core/dados/base';
import type { DataDoCronograma, SlugGrupo } from '../../core/dados/tipos';
import { avisosDeFeriado } from '../../core/feriados';
import './cronograma.css';

/** Avisa que o encontro cai num feriado, ou perto de um. É só um aviso: quem decide se tem encontro é a coordenação. */
export function AvisoFeriado({ grupo, d }: { grupo: SlugGrupo; d: Pick<DataDoCronograma, 'tipo' | 'data'> }) {
  if (d.tipo !== 'encontro' || d.data < hojeIso()) return null;
  return avisosDeFeriado(d.data, feriadosPerto(grupo)).map((a) => (
    <span key={a.texto} className="cronograma__feriado"><Icone nome="alerta" />{a.texto}</span>
  ));
}
