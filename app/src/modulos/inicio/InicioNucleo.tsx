import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { EtiquetaGrupo, LogoChamas } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { CabecalhoPagina } from '../../core/layout/CabecalhoPagina';
import { GRUPOS, type ResumoGrupo } from '../../core/dados/tipos';

/** Início do Núcleo: todos os grupos lado a lado. */
export function InicioNucleo() {
  const { dados, versao, ano } = useApp();
  const [resumos, setResumos] = useState<ResumoGrupo[]>([]);
  useEffect(() => { Promise.all(GRUPOS.map((g) => dados.resumoGrupo(g.slug, ano))).then(setResumos); }, [dados, versao, ano]);

  return (
    <div className="tela">
      <CabecalhoPagina titulo="Núcleo">Todos os grupos do Fanuel em {ano}. O Núcleo são as coordenações gerais dos grupos e o coordenador geral do Fanuel.</CabecalhoPagina>
      <Link to="/nucleo/servos" className="cartao atalho-servos">
        <LogoChamas className="atalho-servos__logo" alt="" />
        <span style={{ flex: 1 }}>
          <span className="titulo-3" style={{ display: 'block' }}>Servos do Fanuel</span>
          <span className="apoio">Quem serve onde, filtros por grupo e ministério, e as avaliações para o próximo ano</span>
        </span>
        <Icone nome="seta" className="lista-grupos__seta" />
      </Link>
      <ul className="lista-grupos">
        {GRUPOS.map((g) => {
          const r = resumos.find((x) => x.grupo === g.slug);
          return (
            <li key={g.slug}>
              <Link to={`/g/${g.slug}`} className="lista-grupos__item">
                <EtiquetaGrupo grupo={g.slug}>{g.nome}</EtiquetaGrupo>
                <span className="lista-grupos__info">
                  {r ? (r.participantesAtivos > 0 ? `${r.participantesAtivos} participantes · ${r.servos} servos` : `${r.servos} servos`) : '…'}
                </span>
                <Icone nome="seta" className="lista-grupos__seta" />
              </Link>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
