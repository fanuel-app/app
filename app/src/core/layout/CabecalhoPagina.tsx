import type { ReactNode } from 'react';
import { SeletorAno } from '../../design-system/componentes';
import { useApp } from '../contexto';

/** Título da página + seletor de ano (o ano vale para o app inteiro). */
export function CabecalhoPagina({ titulo, children }: { titulo: string; children?: ReactNode }) {
  const { anos, ano, escolherAno } = useApp();
  return (
    <div className="cab-pagina">
      <div className="cab-pagina__texto">
        <h1 className="titulo-1" style={{ margin: 0 }}>{titulo}</h1>
        {children && <p className="apoio">{children}</p>}
      </div>
      <SeletorAno anos={anos} ano={ano} aoMudar={escolherAno} id="ano-pagina" />
    </div>
  );
}
