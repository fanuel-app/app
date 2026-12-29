import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Botao, Carregando, EstadoVazio, EtiquetaGrupo, LogoChamas } from '../../design-system/componentes';
import { hojeIso, periodo } from '../../core/datas';
import { plural } from '../../core/plural';
import { useApp } from '../../core/contexto';
import { useBusca } from '../../core/useBusca';
import { GRUPOS_COM_RETIRO, nomeDoGrupo, type RetiroInfo, type SlugGrupo } from '../../core/dados/tipos';
import { podeEditarCronograma } from '../../core/permissoes/perfis';
import { FormularioData } from '../cronograma/FormularioData';
import { jaPassou, separarRetiros } from './regras';
import './retiros.css';

/** Retiros do grupo no ano escolhido, um cartão para cada. Para a Inter, a lista dos retiros de todos os grupos (ela intercede em todos). */
export function Retiros({ grupo }: { grupo: SlugGrupo }) {
  const { dados, versao, ano, perfil } = useApp();
  const [retiros, setRetiros] = useState<RetiroInfo[] | null>(null);
  const [adicionando, setAdicionando] = useState(false);
  const { falhou, buscar } = useBusca();
  const recarregar = useCallback(async () => { setRetiros(await dados.retiros()); }, [dados]);
  useEffect(() => buscar(dados.retiros(), setRetiros), [buscar, dados, versao]);
  if (falhou || !retiros) return <Carregando falhou={falhou} oQue="os retiros" />;

  const ehInter = grupo === 'inter';
  const editar = !!perfil && !ehInter && podeEditarCronograma(perfil, grupo);
  const doAno = retiros.filter((r) => r.ano === ano && (ehInter ? GRUPOS_COM_RETIRO.includes(r.grupo) : r.grupo === grupo));

  return (
    <div className="tela">
      <div className="pessoas-topo">
        <h1 className="titulo-1" style={{ margin: 0 }}>Retiros</h1>
        {editar && !adicionando && <Botao variante="secundario" icone="mais" onClick={() => setAdicionando(true)}>Adicionar retiro</Botao>}
      </div>
      {adicionando && <div className="cartao"><FormularioData key={ano} grupo={grupo} soTipo="retiro" aoSalvar={async () => { await recarregar(); setAdicionando(false); }} aoFechar={() => setAdicionando(false)} /></div>}
      {doAno.length === 0
        ? !adicionando && <EstadoVazio icone="chama" titulo={`Nenhum retiro em ${ano}`}>{editar ? 'Com a data marcada, o retiro já aparece aqui e no Cronograma.' : 'O retiro aparece aqui quando a coordenação geral marca a data.'}</EstadoVazio>
        : ehInter ? <DaInter retiros={doAno} /> : <Cartoes retiros={doAno} />}
    </div>
  );
}

function Cartoes({ retiros }: { retiros: RetiroInfo[] }) {
  const hoje = hojeIso();
  const { proximo } = separarRetiros(retiros, hoje);
  return (
    <ul className="retiros__cartoes">
      {[...retiros].sort((a, b) => a.data.localeCompare(b.data)).map((r) => {
        const passou = jaPassou(r, hoje);
        const numeros: [string, number][] = [[passou ? 'Participantes' : 'Inscritos', r.participantes], ['Na equipe', r.servos + r.intercessores], ...(r.familias ? [['Famílias', r.familias] as [string, number]] : [])];
        return (
          <li key={r.id}>
            <Link to={r.id} className="retiros__cartao">
              <span className={`retiros__capa fnl-grupo--${r.grupo}`}>
                <span className="retiros__nome">{r.nome}</span>
                <span>{periodo(r.data, r.dataFim)}</span>
                {(passou || r.id === proximo?.id) && <span className="retiros__quando">{passou ? 'Já aconteceu' : 'Próximo'}</span>}
                <LogoChamas branco className="retiros__chamas" alt="" />
              </span>
              <span className="retiros__numeros">
                {numeros.map(([nome, n]) => <span key={nome}><strong>{n}</strong>{nome}</span>)}
              </span>
            </Link>
          </li>
        );
      })}
    </ul>
  );
}

/** O próximo, os seguintes e os que já passaram, recolhidos. Só com o número de intercessores. */
function DaInter({ retiros }: { retiros: RetiroInfo[] }) {
  const { proximo, depois, passados } = separarRetiros(retiros, hojeIso());
  const lista = (rs: RetiroInfo[]) => (
    <ul className="lista-servos lista-pessoas">
      {rs.map((r) => (
        <li key={r.id} className="lista-servos__linha">
          <span className="lista-servos__pessoa">
            <span className="fnl-chamada__nome">{r.nome}</span>
            <span className="fnl-chamada__apoio">{periodo(r.data, r.dataFim)} · {plural(r.intercessores, 'intercessor', 'intercessores')}</span>
          </span>
          <EtiquetaGrupo grupo={r.grupo}>{nomeDoGrupo(r.grupo)}</EtiquetaGrupo>
        </li>
      ))}
    </ul>
  );
  return (
    <>
      {proximo && lista([proximo, ...depois])}
      {passados.length > 0 && (proximo
        ? <details className="retiros__passados"><summary>Já aconteceram ({passados.length})</summary>{lista(passados)}</details>
        : lista(passados))}
    </>
  );
}
