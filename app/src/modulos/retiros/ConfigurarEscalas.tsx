import { useEffect, useState } from 'react';
import { Aviso, Botao, Carregando, Seletor } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import type { EscalaDoRetiro, EscalasDoRetiro, MinisterioEquipe, RegraDaEscala, RetiroComInscritos, RetiroInfo, TipoRegraDaEscala } from '../../core/dados/tipos';
import { textoDoErro } from '../../core/erros';
import { plural } from '../../core/plural';
import { useBusca } from '../../core/useBusca';
import { REFEICOES, banhosDoRetiro, contaDosLugares, copiarEscalas, diaDaSemana, diasDoRetiro, escalasIniciais, juntarBanho, maiuscula, montarEscalas, novaEscala, novaRegra, problemas, textoDaRegra } from './escalas';
import type { MudancaNasEscalas } from './EscalasRetiro';
import { MudarEscala } from './MudarEscala';
import { chaveDaFuncao, opcoesDeFuncao } from './regras';

interface Props { retiro: RetiroComInscritos; aoVoltar: () => void; aoSalvar: (feito: MudancaNasEscalas) => Promise<void> }
interface Base { atual: EscalasDoRetiro | null; ministerios: MinisterioEquipe[]; outros: RetiroInfo[] }
const PADRAO = 'padrao';

/** Quais escalas o retiro tem, quando acontecem, os pontos e as regras. Daqui o app monta. */
export function ConfigurarEscalas(props: Props) {
  const { dados } = useApp();
  const { retiro } = props;
  const [base, setBase] = useState<Base | null>(null);
  const { falhou, buscar } = useBusca();
  useEffect(() => buscar(Promise.all([dados.escalasDoRetiro(retiro.id), dados.equipeDoGrupo(retiro.grupo, retiro.ano), dados.retiros()]),
    ([atual, equipe, todos]) => setBase({ atual, ministerios: equipe.ministerios, outros: todos.filter((r) => r.grupo === retiro.grupo && r.id !== retiro.id && r.temEscalas) })), [buscar, dados, retiro]);
  if (falhou || !base) return <div className="tela"><Carregando falhou={falhou} oQue="as escalas" /></div>;
  return <Formulario {...props} {...base} />;
}

