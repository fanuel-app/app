import { useCallback, useEffect, useState } from 'react';
import { useAvisoTemporario } from '../../design-system/avisoTemporario';
import { Aviso, AvisoDesfazer, Botao, Carregando, ChaveVista, EstadoVazio } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import type { Credenciamento, RetiroComInscritos } from '../../core/dados/tipos';
import type { OnibusDoRetiro, Sentido, Transporte } from '../../core/dados/tipos-transporte';
import { textoDoErro } from '../../core/erros';
import { useBusca } from '../../core/useBusca';
import { contaDosOnibus, horaEscrita, LUGARES_DO_ONIBUS } from './transporte';

/** Quem controla os ônibus conta quem entra e marca a saída. Sem nomes de participantes: só os líderes aparecem. */
export function OnibusRetiro({ retiro, podeContar, editar, aoVoltar }: { retiro: RetiroComInscritos; /** Contar quem entra e marcar a saída. */ podeContar: boolean; /** Adicionar, tirar e mudar os lugares. */ editar: boolean; aoVoltar: () => void }) {
  const { dados } = useApp();
  const [tudo, setTudo] = useState<[Transporte, Credenciamento] | undefined>();
  const [sentido, setSentido] = useState<Sentido>('ida');
  const [aberto, setAberto] = useState<string | null>(null);
  const [tirado, setTirado] = useAvisoTemporario<OnibusDoRetiro>();
  const [erro, setErro] = useState<string | null>(null);
  const { falhou, buscar } = useBusca();
  useEffect(() => buscar(Promise.all([dados.transporte(retiro.id), dados.credenciamento(retiro.id)]), setTudo), [buscar, dados, retiro.id]);
  const reler = useCallback(async () => { const t = await dados.transporte(retiro.id); setTudo((x) => x && [t, x[1]]); }, [dados, retiro.id]);
  if (falhou || !tudo) return <Carregando falhou={falhou} oQue="os ônibus" />;

  const [t, c] = tudo;
  const { onibus } = t;
  const { total } = contaDosOnibus(c.pessoas, retiro.equipe, t)[sentido];
  const entraram = onibus.reduce((s, o) => s + o.entraram[sentido], 0);
  const sairam = onibus.filter((o) => o.saiu[sentido]).length;
  const lugares = onibus.reduce((s, o) => s + o.lugares, 0);
  const fazer = async (acao: () => Promise<unknown>) => {
    setErro(null);
    try { await acao(); await reler(); } catch (x) { setErro(textoDoErro(x)); }
  };
  const contar = (o: OnibusDoRetiro, quantos: number) => {
    // Muda na tela na hora: na porta do ônibus, os toques são rápidos.
    setErro(null);
    setTudo((x) => x && [{ ...x[0], onibus: x[0].onibus.map((y) => (y.id === o.id ? { ...y, entraram: { ...y.entraram, [sentido]: y.entraram[sentido] + quantos } } : y)) }, x[1]]);
    dados.contarNoOnibus(o.id, sentido, quantos).catch((x: unknown) => { setErro(textoDoErro(x)); void reler(); });
  };
  const adicionar = () => fazer(() => dados.adicionarOnibus(retiro.id, onibus[onibus.length - 1]?.lugares ?? LUGARES_DO_ONIBUS));

  return (
    <div className="tela">
      <button type="button" className="voltar" onClick={aoVoltar}><Icone nome="voltar" />Credenciamento</button>
      <h1 className="titulo-1" style={{ margin: 0 }}>Ônibus</h1>
      <ChaveVista rotulo="Ida ou volta" opcoes={[['ida', 'Ida'], ['volta', 'Volta']]} valor={sentido} aoMudar={(s) => { setSentido(s); setAberto(null); }} />
      {tirado && <AvisoDesfazer feito={tirado} mudar={setTirado} titulo={`Ônibus ${tirado.numero} tirado`} desfazer={async () => { await dados.tirarOnibus(tirado.id, false); await reler(); }} />}
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      <div className="cred__topo">
        <span role="status"><strong>{entraram}</strong> de {total} já entraram{sairam > 0 && ` · ${sairam} de ${onibus.length} ${sairam === 1 ? 'saiu' : 'saíram'}`}</span>
        <span className="cred__barra" aria-hidden="true"><span style={{ width: `${total ? Math.min(100, (entraram / total) * 100) : 0}%` }} /></span>
      </div>
      {onibus.length > 0 && lugares < total && <Aviso tipo="atencao" titulo={`Faltam ${total - lugares} lugares`}>Os ônibus têm {lugares} lugares para {total} pessoas.</Aviso>}
      {onibus.length === 0
        ? <EstadoVazio icone="onibus" titulo="Nenhum ônibus ainda" acao={editar ? <Botao icone="mais" onClick={() => void adicionar()}>Adicionar ônibus</Botao> : undefined} />
        : (
          <ul className="lista-servos">
            {onibus.map((o) => (
              <Onibus key={`${o.id}:${sentido}`} o={o} sentido={sentido} lideres={retiro.equipe.filter((p) => o.lideres.includes(p.id)).map((p) => p.nome)} podeContar={podeContar} editar={editar}
                aberto={aberto === o.id} aoAbrir={() => setAberto(aberto === o.id ? null : o.id)} contar={(n) => contar(o, n)}
                aoSair={(quando) => void fazer(() => dados.marcarSaidaDoOnibus(o.id, sentido, quando))}
                aoMudarLugares={(n) => void fazer(() => dados.mudarLugaresDoOnibus(o.id, n))}
                aoTirar={() => void fazer(async () => { await dados.tirarOnibus(o.id, true); setTirado(o); })} />
            ))}
          </ul>
        )}
      {editar && onibus.length > 0 && <div><Botao variante="secundario" icone="mais" onClick={() => void adicionar()}>Adicionar ônibus</Botao></div>}
    </div>
  );
}

