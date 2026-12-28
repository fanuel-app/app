import { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useAvisoTemporario } from '../../design-system/avisoTemporario';
import { Aviso, AvisoDesfazer, Botao, CampoBusca, EstadoVazio, Filtros, MaisOpcoes, Seletor } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { textoDoErro } from '../../core/erros';
import { plural } from '../../core/plural';
import { nomeDoGrupo, type AnotacaoSalinha, type CrismandoSalinha, type LugarNaSalinha, type Salinha, type SalinhasDoAno, type SlugGrupo } from '../../core/dados/tipos';
import { buscaCombina } from '../../core/importacao/texto';
import { podeEditarEquipe } from '../../core/permissoes/perfis';
import { formatarIdade } from '../pessoas/formato';
import { semelhantes } from '../pessoas/semelhantes';
import { Grupinhos } from './Grupinhos';
import { idadeEEscola, lugaresDe, passamAFicarFora, vinculosDe, type Vinculos } from './regrasGrupinhos';
import { Nome } from './Nome';
import { dividirEmSalinhas, emComum, resumoDaSalinha, sugestoesDeTroca, trocasCasadas, type Equilibrio } from './regras';
import '../equipe/equipe.css';
import './salinhas.css';

const EQUILIBRIOS: [keyof Equilibrio, string][] = [['genero', 'Meninos e meninas'], ['idade', 'Idades'], ['escola', 'Escolas'], ['irmaos', 'Separar irmãos']];
const POR_PAGINA = 100;
const MAXIMO_ACHADOS = 8;
const SUGESTOES = 3;
const SEM = 'sem';
const OBSERVACOES = 'observacoes';

/** Faz a mudança e devolve como desfazer (ou nada, quando não há o que desfazer). */
export type Executar = (texto: string, acao: () => Promise<void | (() => Promise<unknown>)>) => Promise<boolean>;

const nomes = (info: SalinhasDoAno, salinhaId: string, funcao: 'catequista' | 'apoio') =>
  info.servos.filter((x) => x.salinhaId === salinhaId && x.funcao === funcao).map((x) => x.nome).join(', ');

const pessoas = (n: number) => plural(n, 'crismando', 'crismandos');

