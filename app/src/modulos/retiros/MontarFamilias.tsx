import { useEffect, useState } from 'react';
import { Aviso, Botao, Carregando, ChaveVista } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { familiasPelasCelulas, paisLongeDaCelula } from '../../core/dados/base';
import type { FamiliaComPessoas, FamiliasDoRetiro, PessoaDaFamilia, RetiroComInscritos } from '../../core/dados/tipos';
import { textoDoErro } from '../../core/erros';
import { plural } from '../../core/plural';
import { useBusca } from '../../core/useBusca';
import { nomeAutomatico, intervalosDe, intervalosSugeridos, montarFamilias, noIntervalo, porFamilia, problemaDoIntervalo, type Idades, type Intervalo, type RegrasDoSorteio } from './sorteioFamilias';

/** O que mudou nas famílias, para o aviso com "Desfazer". */
export interface MudancaNasFamilias { texto: string; antes: FamiliaComPessoas[] }
interface Props { retiro: RetiroComInscritos; aoVoltar: () => void; aoMontar: (feito: MudancaNasFamilias) => Promise<void>; /** Só para quem monta a equipe. */ aoEscolherPais?: () => void }

/** Tamanho de família sugerido enquanto ninguém escolhe quantas são. */
const TAMANHO_COMUM = 14;
const CUIDADOS: [keyof Omit<RegrasDoSorteio, 'idades'>, string][] = [
  ['genero', 'Equilibrar meninos e meninas'], ['celula', 'Espalhar quem é da mesma célula'], ['escola', 'Espalhar quem é da mesma escola'],
];

export function MontarFamilias(props: Props) {
  const { dados } = useApp();
  const [f, setF] = useState<FamiliasDoRetiro | null>(null);
  const { falhou, buscar } = useBusca();
  const { id } = props.retiro;
  useEffect(() => buscar(dados.familiasDoRetiro(id), setF), [buscar, dados, id]);
  return (
    <div className="tela">
      <button type="button" className="voltar" onClick={props.aoVoltar}><Icone nome="voltar" />Famílias</button>
      <h1 className="titulo-1" style={{ margin: 0 }}>Montar famílias</h1>
      {falhou || !f ? <Carregando falhou={falhou} oQue="as famílias" /> : <Formulario {...props} atual={f} />}
    </div>
  );
}

