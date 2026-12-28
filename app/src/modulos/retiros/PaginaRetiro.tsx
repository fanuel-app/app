import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Carregando, EstadoVazio } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { useBusca } from '../../core/useBusca';
import { periodo } from '../../core/datas';
import type { RetiroComInscritos, SlugGrupo } from '../../core/dados/tipos';
import { ParticipantesRetiro } from './ParticipantesRetiro';
import './retiros.css';

/** A página de um retiro. Por enquanto, só os participantes; a equipe e as outras partes entram aqui. */
export function PaginaRetiro({ grupo, eventoId }: { grupo: SlugGrupo; eventoId: string }) {
  const { dados, versao, ano } = useApp();
  const [r, setR] = useState<RetiroComInscritos | null | undefined>();
  const { falhou, buscar } = useBusca();
  useEffect(() => buscar(dados.retiro(eventoId), setR), [buscar, dados, versao, eventoId]);
  if (falhou || r === undefined) return <Carregando falhou={falhou} oQue="o retiro" />;

  const voltar = <Link to={`/g/${grupo}/retiros`} className="voltar"><Icone nome="voltar" />Retiros</Link>;
  // Com um retiro aberto, dá para trocar o ano no alto da tela.
  if (!r || r.grupo !== grupo || r.ano !== ano) {
    return <div className="tela">{voltar}<EstadoVazio icone="chama" titulo={r?.grupo === grupo ? `Este retiro é de ${r.ano}` : 'Retiro não encontrado'}>Toque em Retiros para ver os de {ano}.</EstadoVazio></div>;
  }
  return (
    <div className="tela">
      {voltar}
      <div>
        <h1 className="titulo-1" style={{ margin: 0 }}>{r.nome}</h1>
        <p className="apoio" style={{ margin: 0 }}>{periodo(r.data, r.dataFim)}</p>
      </div>
      <ParticipantesRetiro grupo={grupo} retiro={r} />
    </div>
  );
}
