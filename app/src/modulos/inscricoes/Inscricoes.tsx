import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAvisoTemporario } from '../../design-system/avisoTemporario';
import { Aviso, Botao, EstadoVazio, Filtros } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { temSalinhas } from '../../core/dados/base';
import { ErroAmigavel, type NaoAceitaPorIdade, type SalinhasDoAno, type SlugGrupo, type VoltaInscricoes } from '../../core/dados/tipos';
import { buscaCombina, normalizar } from '../../core/importacao/texto';
import { Salinhas } from '../salinhas/Salinhas';
import type { Espera } from '../../core/dados/tipos-espera';
import { conferencia, confirmarProntas, type Conferencia } from './carregar';
import { filaDeEspera } from './espera';
import { ListaEspera } from './ListaEspera';
import { LinhaInscricao } from './LinhaInscricao';
import { ParaConvidar } from './ParaConvidar';
import { RegraIdade } from './RegraIdade';
import { NOME_GRUPO, grupoDoProblema, quemConvidar, type GrupoMotivo, type Lista } from './regras';
import './inscricoes.css';

type Aba = Lista | 'espera' | 'convidar' | 'salinhas';
const ABAS: { chave: Aba; nome: string }[] = [
  { chave: 'conferir', nome: 'Para conferir' }, { chave: 'confirmadas', nome: 'Confirmadas' }, { chave: 'espera', nome: 'Lista de espera' }, { chave: 'nao_aceitas', nome: 'Não aceitas' }, { chave: 'convidar', nome: 'Convidar' }, { chave: 'salinhas', nome: 'Salinhas' },
];
const POR_PAGINA = 30;

/** Faz uma mudança e, em seguida, põe na turma quem ficou sem problema. O "Desfazer" volta as duas. */
export type Fazer = (texto: string, acao: () => Promise<VoltaInscricoes>) => Promise<void>;

