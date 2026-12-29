import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAvisoTemporario } from '../../design-system/avisoTemporario';
import { Botao, Carregando, EstadoVazio } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { useBusca } from '../../core/useBusca';
import { periodo } from '../../core/datas';
import { podeEditarEquipeDoRetiro, podeVerEquipeDoRetiro } from '../../core/permissoes/perfis';
import type { RetiroComInscritos, SlugGrupo } from '../../core/dados/tipos';
import { AdicionarNaEquipe } from './AdicionarNaEquipe';
import { EquipeRetiro, type MudancaNaEquipe } from './EquipeRetiro';
import { ParticipantesRetiro } from './ParticipantesRetiro';
import './retiros.css';

/** A página de um retiro, em partes: participantes e, para quem pode ver, a equipe. */
export function PaginaRetiro({ grupo, eventoId }: { grupo: SlugGrupo; eventoId: string }) {
  const { dados, versao, ano, perfil } = useApp();
  const [parte, setParte] = useState<'participantes' | 'equipe'>('participantes');
  const [adicionando, setAdicionando] = useState(false);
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
  const naEquipe = verEquipe && parte === 'equipe';
  return (
    <div className="tela">
      {voltar}
      <div>
        <div className="pessoas-topo">
          <h1 className="titulo-1" style={{ margin: 0 }}>{r.nome}</h1>
          {naEquipe && editarEquipe && r.equipe.length > 0 && <Botao variante="secundario" icone="mais" onClick={() => setAdicionando(true)}>Adicionar</Botao>}
        </div>
        <p className="apoio" style={{ margin: 0 }}>{periodo(r.data, r.dataFim)}</p>
      </div>
      {verEquipe && (
        <div className="faixas faixas--compactas retiros__partes" role="group" aria-label="Partes do retiro">
          {([['participantes', 'Participantes', r.inscritos.length], ['equipe', 'Equipe', r.equipe.length]] as const).map(([chave, nome, n]) => (
            <button key={chave} type="button" className={`faixas__item${parte === chave ? ' faixas__item--ativa' : ''}`} aria-pressed={parte === chave} onClick={() => setParte(chave)}>
              <span className="faixas__nome">{nome}</span><span className="faixas__valor">{n}</span>
            </button>
          ))}
        </div>
      )}
      {naEquipe
        ? <EquipeRetiro grupo={grupo} retiro={r} editar={editarEquipe} feito={feito} setFeito={setFeito} aoAdicionar={() => setAdicionando(true)} />
        : <ParticipantesRetiro grupo={grupo} retiro={r} />}
    </div>
  );
}
