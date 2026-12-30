import { useApp } from '../../core/contexto';
import { hojeIso } from '../../core/datas';
import type { RetiroComInscritos, SlugGrupo } from '../../core/dados/tipos';
import type { Espera } from '../../core/dados/tipos-espera';
import { Aviso } from '../../design-system/componentes';
import type { ItemEspera } from '../inscricoes/espera';
import { ListaEspera } from '../inscricoes/ListaEspera';
import { contaDasVagas, contarVagasDoRetiro, daParaChamar, filasPorGenero, jaComecou, quemChamar } from './vagas';

/** Quem espera vaga no retiro, meninas e meninos em filas separadas. */
export function EsperaDoRetiro({ grupo, retiro, espera, fila, aoMudar }: {
  grupo: SlugGrupo; retiro: RetiroComInscritos; espera: Espera; fila: ItemEspera[]; aoMudar: () => Promise<void>;
}) {
  const { dados } = useApp();
  const { config } = espera;
  const vagas = contarVagasDoRetiro(config, retiro.inscritos, fila);
  const comecou = jaComecou(retiro, hojeIso());
  return (
    <ListaEspera grupo={grupo} retiro={retiro} repo={dados} espera={espera} secoes={filasPorGenero(fila)} aoMudar={aoMudar}
      resumo={comecou ? <Aviso tipo="info" titulo="O retiro já começou">Quem cancela agora não abre vaga.</Aviso>
        : vagas && <Aviso tipo={daParaChamar(vagas) ? 'sucesso' : 'info'} titulo={quemChamar(vagas)}>{contaDasVagas(config.vagas!, retiro.inscritos.length, vagas)}</Aviso>}
      explicarVagas={(total) => `${retiro.inscritos.length} inscritos agora. ${total >= retiro.inscritos.length ? `Livres: ${total - retiro.inscritos.length}.` : `${retiro.inscritos.length - total} além das vagas.`}`} />
  );
}