/** Monta as salinhas do ano: nomes, catequistas e a divisão dos crismandos. */
export function Salinhas({ grupo, info }: { grupo: SlugGrupo; info: SalinhasDoAno }) {
  const { dados, ano, perfil, atualizarEstado } = useApp();
  const [familias, setFamilias] = useState<string[][]>([]);
  // O que está aberto fica no endereço: voltar da ficha encontra a tela como estava.
  const [endereco, setEndereco] = useSearchParams();
  const aberta = endereco.get('ver');
  const expandidas = endereco.getAll('aberta');
  const setAberta = (ver: string | null) => setEndereco({ aberta: expandidas, ...(ver ? { ver } : {}) }, { replace: true });
  const alternar = (id: string) => setEndereco({ aberta: expandidas.includes(id) ? expandidas.filter((x) => x !== id) : [...expandidas, id] }, { replace: true });
  const veioDaFicha = endereco.get('pessoa');
  useEffect(() => { if (veioDaFicha) document.getElementById(`pessoa-${veioDaFicha}`)?.scrollIntoView({ block: 'center' }); }, [veioDaFicha]);
  const [equilibrar, setEquilibrar] = useState<Equilibrio>({ genero: true, idade: true, escola: true, irmaos: true });
  const [novoNome, setNovoNome] = useState('');
  const [criando, setCriando] = useState(false);
  const [ajustar, setAjustar] = useState<boolean | null>(null);
  const [feito, setFeito] = useAvisoTemporario<{ texto: string; desfazer: () => Promise<unknown> }>();
  const [erro, setErro] = useState<string | null>(null);
  // Irmãos confirmados e os que o app suspeita (mesmo contato ou responsável): separar à toa não custa nada.
  useEffect(() => {
    let vivo = true;
    dados.comparacao(grupo, ano).then((c) => { if (vivo) setFamilias(semelhantes(c).familias.map((f) => f.pessoas.map((p) => p.id))); });
    return () => { vivo = false; };
  }, [dados, grupo, ano]);
  useEffect(() => { setErro(null); setFeito(null); setCriando(false); setAjustar(null); }, [grupo, ano, setFeito]);

  const executar: Executar = async (texto, acao) => {
    setErro(null);
    try {
      const desfazer = await acao();
      setFeito(desfazer ? { texto, desfazer } : null);
      await atualizarEstado();
      return true;
    } catch (e) { setErro(textoDoErro(e)); return false; }
  };
  const vinculos = useMemo(() => vinculosDe(familias, info.grupinhos), [familias, info.grupinhos]);
  const primeiros = (ids: string[]) => ids.flatMap((id) => info.crismandos.find((p) => p.id === id)?.nome.split(' ')[0] ?? []).join(', ');
  /** Mudar à mão pode quebrar um grupinho: o app deixa, mas avisa. */
  const avisoGrupinho = (itens: LugarNaSalinha[]) => {
    const antes = lugaresDe(info.crismandos);
    const depois = new Map(antes);
    for (const x of itens) if (x.funcao === 'crismando') { if (x.salinhaId) depois.set(x.pessoaId, x.salinhaId); else depois.delete(x.pessoaId); }
    const fora = passamAFicarFora(info.grupinhos, antes, depois);
    return fora.length ? `. Grupinho fora da regra: ${fora.map((g) => primeiros(g.pessoas)).join('; ')}` : '';
  };
  const mover = (itens: LugarNaSalinha[], texto: string) => executar(texto + avisoGrupinho(itens), async () => {
    const antes = await dados.porNaSalinha(grupo, ano, itens);
    return () => dados.porNaSalinha(grupo, ano, antes);
  });

  const sem = info.crismandos.filter((p) => !p.salinhaId);
  const total = info.crismandos.length;
  const nenhum = sem.length === total;
  const quantasSalinhas = plural(info.salinhas.length, 'salinha', 'salinhas');
  const comObservacao = info.crismandos.filter((p) => p.observacao);
  const dividir = (refazer: boolean) => {
    const itens = dividirEmSalinhas(info.crismandos, info.salinhas, vinculos, equilibrar, refazer);
    void mover(itens, itens.length ? `${pessoas(itens.length)} ${itens.length === 1 ? 'mudou' : 'mudaram'} de salinha` : 'A divisão já estava assim');
  };
  const criar = async (nomes: string[]) => {
    const ok = await executar(nomes.length === 1 ? 'Salinha criada' : `${nomes.length} salinhas criadas`, async () => {
      const ids = await dados.criarSalinhas(grupo, ano, nomes);
      return () => Promise.all(ids.map((id) => dados.apagarSalinha(id)));
    });
    if (ok) { setNovoNome(''); setCriando(false); }
  };

  const avisos = (
    <>
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      {feito && <AvisoDesfazer feito={feito} mudar={setFeito} titulo={feito.texto} desfazer={async () => { await feito.desfazer(); await atualizarEstado(); }} />}
    </>
  );

  if (aberta === OBSERVACOES) {
    return (
      <div className="tela salinhas">
        <Observacoes info={info} vinculos={vinculos} executar={executar} mover={mover} voltar={() => setAberta(null)} />
        {avisos}
      </div>
    );
  }

  const salinha = info.salinhas.find((s) => s.id === aberta);
  if (salinha || (aberta === SEM && sem.length > 0)) {
    return (
      <div className="tela salinhas">
        <Detalhe key={aberta} info={info} vinculos={vinculos} salinha={salinha ?? null} executar={executar} mover={mover} voltar={() => setAberta(null)} />
        {avisos}
      </div>
    );
  }

  const formNova = (
    <form className="visoes__salvar" onSubmit={(e) => { e.preventDefault(); void criar([novoNome]); }}>
      <label className="fnl-campo" htmlFor="nova-salinha">
        <span className="fnl-campo__rotulo">Nome da salinha</span>
        <input id="nova-salinha" className="fnl-campo__entrada" value={novoNome} onChange={(e) => setNovoNome(e.target.value)} placeholder="Ex.: Lourdes" autoComplete="off" />
      </label>
      <div className="linha-botoes">
        <Botao type="submit" variante={info.salinhas.length ? 'principal' : 'secundario'} disabled={!novoNome.trim()}>Criar salinha</Botao>
        {info.salinhas.length > 0 && <Botao variante="discreto" onClick={() => setCriando(false)}>Cancelar</Botao>}
      </div>
    </form>
  );

  if (!info.salinhas.length) {
    return (
      <div className="tela salinhas">
        {avisos}
        <section className="cartao">
          <h2 className="titulo-3" style={{ margin: 0 }}>Criar as salinhas de {ano}</h2>
          <p className="apoio">Primeiro os nomes. Depois você escolhe os catequistas e divide os crismandos.</p>
          {info.nomesAnoAnterior.length > 0 && (
            <div className="linha-botoes">
              <Botao onClick={() => criar(info.nomesAnoAnterior)}>Trazer os {info.nomesAnoAnterior.length} nomes de {ano - 1}</Botao>
            </div>
          )}
          {formNova}
        </section>
      </div>
    );
  }

  const trocar = (k: keyof Equilibrio) => setEquilibrar((x) => ({ ...x, [k]: !x[k] }));
  // Enquanto falta dividir alguém, a divisão fica aberta; depois, recolhida.
  const ajustando = ajustar ?? sem.length > 0;
  return (
    <div className="tela salinhas">
      {avisos}
      <div className="pessoas-topo">
        <p className="apoio" style={{ margin: 0 }}>
          {!total ? quantasSalinhas : nenhum ? `${pessoas(total)} para dividir em ${quantasSalinhas}` : sem.length ? `${sem.length === 1 ? 'Falta' : 'Faltam'} ${sem.length} de ${pessoas(total)}` : `${pessoas(total)} em ${quantasSalinhas}`}
        </p>
        <MaisOpcoes>
          <button type="button" onClick={() => setCriando(true)}><Icone nome="mais" />Nova salinha</button>
          <button type="button" onClick={() => window.print()}><Icone nome="baixar" />Imprimir listas</button>
          <Link to={`/g/${grupo}/pessoas?ver=fotos`}><Icone nome="equipe" />Ver no carômetro</Link>
        </MaisOpcoes>
      </div>
      {criando && <section className="cartao">{formNova}</section>}

      {total === 0 ? (
        <Aviso tipo="info" titulo={`Ainda não há crismandos em ${ano}`}>Quando as inscrições entrarem na turma, divida-os aqui.</Aviso>
      ) : (
        <ul className="cartao salinhas__lista" aria-label="Divisão">
          <li className="salinhas__item">
            <button type="button" className="salinhas__cabecalho salinhas__cabecalho--acao" aria-expanded={ajustando} onClick={() => setAjustar(!ajustando)}>
              {sem.length ? 'Dividir os crismandos' : 'Ajustar a divisão'}<Icone nome="seta" />
            </button>
            {ajustando && (
              <div className="salinhas__dentro">
                {!nenhum && <Achar info={info} vinculos={vinculos} mover={mover} />}
                <div className="salinhas__passo">
                  <span className="sobretitulo">Tamanho das salinhas</span>
                  <Tamanhos info={info} executar={executar} />
                </div>
                <Grupinhos grupo={grupo} info={info} executar={executar} />
                <div className="salinhas__passo">
                  <span className="sobretitulo">Equilibrar na divisão</span>
                  <div className="opcoes" role="group" aria-label="O que equilibrar">
                    {EQUILIBRIOS.map(([k, t]) => (
                      <button key={k} type="button" className={`opcoes__item${equilibrar[k] ? ' opcoes__item--marcado' : ''}`} aria-pressed={equilibrar[k]} onClick={() => trocar(k)}>
                        {equilibrar[k] && <Icone nome="check" />}{t}
                      </button>
                    ))}
                  </div>
                </div>
                <div className="salinhas__passo">
                  <div className="linha-botoes">
                    {nenhum && <Botao onClick={() => dividir(false)}>Dividir salinhas</Botao>}
                    {!nenhum && sem.length > 0 && <Botao onClick={() => dividir(false)}>Colocar {sem.length === 1 ? 'quem falta' : `os ${sem.length} que faltam`}</Botao>}
                    {!nenhum && sem.length > 0 && <Botao variante="secundario" onClick={() => setAberta(SEM)}>Ver quem falta</Botao>}
                    {!nenhum && <Botao variante="secundario" icone="trocar" onClick={() => dividir(true)}>Dividir de novo</Botao>}
                  </div>
                  <p className="apoio">
                    {nenhum ? 'O app sorteia os crismandos. Dá para desfazer.' : 'Dividir de novo sorteia todo mundo, e as trocas feitas à mão se perdem.'}
                  </p>
                </div>
              </div>
            )}
          </li>
          {comObservacao.length > 0 && (
            <li className="salinhas__item">
              <button type="button" className="salinhas__cabecalho salinhas__cabecalho--acao" onClick={() => setAberta(OBSERVACOES)}>{comObservacao.length} com observação<Icone nome="seta" /></button>
            </li>
          )}
        </ul>
      )}
      <ul className="cartao salinhas__lista" aria-label="Salinhas">
        {info.salinhas.map((s) => (
          <Linha key={s.id} info={info} salinha={s} vinculos={vinculos} mover={mover} editar={() => setAberta(s.id)}
            expandida={expandidas.includes(s.id)} alternar={() => alternar(s.id)} />
        ))}
      </ul>

      {!info.equipe.length && (
        <Aviso tipo="info" titulo={`A equipe de ${ano} ainda está vazia`} acao={perfil && podeEditarEquipe(perfil, grupo) ? <Link to={`/g/${grupo}/equipe`} className="fnl-btn fnl-btn--secundario">Abrir Servos</Link> : undefined}>
          Os catequistas são escolhidos entre quem está na equipe.
        </Aviso>
      )}
      <div className="salinhas__impressao">
        {info.salinhas.map((s) => (
          <section key={s.id}>
            <h2>{s.nome} · {nomeDoGrupo(grupo)} {ano}</h2>
            <p>Catequistas: {nomes(info, s.id, 'catequista') || 'a definir'}</p>
            {nomes(info, s.id, 'apoio') && <p>Apoio: {nomes(info, s.id, 'apoio')}</p>}
            <ol>{info.crismandos.filter((p) => p.salinhaId === s.id).map((p) => <li key={p.id}>{p.nome}</li>)}</ol>
          </section>
        ))}
      </div>
    </div>
  );
}

