import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAvisoTemporario } from '../../design-system/avisoTemporario';
import { Botao, Carregando, EstadoVazio } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { useBusca } from '../../core/useBusca';
import { periodo } from '../../core/datas';
import { podeContarNosOnibus, podeCuidarDoTransporte, podeEditarCronograma, podeEditarEquipeDoRetiro, podeFazerCredenciamento, podeMontarEscalas, podeMontarFamilias, podeVerEquipeDoRetiro } from '../../core/permissoes/perfis';
import type { RetiroComInscritos, SlugGrupo } from '../../core/dados/tipos';
import { AdicionarNaEquipe } from './AdicionarNaEquipe';
import { ConfigurarEscalas } from './ConfigurarEscalas';
import { EditarRetiro } from './EditarRetiro';
import { EquipeRetiro, type MudancaNaEquipe } from './EquipeRetiro';
import { ConfigurarMesas } from './ConfigurarMesas';
import { CredenciamentoRetiro, type MudancaNoCredenciamento } from './CredenciamentoRetiro';
import { EscalasRetiro, type MudancaNasEscalas } from './EscalasRetiro';
import { EscolherPais } from './EscolherPais';
import { FamiliasRetiro } from './FamiliasRetiro';
import { MontarFamilias, type MudancaNasFamilias } from './MontarFamilias';
import { OnibusRetiro } from './OnibusRetiro';
import { ParticipantesRetiro } from './ParticipantesRetiro';
import { TransporteEquipe } from './TransporteEquipe';
import './retiros.css';

