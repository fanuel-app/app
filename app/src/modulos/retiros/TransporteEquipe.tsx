import { useEffect, useState } from 'react';
import { Aviso, Botao, CampoBusca, Carregando, ChaveVista, EstadoVazio, Seletor } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import type { RetiroComInscritos, ServoNoRetiro } from '../../core/dados/tipos';
import { DE_ONIBUS, type Sentido, type Transporte, type Trecho } from '../../core/dados/tipos-transporte';
import { textoDoErro } from '../../core/erros';
import { buscaCombina } from '../../core/importacao/texto';
import { plural } from '../../core/plural';
import { useBusca } from '../../core/useBusca';
import { diaDaSemana, diasDoRetiro, maiuscula } from './escalas';
import { carrosDe, naoCombina, quandoSai, resumoDoTransporte, textoLivres, trechoDe, type Carro, type NoCarro } from './transporte';

type Filtro = 'onibus' | 'carro' | 'sem';
type Carros = Record<Sentido, Carro<ServoNoRetiro>[]>;
type Mudar = (pessoaId: string, sentido: Sentido, trecho: Trecho | null) => Promise<void>;

/** Como os servos vão e voltam: quem vai de ônibus, quem lidera cada um e quem vai com quem nos carros. */
export function TransporteEquipe({ retiro, aoVoltar }: { retiro: RetiroComInscritos; aoVoltar: () => void }) {
  const { dados } = useApp();
  const [t, setT] = useState<Transporte | undefined>();
  const [vista, setVista] = useState<'pessoas' | 'carros'>('pessoas');
  const [sentido, setSentido] = useState<Sentido>('ida');
  const [filtro, setFiltro] = useState<Filtro | null>(null);
  const [busca, setBusca] = useState('');
  const [aberta, setAberta] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const { falhou, buscar } = useBusca();
  useEffect(() => buscar(dados.transporte(retiro.id), setT), [buscar, dados, retiro.id]);
  if (falhou || !t) return <Carregando falhou={falhou} oQue="o transporte" />;

  const { equipe } = retiro;
  const ida = carrosDe(equipe, t, 'ida');
  const volta = carrosDe(equipe, t, 'volta');
  const carros: Carros = { ida: ida.carros, volta: volta.carros };
  const doSentido = sentido === 'ida' ? ida : volta;
  const fazer = async (acao: () => Promise<void>) => {
    setErro(null);
    try { await acao(); setT(await dados.transporte(retiro.id)); } catch (x) { setErro(textoDoErro(x)); }
  };
  const mudar: Mudar = (pessoaId, s, trecho) => fazer(() => dados.mudarTransporte(retiro.id, pessoaId, s, trecho));
  const semCarroNaIda = new Set(ida.semCarro.map((x) => x.servo.id));
  const tipoNaIda = (p: ServoNoRetiro): Filtro => (semCarroNaIda.has(p.id) ? 'sem' : trechoDe(t, p.id, 'ida').como === 'onibus' ? 'onibus' : 'carro');
  const conta = (f: Filtro) => equipe.filter((p) => tipoNaIda(p) === f).length;
  const procurando = busca.trim() !== '';
  // Quem está aberto fica na lista, mesmo que a mudança o tire do que está escolhido.
  const visiveis = equipe.filter((p) => (procurando ? buscaCombina(busca, p.nome) : p.id === aberta || !filtro || tipoNaIda(p) === filtro));
  const abrir = (id: string) => setAberta(aberta === id ? null : id);

  return (
    <div className="tela">
      <button type="button" className="voltar" onClick={aoVoltar}><Icone nome="voltar" />Equipe</button>
      <h1 className="titulo-1" style={{ margin: 0 }}>Transporte da equipe</h1>
      <ChaveVista rotulo="Como ver" opcoes={[['pessoas', 'Pessoas'], ['carros', 'Carros']]} valor={vista} aoMudar={(v) => { setVista(v); setAberta(null); }} />
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      {vista === 'pessoas' ? (
        <>
          <div className="cred__situacoes" role="group" aria-label="Quem mostrar">
            {([['onibus', 'Vão de ônibus', 'chegou'], ['carro', 'Vão de carro', 'direto'], ['sem', 'Sem carro ainda', 'falta']] as const).map(([f, nome, cor]) => (
              <button key={f} type="button" className={`cred__situacao cred__situacao--${cor}`} aria-pressed={filtro === f && !procurando} onClick={() => { setFiltro(filtro === f && !procurando ? null : f); setBusca(''); setAberta(null); }}><strong>{conta(f)}</strong>{nome}</button>
            ))}
          </div>
          <CampoBusca id="busca-transporte" valor={busca} aoMudar={(v) => { setBusca(v); setAberta(null); }} />
          {visiveis.length === 0 ? <EstadoVazio icone="busca" titulo={procurando ? 'Ninguém encontrado' : 'Ninguém aqui'} /> : (
            <ul className="lista-servos">
              {visiveis.map((p) => (
                <li key={p.id}>
                  <Linha titulo={p.nome} apoio={p.funcoes.map((f) => f.nome).join(', ')} aviso={resumoDoTransporte(p, t, carros)} falta={tipoNaIda(p) === 'sem' || volta.semCarro.some((x) => x.servo.id === p.id)} aberta={aberta === p.id} aoAbrir={() => abrir(p.id)} />
                  {aberta === p.id && (
                    <div className="lista-servos__detalhe">
                      <ComoVai servo={p} sentido="ida" t={t} carros={ida.carros} retiro={retiro} mudar={mudar} />
                      <ComoVai servo={p} sentido="volta" t={t} carros={volta.carros} retiro={retiro} mudar={mudar} />
                      {t.onibus.length > 0 && (
                        <Seletor id="transporte-lider" rotulo="Líder de ônibus" valor={t.onibus.find((o) => o.lideres.includes(p.id))?.id ?? ''} aoMudar={(v) => void fazer(() => dados.liderarOnibus(retiro.id, p.id, v || null))}
                          opcoes={[['', 'Não'], ...t.onibus.map((o): [string, string] => [o.id, `Ônibus ${o.numero}`])]} />
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <>
          <ChaveVista rotulo="Ida ou volta" opcoes={[['ida', 'Ida'], ['volta', 'Volta']]} valor={sentido} aoMudar={(s) => { setSentido(s); setAberta(null); }} />
          {doSentido.carros.length + doSentido.semCarro.length === 0 ? <EstadoVazio icone="onibus" titulo="Ninguém de carro">Em Pessoas, toque em quem vai de carro e escolha Dirigindo ou De carona.</EstadoVazio> : (
            <>
              <p className="apoio" role="status" style={{ margin: 0 }}>{plural(doSentido.carros.length, 'carro', 'carros')} · {plural(doSentido.carros.reduce((s, c) => s + Math.max(0, c.livres ?? 0), 0), 'lugar livre', 'lugares livres')}</p>
              <ul className="lista-servos">
                {doSentido.semCarro.map((x) => (
                  <li key={x.servo.id}>
                    <Linha titulo={x.servo.nome} apoio={quandoSai(x.trecho, retiro.data)} aviso="Sem carro ainda" falta aberta={aberta === x.servo.id} aoAbrir={() => abrir(x.servo.id)} />
                    {aberta === x.servo.id && <div className="lista-servos__detalhe"><EscolherCarro x={x} carros={doSentido.carros} sentido={sentido} retiro={retiro} mudar={mudar} /></div>}
                  </li>
                ))}
                {doSentido.carros.map((c) => (
                  <li key={c.servo.id}>
                    <Linha titulo={c.nome} apoio={quandoSai(c.trecho, retiro.data)} aviso={textoLivres(c.livres)} falta={c.livres == null || c.livres < 0} aberta={aberta === c.servo.id} aoAbrir={() => abrir(c.servo.id)} />
                    {aberta === c.servo.id && (
                      <div className="lista-servos__detalhe">
                        <ul className="equipe__lista">
                          <li className="equipe__linha"><span className="equipe__pessoa"><span className="fnl-chamada__nome">{c.servo.nome}</span><span className="fnl-chamada__apoio">Dirige</span></span></li>
                          {c.passageiros.map((p) => {
                            const problema = naoCombina(p.trecho, c.trecho, retiro.data);
                            return (
                              <li key={p.servo.id} className="equipe__linha">
                                <span className="equipe__pessoa"><span className="fnl-chamada__nome">{p.servo.nome}</span>{problema && <span className="cred__aviso">{problema}</span>}</span>
                                <Botao variante="discreto" aria-label={`Tirar ${p.servo.nome} do carro`} onClick={() => void mudar(p.servo.id, sentido, { ...p.trecho, carroDe: null })}>Tirar</Botao>
                              </li>
                            );
                          })}
                        </ul>
                        <Seletor id="transporte-adicionar" rotulo="Adicionar ao carro" valor="" aoMudar={(id) => { if (id) void mudar(id, sentido, { ...DE_ONIBUS, ...semLugares(trechoDe(t, id, sentido)), como: 'carona', carroDe: c.servo.id }); }}
                          opcoes={[['', 'Escolha a pessoa'], ...candidatos(c, doSentido.semCarro, equipe, t, sentido, retiro)]} />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            </>
          )}
        </>
      )}
    </div>
  );
}

const semLugares = (t: Trecho): Trecho => ({ ...t, lugares: null });
/** Primeiro quem está sem carro; depois, quem vai de ônibus. */
function candidatos(c: Carro, semCarro: NoCarro<ServoNoRetiro>[], equipe: ServoNoRetiro[], t: Transporte, sentido: Sentido, retiro: RetiroComInscritos): [string, string][] {
  const nota = (x: NoCarro) => naoCombina(x.trecho, c.trecho, retiro.data);
  return [
    ...[...semCarro].sort((a, b) => Number(!!nota(a)) - Number(!!nota(b))).map((x): [string, string] => [x.servo.id, `${x.servo.nome} · ${nota(x) ?? 'sem carro ainda'}`]),
    ...equipe.filter((p) => trechoDe(t, p.id, sentido).como === 'onibus').map((p): [string, string] => [p.id, `${p.nome} · de ônibus`]),
  ];
}

function Linha({ titulo, apoio, aviso, falta, aberta, aoAbrir }: { titulo: string; apoio: string; aviso: string; falta: boolean; aberta: boolean; aoAbrir: () => void }) {
  return (
    <button type="button" className="lista-servos__linha" aria-expanded={aberta} onClick={aoAbrir}>
      <span className="lista-servos__pessoa">
        <span className="fnl-chamada__nome">{titulo}</span>
        {apoio && <span className="fnl-chamada__apoio">{apoio}</span>}
        <span className={`cred__aviso${falta ? '' : ' cred__aviso--direto'}`}>{aviso}</span>
      </span>
      <Icone nome="seta" className={`lista-servos__seta${aberta ? ' lista-servos__seta--aberta' : ''}`} />
    </button>
  );
}

const nomeDoCarro = (c: Carro, x: Trecho, retiro: RetiroComInscritos) => [c.nome, naoCombina(x, c.trecho, retiro.data) ? quandoSai(c.trecho, retiro.data) : textoLivres(c.livres).toLowerCase()].join(' · ');

function EscolherCarro({ x, carros, sentido, retiro, mudar }: { x: NoCarro; carros: Carro[]; sentido: Sentido; retiro: RetiroComInscritos; mudar: Mudar }) {
  // Primeiro os carros que combinam e têm lugar.
  const serve = (c: Carro) => Number(!!naoCombina(x.trecho, c.trecho, retiro.data)) * 2 + Number((c.livres ?? 1) <= 0);
  return (
    <Seletor id="transporte-carro" rotulo="Colocar no carro" valor="" aoMudar={(id) => { if (id) void mudar(x.servo.id, sentido, { ...x.trecho, carroDe: id }); }}
      opcoes={[['', carros.length ? 'Escolha o carro' : 'Nenhum carro ainda'], ...[...carros].sort((a, b) => serve(a) - serve(b)).map((c): [string, string] => [c.servo.id, nomeDoCarro(c, x.trecho, retiro)])]} />
  );
}

/** Como a pessoa vai ou volta. De carro, também o dia, a hora e o lugar. */
function ComoVai({ servo, sentido, t, carros, retiro, mudar }: { servo: ServoNoRetiro; sentido: Sentido; t: Transporte; carros: Carro[]; retiro: RetiroComInscritos; mudar: Mudar }) {
  const guardado = t.trechos.find((x) => x.pessoaId === servo.id && x.sentido === sentido);
  const atual = trechoDe(t, servo.id, sentido);
  const igual = sentido === 'volta' && !guardado;
  const comCarro = atual.como === 'carona' && carros.some((c) => c.servo.id === atual.carroDe);
  const valor = igual ? 'igual' : comCarro ? atual.carroDe! : atual.como;
  const escolher = (v: string) => {
    if (v === 'igual') return void mudar(servo.id, sentido, null);
    const base = { ...DE_ONIBUS, dia: atual.dia, hora: atual.hora, lugar: atual.lugar };
    if (v === 'onibus') return void mudar(servo.id, sentido, sentido === 'ida' ? null : DE_ONIBUS);
    if (v === 'dirige') return void mudar(servo.id, sentido, { ...base, como: 'dirige', lugares: atual.lugares });
    void mudar(servo.id, sentido, { ...base, como: 'carona', carroDe: v === 'carona' ? null : v });
  };
  return (
    <div className="transporte__trecho">
      <Seletor id={`transporte-${sentido}`} rotulo={sentido === 'ida' ? 'Como vai' : 'Como volta'} valor={valor} aoMudar={escolher} opcoes={[
        ...(sentido === 'volta' ? [['igual', 'Igual à ida'] as [string, string]] : []),
        ['onibus', 'De ônibus'], ['dirige', 'Dirigindo'], ['carona', 'De carona, sem carro ainda'],
        ...carros.filter((c) => c.servo.id !== servo.id).map((c): [string, string] => [c.servo.id, nomeDoCarro(c, atual, retiro)]),
      ]} />
      {guardado && atual.como !== 'onibus' && <Detalhes key={JSON.stringify(guardado)} trecho={atual} sentido={sentido} retiro={retiro} aoSalvar={(x) => void mudar(servo.id, sentido, x)} />}
    </div>
  );
}

function Detalhes({ trecho, sentido, retiro, aoSalvar }: { trecho: Trecho; sentido: Sentido; retiro: RetiroComInscritos; aoSalvar: (t: Trecho) => void }) {
  const [x, setX] = useState(trecho);
  const [lugares, setLugares] = useState(trecho.lugares == null ? '' : String(trecho.lugares));
  const n = lugares.trim() === '' ? null : Number(lugares);
  const vale = n == null || (Number.isInteger(n) && n >= 0 && n <= 20);
  const mudou = x.dia !== trecho.dia || (x.hora || null) !== trecho.hora || (x.lugar?.trim() || null) !== trecho.lugar || n !== trecho.lugares;
  // O primeiro é a véspera, de quem vai antes preparar a casa; na volta, só há os dias do retiro.
  const dias = Array.from({ length: diasDoRetiro(retiro) + 1 }, (_, i) => i - 1).filter((d) => sentido === 'ida' || d >= 0);
  return (
    <form className="transporte__detalhes" onSubmit={(e) => { e.preventDefault(); if (vale) aoSalvar({ ...x, lugares: n }); }}>
      <Seletor id={`transporte-${sentido}-dia`} rotulo="Dia" valor={x.dia == null ? '' : String(x.dia)} aoMudar={(v) => setX({ ...x, dia: v === '' ? null : Number(v) })} opcoes={[['', 'Não sei'], ...dias.map((d): [string, string] => [String(d), maiuscula(diaDaSemana(retiro.data, d))])]} />
      <label className="fnl-campo"><span className="fnl-campo__rotulo">Hora</span><input type="time" className="fnl-campo__entrada" value={x.hora ?? ''} onChange={(e) => setX({ ...x, hora: e.target.value })} /></label>
      <label className="fnl-campo"><span className="fnl-campo__rotulo">{sentido === 'ida' ? 'Sai de onde' : 'Vai para onde'}</span><input className="fnl-campo__entrada" value={x.lugar ?? ''} maxLength={60} placeholder="Bairro" onChange={(e) => setX({ ...x, lugar: e.target.value })} /></label>
      {trecho.como === 'dirige' && <label className="fnl-campo"><span className="fnl-campo__rotulo">Leva quantas pessoas</span><input type="number" inputMode="numeric" min={0} max={20} className="fnl-campo__entrada" value={lugares} aria-invalid={!vale} onChange={(e) => setLugares(e.target.value)} /></label>}
      {mudou && <div className="transporte__salvar"><Botao type="submit" variante="secundario">Salvar</Botao></div>}
    </form>
  );
}