/** Uma salinha na lista: fechada, o essencial; aberta, catequistas, apoio e crismandos. */
function Linha({ info, salinha, vinculos, mover, editar, expandida, alternar }: {
  info: SalinhasDoAno; salinha: Salinha; vinculos: Vinculos; mover: Mover;
  editar: () => void; expandida: boolean; alternar: () => void;
}) {
  const daSalinha = info.crismandos.filter((p) => p.salinhaId === salinha.id);
  const r = resumoDaSalinha(daSalinha, vinculos.familias);
  const catequistas = nomes(info, salinha.id, 'catequista');
  const comObservacao = daSalinha.filter((p) => p.naSalinha).length;
  return (
    <li className="salinhas__item">
      <button type="button" className="salinhas__cabecalho" aria-expanded={expandida} onClick={alternar}>
        <span className="salinhas__identificacao">
          <span className="titulo-3">{salinha.nome}</span>
          <span className="apoio">
            {pessoas(r.total)}{salinha.vagas != null && ` · cabem ${salinha.vagas}`}{salinha.maisVelhos && ' · dos mais velhos'}{comObservacao > 0 && ` · ${comObservacao} com observação`}
          </span>
          {/* Aberta, os nomes já aparecem logo abaixo. */}
          {!expandida && (catequistas ? <span className="apoio">{catequistas}</span> : <span className="apoio salinhas__alerta">Sem catequista</span>)}
          {r.irmaosJuntos > 0 && <span className="apoio salinhas__alerta">Há irmãos juntos ({r.irmaosJuntos})</span>}
        </span>
        <Icone nome="seta" />
      </button>
      {expandida && (
        <div className="salinhas__dentro">
          <Servos info={info} salinha={salinha} funcao="catequista" mover={mover} />
          <Servos info={info} salinha={salinha} funcao="apoio" mover={mover} />
          <span className="sobretitulo">Crismandos</span>
          {r.total === 0 ? <p className="apoio">Ninguém nesta salinha ainda.</p> : (
            <>
              <p className="apoio">{plural(r.meninas, 'menina', 'meninas')} · {plural(r.meninos, 'menino', 'meninos')}{r.idades && ` · ${r.idades}`}</p>
              <ul className="equipe__lista">
                {daSalinha.map((p) => (
                  <li key={p.id} className="equipe__linha equipe__linha--min">
                    <span className="equipe__pessoa"><Nome pessoaId={p.id} nome={p.nome} /><span className="fnl-chamada__apoio">{idadeEEscola(p)}</span><Cuidado p={p} /></span>
                    <LugarDe p={p} info={info} vinculos={vinculos} mover={mover} />
                  </li>
                ))}
              </ul>
            </>
          )}
          <div className="linha-botoes"><Botao variante="secundario" icone="editar" onClick={editar}>Editar salinha ou mover vários</Botao></div>
        </div>
      )}
    </li>
  );
}

