import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Aviso, Botao, EtiquetaGrupo, LogoChamas } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { useBusca } from '../../core/useBusca';
import { CabecalhoPagina } from '../../core/layout/CabecalhoPagina';
import { GRUPOS, soServos, type ResumoGrupo } from '../../core/dados/tipos';
import { passoDoAno } from '../equipe/regras';

/** Início do Núcleo: todos os grupos lado a lado. */
export function InicioNucleo() {
  const { dados, versao, ano, anos, atualizarEstado, escolherAno } = useApp();
  const navegar = useNavigate();
  const ultimoAno = Math.max(ano, ...anos);
  const [concluida, setConcluida] = useState<boolean | null>(null);
  const { falhou: semPasso, buscar: buscarPasso } = useBusca();
  useEffect(() => buscarPasso(dados.montagemConcluida(ultimoAno), setConcluida), [buscarPasso, dados, versao, ultimoAno]);
  const passo = concluida == null ? null : passoDoAno(ultimoAno, new Date(), concluida);
  /** Abre o ano seguinte para todos os grupos e vai direto para a montagem. */
  const [naoComecou, setNaoComecou] = useState(false);
  const comecar = async () => {
    if (!passo) return;
    setNaoComecou(false);
    try { await dados.comecarAno(passo.ano); } catch (e) { console.error(e); setNaoComecou(true); return; }
    await atualizarEstado();
    escolherAno(passo.ano);
    navegar('/nucleo/montar');
  };
  const [resumos, setResumos] = useState<ResumoGrupo[]>([]);
  const { falhou, buscar } = useBusca();
  useEffect(() => buscar(Promise.all(GRUPOS.map((g) => dados.resumoGrupo(g.slug, ano))), setResumos), [buscar, dados, versao, ano]);

  return (
    <div className="tela">
      <CabecalhoPagina titulo="Núcleo">Todos os grupos do Fanuel em {ano}. O Núcleo são as coordenações gerais dos grupos e o coordenador geral do Fanuel.</CabecalhoPagina>
      {(falhou || semPasso) && <Aviso tipo="erro" titulo="Não consegui abrir os números do Núcleo">Recarregue a página.</Aviso>}
      {naoComecou && passo && <Aviso tipo="erro" titulo={`Não consegui começar ${passo.ano}`}>Tente de novo.</Aviso>}
      {passo?.acao === 'comecar' && (
        <div className="aviso-ano">
          <Aviso tipo="info" titulo={`Planejar ${passo.ano}`} acao={<Botao variante="secundario" onClick={comecar}>Começar</Botao>} />
        </div>
      )}
      {passo?.acao === 'montar' && (
        <Link to="/nucleo/montar" className="cartao atalho-servos" onClick={() => escolherAno(passo.ano)}>
          <Icone nome="cruz" className="atalho-servos__icone" />
          <span style={{ flex: 1 }}>
            <span className="titulo-3" style={{ display: 'block' }}>Montar a equipe de {passo.ano}</span>
            <span className="apoio">Todos os grupos num lugar só: quem serviu no ano anterior, os servos novos e quem ainda não tem equipe</span>
          </span>
          <Icone nome="seta" className="lista-grupos__seta" />
        </Link>
      )}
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
                  {falhou ? '' : r ? (r.participantesAtivos > 0 && !soServos(g.slug) ? `${r.participantesAtivos} participantes · ${r.servos} servos` : `${r.servos} servos`) : '…'}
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
