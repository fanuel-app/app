import { useCallback, useEffect, useState } from 'react';
import { useAvisoTemporario } from '../../design-system/avisoTemporario';
import { AvisoDesfazer, Botao, Carregando, ChaveVista, EstadoVazio } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { dataEscrita, hojeIso } from '../../core/datas';
import { doGrupo, type DataDoCronograma, type SlugGrupo } from '../../core/dados/tipos';
import { CabecalhoPagina } from '../../core/layout/CabecalhoPagina';
import { podeEditarCronograma } from '../../core/permissoes/perfis';
import { useBusca } from '../../core/useBusca';
import { AvisoFeriado } from './AvisoFeriado';
import { FormularioData } from './FormularioData';
import { apoioDaData, ehFerias, emDestaque, porMes, semTema, separar, tituloDaData } from './regras';
import './cronograma.css';

/** O ano inteiro de encontros é uma lista longa: os outros meses abrem no toque. */
const MESES_A_VISTA = 3;

/** As datas do grupo no ano, por mês. A próxima vem em destaque; as que já passaram ficam em outra aba. */
export function Cronograma({ grupo }: { grupo: SlugGrupo }) {
  const { dados, versao, ano, perfil } = useApp();
  const editar = !!perfil && podeEditarCronograma(perfil, grupo);
  const [datas, setDatas] = useState<DataDoCronograma[] | null>(null);
  /** O id da data aberta para editar, ou "nova". */
  const [aberta, setAberta] = useState<string | null>(null);
  const [verTodas, setVerTodas] = useState(false);
  const [vista, setVista] = useState<'proximas' | 'passadas'>('proximas');
  const [apagada, setApagada] = useAvisoTemporario<DataDoCronograma>();
  const { falhou, buscar } = useBusca();
  useEffect(() => { setDatas(null); setAberta(null); setApagada(null); return buscar(dados.cronograma(grupo, ano), setDatas); }, [buscar, dados, grupo, ano, versao, setApagada]);
  const recarregar = useCallback(async () => { setDatas(await dados.cronograma(grupo, ano)); }, [dados, grupo, ano]);
  if (falhou || !datas) return <Carregando falhou={falhou} oQue="o cronograma" />;

  const { proximas, passadas } = separar(datas, hojeIso());
  const fechar = () => setAberta(null);
  const salvou = async () => { await recarregar(); fechar(); };
  const destaque = emDestaque(proximas);
  const outras = proximas.filter((d) => d !== destaque);
  const formulario = (d: DataDoCronograma) => <FormularioData grupo={grupo} atual={d} aoSalvar={salvou} aoFechar={fechar} aoApagar={async () => { await salvou(); setApagada(d); }} />;
  // Com o ano encerrado só há o que passou: as abas não fazem falta.
  const comAbas = proximas.length > 0 && passadas.length > 0;
  const verPassadas = passadas.length > 0 && (vista === 'passadas' || !comAbas);
  const meses = (lista: DataDoCronograma[], quantos?: number) => porMes(lista).slice(0, quantos).map(({ mes, datas: doMes }) => (
    <section key={mes} className="cronograma__mes">
      <h2 className="titulo-3">{dataEscrita(`${mes}-01`, 'mes')}</h2>
      <ul className="lista-servos">
        {doMes.map((d) => (
          <li key={d.id} className={ehFerias(d) ? 'cronograma__ferias' : undefined}>
            {aberta === d.id
              ? formulario(d)
              : editar
                ? <button type="button" className="lista-servos__linha" onClick={() => setAberta(d.id)}><Linha grupo={grupo} d={d} /><Icone nome="seta" className="lista-servos__seta" /></button>
                : <div className="lista-servos__linha cronograma__so-ver"><Linha grupo={grupo} d={d} /></div>}
          </li>
        ))}
      </ul>
    </section>
  ));

  return (
    <div className="tela" style={{ ['--grupo' as string]: `var(--grupo-${grupo})` }}>
      <div className="pessoas-topo">
        <CabecalhoPagina titulo="Cronograma" />
        {editar && aberta !== 'nova' && <Botao icone="mais" onClick={() => setAberta('nova')}>Adicionar</Botao>}
      </div>
      {apagada && (
        <AvisoDesfazer feito={apagada} mudar={setApagada} titulo={apagada.tipo === 'sem_encontro' ? 'Os encontros voltaram para o cronograma' : `Apagado: ${tituloDaData(apagada)}, ${dataEscrita(apagada.data, 'numerico')}`}
          desfazer={async () => { await dados.restaurarData(apagada.id); await recarregar(); }} />
      )}
      {aberta === 'nova' && <div className="cartao cronograma__nova"><FormularioData grupo={grupo} aoSalvar={async () => { await salvou(); setVista('proximas'); setVerTodas(true); }} aoFechar={fechar} /></div>}
      {datas.length === 0 && aberta !== 'nova' && (
        <EstadoVazio icone="calendario" titulo={`Nenhuma data em ${ano}`}>
          {editar ? 'Coloque os encontros, retiros, celebrações, ações e reuniões do ano.' : `A coordenação ainda não colocou as datas ${doGrupo(grupo)}.`}
        </EstadoVazio>
      )}
      {comAbas && <ChaveVista rotulo="Quais datas" opcoes={[['proximas', 'Próximos'], ['passadas', 'Já passaram']]} valor={vista} aoMudar={(v) => { setVista(v); fechar(); }} />}
      {verPassadas ? (
        <>
          {!comAbas && <p className="apoio">Todas as datas de {ano} já passaram.</p>}
          {meses(passadas)}
        </>
      ) : (
        <>
          {destaque && (
            <section className="cartao cronograma__proxima" aria-label="Próxima data">
              {aberta === destaque.id
                ? formulario(destaque)
                : editar
                  ? <button type="button" className="cronograma__abrir" onClick={() => setAberta(destaque.id)}><Destaque grupo={grupo} d={destaque} /><Icone nome="seta" className="lista-servos__seta" /></button>
                  : <div className="cronograma__abrir"><Destaque grupo={grupo} d={destaque} /></div>}
            </section>
          )}
          {meses(outras, verTodas ? undefined : MESES_A_VISTA)}
          {!verTodas && porMes(outras).length > MESES_A_VISTA && <Botao variante="discreto" className="cronograma__mais" onClick={() => setVerTodas(true)}>Ver o ano todo</Botao>}
        </>
      )}
    </div>
  );
}