function Formulario({ retiro, aoVoltar, aoSalvar, atual, ministerios, outros }: Props & Base) {
  const { dados, atualizarEstado } = useApp();
  const { equipe } = retiro;
  const [e, setE] = useState(() => atual ?? escalasIniciais(retiro, ministerios));
  const [origem, setOrigem] = useState(PADRAO);
  const [mudando, setMudando] = useState<EscalaDoRetiro | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const trocarEscala = (x: EscalaDoRetiro) => setE((v) => ({ ...v, escalas: v.escalas.some((y) => y.id === x.id) ? v.escalas.map((y) => (y.id === x.id ? x : y)) : [...v.escalas, x] }));

  if (mudando) {
    const existe = e.escalas.some((x) => x.id === mudando.id);
    return <MudarEscala retiro={retiro} escala={mudando} nomes={e.escalas.filter((x) => x.id !== mudando.id).map((x) => x.nome)} aoVoltar={() => setMudando(null)}
      aoPronto={(x) => { trocarEscala(x); setMudando(null); }}
      aoApagar={existe ? () => { setE({ ...e, escalas: e.escalas.filter((x) => x.id !== mudando.id), regras: e.regras.filter((r) => r.escalaId !== mudando.id && r.outraEscalaId !== mudando.id) }); setMudando(null); } : undefined} />;
  }

  const comecarDe = async (id: string) => {
    setErro(null);
    try {
      const outra = id === PADRAO ? null : await dados.escalasDoRetiro(id);
      setE(outra ? copiarEscalas(outra, diasDoRetiro(retiro)) : escalasIniciais(retiro, ministerios));
      setOrigem(id);
    } catch (x) { setErro(textoDoErro(x)); }
  };
  const salvar = async (montar: boolean) => {
    setErro(null);
    setOcupado(true);
    try {
      const novas = montar ? montarEscalas(e, equipe) : e;
      const antes = await dados.guardarEscalas(retiro.id, novas);
      await atualizarEstado();
      const texto = !montar ? 'Mudanças salvas' : problemas(novas, equipe).vazios ? 'Escalas montadas, com lugares vazios' : 'Escalas montadas';
      await aoSalvar({ texto, desfazer: () => dados.guardarEscalas(retiro.id, antes) });
    } catch (x) { setErro(textoDoErro(x)); setOcupado(false); }
  };
  const conta = contaDosLugares(e, equipe);
  const banhos = banhosDoRetiro(e);
  const faltaBanho = banhos.some((b) => !b.refeicao);

  return (
    <div className="tela">
      <button type="button" className="voltar" onClick={aoVoltar}><Icone nome="voltar" />Escalas</button>
      <div>
        <h1 className="titulo-1" style={{ margin: 0 }}>Escalas deste retiro</h1>
        <p className="apoio">O que você mudar aqui vale só para {retiro.nome}.</p>
      </div>
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      {!retiro.dataFim && <Aviso tipo="atencao" titulo="Este retiro está sem a data do fim">Por isso só aparece um dia, sem as noites. A coordenação geral muda a data no Cronograma.</Aviso>}
      {!atual && outros.length > 0 && <Seletor id="escalas-origem" rotulo="Começar com" valor={origem} aoMudar={(v) => void comecarDe(v)} opcoes={[[PADRAO, 'O padrão do grupo'], ...outros.map((r): [string, string] => [r.id, `As de ${r.nome} ${r.ano}`])]} />}
      <ul className="lista-servos">
        {e.escalas.map((x) => {
          const lugares = x.turnos.reduce((s, t) => s + t.pessoas, 0);
          const pontos = [...new Set(x.turnos.map((t) => t.pontos))].sort((a, b) => a - b);
          return (
            <li key={x.id} className="escalas__item">
              <label className="equipe__marcar"><input type="checkbox" checked={x.ligada} aria-label={`Este retiro tem ${x.nome}`} onChange={(ev) => trocarEscala({ ...x, ligada: ev.target.checked })} /></label>
              {x.ligada ? (
                <button type="button" className="lista-servos__linha" onClick={() => setMudando(x)}>
                  <span className="lista-servos__pessoa"><span className="fnl-chamada__nome">{x.nome}</span><span className="fnl-chamada__apoio">{x.turnos.length ? `${plural(lugares, 'lugar', 'lugares')} · ${pontos.length === 1 ? plural(pontos[0], 'ponto', 'pontos') : `${pontos[0]} a ${pontos[pontos.length - 1]} pontos`}` : 'Sem momentos'}</span></span>
                  <Icone nome="seta" className="lista-servos__seta" />
                </button>
              ) : <span className="lista-servos__linha escalas__nao-tem">{x.nome} · não tem neste retiro</span>}
            </li>
          );
        })}
      </ul>
      <div><Botao variante="discreto" icone="mais" onClick={() => setMudando(novaEscala('', []))}>Adicionar escala</Botao></div>
      {banhos.length > 0 && (
        <section className="cartao">
          <div>
            <h2 className="titulo-3" style={{ margin: 0 }}>Banho</h2>
            <p className="apoio">Em que refeição ele acontece? Ninguém fica no banho e em outra escala dessa refeição.</p>
          </div>
          <div className="retiros__escolha">
            {banhos.map((b, i) => (
              <Seletor key={i} id={`banho-${i}`} rotulo={maiuscula(diaDaSemana(retiro.data, b.dia))} valor={b.refeicao ?? ''} aoMudar={(v) => v && setE({ ...e, escalas: juntarBanho(e.escalas, b, v) })}
                opcoes={[...(b.refeicao ? [] : [['', 'Escolha…'] as [string, string]]), ...REFEICOES.filter((m) => m === b.refeicao || !banhos.some((x) => x.dia === b.dia && x.refeicao === m)).map((m): [string, string] => [m, m])]} />
            ))}
          </div>
        </section>
      )}
      <Regras retiro={retiro} e={e} ministerios={ministerios} aoMudar={(x) => setE({ ...e, ...x })} />
      <p className="apoio" role="status">
        {conta.pessoas === 0 ? 'Ninguém da equipe pode entrar nas escalas.' : <><strong>{conta.lugares}</strong> lugares para {plural(conta.pessoas, 'pessoa', 'pessoas')}: cerca de {(conta.lugares / conta.pessoas).toLocaleString('pt-BR', { maximumFractionDigits: 1 })} para cada uma.</>}
        {conta.semGenero > 0 && ` ${plural(conta.semGenero, 'pessoa está', 'pessoas estão')} sem o gênero na ficha e não ${conta.semGenero === 1 ? 'entra' : 'entram'} em banheiro nem banho.`}
      </p>
      {faltaBanho && <Aviso tipo="atencao" titulo="Falta escolher a refeição do banho">Escolha em Banho, acima das regras, para montar as escalas.</Aviso>}
      <div className="linha-botoes">
        <Botao disabled={ocupado || conta.pessoas === 0 || conta.lugares === 0 || faltaBanho} onClick={() => salvar(true)}>{e.montada ? 'Montar de novo' : 'Montar escalas'}</Botao>
        <Botao variante="secundario" disabled={ocupado || (e.montada && faltaBanho)} onClick={() => salvar(false)}>Só salvar</Botao>
      </div>
      {e.montada && <p className="apoio">Montar de novo troca todo mundo de lugar. Só salvar deixa as pessoas onde estão.</p>}
    </div>
  );
}