type Mover = (itens: LugarNaSalinha[], texto: string) => Promise<boolean>;

/** Os catequistas, ou o apoio (os outros servos da equipe), de uma salinha. */
function Servos({ info, salinha, funcao, mover }: { info: SalinhasDoAno; salinha: Salinha; funcao: 'catequista' | 'apoio'; mover: Mover }) {
  const aqui = info.servos.filter((x) => x.salinhaId === salinha.id && x.funcao === funcao);
  // Para o apoio, quem já é catequista fica de fora: escolher ali tiraria a pessoa da catequese.
  const livres = info.equipe.filter((e) => !aqui.some((x) => x.pessoaId === e.pessoaId)
    && (funcao === 'catequista' || !info.servos.some((x) => x.pessoaId === e.pessoaId && x.funcao === 'catequista')));
  const onde = (pessoaId: string) => {
    const x = info.servos.find((y) => y.pessoaId === pessoaId);
    return x ? ` (está em ${info.salinhas.find((s) => s.id === x.salinhaId)?.nome})` : '';
  };
  const opcao = (e: SalinhasDoAno['equipe'][number]) => <option key={e.pessoaId} value={e.pessoaId}>{e.nome}{onde(e.pessoaId)}</option>;
  const por = (pessoaId: string) => {
    const e = info.equipe.find((x) => x.pessoaId === pessoaId);
    if (e) void mover([{ pessoaId, salinhaId: salinha.id, funcao }], funcao === 'catequista' ? `${e.nome} é catequista de ${salinha.nome}` : `${e.nome} é apoio de ${salinha.nome}`);
  };
  const catequese = <optgroup label="Catequese">{livres.filter((e) => e.catequese).map(opcao)}</optgroup>;
  const resto = <optgroup label="Resto da equipe">{livres.filter((e) => !e.catequese).map(opcao)}</optgroup>;
  const rotulo = funcao === 'catequista' ? 'Catequistas' : 'Apoio';
  return (
    <>
      <span className="sobretitulo">{rotulo}</span>
      {aqui.length === 0 ? (funcao === 'catequista' && <p className="apoio salinhas__alerta">Sem catequista</p>) : (
        <ul className="salinhas__catequistas">
          {aqui.map((x) => (
            <li key={x.pessoaId}>
              <Nome pessoaId={x.pessoaId} nome={x.nome} />
              <button type="button" className="equipe__mais" aria-label={`Tirar ${x.nome} de ${salinha.nome}`} onClick={() => mover([{ pessoaId: x.pessoaId, salinhaId: null, funcao }], `${x.nome} saiu de ${salinha.nome}`)}><Icone nome="x" /></button>
            </li>
          ))}
        </ul>
      )}
      {livres.length > 0 && (
        <select className="fnl-campo__entrada salinhas__adicionar" aria-label={`Adicionar ${funcao === 'catequista' ? 'catequista' : 'apoio'} em ${salinha.nome}`} value="" onChange={(e) => por(e.target.value)}>
          <option value="">{funcao === 'catequista' ? '+ Adicionar catequista' : '+ Adicionar apoio'}</option>
          {funcao === 'catequista' ? <>{catequese}{resto}</> : <>{resto}{catequese}</>}
        </select>
      )}
    </>
  );
}

const primeiroNome = (p: CrismandoSalinha) => p.nome.split(' ')[0];