/** O próximo encontro, em letras maiores: quando, o quê e quem conduz. */
function Destaque({ grupo, d }: { grupo: SlugGrupo; d: DataDoCronograma }) {
  const apoio = apoioDaData(d);
  return (
    <span className="cronograma__destaque">
      <span className="sobretitulo">{d.data <= hojeIso() ? 'Hoje' : d.tipo === 'encontro' ? 'Próximo encontro' : 'Próxima data'} · {dataEscrita(d.data, 'longo')}</span>
      <strong className="titulo-2">{semTema(d) ? 'Tema a definir' : tituloDaData(d)}</strong>
      {apoio && <span className="titulo-3">{apoio}</span>}
      {d.comentario && <span className="apoio cronograma__comentario">{d.comentario}</span>}
      <AvisoFeriado grupo={grupo} d={d} />
    </span>
  );
}

function Linha({ grupo, d }: { grupo: SlugGrupo; d: DataDoCronograma }) {
  const hoje = hojeIso();
  const ehHoje = d.data <= hoje && (d.dataFim ?? d.data) >= hoje;
  // Nas férias, o primeiro e o último dia têm o mesmo peso.
  const fimDasFerias = ehFerias(d) ? d.dataFim : null;
  const apoio = fimDasFerias ? '' : apoioDaData(d);
  const dia = (data: string, formato: 'semanaCurta' | 'mesCurto') => <span className="cronograma__dia"><strong>{Number(data.slice(8))}</strong>{dataEscrita(data, formato).replace('.', '')}</span>;
  return (
    <>
      {fimDasFerias
        ? <span className="cronograma__dias">{dia(d.data, 'mesCurto')}<span>a</span>{dia(fimDasFerias, 'mesCurto')}</span>
        : dia(d.data, 'semanaCurta')}
      <span className="lista-servos__pessoa">
        {(d.tipo === 'sem_encontro' && !ehFerias(d)) || (semTema(d) && d.data >= hoje)
          ? <span className="cronograma__vago">{d.tipo === 'sem_encontro' ? tituloDaData(d) : 'Tema a definir'}</span>
          : <span className="fnl-chamada__nome">{tituloDaData(d)}</span>}
        {(ehHoje || apoio) && <span className="fnl-chamada__apoio">{ehHoje && <strong className="cronograma__hoje">Hoje</strong>}{ehHoje && apoio ? ' · ' : ''}{apoio}</span>}
        {d.comentario && <span className="fnl-chamada__apoio cronograma__comentario">{d.comentario}</span>}
        <AvisoFeriado grupo={grupo} d={d} />
      </span>
    </>
  );
}