function Regras({ retiro, e, ministerios, aoMudar }: { retiro: RetiroComInscritos; e: EscalasDoRetiro; ministerios: MinisterioEquipe[]; aoMudar: (x: Partial<EscalasDoRetiro>) => void }) {
  const [nova, setNova] = useState(false);
  return (
    <section className="cartao">
      <h2 className="titulo-3" style={{ margin: 0 }}>Regras</h2>
      {e.regras.length > 0 && (
        <ul className="equipe__lista">
          {e.regras.map((r) => (
            <li key={r.id} className="equipe__linha">
              <span className="equipe__pessoa"><span className="fnl-chamada__nome">{r.funcao?.nome ?? 'Todos'}</span><span className="fnl-chamada__apoio">{textoDaRegra(r, e.escalas, retiro.data)}</span></span>
              <button type="button" className="retiros__tirar" aria-label={`Tirar a regra: ${r.funcao?.nome ?? 'Todos'}. ${textoDaRegra(r, e.escalas, retiro.data)}`} onClick={() => aoMudar({ regras: e.regras.filter((x) => x.id !== r.id) })}><Icone nome="x" /></button>
            </li>
          ))}
        </ul>
      )}
      {nova ? <NovaRegra retiro={retiro} escalas={e.escalas} regras={e.regras} ministerios={ministerios} aoCancelar={() => setNova(false)} aoAdicionar={(r) => { aoMudar({ regras: [...e.regras, r] }); setNova(false); }} />
        : <div><Botao variante="discreto" icone="mais" onClick={() => setNova(true)}>Adicionar regra</Botao></div>}
    </section>
  );
}

/** O que cada regra é, na ordem em que aparece. `para`: só faz sentido para todos, ou só para um ministério ou função. */
const TIPOS: { tipo: TipoRegraDaEscala; nome: string; para?: 'todos' | 'funcao' }[] = [
  { tipo: 'max_retiro', nome: 'Máximo de escalas no retiro' }, { tipo: 'max_dia', nome: 'Máximo de escalas por dia' },
  { tipo: 'exclui', nome: 'Uma escala exclui a outra' }, { tipo: 'seguidas', nome: 'Sem dois momentos seguidos' },
  { tipo: 'descanso', nome: 'Descanso depois da madrugada', para: 'todos' }, { tipo: 'genero', nome: 'Banheiro e banho separados', para: 'todos' },
  { tipo: 'fora', nome: 'Fica fora das escalas', para: 'funcao' }, { tipo: 'so', nome: 'Só faz uma escala', para: 'funcao' },
  { tipo: 'nao', nome: 'Não faz uma escala', para: 'funcao' }, { tipo: 'sem_madrugada', nome: 'À noite, só a partir das 5h', para: 'funcao' },
];
const TODOS = 'todos';
const LIMITE_DE_ESCALAS = 20;