/** A salinha de um crismando. Escolher outra sugere quem pode vir no lugar; quem ainda não tem salinha só entra. */
function LugarDe({ p, info, vinculos, mover }: { p: CrismandoSalinha; info: SalinhasDoAno; vinculos: Vinculos; mover: Mover }) {
  const [destino, setDestino] = useState<string | null>(null);
  const escolher = (id: string) => {
    if (id === p.salinhaId) setDestino(null);
    else if (p.salinhaId && info.crismandos.some((x) => x.salinhaId === id)) setDestino(id);
    else {
      const s = info.salinhas.find((x) => x.id === id);
      void mover([{ pessoaId: p.id, salinhaId: s?.id ?? null, funcao: 'crismando' }], `${primeiroNome(p)} foi para ${s?.nome ?? 'Sem salinha'}`);
    }
  };
  return (
    <>
      <select className="fnl-campo__entrada salinhas__lugar" aria-label={`Salinha de ${p.nome}`} value={destino ?? p.salinhaId ?? SEM} onChange={(e) => escolher(e.target.value)}>
        {info.salinhas.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
        <option value={SEM}>Sem salinha</option>
      </select>
      {destino && <TrocarPor key={destino} vao={[p]} destino={destino} info={info} vinculos={vinculos} mover={mover} fechar={() => setDestino(null)} />}
    </>
  );
}

/** Quem pode vir no lugar de quem vai, para as duas salinhas continuarem do mesmo tamanho e equilibradas. */
function TrocarPor({ vao, destino, info, vinculos, mover, fechar }: {
  vao: CrismandoSalinha[]; destino: string; info: SalinhasDoAno; vinculos: Vinculos; mover: Mover; fechar: () => void;
}) {
  const [mostrar, setMostrar] = useState(SUGESTOES);
  const nomeDe = (id: string | null) => info.salinhas.find((s) => s.id === id)?.nome ?? '';
  const [para, de] = [nomeDe(destino), nomeDe(vao[0].salinhaId)];
  const um = vao.length === 1 ? vao[0] : null;
  const sugestoes = um ? sugestoesDeTroca(um, destino, info.crismandos, vinculos) : [];
  const pares = um ? [] : trocasCasadas(vao, destino, info.crismandos, vinculos);
  const irmaoLa = vao.filter((p) => vinculos.familias.some((f) => f.includes(p.id) && info.crismandos.some((x) => x.salinhaId === destino && f.includes(x.id))));
  const antes = lugaresDe(info.crismandos);
  const quebra = passamAFicarFora(vinculos.grupinhos, antes, new Map([...antes, ...vao.map((p) => [p.id, destino] as const)]));
  const quem = um ? primeiroNome(um) : `${vao.length} crismandos`;
  const levar = async (vem: CrismandoSalinha[], texto: string) => {
    const ok = await mover([
      ...vao.map((p) => ({ pessoaId: p.id, salinhaId: destino, funcao: 'crismando' as const })),
      ...vem.map((p) => ({ pessoaId: p.id, salinhaId: vao[0].salinhaId, funcao: 'crismando' as const })),
    ], texto);
    if (ok) fechar();
  };
  const detalhes = (a: CrismandoSalinha, b: CrismandoSalinha) => emComum(a, b).join(' · ') || idadeEEscola(b);
  return (
    <div className="salinhas__troca" role="group" aria-label={`Trocar ${quem} de salinha`}>
      <strong>{quem} {um ? 'vai' : 'vão'} para {para}. Quem vem para {de}?</strong>
      {irmaoLa.length > 0 && <p className="apoio salinhas__alerta">{irmaoLa.map(primeiroNome).join(', ')} {irmaoLa.length === 1 ? 'tem' : 'têm'} irmão em {para}.</p>}
      {quebra.length > 0 && <p className="apoio salinhas__alerta">Essa mudança deixa um grupinho fora da regra: {quebra.map((g) => g.pessoas.map((id) => info.crismandos.find((p) => p.id === id)!.nome).join(', ')).join('; ')}.</p>}
      {um && sugestoes.length > 0 && (
        <ul className="salinhas__pares">
          {sugestoes.slice(0, mostrar).map((q) => (
            <li key={q.id}>
              <span className="equipe__pessoa"><Nome pessoaId={q.id} nome={q.nome} /><span className="fnl-chamada__apoio">{detalhes(um, q)}</span></span>
              <Botao variante="secundario" icone="trocar" aria-label={`Trocar com ${q.nome}`} onClick={() => levar([q], `${primeiroNome(um)} foi para ${para}, e ${primeiroNome(q)} veio para ${de}`)}>Trocar</Botao>
            </li>
          ))}
        </ul>
      )}
      {pares.length > 0 && (
        <ul className="salinhas__pares">
          {pares.map(({ vai, vem }) => (
            <li key={vai.id}>
              <span className="equipe__pessoa"><Nome pessoaId={vem.id} nome={vem.nome} /><span className="fnl-chamada__apoio">no lugar de {vai.nome} · {detalhes(vai, vem)}</span></span>
            </li>
          ))}
        </ul>
      )}
      {sugestoes.length + pares.length === 0 && <p className="apoio">Não achei uma boa troca em {para}.</p>}
      <div className="linha-botoes">
        {pares.length > 0 && <Botao icone="trocar" onClick={() => levar(pares.map((t) => t.vem), `${quem} foram para ${para}, e ${pares.length} ${pares.length === 1 ? 'veio' : 'vieram'} para ${de}`)}>{pares.length === vao.length ? `Trocar os ${vao.length}` : `Mover os ${vao.length} e trazer ${pares.length}`}</Botao>}
        {sugestoes.length > mostrar && <Botao variante="discreto" onClick={() => setMostrar((m) => m + SUGESTOES)}>Ver outras sugestões</Botao>}
        <Botao variante="discreto" onClick={() => levar([], `${quem} ${um ? 'foi' : 'foram'} para ${para}`)}>Só mover, sem troca</Botao>
        <Botao variante="discreto" onClick={fechar}>Cancelar</Botao>
      </div>
    </div>
  );
}

/** O que a salinha mostra da observação, junto do nome. */
function Cuidado({ p }: { p: CrismandoSalinha }) {
  return p.naSalinha ? <span className="salinhas__cuidado salinhas__curto">Obs.: {p.naSalinha}</span> : null;
}

/** Todos os crismandos com observação: o que cada salinha mostra e em qual cada um está. */
function Observacoes({ info, vinculos, executar, mover, voltar }: { info: SalinhasDoAno; vinculos: Vinculos; executar: Executar; mover: Mover; voltar: () => void }) {
  const comObservacao = info.crismandos.filter((p) => p.observacao);
  return (
    <>
      <button type="button" className="voltar" onClick={voltar}><Icone nome="voltar" />Salinhas</button>
      <h2 className="titulo-2" style={{ margin: 0 }}>Observações · {comObservacao.length}</h2>
      <p className="apoio">A salinha mostra a resposta como veio. Se quiser, encurte o texto no lápis. A ficha não muda.</p>
      <ul className="salinhas__observacoes">
        {comObservacao.map((p) => <Observacao key={`${p.id}:${p.ajustada}:${p.naSalinha}`} p={p} info={info} vinculos={vinculos} executar={executar} mover={mover} />)}
      </ul>
    </>
  );
}

function Observacao({ p, info, vinculos, executar, mover }: { p: CrismandoSalinha; info: SalinhasDoAno; vinculos: Vinculos; executar: Executar; mover: Mover }) {
  const { dados } = useApp();
  const [texto, setTexto] = useState<string | null>(null);
  const nome = p.nome.split(' ')[0];
  const anotar = (aviso: string, anotacao: AnotacaoSalinha) => executar(aviso, async () => {
    const antes = await dados.anotarParaSalinha(p.id, anotacao);
    return () => dados.anotarParaSalinha(p.id, antes);
  });
  const escondida = !p.naSalinha;
  const editada = !escondida && p.naSalinha !== p.observacao;
  return (
    <li className="cartao">
      <Nome pessoaId={p.id} nome={p.nome} />
      <div className="salinhas__resposta">
        <p className="salinhas__texto">{p.naSalinha ?? p.observacao}</p>
        {!escondida && texto === null && (
          <button type="button" className="equipe__mais" aria-label={`Editar o texto de ${p.nome}`} title="Editar texto" onClick={() => setTexto(p.naSalinha!)}><Icone nome="editar" /></button>
        )}
      </div>
      {editada && (
        <>
          <p className="apoio salinhas__texto">Resposta completa: {p.observacao}</p>
          <div className="linha-botoes"><Botao variante="discreto" onClick={() => anotar(`Voltou a resposta completa de ${nome}`, { texto: null, ajustada: false })}>Usar a resposta completa</Botao></div>
        </>
      )}
      {texto === null ? (
        <div className="salinhas__mostrar">
          <p className="apoio">{escondida ? 'A observação não tem relevância para a distribuição de salinhas.' : 'Se a observação não é relevante para separar as salinhas, ela não precisa aparecer.'}</p>
          <Botao variante="discreto" onClick={() => (escondida
            ? anotar(`A observação de ${nome} aparece na salinha`, { texto: null, ajustada: false })
            : anotar(`A observação de ${nome} não aparece na salinha`, { texto: null, ajustada: true }))}>
            {escondida ? 'Mostrar na salinha' : 'Não mostrar na salinha'}
          </Botao>
        </div>
      ) : (
        <form className="visoes__salvar" onSubmit={(e) => { e.preventDefault(); void anotar(`Texto de ${nome} salvo`, { texto, ajustada: true }); }}>
          <label className="fnl-campo" htmlFor={`obs-${p.id}`}>
            <span className="fnl-campo__rotulo">O que a salinha mostra</span>
            <textarea id={`obs-${p.id}`} className="fnl-campo__entrada formulario__texto" rows={3} value={texto} onChange={(e) => setTexto(e.target.value)} autoFocus />
          </label>
          <div className="linha-botoes">
            <Botao type="submit" disabled={!texto.trim()}>Salvar texto</Botao>
            <Botao variante="discreto" onClick={() => setTexto(null)}>Cancelar</Botao>
          </div>
        </form>
      )}
      <div className="salinhas__onde"><span>Salinha</span><LugarDe p={p} info={info} vinculos={vinculos} mover={mover} /></div>
    </li>
  );
}

/** Acha um crismando em qualquer salinha, para uma troca pontual. */
function Achar({ info, vinculos, mover }: { info: SalinhasDoAno; vinculos: Vinculos; mover: Mover }) {
  const [busca, setBusca] = useState('');
  const achados = busca.trim() ? info.crismandos.filter((p) => buscaCombina(busca, p.nomeBusca)) : [];
  return (
    <div className="salinhas__passo">
      <CampoBusca id="achar-crismando" rotulo="Trocar alguém de salinha" valor={busca} aoMudar={setBusca} exemplo="Escreva o nome" />
      {busca.trim() && (achados.length === 0 ? <p className="apoio">Ninguém encontrado. Confira o nome.</p> : (
        <ul className="equipe__lista">
          {achados.slice(0, MAXIMO_ACHADOS).map((p) => (
            <li key={p.id} className="equipe__linha equipe__linha--min">
              <span className="equipe__pessoa"><Nome pessoaId={p.id} nome={p.nome} /><span className="fnl-chamada__apoio">{p.idade != null ? formatarIdade(p.idade) : ''}</span><Cuidado p={p} /></span>
              <LugarDe p={p} info={info} vinculos={vinculos} mover={mover} />
            </li>
          ))}
        </ul>
      ))}
      {achados.length > MAXIMO_ACHADOS && <p className="apoio">Há mais {achados.length - MAXIMO_ACHADOS}. Escreva mais do nome.</p>}
    </div>
  );
}

/** Quantos cabem em cada salinha e qual é a dos mais velhos. */
function Tamanhos({ info, executar }: { info: SalinhasDoAno; executar: Executar }) {
  const { dados } = useApp();
  const [aberto, setAberto] = useState(false);
  const escritas = info.salinhas.reduce((n, s) => n + (s.vagas ?? 0), 0);
  const livres = info.salinhas.filter((s) => s.vagas == null).length;
  const velhos = info.salinhas.find((s) => s.maisVelhos)?.id ?? '';
  const ajustar = (id: string, ajuste: { vagas?: number | null; maisVelhos?: boolean }) => executar('', async () => { await dados.ajustarSalinha(id, ajuste); });
  const nomeVelhos = info.salinhas.find((s) => s.id === velhos)?.nome;
  if (!aberto) {
    return (
      <>
        <p className="salinhas__texto">
          {escritas === 0 ? 'Todas do mesmo tamanho' : `${info.salinhas.length - livres} com número definido`} · {nomeVelhos ? `mais velhos em ${nomeVelhos}` : 'sem salinha dos mais velhos'}
        </p>
        <div className="linha-botoes"><Botao variante="secundario" icone="editar" aria-expanded={false} onClick={() => setAberto(true)}>Definir tamanhos e mais velhos</Botao></div>
      </>
    );
  }
  return (
    <div className="salinhas__ajustes">
      <div className="salinhas__tamanhos">
        {info.salinhas.map((s) => (
          <label key={s.id} className="fnl-campo" htmlFor={`vagas-${s.id}`}>
            <span className="fnl-campo__rotulo">{s.nome}</span>
            <input id={`vagas-${s.id}`} key={s.vagas ?? 'livre'} className="fnl-campo__entrada" type="number" inputMode="numeric" min={1} defaultValue={s.vagas ?? ''}
              onBlur={(e) => { const v = e.target.value.trim() ? Number(e.target.value) : null; if (v !== s.vagas) void ajustar(s.id, { vagas: v }); }} />
          </label>
        ))}
      </div>
      <p className="apoio">{livres ? 'O restante dos crismandos é dividido igualmente nas salinhas que não têm tamanho definido.'
        : `Os números somam ${escritas}, e a turma tem ${info.crismandos.length}.`}</p>
      <Seletor id="salinha-mais-velhos" rotulo="Salinha dos mais velhos" valor={velhos}
        aoMudar={(v) => void ajustar(v || velhos, { maisVelhos: !!v })}
        opcoes={[['', 'Nenhuma'], ...info.salinhas.map((s) => [s.id, s.nome] as [string, string])]} />
      <div className="linha-botoes"><Botao variante="discreto" aria-expanded onClick={() => setAberto(false)}>Fechar tamanhos</Botao></div>
    </div>
  );
}

/** Uma salinha (ou quem está sem salinha): buscar, escolher e mover. */
function Detalhe({ info, vinculos, salinha, executar, mover, voltar }: {
  info: SalinhasDoAno; vinculos: Vinculos; salinha: { id: string; nome: string } | null; executar: Executar;
  mover: Mover; voltar: () => void;
}) {
  const { dados } = useApp();
  const [busca, setBusca] = useState('');
  const [genero, setGenero] = useState<'todos' | 'feminino' | 'masculino'>('todos');
  const [marcados, setMarcados] = useState<string[]>([]);
  const [destino, setDestino] = useState<string | null>(null);
  const [mostrar, setMostrar] = useState(POR_PAGINA);
  const [nome, setNome] = useState<string | null>(null);
  const daSalinha = info.crismandos.filter((p) => p.salinhaId === (salinha?.id ?? null));
  const visiveis = daSalinha.filter((p) => (genero === 'todos' || p.genero === genero) && buscaCombina(busca, p.nomeBusca));
  const escolhidos = daSalinha.filter((p) => marcados.includes(p.id));

  const moverEscolhidos: Mover = async (itens, texto) => {
    const ok = await mover(itens, texto);
    if (ok) setMarcados([]);
    return ok;
  };
  const marcar = (id: string) => {
    const novos = marcados.includes(id) ? marcados.filter((x) => x !== id) : [...marcados, id];
    setMarcados(novos);
    if (!novos.length) setDestino(null);
  };
  const escolherDestino = (destino: string) => {
    if (!destino) return;
    if (salinha && info.crismandos.some((p) => p.salinhaId === destino)) { setDestino(destino); return; }
    const s = info.salinhas.find((x) => x.id === destino);
    const texto = `${escolhidos.length === 1 ? `${escolhidos[0].nome.split(' ')[0]} foi` : `${escolhidos.length} crismandos foram`} para ${s ? s.nome : 'Sem salinha'}`;
    void moverEscolhidos(escolhidos.map((p) => ({ pessoaId: p.id, salinhaId: s?.id ?? null, funcao: 'crismando' })), texto);
  };
  const renomear = async () => {
    if (await executar('', async () => { await dados.renomearSalinha(salinha!.id, nome!); })) setNome(null);
  };
  const apagar = async () => {
    if (await executar(`A salinha ${salinha!.nome} foi apagada`, async () => {
      const volta = await dados.apagarSalinha(salinha!.id);
      return () => dados.restaurarSalinha(volta);
    })) voltar();
  };

  return (
    <>
      <button type="button" className="voltar" onClick={voltar}><Icone nome="voltar" />Salinhas</button>
      <h2 className="titulo-2" style={{ margin: 0 }}>{salinha ? salinha.nome : 'Sem salinha'} · {daSalinha.length}</h2>
      {salinha && (nome === null ? (
        <div className="linha-botoes">
          <Botao variante="discreto" onClick={() => setNome(salinha.nome)}>Mudar o nome</Botao>
          <Botao variante="discreto" onClick={apagar}>Apagar salinha</Botao>
        </div>
      ) : (
        <form className="visoes__salvar" onSubmit={(e) => { e.preventDefault(); void renomear(); }}>
          <label className="fnl-campo" htmlFor="nome-salinha">
            <span className="fnl-campo__rotulo">Nome da salinha</span>
            <input id="nome-salinha" className="fnl-campo__entrada" value={nome} onChange={(e) => setNome(e.target.value)} autoFocus />
          </label>
          <div className="linha-botoes">
            <Botao type="submit" disabled={!nome.trim()}>Salvar nome</Botao>
            <Botao variante="discreto" onClick={() => setNome(null)}>Cancelar</Botao>
          </div>
        </form>
      ))}

      <Filtros resumo={[busca.trim() && `busca “${busca.trim()}”`, genero !== 'todos' && (genero === 'feminino' ? 'Meninas' : 'Meninos')]}
        aoLimpar={busca || genero !== 'todos' ? () => { setBusca(''); setGenero('todos'); } : undefined}>
        <CampoBusca id="busca-salinha" valor={busca} aoMudar={setBusca} />
        <Seletor id="salinha-genero" rotulo="Quem" valor={genero} aoMudar={(v) => setGenero(v as typeof genero)}
          opcoes={[['todos', 'Todo mundo'], ['feminino', 'Meninas'], ['masculino', 'Meninos']]} />
      </Filtros>

      {escolhidos.length > 0 && (
        <section className="cartao equipe__barra" aria-label="Mudar os escolhidos">
          <div className="equipe__barra-topo">
            <strong>{plural(escolhidos.length, 'escolhido', 'escolhidos')}</strong>
            <Botao variante="discreto" onClick={() => { setMarcados([]); setDestino(null); }}>Limpar escolha</Botao>
          </div>
          <select className="fnl-campo__entrada" aria-label="Mover para" value={destino ?? ''} onChange={(e) => escolherDestino(e.target.value)}>
            <option value="">Mover para…</option>
            {info.salinhas.filter((s) => s.id !== salinha?.id).map((s) => <option key={s.id} value={s.id}>{s.nome} ({info.crismandos.filter((p) => p.salinhaId === s.id).length})</option>)}
            {salinha && <option value={SEM}>Sem salinha</option>}
          </select>
          {destino && <TrocarPor key={destino} vao={escolhidos} destino={destino} info={info} vinculos={vinculos} mover={moverEscolhidos} fechar={() => setDestino(null)} />}
        </section>
      )}

      {visiveis.length === 0 ? (
        <EstadoVazio icone="busca" titulo={daSalinha.length ? 'Ninguém encontrado' : 'Ninguém nesta salinha ainda'}>
          {daSalinha.length ? 'Confira o nome ou tire algum filtro.' : 'Divida os crismandos ou mova alguém de outra salinha.'}
        </EstadoVazio>
      ) : (
        <section className="cartao" aria-label={`${visiveis.length} crismandos`}>
          <ul className="equipe__lista">
            {visiveis.slice(0, mostrar).map((p) => (
              <li key={p.id} className="equipe__linha equipe__linha--min">
                <div className="equipe__escolha">
                  <label className="equipe__marcar"><input type="checkbox" aria-label={`Escolher ${p.nome}`} checked={marcados.includes(p.id)} onChange={() => marcar(p.id)} /></label>
                  <span className="equipe__pessoa"><Nome pessoaId={p.id} nome={p.nome} /><span className="fnl-chamada__apoio">{idadeEEscola(p)}</span><Cuidado p={p} /></span>
                </div>
                <LugarDe p={p} info={info} vinculos={vinculos} mover={mover} />
              </li>
            ))}
          </ul>
          {visiveis.length > mostrar && <Botao variante="secundario" onClick={() => setMostrar((m) => m + POR_PAGINA)}>Mostrar mais ({visiveis.length - mostrar})</Botao>}
        </section>
      )}
    </>
  );
}
