import { createHashRouter, Navigate, RouterProvider, useParams } from 'react-router-dom';
import { Aviso } from './design-system/componentes';
import { useApp } from './core/contexto';
import { Moldura } from './core/layout/Moldura';
import { GRUPOS, soServos, type SlugGrupo } from './core/dados/tipos';
import { ehNucleo, grupoInicial, podeEditarPessoas, podeUsarDados, podeVerDados, podeFazerChamada, podeDistribuir, podeFazerOrcamento, podeVerEquipe, podeEditarEquipe, podeMontarSalinhas, podeVerInscricoes, podeVerPresenca, podeVerFinanceiro, podeVerGrupo } from './core/permissoes/perfis';
import { TelaEntrada } from './modulos/entrada/TelaEntrada';
import { InicioGrupo } from './modulos/inicio/InicioGrupo';
import { InicioNucleo } from './modulos/inicio/InicioNucleo';
import { EmBreve } from './modulos/em-breve/EmBreve';
import { DadosAparelho } from './modulos/dados-aparelho/DadosAparelho';
import { Ajuda, ArtigoAjuda } from './modulos/ajuda/Ajuda';
import { ServosNucleo } from './modulos/servos/ServosNucleo';
import { FiltrosProntos } from './modulos/filtros/FiltrosProntos';
import { PaginaRetiro } from './modulos/retiros/PaginaRetiro';
import { Retiros } from './modulos/retiros/Retiros';
import { Distribuir } from './modulos/faltas/Distribuir';
import { Inscricoes } from './modulos/inscricoes/Inscricoes';
import { SoSalinhas } from './modulos/salinhas/SoSalinhas';
import { Faltas } from './modulos/faltas/Faltas';
import { Cronograma } from './modulos/cronograma/Cronograma';
import { Encontros } from './modulos/chamada/Encontros';
import { FazerChamada } from './modulos/chamada/FazerChamada';
import { Pessoas } from './modulos/pessoas/Pessoas';
import { FichaPessoa } from './modulos/pessoas/FichaPessoa';
import { FormularioPessoa } from './modulos/pessoas/FormularioPessoa';
import { Planilhas } from './modulos/pessoas/Planilhas';
import { useSincronizacaoAutomatica } from './modulos/pessoas/estadoSync';
import { TrazerTurma } from './modulos/pessoas/TrazerTurma';
import { Conferencia } from './modulos/pessoas/Conferencia';
import { Carometro } from './modulos/carometro/Carometro';
import { Historico } from './modulos/historico/Historico';
import { Equipe } from './modulos/equipe/Equipe';
import { MontarAno } from './modulos/equipe/MontarAno';

const ehGrupo = (s?: string): s is SlugGrupo => GRUPOS.some((g) => g.slug === s);

/** Rota de grupo: confere o perfil e monta a moldura com a faixa do grupo. */
type PaginaGrupo = 'inicio' | 'cronograma' | 'retiro' | 'carometro' | 'pessoas' | 'conferir' | 'pessoa' | 'pessoa-nova' | 'pessoa-editar' | 'turma' | 'historico' | 'planilhas' | 'chamada' | 'fazer-chamada' | 'faltas' | 'painel' | 'distribuir' | 'equipe' | 'servo-novo' | 'inscricoes' | 'salinhas' | 'financeiro' | 'orcamento' | 'retiros';
/** A aba Chamada: os encontros, a chamada de um deles, as faltas e a divisão entre a secretaria. */
const ABA_CHAMADA: PaginaGrupo[] = ['chamada', 'fazer-chamada', 'faltas', 'distribuir'];
const SO_QUEM_EDITA_PESSOAS: PaginaGrupo[] = ['pessoa-nova', 'pessoa-editar', 'conferir'];
/** As telas de um grupo que fazem parte de Dados. */
const DE_DADOS: PaginaGrupo[] = ['turma', 'historico', 'planilhas'];

/** Nos grupos que por enquanto só têm Servos, estas telas levam para lá. As de ficha e importação continuam, porque também são dos servos. */
const FORA_DOS_SO_SERVOS: PaginaGrupo[] = ['inicio', 'cronograma', 'pessoas', 'carometro', 'retiros', 'retiro', 'financeiro', 'orcamento'];

