import { useNavigate } from 'react-router-dom';
import { ChaveVista } from '../../design-system/componentes';
import type { SlugGrupo } from '../../core/dados/tipos';
import { CabecalhoPagina } from '../../core/layout/CabecalhoPagina';

/** Título e as duas partes da aba Chamada. Cada parte tem endereço próprio: voltar da ficha cai na mesma. */
export function CabecalhoChamada({ grupo, vista }: { grupo: SlugGrupo; vista: 'chamada' | 'faltas' }) {
  const navegar = useNavigate();
  return (
    <>
      <CabecalhoPagina titulo="Chamada" />
      <ChaveVista rotulo="O que ver" opcoes={[['chamada', 'Encontros'], ['faltas', 'Faltas']]} valor={vista}
        aoMudar={(v) => navegar(`/g/${grupo}/chamada${v === 'faltas' ? '/faltas' : ''}`)} />
    </>
  );
}
