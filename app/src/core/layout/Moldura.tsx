import { useEffect, useState, type ReactNode } from 'react';
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom';
import { useRegisterSW } from 'virtual:pwa-register/react';
import { Aviso, Botao, CabecalhoGrupo, SeletorAno, TopoApp } from '../../design-system/componentes';
import { Icone, type NomeIcone } from '../../design-system/icones';
import { useApp } from '../contexto';
import { NOME_PARTICIPANTE, nomeDoGrupo, temRetiros, type SlugGrupo } from '../dados/tipos';
import { ARTIGOS } from '../../modulos/ajuda/artigos';
import { artigoDaTela } from '../../modulos/ajuda/manual';
import { ehNucleo, papelNoGrupo, podeFazerChamada, podeFazerOrcamento, podeMontarSalinhas, podeVerEquipe, podeVerFaltas, podeVerInscricoes, podeVerFinanceiro, rotuloPerfil, type Perfil } from '../permissoes/perfis';

interface ItemMenu { para: string; rotulo: string; icone: NomeIcone }

/** Início do grupo e do Núcleo só ficam marcados na própria página; os outros itens também nas subpáginas (ex.: a ficha em Pessoas). */
const exato = (para: string) => /^\/g\/[a-z]+$/.test(para) || para === '/nucleo';

function itensDoMenu(grupo: SlugGrupo | null, perfil: Perfil | null): ItemMenu[] {
  const nucleo = perfil ? ehNucleo(perfil) : false;
  if (!grupo) {
    // Páginas do Núcleo. Quem coordena um grupo tem um atalho de volta para ele.
    const itens: ItemMenu[] = [];
    if (perfil && perfil.tipo !== 'coord_geral_fanuel') itens.push({ para: `/g/${perfil.grupo}`, rotulo: nomeDoGrupo(perfil.grupo), icone: 'voltar' });
    if (nucleo) {
      itens.push({ para: '/nucleo', rotulo: 'Núcleo', icone: 'fnl' });
      itens.push({ para: '/nucleo/servos', rotulo: 'Servos', icone: 'cruz' });
      itens.push({ para: '/nucleo/filtros', rotulo: 'Filtros', icone: 'listaLupa' });
    }
    itens.push({ para: '/dados', rotulo: 'Dados', icone: 'dados' });
    itens.push({ para: '/ajuda', rotulo: 'Ajuda', icone: 'ajuda' });
    return itens;
  }
  const itens: ItemMenu[] = [
    { para: `/g/${grupo}`, rotulo: 'Início', icone: 'inicio' },
    { para: `/g/${grupo}/cronograma`, rotulo: 'Cronograma', icone: 'calendario' },
  ];
  // Retiros: para todos os perfis do grupo.
  if (temRetiros(grupo)) itens.push({ para: `/g/${grupo}/retiros`, rotulo: 'Retiros', icone: 'chama' });
  itens.push({ para: `/g/${grupo}/pessoas`, rotulo: 'Pessoas', icone: 'pessoas' });
  if (perfil && podeFazerChamada(perfil, grupo)) itens.push({ para: `/g/${grupo}/chamada`, rotulo: 'Chamada', icone: 'check' });
  if (perfil && podeFazerChamada(perfil, grupo)) itens.push({ para: `/g/${grupo}/crismandos`, rotulo: `Meus ${NOME_PARTICIPANTE[grupo].varios.toLowerCase()}`, icone: 'listaLupa' });
  if (perfil && podeVerInscricoes(perfil, grupo)) itens.push({ para: `/g/${grupo}/inscricoes`, rotulo: 'Inscrições', icone: 'prancheta' });
  // Quem monta salinhas mas não vê as inscrições (Acolhida) entra direto nelas.
  else if (perfil && podeMontarSalinhas(perfil, grupo)) itens.push({ para: `/g/${grupo}/inscricoes/salinhas`, rotulo: 'Salinhas', icone: 'prancheta' });
  if (perfil && podeVerFaltas(perfil, grupo)) itens.push({ para: `/g/${grupo}/faltas`, rotulo: 'Faltas', icone: 'alerta' });
  if (perfil && podeVerFaltas(perfil, grupo)) itens.push({ para: `/g/${grupo}/painel`, rotulo: 'Painel', icone: 'painel' });
  itens.push({ para: `/g/${grupo}/carometro`, rotulo: 'Carômetro', icone: 'equipe' });
  if (perfil && podeVerEquipe(perfil)) itens.push({ para: `/g/${grupo}/equipe`, rotulo: 'Equipe', icone: 'cracha' });
  if (perfil && podeVerFinanceiro(perfil, grupo)) itens.push({ para: `/g/${grupo}/financeiro`, rotulo: 'Financeiro', icone: 'dinheiro' });
  if (perfil && podeFazerOrcamento(perfil, grupo)) itens.push({ para: `/g/${grupo}/orcamento`, rotulo: 'Orçamento', icone: 'dinheiro' });
  if (nucleo) itens.push({ para: '/nucleo', rotulo: 'Núcleo', icone: 'fnl' });
  return itens;
}

