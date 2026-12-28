import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Carregando, EstadoVazio, EtiquetaGrupo } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { podeEditarPessoas } from '../../core/permissoes/perfis';
import { hojeIso, periodo } from '../../core/datas';
import { plural } from '../../core/plural';
import { useApp } from '../../core/contexto';
import { useBusca } from '../../core/useBusca';
import { GRUPOS_COM_RETIRO, nomeDoGrupo, type RetiroInfo, type SlugGrupo } from '../../core/dados/tipos';
import { separarRetiros } from './regras';
import './retiros.css';

/**
 * Retiros do grupo no ano escolhido: o próximo em destaque e os que já passaram recolhidos. Tocar abre a página do retiro.
 * Para a Inter, os retiros de todos os grupos (ela intercede em todos), só com o número de intercessores.
 */
export function Retiros({ grupo }: { grupo: SlugGrupo }) {
  const { dados, versao, ano, perfil } = useApp();
  const [retiros, setRetiros] = useState<RetiroInfo[] | null>(null);
  const { falhou, buscar } = useBusca();
  useEffect(() => buscar(dados.retiros(), setRetiros), [buscar, dados, versao]);
  if (falhou || !retiros) return <Carregando falhou={falhou} oQue="os retiros" />;

  const ehInter = grupo === 'inter';
  const editar = !!perfil && podeEditarPessoas(perfil, grupo) && !ehInter;
  const doAno = retiros.filter((r) => r.ano === ano && (ehInter ? GRUPOS_COM_RETIRO.includes(r.grupo) : r.grupo === grupo));
  const { proximo, depois, passados } = separarRetiros(doAno, hojeIso());
  const numeros = (r: RetiroInfo, participante: [string, string]) => (ehInter
    ? [plural(r.intercessores, 'intercessor', 'intercessores')]
    : [r.participantes > 0 && plural(r.participantes, ...participante), r.servos + r.intercessores > 0 && `${r.servos + r.intercessores} na equipe`]).filter(Boolean);
  const lista = (rs: RetiroInfo[], participante: [string, string]) => (
    <ul className="lista-servos lista-pessoas">
      {rs.map((r) => {
        const texto = (
          <span className="lista-servos__pessoa">
            <span className="fnl-chamada__nome">{r.nome}</span>
            <span className="fnl-chamada__apoio">{[periodo(r.data, r.dataFim), ...numeros(r, participante)].join(' · ')}</span>
          </span>
        );
        return (
          <li key={r.id}>
            {ehInter
              ? <div className="lista-servos__linha">{texto}<EtiquetaGrupo grupo={r.grupo}>{nomeDoGrupo(r.grupo)}</EtiquetaGrupo></div>
              : <Link to={r.id} className="lista-servos__linha">{texto}<Icone nome="seta" className="lista-servos__seta" /></Link>}
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="tela">
      <div className="pessoas-topo">
        <h1 className="titulo-1" style={{ margin: 0 }}>Retiros</h1>
        {editar && doAno.length > 0 && <Link to={`/g/${grupo}/pessoas/planilhas`} className="voltar" aria-label="Planilhas de inscrição"><Icone nome="trocar" />Planilha</Link>}
      </div>
      {doAno.length === 0 && <EstadoVazio icone="chama" titulo={`Nenhum retiro em ${ano}`}>Os retiros entram pelo Cronograma ou ao trazer uma planilha de inscrição.</EstadoVazio>}
      {proximo && (ehInter ? lista([proximo], ['inscrito', 'inscritos']) : (
        <Link to={proximo.id} className="cartao retiros__proximo">
          <span className="sobretitulo">Próximo · {periodo(proximo.data, proximo.dataFim)}</span>
          <span className="titulo-2">{proximo.nome}</span>
          <span className="apoio">{numeros(proximo, ['inscrito', 'inscritos']).join(' · ') || 'Ninguém inscrito ainda'}</span>
        </Link>
      ))}
      {depois.length > 0 && lista(depois, ['inscrito', 'inscritos'])}
      {passados.length > 0 && (proximo ? (
        <details className="retiros__passados">
          <summary>Já aconteceram ({passados.length})</summary>
          {lista(passados, ['participante', 'participantes'])}
        </details>
      ) : lista(passados, ['participante', 'participantes']))}
    </div>
  );
}