function Formulario({ retiro, atual, aoMontar, aoEscolherPais }: Props & { atual: FamiliasDoRetiro }) {
  const { dados, atualizarEstado } = useApp();
  const { participantes, servos, familias } = atual;
  const celulas = new Set(participantes.flatMap((p) => p.celula ?? [])).size;
  const podeCelulas = familiasPelasCelulas(retiro.grupo, retiro.serie) && celulas > 0;
  const sugestao = (m: 'sortear' | 'celulas') => String(familias.length || (m === 'celulas' ? celulas : Math.max(1, Math.round(participantes.length / TAMANHO_COMUM))));
  const [modo, setModo] = useState<'sortear' | 'celulas'>(podeCelulas ? 'celulas' : 'sortear');
  const [quantas, setQuantas] = useState(() => sugestao(modo));
  const [nomes, setNomes] = useState(() => familias.map((f) => f.nome).filter((nome) => !nomeAutomatico(nome)).join('\n'));
  const [regras, setRegras] = useState<RegrasDoSorteio>({ idades: 'parecidas', genero: true, celula: true, escola: true });
  const [porIntervalo, setPorIntervalo] = useState(() => familias.some((f) => f.idadeDe != null));
  const [intervalos, setIntervalos] = useState(() => { const atuais = intervalosDe(familias); return atuais.length ? atuais : intervalosSugeridos(participantes, TAMANHO_COMUM); });
  const usaIntervalos = modo === 'sortear' && porIntervalo;
  const pais = servos.filter((s) => s.pai);
  const jaTemPais = pais.some((s) => s.familiaId);
  const [manterPais, setManterPais] = useState(jaTemPais);
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);

  const lista = nomes.split('\n').map((n) => n.trim()).filter(Boolean);
  const n = usaIntervalos ? intervalos.reduce((s, i) => s + (i.familias || 0), 0) : Number(quantas);
  const maximo = modo === 'celulas' ? celulas : participantes.length;
  const valido = usaIntervalos ? intervalos.length > 0 && intervalos.every((i) => !problemaDoIntervalo(i, intervalos, participantes)) : Number.isInteger(n) && n >= 1 && n <= maximo;
  const homens = pais.filter((p) => p.genero === 'masculino').length;

  const montar = async () => {
    setErro(null);
    setOcupado(true);
    try {
      const novas = montarFamilias(participantes, {
        modo: usaIntervalos ? 'intervalos' : modo, quantas: n, intervalos, nomes: lista, regras, pais, longeDaCelula: paisLongeDaCelula(retiro.grupo, retiro.serie),
        manter: manterPais ? familias.map((f) => pais.filter((p) => p.familiaId === f.id)) : undefined,
      });
      const antes = await dados.guardarFamilias(retiro.id, novas);
      await atualizarEstado();
      await aoMontar({ texto: `${plural(novas.length, 'família montada', 'famílias montadas')}`, antes });
    } catch (e) { setErro(textoDoErro(e)); setOcupado(false); }
  };

  return (
    <>
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      {podeCelulas && <ChaveVista rotulo="Como montar" valor={modo} aoMudar={(m) => { setModo(m); setQuantas(sugestao(m)); }} opcoes={[['celulas', 'Pelas células'], ['sortear', 'Sortear']]} />}
      <section className="cartao retiros__escolha">
        {modo === 'sortear' && (
          <label className="fnl-campo">
            <span className="fnl-campo__rotulo">Idades em cada família</span>
            <select className="fnl-campo__entrada" value={porIntervalo ? 'intervalo' : regras.idades}
              onChange={(e) => { const v = e.target.value; setPorIntervalo(v === 'intervalo'); if (v !== 'intervalo') setRegras({ ...regras, idades: v as Idades }); }}>
              <option value="bem_parecidas">Bem parecidas</option><option value="parecidas">Parecidas</option><option value="misturadas">Misturadas</option><option value="intervalo">Por intervalo de idade</option>
            </select>
          </label>
        )}
        {usaIntervalos ? <Intervalos valor={intervalos} aoMudar={setIntervalos} participantes={participantes} /> : <label className={`fnl-campo${valido ? '' : ' fnl-campo--erro'}`}>
          <span className="fnl-campo__rotulo">Quantas famílias</span>
          <input type="number" inputMode="numeric" min={1} max={maximo} className="fnl-campo__entrada retiros__numero" value={quantas} onChange={(e) => setQuantas(e.target.value)} aria-invalid={!valido} />
          <span className="fnl-campo__ajuda">
            {!valido ? `Escreva um número de 1 a ${maximo}.`
              : modo === 'sortear' ? `${plural(participantes.length, 'inscrito', 'inscritos')}: ${porFamilia(participantes.length, n)}`
                : n < celulas ? `São ${celulas} células: as menores se juntam.` : 'Cada célula é uma família. Com menos famílias, as menores se juntam.'}
          </span>
        </label>}
        <label className="fnl-campo">
          <span className="fnl-campo__rotulo">Nomes das famílias (opcional)</span>
          <textarea className="fnl-campo__entrada formulario__texto" rows={4} value={nomes} placeholder={'Sabedoria\nConselho\nFortaleza'}
            onChange={(e) => { setNomes(e.target.value); const q = e.target.value.split('\n').filter((x) => x.trim()).length; if (!usaIntervalos && q > n && q <= maximo) setQuantas(String(q)); }} />
          <span className="fnl-campo__ajuda">{lista.length > 0 && valido && lista.length !== n ? `${plural(lista.length, 'nome', 'nomes')} para ${plural(n, 'família', 'famílias')}.` : 'Um nome por linha. Dá para colar uma lista.'}</span>
        </label>
        {modo === 'sortear' && (
          <div>
            {CUIDADOS.filter(([k]) => k !== 'celula' || celulas > 0).map(([k, nome]) => (
              <label key={k} className="filtros__marcar"><input type="checkbox" checked={regras[k]} onChange={(e) => setRegras({ ...regras, [k]: e.target.checked })} />{nome}</label>
            ))}
          </div>
        )}
      </section>
      <section className="cartao retiros__escolha">
        <h2 className="titulo-3" style={{ margin: 0 }}>Pais de família</h2>
        {pais.length === 0
          ? <p className="apoio" style={{ margin: 0 }}>{aoEscolherPais ? 'Ninguém foi marcado ainda.' : 'Ninguém foi marcado ainda. Eles são escolhidos na parte Equipe, por quem monta a equipe.'}</p>
          : (
            <>
              <p className="apoio" style={{ margin: 0 }}>
                {plural(pais.length, 'pessoa', 'pessoas')}{modo === 'celulas' ? ': os líderes ficam com a sua célula, e os outros completam' : valido && `: ${porFamilia(pais.length, n)}`}.
                {valido && homens < n && ` ${homens === 0 ? 'Nenhum homem' : `Só ${plural(homens, 'homem', 'homens')}`} para ${plural(n, 'família', 'famílias')}.`}
              </p>
              {jaTemPais && <label className="filtros__marcar"><input type="checkbox" checked={manterPais} onChange={(e) => setManterPais(e.target.checked)} />Manter os pais de agora</label>}
            </>
          )}
        {aoEscolherPais && <div><Botao variante="discreto" onClick={aoEscolherPais}>{pais.length === 0 ? 'Escolher pais de família' : 'Mudar quem são'}</Botao></div>}
      </section>
      <div><Botao disabled={ocupado || !valido} onClick={montar}>{modo === 'sortear' ? 'Sortear famílias' : 'Montar famílias'}</Botao></div>
    </>
  );
}