function RotaGrupo({ pagina }: { pagina: PaginaGrupo }) {
  const { grupo, pessoa, evento } = useParams();
  const { perfil } = useApp();
  const pode = !!perfil && ehGrupo(grupo) && podeEditarPessoas(perfil, grupo);
  useSincronizacaoAutomatica(ehGrupo(grupo) ? grupo : 'crisma', pode);
  if (!perfil) return <Navigate to="/" replace />;
  if (!ehGrupo(grupo) || !podeVerGrupo(perfil, grupo)) return <Navigate to="/" replace />;
  if (soServos(grupo) && FORA_DOS_SO_SERVOS.includes(pagina) && podeVerEquipe(perfil, grupo)) return <Navigate to={`/g/${grupo}/equipe`} replace />;
  if (ABA_CHAMADA.includes(pagina) && !podeFazerChamada(perfil, grupo)) return <Navigate to={`/g/${grupo}`} replace />;
  if (pagina === 'distribuir' && !podeDistribuir(perfil, grupo)) return <Navigate to={`/g/${grupo}/chamada/faltas`} replace />;
  if (pagina === 'painel' && !podeVerPresenca(perfil, grupo)) return <Navigate to={`/g/${grupo}`} replace />;
  if (pagina === 'inscricoes' && !podeVerInscricoes(perfil, grupo)) return <Navigate to={`/g/${grupo}`} replace />;
  if (pagina === 'salinhas' && !podeMontarSalinhas(perfil, grupo)) return <Navigate to={`/g/${grupo}`} replace />;
  if (pagina === 'equipe' && !podeVerEquipe(perfil, grupo)) return <Navigate to={`/g/${grupo}`} replace />;
  if (pagina === 'servo-novo' && !podeEditarEquipe(perfil, grupo)) return <Navigate to={`/g/${grupo}`} replace />;
  if (pagina === 'financeiro' && !podeVerFinanceiro(perfil, grupo)) return <Navigate to={`/g/${grupo}`} replace />;
  if (pagina === 'orcamento' && !podeFazerOrcamento(perfil, grupo)) return <Navigate to={`/g/${grupo}`} replace />;
  if (SO_QUEM_EDITA_PESSOAS.includes(pagina) && !podeEditarPessoas(perfil, grupo)) return <Navigate to={`/g/${grupo}/pessoas`} replace />;
  if (DE_DADOS.includes(pagina) && !podeUsarDados(perfil, grupo)) return <Navigate to={`/g/${grupo}`} replace />;
  // O painel mora no Início; o endereço antigo leva para lá, já aberto.
  if (pagina === 'painel') return <Navigate to={`/g/${grupo}?painel=turma`} replace />;
  // O carômetro do grupo mora em Participantes.
  if (pagina === 'carometro') return <Navigate to={`/g/${grupo}/pessoas?ver=fotos`} replace />;
  return (
    <Moldura grupo={grupo}>
      {pagina === 'inicio' && <InicioGrupo grupo={grupo} />}
      {pagina === 'cronograma' && <Cronograma grupo={grupo} />}
      {pagina === 'retiros' && <Retiros grupo={grupo} />}
      {pagina === 'retiro' && <PaginaRetiro key={evento} grupo={grupo} eventoId={evento!} />}
      {pagina === 'pessoas' && <Pessoas grupo={grupo} />}
      {pagina === 'pessoa' && <FichaPessoa key={pessoa} grupo={grupo} pessoaId={pessoa!} />}
      {pagina === 'pessoa-nova' && <FormularioPessoa grupo={grupo} />}
      {pagina === 'servo-novo' && <FormularioPessoa grupo={grupo} servo />}
      {pagina === 'pessoa-editar' && <FormularioPessoa key={pessoa} grupo={grupo} pessoaId={pessoa!} />}
      {pagina === 'planilhas' && <Planilhas grupo={grupo} />}
      {pagina === 'conferir' && <Conferencia grupo={grupo} />}
      {pagina === 'turma' && <TrazerTurma grupo={grupo} />}
      {pagina === 'historico' && <Historico grupo={grupo} />}
      {pagina === 'chamada' && <Encontros grupo={grupo} />}
      {pagina === 'distribuir' && <Distribuir grupo={grupo} />}
      {pagina === 'faltas' && <Faltas grupo={grupo} />}
      {(pagina === 'inscricoes' || pagina === 'salinhas') && (podeVerInscricoes(perfil, grupo) ? <Inscricoes grupo={grupo} /> : <SoSalinhas grupo={grupo} />)}
      {pagina === 'fazer-chamada' && <FazerChamada key={evento} grupo={grupo} eventoId={evento!} />}
      {pagina === 'financeiro' && <EmBreve titulo="Financeiro" versao="C5" icone="dinheiro">Os orçamentos de todos os ministérios num lugar só: previsto × gasto por ministério, entradas × saídas, saldo e reembolsos pendentes. A coordenação geral aprova cada orçamento.</EmBreve>}
      {pagina === 'orcamento' && <EmBreve titulo="Orçamento" versao="C5" icone="dinheiro">O orçamento do seu ministério: itens previstos, gastos com comprovante e PIX para reembolso. Ele é enviado para a coordenação geral aprovar.</EmBreve>}
      {pagina === 'equipe' && <Equipe grupo={grupo} />}
    </Moldura>
  );
}

function Inicio() {
  const { perfil } = useApp();
  if (!perfil) return <TelaEntrada />;
  const g = grupoInicial(perfil);
  return <Navigate to={g ? `/g/${g}` : '/nucleo'} replace />;
}

function SoNucleo({ children }: { children: React.ReactNode }) {
  const { perfil } = useApp();
  if (!perfil || !ehNucleo(perfil)) return <Navigate to="/" replace />;
  return <Moldura grupo={null}>{children}</Moldura>;
}

