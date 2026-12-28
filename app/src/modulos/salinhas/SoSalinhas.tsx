import { useEffect, useState } from 'react';
import { Carregando } from '../../design-system/componentes';
import { useApp } from '../../core/contexto';
import { doGrupo, type SalinhasDoAno, type SlugGrupo } from '../../core/dados/tipos';
import { CabecalhoPagina } from '../../core/layout/CabecalhoPagina';
import { useBusca } from '../../core/useBusca';
import { Salinhas } from './Salinhas';

/** As salinhas para quem as monta mas não vê as inscrições (Acolhida). */
export function SoSalinhas({ grupo }: { grupo: SlugGrupo }) {
  const { dados, ano, versao } = useApp();
  const [info, setInfo] = useState<(SalinhasDoAno & { chave: string }) | null>(null);
  const { falhou, buscar } = useBusca();
  const chave = `${grupo}-${ano}`;
  useEffect(() => buscar(dados.salinhas(grupo, ano), (i) => setInfo({ ...i, chave: `${grupo}-${ano}` })), [buscar, dados, grupo, ano, versao]);
  if (!info || info.chave !== chave) return <Carregando falhou={falhou} oQue="as salinhas" />;
  return (
    <div className="tela inscricoes">
      <CabecalhoPagina titulo="Salinhas">Os subgrupos da catequese {doGrupo(grupo)} em {ano}: nomes, catequistas e crismandos.</CabecalhoPagina>
      <Salinhas grupo={grupo} info={info} />
    </div>
  );
}