function NovaRegra({ retiro, escalas, regras, ministerios, aoAdicionar, aoCancelar }: { retiro: RetiroComInscritos; escalas: EscalaDoRetiro[]; regras: RegraDaEscala[]; ministerios: MinisterioEquipe[]; aoAdicionar: (r: RegraDaEscala) => void; aoCancelar: () => void }) {
  const { primeiras, outras } = opcoesDeFuncao(ministerios, []);
  const funcoes = [...outras, ...primeiras];
  const ligadas = escalas.filter((x) => x.ligada);
  const [quem, setQuem] = useState(TODOS);
  const [escolhido, setTipo] = useState<TipoRegraDaEscala>('max_retiro');
  const [dia, setDia] = useState('');
  const [quantas, setQuantas] = useState('3');
  const [escalaId, setEscalaId] = useState(ligadas[0]?.id ?? '');
  const [outraId, setOutraId] = useState(ligadas[1]?.id ?? '');
  // Descanso e gênero valem uma vez só: com a regra na lista, saem das opções.
  const tipos = TIPOS.filter((t) => (!t.para || (t.para === TODOS) === (quem === TODOS)) && !(t.para === TODOS && regras.some((r) => r.tipo === t.tipo)));
  const { tipo, para } = tipos.find((t) => t.tipo === escolhido) ?? tipos[0];
  const temMaximo = tipo === 'max_retiro' || tipo === 'max_dia';
  const usaEscala = tipo === 'so' || tipo === 'nao' || tipo === 'exclui';
  const n = Number(quantas);
  const maximoOk = Number.isInteger(n) && n >= 1 && n <= LIMITE_DE_ESCALAS;
  const valido = (!temMaximo || maximoOk) && (!usaEscala || !!escalaId) && (tipo !== 'exclui' || (!!outraId && outraId !== escalaId));
  const opcoesDeEscala = ligadas.map((x): [string, string] => [x.id, x.nome]);
  const adicionar = () => aoAdicionar(novaRegra(tipo, {
    funcao: funcoes.find((f) => chaveDaFuncao(f) === quem) ?? null, dia: para === 'funcao' && dia !== '' ? Number(dia) : null,
    escalaId: usaEscala ? escalaId : null, outraEscalaId: tipo === 'exclui' ? outraId : null, valor: temMaximo ? n : null,
  }));
  return (
    <div className="retiros__escolha">
      <Seletor id="regra-quem" rotulo="Quem" valor={quem} aoMudar={setQuem} opcoes={[[TODOS, 'Todos'], ...funcoes.map((f): [string, string] => [chaveDaFuncao(f), f.nome])]} />
      <Seletor id="regra-oque" rotulo="Regra" valor={tipo} aoMudar={(v) => setTipo(v as TipoRegraDaEscala)} opcoes={tipos.map((t) => [t.tipo, t.nome])} />
      {usaEscala && <Seletor id="regra-escala" rotulo={tipo === 'exclui' ? 'Quem faz' : 'Escala'} valor={escalaId} aoMudar={setEscalaId} opcoes={opcoesDeEscala} />}
      {tipo === 'exclui' && <Seletor id="regra-outra" rotulo="Não faz" valor={outraId} aoMudar={setOutraId} opcoes={opcoesDeEscala} ajuda={outraId === escalaId ? 'Escolha duas escalas diferentes.' : undefined} />}
      {temMaximo && (
        <label className={`fnl-campo${maximoOk ? '' : ' fnl-campo--erro'}`}>
          <span className="fnl-campo__rotulo">Quantas escalas</span>
          <input type="number" inputMode="numeric" min={1} max={LIMITE_DE_ESCALAS} className="fnl-campo__entrada retiros__numero" value={quantas} aria-invalid={!maximoOk} onChange={(x) => setQuantas(x.target.value)} />
          {!maximoOk && <span className="fnl-campo__ajuda">Escreva um número de 1 a {LIMITE_DE_ESCALAS}.</span>}
        </label>
      )}
      {para === 'funcao' && <Seletor id="regra-dia" rotulo="Quando" valor={dia} aoMudar={setDia} opcoes={[['', 'Todos os dias'], ...Array.from({ length: diasDoRetiro(retiro) }, (_, d): [string, string] => [String(d), maiuscula(diaDaSemana(retiro.data, d))])]} />}
      <div className="linha-botoes"><Botao disabled={!valido} onClick={adicionar}>Adicionar</Botao><Botao variante="discreto" onClick={aoCancelar}>Cancelar</Botao></div>
    </div>
  );
}