/** Estrutura comum das telas: topo do Fanuel, faixa do grupo, conteúdo e navegação. */
export function Moldura({ grupo, children }: { grupo: SlugGrupo | null; children: ReactNode }) {
  const { perfil, escolherPerfil, anos, ano, escolherAno } = useApp();
  const navegar = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]); // cada tela abre no topo
  const itens = itensDoMenu(grupo, perfil);
  // O "?" do celular abre o artigo que explica esta tela; sem artigo, a lista da Ajuda.
  const abrirAjuda = (caminho: string) => {
    if (caminho.startsWith('/ajuda')) return navegar('/ajuda');
    const a = artigoDaTela(caminho, ARTIGOS);
    navegar(a ? `/ajuda/${a.slug}` : '/ajuda', { state: { de: caminho } });
  };
  const trocar = () => { escolherPerfil(null); navegar('/'); };
  // O nome FANUEL leva para a tela inicial do perfil: coordenação geral do Fanuel → Núcleo; demais → início do próprio grupo.
  const inicio = perfil ? (perfil.tipo === 'coord_geral_fanuel' ? '/nucleo' : `/g/${perfil.grupo}`) : '/';

  return (
    <div className="app">
      <aside className="app-lateral" aria-label="Menu principal">
        <Link to={inicio} className="app-lateral__marca-link" aria-label="Fanuel: ir para o início">
          <img className="app-lateral__marca" src={`${import.meta.env.BASE_URL}marca/fanuel-palavra-branca.png`} alt="Fanuel" />
        </Link>
        <nav className="app-lateral__nav">
          {itens.map((i) => (
            <NavLink key={i.para} to={i.para} end={exato(i.para)}><Icone nome={i.icone} />{i.rotulo}</NavLink>
          ))}
          {grupo && <NavLink to="/dados"><Icone nome="dados" />Dados</NavLink>}
          {grupo && <NavLink to="/ajuda" state={{ de: pathname }}><Icone nome="ajuda" />Ajuda</NavLink>}
        </nav>
        {perfil && (
          <div className="app-lateral__perfil">
            <span>{rotuloPerfil(perfil)}</span>
            <button type="button" onClick={trocar}><Icone nome="trocar" />Trocar perfil</button>
          </div>
        )}
      </aside>
      <div className="app-principal">
        <div className="app-so-celular"><TopoApp paraInicio={inicio} aoAjuda={() => abrirAjuda(pathname)} /></div>
        {grupo && perfil && <CabecalhoGrupo grupo={grupo} ano={ano} papel={papelNoGrupo(perfil)} aoTrocar={trocar} seletorAno={<SeletorAno escuro anos={anos} ano={ano} aoMudar={escolherAno} id="ano-grupo" />} />}
        <AvisoDemonstracao />
        <AvisoAtualizacao />
        <main className="app-conteudo" id="conteudo">{children}</main>
        {/* Nos grupos, o menu lateral põe Dados à parte; no celular ele entra em Mais. */}
        <BarraInferior itens={grupo ? [...itens, { para: '/dados', rotulo: 'Dados', icone: 'dados' }] : itens} />
      </div>
    </div>
  );
}

const CHAVE_AVISO = 'fanuel.avisoDemoFechado';
function AvisoDemonstracao() {
  const [fechado, setFechado] = useState(() => { try { return sessionStorage.getItem(CHAVE_AVISO) === '1'; } catch { return false; } });
  if (fechado) return null;
  return (
    <div className="app-faixa-aviso">
      <Aviso tipo="info" titulo="Modo demonstração" acao={
        <button className="fnl-topo__icone app-fechar" type="button" aria-label="Fechar aviso" onClick={() => { setFechado(true); try { sessionStorage.setItem(CHAVE_AVISO, '1'); } catch { /* ok */ } }}>
          <Icone nome="x" />
        </button>
      }>
        Os dados estão só neste aparelho. Nada é enviado para a internet.
      </Aviso>
    </div>
  );
}

/** Quando sai uma versão nova do app, mostra "toque para atualizar". */
function AvisoAtualizacao() {
  const { needRefresh: [precisa], updateServiceWorker } = useRegisterSW();
  const [visivel, setVisivel] = useState(false);
  useEffect(() => setVisivel(precisa), [precisa]);
  if (!visivel) return null;
  return (
    <div className="app-faixa-aviso">
      <Aviso tipo="sucesso" titulo="Nova versão disponível" acao={<Botao variante="secundario" onClick={() => updateServiceWorker(true)}>Atualizar</Botao>}>
        Toque em Atualizar para usar a versão mais recente.
      </Aviso>
    </div>
  );
}

/** Barra de baixo do celular: até 5 itens; se houver mais, mostra 4 e o botão "Mais". */
function BarraInferior({ itens }: { itens: ItemMenu[] }) {
  const [aberto, setAberto] = useState(false);
  const cabe = itens.length <= 5;
  const visiveis = cabe ? itens : itens.slice(0, 4);
  const resto = cabe ? [] : itens.slice(4);
  return (
    <>
      {aberto && <div className="app-mais__fundo" onClick={() => setAberto(false)} aria-hidden="true" />}
      {aberto && (
        <div className="app-mais" role="menu" aria-label="Mais opções">
          {resto.map((i) => (
            <NavLink key={i.para} to={i.para} end={exato(i.para)} role="menuitem" onClick={() => setAberto(false)}><Icone nome={i.icone} />{i.rotulo}</NavLink>
          ))}
        </div>
      )}
      <nav className="app-inferior" aria-label="Navegação" style={{ gridTemplateColumns: `repeat(${visiveis.length + (resto.length ? 1 : 0)}, 1fr)` }}>
        {visiveis.map((i) => (
          <NavLink key={i.para} to={i.para} end={exato(i.para)}><Icone nome={i.icone} />{i.rotulo}</NavLink>
        ))}
        {resto.length > 0 && (
          <button type="button" className="app-inferior__mais" aria-expanded={aberto} onClick={() => setAberto((v) => !v)}>
            <Icone nome="menu" />Mais
          </button>
        )}
      </nav>
    </>
  );
}
