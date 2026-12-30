import { useState } from 'react';
import { Botao, Seletor } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import type { EscalaDoRetiro, RetiroComInscritos, TurnoDaEscala } from '../../core/dados/tipos';
import { normalizar } from '../../core/importacao/texto';
import { plural } from '../../core/plural';
import { BANHO, abrirEscala, adicionarHorarios, adicionarLugar, diaDaSemana, diaDoTurno, diasDoRetiro, fecharEscala, hora, maiuscula, minutos, MOMENTOS, mudarTurnos, quando, turnoDoMomento, turnosSeguidos, valorDoLugar, type EscalaAberta, type Horario } from './escalas';

const LIMITE = { pessoas: 99, pontos: 9 };
const DIA = 24 * 60;

/** Lugares, pessoas, pontos e momentos (ou horas marcadas) de uma escala. */
export function MudarEscala({ retiro, escala, nomes, aoVoltar, aoPronto, aoApagar }: {
  retiro: RetiroComInscritos; escala: EscalaDoRetiro; /** Das outras escalas. */ nomes: string[]; aoVoltar: () => void; aoPronto: (e: EscalaDoRetiro) => void; aoApagar?: () => void;
}) {
  const [a, setA] = useState(() => abrirEscala(escala));
  const [horario, setHorario] = useState<string | null>(null);
  const [novo, setNovo] = useState(escala.turnos.length === 0);
  const nomeRepetido = nomes.some((n) => normalizar(n) === normalizar(a.nome));
  const lugares = a.horarios.reduce((s, h) => s + Object.values(h.turnos).reduce((x, t) => x + t.pessoas, 0), 0);
  const temHora = a.horarios.some((h) => !h.nome);
  const mudarHorario = (chave: string, x: Partial<Horario>) => setA({ ...a, horarios: a.horarios.map((h) => (h.chave === chave ? { ...h, ...x } : h)) });
  const numero = (campo: 'pessoas' | 'pontos', rotulo: string, lugar: string, h?: Horario) => (
    <NumeroDaEscala rotulo={rotulo} maximo={LIMITE[campo]} valor={h ? h.turnos[lugar][campo] : valorDoLugar(a, lugar, campo)} aoMudar={(v) => setA(mudarTurnos(a, lugar, { [campo]: v }, h?.chave))} />
  );
  return (
    <div className="tela">
      <button type="button" className="voltar" onClick={aoVoltar}><Icone nome="voltar" />Escalas deste retiro</button>
      <h1 className="titulo-1" style={{ margin: 0 }}>{escala.nome || 'Nova escala'}</h1>
      <label className={`fnl-campo${nomeRepetido ? ' fnl-campo--erro' : ''}`}>
        <span className="fnl-campo__rotulo">Nome</span>
        <input className="fnl-campo__entrada" value={a.nome} placeholder="Ronda noturna" onChange={(x) => setA({ ...a, nome: x.target.value })} />
        {nomeRepetido && <span className="fnl-campo__ajuda">Já existe uma escala com este nome.</span>}
      </label>

      <section className="cartao">
        <div>
          <h2 className="titulo-3" style={{ margin: 0 }}>Quando acontece</h2>
          <p className="apoio">{a.horarios.length ? `Toque num ${temHora ? 'horário' : 'momento'} para mudar só ele.` : 'Adicione os momentos do dia ou, como na ronda noturna, a hora marcada.'}</p>
        </div>
        {a.horarios.length > 0 && (
          <ul className="equipe__lista">
            {a.horarios.map((h) => {
              const aqui = horario === h.chave;
              return (
                <li key={h.chave} className="equipe__linha retiros__servo">
                  <button type="button" className="retiros__abrir escalas__horario" aria-expanded={aqui} onClick={() => setHorario(aqui ? null : h.chave)}>
                    <span className="equipe__pessoa"><span className="fnl-chamada__nome">{quando(h)}</span><span className="fnl-chamada__apoio">{diaDoTurno(retiro.data, h)} · {plural(Object.values(h.turnos).reduce((s, x) => s + x.pessoas, 0), 'pessoa', 'pessoas')}</span></span>
                    <Icone nome="seta" className={`lista-servos__seta${aqui ? ' lista-servos__seta--aberta' : ''}`} />
                  </button>
                  {aqui && (
                    <div className="retiros__detalhe retiros__escolha">
                      {!h.nome && <div className="escalas__campos escalas__horas">
                        <Hora rotulo="Começa" valor={h.inicio} aoMudar={(v) => { const inicio = v + (h.inicio >= DIA ? DIA : 0); const dura = h.fim - h.inicio; mudarHorario(h.chave, { inicio, fim: inicio + dura }); }} />
                        <Hora rotulo="Termina" valor={h.fim} aoMudar={(v) => { let fim = v + Math.floor(h.inicio / DIA) * DIA; if (fim <= h.inicio) fim += DIA; mudarHorario(h.chave, { fim }); }} />
                      </div>}
                      {a.lugares.filter((l) => h.turnos[l.chave]).map((l) => (
                        <div key={l.chave} role="group" aria-label={l.nome || 'Pessoas e pontos'}>
                          {l.nome && <p className="fnl-chamada__apoio escalas__lugar">{l.nome}</p>}
                          <div className="escalas__campos">{numero('pessoas', 'Pessoas', l.chave, h)}{numero('pontos', 'Pontos', l.chave, h)}</div>
                        </div>
                      ))}
                      <div><Botao variante="discreto" onClick={() => setA({ ...a, horarios: a.horarios.filter((x) => x.chave !== h.chave) })}>{h.nome ? 'Tirar este momento' : 'Tirar este horário'}</Botao></div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {novo ? <NovoHorario retiro={retiro} jaTem={a.horarios} aoCancelar={a.horarios.length ? () => setNovo(false) : undefined} aoAdicionar={(ts) => { setA(adicionarHorarios(a, ts)); setNovo(false); }} />
          : <div><Botao variante="discreto" icone="mais" onClick={() => setNovo(true)}>{temHora ? 'Adicionar horário' : 'Adicionar momento'}</Botao></div>}
      </section>

      {a.horarios.length > 0 && <Lugares a={a} aoMudar={setA} numero={numero} todos={temHora ? 'Em todos os horários' : 'Em todos os momentos'} />}

      <div className="linha-botoes">
        <Botao disabled={!a.nome.trim() || nomeRepetido || a.horarios.length === 0} onClick={() => aoPronto(fecharEscala(a, true))}>Pronto</Botao>
        {aoApagar && <Botao variante="discreto" onClick={aoApagar}>Apagar escala</Botao>}
      </div>
      {a.horarios.length > 0 && <p className="apoio">{plural(lugares, 'lugar', 'lugares')} para preencher.</p>}
    </div>
  );
}

/** Pessoas e pontos de cada lugar, valendo em todos os momentos. */
function Lugares({ a, todos, aoMudar, numero }: { a: EscalaAberta; todos: string; aoMudar: (a: EscalaAberta) => void; numero: (campo: 'pessoas' | 'pontos', rotulo: string, lugar: string) => React.ReactNode }) {
  const mudar = (chave: string, x: Partial<EscalaAberta['lugares'][number]>) => aoMudar({ ...a, lugares: a.lugares.map((l) => (l.chave === chave ? { ...l, ...x } : l)) });
  const unico = a.lugares.length === 1 && !a.lugares[0].nome && !a.lugares[0].genero;
  return (
    <section className="cartao">
      <div>
        <h2 className="titulo-3" style={{ margin: 0 }}>{unico ? todos : 'Lugares'}</h2>
        <p className="apoio">{unico ? 'Quantas pessoas e quantos pontos vale.' : `As pessoas e os pontos daqui valem ${todos.toLowerCase()}.`} Mais pontos é mais difícil.</p>
      </div>
      {a.lugares.map((l, i) => (
        <div key={l.chave} className="escalas__bloco" role="group" aria-label={l.nome || `Lugar ${i + 1}`}>
          {!unico && (
            <div className="escalas__nome">
              <label className="fnl-campo"><span className="fnl-campo__rotulo">Lugar</span><input className="fnl-campo__entrada" value={l.nome} placeholder="Cozinha" onChange={(x) => mudar(l.chave, { nome: x.target.value })} /></label>
              {a.lugares.length > 1 && <button type="button" className="retiros__tirar" aria-label={`Tirar ${l.nome || 'este lugar'}`} onClick={() => aoMudar({ ...a, lugares: a.lugares.filter((x) => x.chave !== l.chave) })}><Icone nome="x" /></button>}
            </div>
          )}
          <div className="escalas__campos">
            {numero('pessoas', 'Pessoas', l.chave)}{numero('pontos', 'Pontos', l.chave)}
            {!unico && <Seletor id={`genero-${l.chave}`} rotulo="Quem" valor={l.genero ?? ''} aoMudar={(v) => mudar(l.chave, { genero: (v || null) as TurnoDaEscala['genero'] })} opcoes={[['', 'Todos'], ['masculino', 'Homens'], ['feminino', 'Mulheres']]} />}
          </div>
        </div>
      ))}
      <div><Botao variante="discreto" icone="mais" onClick={() => aoMudar(adicionarLugar(a))}>{unico ? 'Dividir em lugares' : 'Adicionar lugar'}</Botao></div>
    </section>
  );
}

const HORA_MARCADA = 'hora';

/** Momentos do dia ou, para a noite, hora marcada com troca de pessoas. */
function NovoHorario({ retiro, jaTem, aoAdicionar, aoCancelar }: { retiro: RetiroComInscritos; jaTem: Horario[]; aoAdicionar: (t: TurnoDaEscala[]) => void; aoCancelar?: () => void }) {
  const dias = diasDoRetiro(retiro);
  const [dia, setDia] = useState('0');
  const [momento, setMomento] = useState(jaTem.some((h) => !h.nome) ? HORA_MARCADA : MOMENTOS[0]);
  const [inicio, setInicio] = useState(23 * 60);
  const [fim, setFim] = useState(7 * 60);
  const [passo, setPasso] = useState('120');
  const comHora = momento === HORA_MARCADA;
  const quais = dia === 'todos' || dia === 'noites' ? Array.from({ length: dia === 'noites' ? dias - 1 : dias }, (_, d) => d) : [Number(dia)];
  const duracao = ((fim - inicio + DIA - 1) % DIA) + 1;
  const novos = quais.flatMap((d) => (comHora ? turnosSeguidos(d, inicio, fim, Number(passo) || duracao, {}) : [turnoDoMomento(d, momento)]))
    .filter((t) => !jaTem.some((h) => h.dia === t.dia && h.nome === t.nome && ((h.nome && h.nome !== BANHO) || (h.inicio === t.inicio && h.fim === t.fim))));
  const viraNoite = comHora && (fim <= inicio || inicio < 6 * 60);
  const [um, varios] = comHora ? ['horário', 'horários'] : ['momento', 'momentos'];
  return (
    <div className="retiros__escolha">
      <Seletor id="horario-momento" rotulo="Momento" valor={momento} aoMudar={setMomento} opcoes={[...MOMENTOS.map((m): [string, string] => [m, m]), [HORA_MARCADA, 'Hora marcada']]} />
      <Seletor id="horario-dia" rotulo="Dia" valor={dia} aoMudar={setDia} opcoes={[...Array.from({ length: dias }, (_, d): [string, string] => [String(d), maiuscula(diaDaSemana(retiro.data, d))]), ...(dias > 1 ? [['todos', 'Todos os dias'], ['noites', comHora ? 'Todas as noites' : 'Todos, menos o último']] as [string, string][] : [])]} />
      {comHora && <div className="escalas__campos escalas__horas"><Hora rotulo="Começa" valor={inicio} aoMudar={setInicio} /><Hora rotulo="Termina" valor={fim} aoMudar={setFim} /></div>}
      {momento === BANHO && <p className="apoio">Depois você escolhe em que refeição ele acontece.</p>}
      {viraNoite && <p className="apoio">Conta como a noite que começa nesse dia.</p>}
      {comHora && <Seletor id="horario-passo" rotulo="Troca de pessoas" valor={passo} aoMudar={setPasso} opcoes={[['', 'Não troca'], ['30', 'A cada 30 minutos'], ['60', 'A cada 1 hora'], ['120', 'A cada 2 horas']]} />}
      {novos.length === 0 && <p className="apoio">{passo && comHora && duracao < Number(passo) ? 'O tempo é menor que a troca de pessoas.' : `A escala já tem ${comHora ? 'esses horários' : 'esse momento'}.`}</p>}
      <div className="linha-botoes"><Botao variante="secundario" disabled={novos.length === 0} onClick={() => aoAdicionar(novos)}>{novos.length > 1 ? `Adicionar ${novos.length} ${varios}` : `Adicionar ${um}`}</Botao>{aoCancelar && <Botao variante="discreto" onClick={aoCancelar}>Cancelar</Botao>}</div>
    </div>
  );
}

function Hora({ rotulo, valor, aoMudar }: { rotulo: string; valor: number; aoMudar: (min: number) => void }) {
  return <label className="fnl-campo"><span className="fnl-campo__rotulo">{rotulo}</span><input type="time" className="fnl-campo__entrada" value={hora(valor)} onChange={(x) => { if (x.target.value) aoMudar(minutos(x.target.value)); }} /></label>;
}

/** Número curto. Enquanto está vazio ou fora do limite, nada muda; ao sair, volta o último que valia. `null`: varia de um horário para outro. */
function NumeroDaEscala({ rotulo, valor, maximo, aoMudar }: { rotulo: string; valor: number | null; maximo: number; aoMudar: (v: number) => void }) {
  const [texto, setTexto] = useState<string | null>(null);
  return (
    <label className="fnl-campo">
      <span className="fnl-campo__rotulo">{rotulo}</span>
      <input type="number" inputMode="numeric" min={1} max={maximo} className="fnl-campo__entrada" value={texto ?? valor ?? ''} placeholder="Varia" onBlur={() => setTexto(null)}
        onChange={(x) => { setTexto(x.target.value); const n = Number(x.target.value); if (Number.isInteger(n) && n >= 1 && n <= maximo) aoMudar(n); }} />
    </label>
  );
}
