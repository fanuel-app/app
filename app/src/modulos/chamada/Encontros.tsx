import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Carregando, EstadoVazio } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { useBusca } from '../../core/useBusca';
import { dataEscrita, hojeIso } from '../../core/datas';
import type { Encontro, SlugGrupo } from '../../core/dados/tipos';
import { tituloDaData } from '../cronograma/regras';
import { CabecalhoPagina } from '../../core/layout/CabecalhoPagina';

/** Encontros para fazer a chamada: o de hoje em destaque e os que já passaram. As datas são criadas no Cronograma. */
export function Encontros({ grupo }: { grupo: SlugGrupo }) {
  const { dados, versao, ano } = useApp();
  const [lista, setLista] = useState<Encontro[] | null>(null);
  const { falhou, buscar } = useBusca();
  useEffect(() => { setLista(null); return buscar(dados.encontros(grupo, ano), setLista); }, [buscar, dados, grupo, ano, versao]);
  if (falhou || !lista) return <Carregando falhou={falhou} oQue="os encontros" />;

  const hoje = hojeIso();
  const deHoje = lista.filter((e) => e.data === hoje);
  const passados = lista.filter((e) => e.data < hoje);
  const cronograma = <Link to={`/g/${grupo}/cronograma`}>Cronograma</Link>;

  return (
    <div className="tela">
      <CabecalhoPagina titulo="Chamada" />
      {deHoje.length === 0 && <p className="apoio">Não há encontro hoje no {cronograma}. Se faltar um, peça para a coordenação colocar.</p>}
      {deHoje.map((e) => (
        <section key={e.id} className="cartao">
          <p className="sobretitulo">Hoje · {dataEscrita(e.data, 'longo')}</p>
          <h2 className="titulo-2" style={{ margin: 0 }}>{tituloDaData(e)}</h2>
          {e.pregador && <p className="apoio">{e.pregador}</p>}
          <p className="apoio">{situacao(e)}</p>
          <Link to={e.id} className="fnl-btn fnl-btn--principal fnl-btn--largo"><Icone nome="check" />{!e.marcados ? 'Fazer chamada' : e.semMarcar ? 'Continuar chamada' : 'Ver chamada'}</Link>
        </section>
      ))}
      {deHoje.length + passados.length === 0 && <EstadoVazio icone="calendario" titulo={`Nenhum encontro em ${ano} até hoje`}>A chamada abre no dia do encontro.</EstadoVazio>}
      {passados.length > 0 && (
        <>
          <h2 className="titulo-3" style={{ margin: 0 }}>Já passaram</h2>
          <ul className="lista-servos lista-pessoas">
            {passados.map((e) => (
              <li key={e.id}>
                <Link to={e.id} className="lista-servos__linha">
                  <span className="lista-servos__pessoa">
                    <span className="fnl-chamada__nome">{dataEscrita(e.data, 'curto')} · {tituloDaData(e)}</span>
                    <span className="fnl-chamada__apoio">{e.pregador ? `${e.pregador} · ` : ''}{situacao(e)}</span>
                  </span>
                  <Icone nome="seta" className="lista-servos__seta" />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function situacao(e: Encontro): string {
  if (!e.marcados) return 'Sem chamada';
  if (!e.semMarcar) return `${e.presentes} presentes`;
  return e.presentes ? `${e.presentes} presentes · falta salvar ${e.semMarcar}` : 'Chamada começada, falta salvar';
}