function SoDados() {
  const { perfil } = useApp();
  if (!perfil || !podeVerDados(perfil)) return <Navigate to="/" replace />;
  return <Moldura grupo={null}><DadosAparelho /></Moldura>;
}

function Comum({ children }: { children: React.ReactNode }) {
  const { perfil } = useApp();
  if (!perfil) return <Navigate to="/" replace />;
  return <Moldura grupo={null}>{children}</Moldura>;
}

/** Faltas e Meus crismandos já foram abas separadas; hoje o controle fica em Chamada › Faltas. */
function ParaFaltas() {
  return <Navigate to={`/g/${useParams().grupo}/chamada/faltas`} replace />;
}

const router = createHashRouter([
  { path: '/', element: <Inicio /> },
  { path: '/nucleo', element: <SoNucleo><InicioNucleo /></SoNucleo> },
  { path: '/nucleo/servos', element: <SoNucleo><ServosNucleo /></SoNucleo> },
  { path: '/nucleo/montar', element: <SoNucleo><MontarAno /></SoNucleo> },
  { path: '/nucleo/filtros', element: <SoNucleo><FiltrosProntos /></SoNucleo> },
  { path: '/nucleo/carometro', element: <SoNucleo><Carometro /></SoNucleo> },
  { path: '/dados', element: <SoDados /> },
  { path: '/ajuda', element: <Comum><Ajuda /></Comum> },
  { path: '/ajuda/:artigo', element: <Comum><ArtigoAjuda /></Comum> },
  { path: '/g/:grupo', element: <RotaGrupo pagina="inicio" /> },
  { path: '/g/:grupo/cronograma', element: <RotaGrupo pagina="cronograma" /> },
  { path: '/g/:grupo/retiros', element: <RotaGrupo pagina="retiros" /> },
  { path: '/g/:grupo/retiros/:evento', element: <RotaGrupo pagina="retiro" /> },
  { path: '/g/:grupo/pessoas', element: <RotaGrupo pagina="pessoas" /> },
  { path: '/g/:grupo/carometro', element: <RotaGrupo pagina="carometro" /> },
  { path: '/g/:grupo/pessoas/nova', element: <RotaGrupo pagina="pessoa-nova" /> },
  { path: '/dados/:grupo/historico/turma', element: <RotaGrupo pagina="turma" /> },
  { path: '/dados/:grupo/historico', element: <RotaGrupo pagina="historico" /> },
  { path: '/dados/:grupo/planilhas', element: <RotaGrupo pagina="planilhas" /> },
  { path: '/g/:grupo/pessoas/conferir', element: <RotaGrupo pagina="conferir" /> },
  { path: '/g/:grupo/pessoas/:pessoa', element: <RotaGrupo pagina="pessoa" /> },
  { path: '/g/:grupo/pessoas/:pessoa/editar', element: <RotaGrupo pagina="pessoa-editar" /> },
  { path: '/g/:grupo/chamada', element: <RotaGrupo pagina="chamada" /> },
  { path: '/g/:grupo/chamada/:evento', element: <RotaGrupo pagina="fazer-chamada" /> },
  { path: '/g/:grupo/chamada/faltas', element: <RotaGrupo pagina="faltas" /> },
  { path: '/g/:grupo/chamada/faltas/distribuir', element: <RotaGrupo pagina="distribuir" /> },
  // Endereços antigos.
  { path: '/g/:grupo/crismandos/*', element: <ParaFaltas /> },
  { path: '/g/:grupo/painel', element: <RotaGrupo pagina="painel" /> },
  { path: '/g/:grupo/inscricoes', element: <RotaGrupo pagina="inscricoes" /> },
  { path: '/g/:grupo/inscricoes/salinhas', element: <RotaGrupo pagina="salinhas" /> },
  { path: '/g/:grupo/faltas', element: <ParaFaltas /> },
  { path: '/g/:grupo/equipe', element: <RotaGrupo pagina="equipe" /> },
  { path: '/g/:grupo/equipe/nova', element: <RotaGrupo pagina="servo-novo" /> },
  { path: '/g/:grupo/financeiro', element: <RotaGrupo pagina="financeiro" /> },
  { path: '/g/:grupo/orcamento', element: <RotaGrupo pagina="orcamento" /> },
  { path: '*', element: <Navigate to="/" replace /> },
]);

export default function App() {
  const { pronto, erro } = useApp();
  if (erro) return <div className="tela-cheia"><Aviso tipo="erro" titulo="Algo deu errado">{erro}</Aviso></div>;
  if (!pronto) {
    return (
      <div className="tela-cheia carregando-inicial" role="status">
        <img src={`${import.meta.env.BASE_URL}marca/fanuel-chamas.png`} alt="" width={120} />
        <p>Preparando os dados neste aparelho…</p>
      </div>
    );
  }
  return <RouterProvider router={router} />;
}