/** Os intervalos de idade e quantas famílias tem cada um. */
function Intervalos({ valor, aoMudar, participantes }: { valor: Intervalo[]; aoMudar: (v: Intervalo[]) => void; participantes: PessoaDaFamilia[] }) {
  const fora = participantes.filter((p) => !valor.some((i) => noIntervalo(p, i))).length;
  return (
    <div className="retiros__intervalos" role="group" aria-label="Intervalos de idade">
      {valor.map((i, k) => {
        const problema = problemaDoIntervalo(i, valor, participantes);
        return (
          <div key={k} className={`fnl-campo${problema ? ' fnl-campo--erro' : ''}`}>
            <div className="retiros__intervalo">
              {([['de', 'De'], ['ate', 'Até'], ['familias', 'Famílias']] as const).map(([campo, rotulo]) => (
                <label key={campo} className="fnl-campo">
                  <span className="fnl-campo__rotulo">{rotulo}</span>
                  <input type="number" inputMode="numeric" min={1} className="fnl-campo__entrada" value={Number.isNaN(i[campo]) ? '' : i[campo]} aria-invalid={!!problema}
                    onChange={(e) => aoMudar(valor.map((x, j) => (j === k ? { ...x, [campo]: e.target.valueAsNumber } : x)))} />
                </label>
              ))}
              {valor.length > 1 && <button type="button" className="retiros__tirar" aria-label={`Tirar o intervalo ${k + 1}`} onClick={() => aoMudar(valor.filter((_, j) => j !== k))}><Icone nome="x" /></button>}
            </div>
            <span className="fnl-campo__ajuda">{problema ?? (() => { const n = participantes.filter((p) => noIntervalo(p, i)).length; return `${plural(n, 'inscrito', 'inscritos')}: ${porFamilia(n, i.familias)}`; })()}</span>
          </div>
        );
      })}
      {fora > 0 && <p className="apoio" style={{ margin: 0 }}>{plural(fora, 'inscrito fica', 'inscritos ficam')} sem família: a idade não está em nenhum intervalo.</p>}
      <div><Botao variante="discreto" icone="mais" onClick={() => aoMudar([...valor, { de: NaN, ate: NaN, familias: 1 }])}>Adicionar intervalo</Botao></div>
    </div>
  );
}