/** A página de um retiro, em partes: participantes e, para quem pode ver, a equipe, as famílias, as escalas e o credenciamento. */
export function PaginaRetiro({ grupo, eventoId }: { grupo: SlugGrupo; eventoId: string }) {
  const { dados, versao, ano, perfil } = useApp();
  const [parte, setParte] = useState<'participantes' | 'equipe' | 'familias' | 'escalas' | 'credenciamento'>('participantes');
  const [editando, setEditando] = useState(false);
  const [adicionando, setAdicionando] = useState(false);
  const [montando, setMontando] = useState(false);
  const [escolhendoPais, setEscolhendoPais] = useState(false);
  const [configurando, setConfigurando] = useState(false);
  const [vendoOnibus, setVendoOnibus] = useState(false);
  const [vendoTransporte, setVendoTransporte] = useState(false);
  const [mudandoMesas, setMudandoMesas] = useState(false);
  const [chegadaFeito, setChegadaFeito] = useAvisoTemporario<MudancaNoCredenciamento>();
  const [escalasFeito, setEscalasFeito] = useAvisoTemporario<MudancaNasEscalas>();
  const [familiasFeito, setFamiliasFeito] = useAvisoTemporario<MudancaNasFamilias>();
  const [feito, setFeito] = useAvisoTemporario<MudancaNaEquipe>();
  const [r, setR] = useState<RetiroComInscritos | null | undefined>();
  const { falhou, buscar } = useBusca();
  useEffect(() => buscar(dados.retiro(eventoId), setR), [buscar, dados, versao, eventoId]);
  if (falhou || r === undefined) return <Carregando falhou={falhou} oQue="o retiro" />;

  const voltar = <Link to={`/g/${grupo}/retiros`} className="voltar"><Icone nome="voltar" />Retiros</Link>;
  // Com um retiro aberto, dá para trocar o ano no alto da tela.
  if (!r || r.grupo !== grupo || r.ano !== ano) {
    return <div className="tela">{voltar}<EstadoVazio icone="chama" titulo={r?.grupo === grupo ? `Este retiro é de ${r.ano}` : 'Retiro não encontrado'}>Toque em Retiros para ver os de {ano}.</EstadoVazio></div>;
  }
  const verEquipe = !!perfil && podeVerEquipeDoRetiro(perfil, grupo);
  const editarEquipe = !!perfil && podeEditarEquipeDoRetiro(perfil, grupo);
  if (adicionando && editarEquipe) return <AdicionarNaEquipe grupo={grupo} retiro={r} aoVoltar={() => setAdicionando(false)}
    aoAdicionar={async (f) => { setR(await dados.retiro(eventoId)); setAdicionando(false); setFeito(f); }} />;
  // Vem da Equipe ou de Montar famílias, e volta para lá.
  if (escolhendoPais && editarEquipe) return <EscolherPais retiro={r} voltarPara={montando ? 'Montar famílias' : 'Equipe'} aoVoltar={() => setEscolhendoPais(false)}
    aoSalvar={async (f) => { setR(await dados.retiro(eventoId)); setEscolhendoPais(false); setFeito(f); }} />;
  const montaFamilias = !!perfil && podeMontarFamilias(perfil, grupo);
  if (montando && montaFamilias) return <MontarFamilias retiro={r} aoEscolherPais={editarEquipe ? () => setEscolhendoPais(true) : undefined} aoVoltar={() => setMontando(false)}
    aoMontar={async (f) => { setR(await dados.retiro(eventoId)); setMontando(false); setFamiliasFeito(f); }} />;
  const montaEscalas = !!perfil && podeMontarEscalas(perfil, grupo);
  if (configurando && montaEscalas) return <ConfigurarEscalas retiro={r} aoVoltar={() => setConfigurando(false)}
    aoSalvar={async (f) => { setR(await dados.retiro(eventoId)); setConfigurando(false); setEscalasFeito(f); }} />;
  const credencia = !!perfil && podeFazerCredenciamento(perfil, grupo);
  if (mudandoMesas && credencia) return <ConfigurarMesas retiro={r} aoVoltar={() => setMudandoMesas(false)} aoSalvar={(f) => { setMudandoMesas(false); setChegadaFeito(f); }} />;
  const transporta = !!perfil && podeCuidarDoTransporte(perfil, grupo);
  const contaNosOnibus = !!perfil && podeContarNosOnibus(perfil, grupo);
  if (vendoOnibus && (verEquipe || credencia)) return <OnibusRetiro retiro={r} podeContar={contaNosOnibus} editar={transporta} aoVoltar={() => setVendoOnibus(false)} />;
  if (vendoTransporte && transporta) return <TransporteEquipe retiro={r} aoVoltar={() => setVendoTransporte(false)} />;
  const partes = [
    ['participantes', 'Participantes', r.inscritos.length],
    ...(verEquipe ? [['equipe', 'Equipe', r.equipe.length], ['familias', 'Famílias', r.familias], ['escalas', 'Escalas', r.escalas]] as const : []),
    ...(verEquipe || credencia ? [['credenciamento', 'Credenciamento', r.chegaram]] as const : []),
  ] as const;
  const editar = !!perfil && podeEditarCronograma(perfil, grupo);
  const naEquipe = verEquipe && parte === 'equipe';
  return (
    <div className="tela">
      {voltar}
      <div>
        <div className="pessoas-topo">
          <h1 className="titulo-1" style={{ margin: 0 }}>{r.nome}</h1>
          {naEquipe && editarEquipe && r.equipe.length > 0 && <Botao variante="secundario" icone="mais" onClick={() => setAdicionando(true)}>Adicionar</Botao>}
        </div>
        <div className="retiros__data">
          <p className="apoio" style={{ margin: 0 }}>{periodo(r.data, r.dataFim)}</p>
          {editar && !editando && <Botao variante="discreto" aria-label="Editar retiro" onClick={() => setEditando(true)}>Editar</Botao>}
        </div>
      </div>
      {editando && editar && <EditarRetiro retiro={r} aoFechar={() => setEditando(false)} aoSalvar={async () => { setR(await dados.retiro(eventoId)); setEditando(false); }} />}
      {partes.length > 1 && (
        <div className="faixas faixas--compactas retiros__partes" role="group" aria-label="Partes do retiro">
          {partes.map(([chave, nome, n]) => (
            <button key={chave} type="button" className={`faixas__item${parte === chave ? ' faixas__item--ativa' : ''}`} aria-pressed={parte === chave} onClick={() => setParte(chave)}>
              <span className="faixas__nome">{nome}</span><span className="faixas__valor">{n}</span>
            </button>
          ))}
        </div>
      )}
      {naEquipe
        ? <EquipeRetiro grupo={grupo} retiro={r} editar={editarEquipe} feito={feito} setFeito={setFeito} aoAdicionar={() => setAdicionando(true)} aoEscolherPais={() => setEscolhendoPais(true)} aoVerTransporte={transporta ? () => setVendoTransporte(true) : undefined} />
        : verEquipe && parte === 'familias' ? <FamiliasRetiro retiro={r} editar={montaFamilias} feito={familiasFeito} setFeito={setFamiliasFeito} aoMontar={() => setMontando(true)} />
        : verEquipe && parte === 'escalas' ? <EscalasRetiro retiro={r} editar={montaEscalas} feito={escalasFeito} setFeito={setEscalasFeito} aoConfigurar={() => setConfigurando(true)} />
        : partes.length > 1 && parte === 'credenciamento' ? <CredenciamentoRetiro retiro={r} editar={credencia} feito={chegadaFeito} setFeito={setChegadaFeito} aoMudarMesas={() => setMudandoMesas(true)} aoVerOnibus={() => setVendoOnibus(true)} />
        : <ParticipantesRetiro grupo={grupo} retiro={r} />}
    </div>
  );
}