export function Inscricoes({ grupo }: { grupo: SlugGrupo }) {
  const { dados, ano, versao, atualizarEstado } = useApp();
  const [c, setC] = useState<(Conferencia & { chave: string; naoAceitasAntes: NaoAceitaPorIdade[]; salinhas: SalinhasDoAno | null; espera: Espera }) | null>(null);
  // Salinhas tem endereço próprio: voltar da ficha ou do carômetro cai nela de novo.
  const emSalinhas = useLocation().pathname.endsWith('/salinhas') && temSalinhas(grupo);
  const navegar = useNavigate();
  const [abaLista, setAbaLista] = useState<Exclude<Aba, 'salinhas'>>('conferir');
  const aba: Aba = emSalinhas ? 'salinhas' : abaLista;
  const [busca, setBusca] = useState('');
  const [motivo, setMotivo] = useState<GrupoMotivo | 'todos'>('todos');
  const [mostrar, setMostrar] = useState(POR_PAGINA);
  const [aberta, setAberta] = useState<string | null>(null);
  const [feito, setFeito] = useAvisoTemporario<{ texto: string; voltas: VoltaInscricoes[] }>();
  const [erro, setErro] = useState<string | null>(null);
  const chave = `${grupo}-${ano}`;

  const carregar = useCallback(async () => {
    const [conf, naoAceitasAntes, salinhas, espera] = await Promise.all([conferencia(dados, grupo, ano), dados.naoAceitasPorIdade(grupo, ano), temSalinhas(grupo) ? dados.salinhas(grupo, ano) : null, dados.listaEspera(grupo, ano)]);
    setC({ ...conf, naoAceitasAntes, salinhas, espera, chave: `${grupo}-${ano}` });
  }, [dados, grupo, ano]);
  useEffect(() => { void carregar(); }, [carregar, versao]);
  useEffect(() => { setFeito(null); setAberta(null); setErro(null); setMostrar(POR_PAGINA); }, [chave, setFeito]);

  const avisarErro = (e: unknown) => {
    console.error(e);
    setErro(e instanceof ErroAmigavel ? e.message : 'Não deu certo e nada mudou. Tente de novo.');
  };
  const fazer: Fazer = async (texto, acao) => {
    setErro(null);
    try {
      const volta = await acao();
      const depois = await confirmarProntas(dados, grupo, ano);
      const entraram = depois.entraram ? ` ${depois.entraram === 1 ? '1 pessoa entrou' : `${depois.entraram} pessoas entraram`} na turma.` : '';
      setFeito({ texto: texto + entraram, voltas: [volta, ...(depois.volta ? [depois.volta] : [])] });
      setAberta(null);
      await atualizarEstado();
    } catch (e) { avisarErro(e); }
  };
  const desfazer = async () => {
    if (!feito) return;
    try {
      for (const v of [...feito.voltas].reverse()) await dados.desfazerInscricoes(v);
      setFeito(null);
      await atualizarEstado();
    } catch (e) { avisarErro(e); }
  };

  const naFila = useMemo(() => (c ? filaDeEspera(c.espera.pessoas, c.regra, c.inscricoes).filter((x) => x.posicao != null).length : 0), [c]);

  if (!c || c.chave !== chave) return <p className="carregando">Carregando…</p>;

  const convites = quemConvidar(c.naoAceitasAntes, c.regra, c.inscricoes);
  const semSalinha = c.salinhas?.crismandos.filter((x) => !x.salinhaId).length ?? 0;
  const divididas = !!c.salinhas?.salinhas.length && c.salinhas.crismandos.length > 0 && semSalinha === 0;
  const conta = (a: Aba) => (a === 'convidar' ? convites?.filter((x) => !x.enviadoEm && !x.inscrito).length ?? 0
    : a === 'espera' ? naFila : c.itens.filter((x) => x.lista === a).length);
  const atencao = (a: Aba) => a === 'conferir' && conta(a) > 0;
  const daAba = aba === 'espera' || aba === 'convidar' || aba === 'salinhas' ? [] : c.itens.filter((x) => x.lista === aba);
  const visiveis = daAba
    .filter((x) => buscaCombina(busca, normalizar(x.inscricao.dados.nome)))
    .filter((x) => aba !== 'conferir' || motivo === 'todos' || x.problemas.some((p) => grupoDoProblema(p) === motivo))
    .sort((a, b) => a.inscricao.dados.nome.localeCompare(b.inscricao.dados.nome, 'pt-BR'));
  // Com um filtro ligado, o botão fica à vista mesmo em lista curta, para dar para tirar ou trocar.
  const mostrarFiltros = daAba.length > 8 || busca !== '' || (aba === 'conferir' && motivo !== 'todos');
  const trocarAba = (a: Aba) => {
    if (a !== 'salinhas') setAbaLista(a);
    if ((a === 'salinhas') !== emSalinhas) navegar(a === 'salinhas' ? `/g/${grupo}/inscricoes/salinhas` : `/g/${grupo}/inscricoes`, { replace: true });
    setAberta(null); setMostrar(POR_PAGINA);
  };

  return (
    <div className="tela inscricoes">
      <div className="pessoas-topo">
        <h1 className="titulo-1" style={{ margin: 0 }}>Inscrições</h1>
        {!emSalinhas && <Link to={`/g/${grupo}/pessoas/planilhas`} className="voltar" aria-label="Planilha das inscrições"><Icone nome="trocar" />Planilha</Link>}
      </div>

      {feito && !emSalinhas && (
        <div className="aviso-flutuante">
          <Aviso tipo="sucesso" titulo={feito.texto} acao={<Botao variante="secundario" onClick={desfazer}>Desfazer</Botao>} aoFechar={() => setFeito(null)} />
        </div>
      )}
      {erro && !emSalinhas && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}

      {!emSalinhas && <RegraIdade key={chave} grupo={grupo} conferencia={c} fazer={fazer} />}

      <div className="faixas faixas--compactas" role="group" aria-label="Listas de inscrições">
        {ABAS.filter((a) => a.chave !== 'salinhas' || c.salinhas).map((a) => (
          <button key={a.chave} type="button" className={`faixas__item${aba === a.chave ? ' faixas__item--ativa' : ''}${atencao(a.chave) ? ' faixas__item--atencao' : ''}${a.chave === 'salinhas' ? ` faixas__item--${divididas ? 'pronto' : 'falta'}` : ''}`} aria-pressed={aba === a.chave} onClick={() => trocarAba(a.chave)}
            aria-label={a.chave === 'salinhas' ? `Salinhas ${divididas ? 'divididas' : 'não divididas'}` : undefined}>
            <span className="faixas__nome">{a.nome}</span>
            <span className="faixas__valor">{a.chave !== 'salinhas' ? conta(a.chave) : <><Icone nome={divididas ? 'check' : 'alerta'} />{semSalinha > 0 && semSalinha}</>}</span>
          </button>
        ))}
      </div>

      {aba === 'salinhas' ? (
        c.salinhas && <Salinhas grupo={grupo} info={c.salinhas} />
      ) : aba === 'espera' ? (
        <ListaEspera key={`espera-${chave}`} grupo={grupo} conferencia={c} repo={dados} espera={c.espera}
          aoMudar={async () => { const espera = await dados.listaEspera(grupo, ano); setC((v) => v && { ...v, espera }); }} />
      ) : aba === 'convidar' ? (
        <ParaConvidar grupo={grupo} convites={convites} temNaoAceitas={c.naoAceitasAntes.length > 0} aoMarcar={async (id, dia) => { await dados.marcarConvite(id, ano, dia); await atualizarEstado(); }} />
      ) : (
        <>
          {mostrarFiltros && (
            <Filtros resumo={[busca.trim() && `busca “${busca.trim()}”`, aba === 'conferir' && motivo !== 'todos' && NOME_GRUPO[motivo]]}
              aoLimpar={busca || (aba === 'conferir' && motivo !== 'todos') ? () => { setBusca(''); setMotivo('todos'); setMostrar(POR_PAGINA); } : undefined}>
              <label className="fnl-campo filtros__busca" htmlFor="busca-inscricoes"><span className="fnl-campo__rotulo">Buscar pelo nome</span>
                <input id="busca-inscricoes" type="search" className="fnl-campo__entrada" value={busca} onChange={(e) => { setBusca(e.target.value); setMostrar(POR_PAGINA); }} placeholder="Ex.: Ana Souza" autoComplete="off" /></label>
              {aba === 'conferir' && (
                <label className="fnl-campo" htmlFor="motivo-inscricoes"><span className="fnl-campo__rotulo">Motivo</span>
                  <select id="motivo-inscricoes" className="fnl-campo__entrada" value={motivo} onChange={(e) => { setMotivo(e.target.value as GrupoMotivo | 'todos'); setMostrar(POR_PAGINA); }}>
                    <option value="todos">Todos</option>
                    {Object.entries(NOME_GRUPO).map(([v, t]) => <option key={v} value={v}>{t}</option>)}
                  </select></label>
              )}
</Filtros>
          )}
          {visiveis.length === 0 ? (
            daAba.length > 0
              ? <EstadoVazio icone="busca" titulo="Ninguém com esses filtros" acao={<Botao variante="secundario" onClick={() => { setBusca(''); setMotivo('todos'); }}>Ver todos</Botao>} />
              : aba === 'conferir' ? <EstadoVazio icone="check" titulo="Nada para conferir">Quando uma inscrição tiver algum problema, ela aparece aqui.</EstadoVazio>
                : aba === 'confirmadas' ? <EstadoVazio icone="pessoas" titulo="Ninguém confirmado ainda" acao={<Link to={`/g/${grupo}/pessoas/planilhas`} className="fnl-btn fnl-btn--secundario">Conectar a planilha</Link>}>As inscrições chegam pela planilha.</EstadoVazio>
                  : <EstadoVazio icone="check" titulo="Ninguém ficou de fora">Quem não for aceito aparece aqui, com o motivo.</EstadoVazio>
          ) : (
            <ul className="lista-servos lista-pessoas">
              {visiveis.slice(0, mostrar).map((x) => (
                <LinhaInscricao key={x.chave} item={x} grupo={grupo} conferencia={c} aberta={aberta === x.chave} aoAbrir={() => setAberta(aberta === x.chave ? null : x.chave)} fazer={fazer}
                  aoApagar={async (id) => {
                    setErro(null);
                    try {
                      const ficou = await dados.apagarInscricaoDeVez(id);
                      setFeito(null);
                      setAberta(null);
                      if (ficou) setErro('Os dados desta inscrição foram apagados. A ficha continua, porque a pessoa tem outra história no Fanuel.');
                      await atualizarEstado();
                    } catch (e) { avisarErro(e); }
                  }} />
              ))}
            </ul>
          )}
          {visiveis.length > mostrar && <Botao variante="secundario" onClick={() => setMostrar((m) => m + POR_PAGINA)}>Mostrar mais ({visiveis.length - mostrar})</Botao>}
        </>
      )}
    </div>
  );
}