const horaLocal = (iso: string) => { const d = new Date(iso); return horaEscrita(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`); };

function Onibus({ o, sentido, lideres, podeContar, editar, aberto, aoAbrir, contar, aoSair, aoMudarLugares, aoTirar }: {
  o: OnibusDoRetiro; sentido: Sentido; lideres: string[]; podeContar: boolean; editar: boolean; aberto: boolean; aoAbrir: () => void;
  contar: (quantos: number) => void; aoSair: (quando: string | null) => void; aoMudarLugares: (n: number) => void; aoTirar: () => void;
}) {
  const n = o.entraram[sentido];
  const saiu = o.saiu[sentido];
  const demais = n - o.lugares;
  const vazio = o.entraram.ida === 0 && o.entraram.volta === 0 && !o.saiu.ida && !o.saiu.volta;
  return (
    <li>
      <button type="button" className="lista-servos__linha" aria-expanded={aberto} onClick={aoAbrir}>
        <span className="lista-servos__pessoa">
          <span className="fnl-chamada__nome">Ônibus {o.numero}</span>
          <span className="fnl-chamada__apoio">{lideres.length === 0 ? 'Sem líder ainda' : `${lideres.length === 1 ? 'Líder' : 'Líderes'}: ${lideres.join(', ')}`}</span>
          <span className={`cred__aviso${demais > 0 ? '' : ' cred__aviso--direto'}`}>{saiu ? `Saiu às ${horaLocal(saiu)} com ${n}` : `${n} de ${o.lugares} lugares`}{demais > 0 && ` · ${demais} a mais`}</span>
        </span>
        <Icone nome="seta" className={`lista-servos__seta${aberto ? ' lista-servos__seta--aberta' : ''}`} />
      </button>
      {podeContar && (
        <div className="cred__acoes onibus__acoes">
          {saiu ? <button type="button" className="cred__botao" aria-label={`Desfazer a saída do ônibus ${o.numero}`} onClick={() => aoSair(null)}>Ainda não saiu</button> : (
            <>
              <Botao aria-label={`Entrou um no ônibus ${o.numero}`} onClick={() => contar(1)}>Entrou um</Botao>
              <button type="button" className="cred__botao" aria-label={`Tirar um do ônibus ${o.numero}`} disabled={n === 0} onClick={() => contar(-1)}>Tirar um</button>
              <button type="button" className="cred__botao" aria-label={`O ônibus ${o.numero} saiu`} onClick={() => aoSair(new Date().toISOString())}>Saiu</button>
            </>
          )}
        </div>
      )}
      {aberto && podeContar && (
        <div className="lista-servos__detalhe">
          <CampoDeNumero key={`n${n}`} rotulo="Ou escreva quantos entraram" valor={n} minimo={0} aoSalvar={(x) => contar(x - n)} />
          {editar && <CampoDeNumero key={`l${o.lugares}`} rotulo="Lugares do ônibus" valor={o.lugares} minimo={1} aoSalvar={aoMudarLugares} />}
          {editar && vazio && <div><Botao variante="discreto" onClick={aoTirar}>Tirar este ônibus</Botao></div>}
        </div>
      )}
      {aberto && !podeContar && <div className="lista-servos__detalhe"><p className="apoio">{o.lugares} lugares. Quem marca é a secretaria e a coordenação da Acolhida.</p></div>}
    </li>
  );
}

function CampoDeNumero({ rotulo, valor, minimo, aoSalvar }: { rotulo: string; valor: number; minimo: number; aoSalvar: (n: number) => void }) {
  const [texto, setTexto] = useState(String(valor));
  const n = Number(texto);
  const vale = texto.trim() !== '' && Number.isInteger(n) && n >= minimo && n <= 999;
  return (
    <form className="cred__recado" onSubmit={(e) => { e.preventDefault(); if (vale) aoSalvar(n); }}>
      <label className="fnl-campo"><span className="fnl-campo__rotulo">{rotulo}</span><input type="number" inputMode="numeric" min={minimo} max={999} className="fnl-campo__entrada retiros__numero" value={texto} aria-invalid={!vale} onChange={(e) => setTexto(e.target.value)} /></label>
      {vale && n !== valor && <Botao type="submit" variante="secundario">Salvar</Botao>}
    </form>
  );
}
