import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAvisoTemporario } from '../../design-system/avisoTemporario';
import { Aviso, Botao, EstadoVazio, EtiquetaGrupo } from '../../design-system/componentes';
import { useApp } from '../../core/contexto';
import { CabecalhoPagina } from '../../core/layout/CabecalhoPagina';
import { baixarArquivo } from '../../core/arquivos';
import { hojeIso } from '../../core/datas';
import { CHAVE_FILTRO_ATUAL } from '../../core/nomesNoAparelho';
import { gerarCsv } from '../../core/importacao/planilha';
import { normalizar } from '../../core/importacao/texto';
import type { ListaEscolhida } from '../carometro/regras';
import { formatarTelefone } from '../pessoas/formato';
import { nomeDoGrupo, type Condicao, type ModoFiltro, type PessoaFiltrada, type RetiroInfo } from '../../core/dados/tipos';
import { plural } from '../../core/plural';
import { carregarFiltrosSalvos, descreverFiltro, filtrosProntos, type FiltroSalvo } from './condicoes';
import { LinhaCondicao } from './LinhaCondicao';

/** O que está na tela, guardado na aba do navegador: ao voltar da ficha, o filtro continua como estava. */
interface Atual { selecionado: string | null; condicoes: Condicao[]; modo: ModoFiltro; busca: string }
const VAZIO: Atual = { selecionado: null, condicoes: [], modo: 'todas', busca: '' };
function lerAtual(): Atual {
  try { return { ...VAZIO, ...JSON.parse(sessionStorage.getItem(CHAVE_FILTRO_ATUAL) ?? '{}') }; } catch { return VAZIO; }
}

/** Filtros por histórico: quem crismou, foi ou serviu nos retiros, frequentou célula ou serviu em qual equipe. */
export function FiltrosProntos() {
  const { dados, versao, ano } = useApp();
  const navegar = useNavigate();
  const [retiros, setRetiros] = useState<RetiroInfo[]>([]);
  const [anos, setAnos] = useState<number[]>([]);
  const [atual, setAtual] = useState<Atual>(lerAtual);
  const { selecionado, condicoes, modo, busca } = atual;
  const [resultado, setResultado] = useState<PessoaFiltrada[] | null>(null);
  const [salvos, setSalvos] = useState<FiltroSalvo[]>([]);
  const [nomeNovo, setNomeNovo] = useState('');
  const [aviso, setAviso] = useAvisoTemporario<{ texto: string; desfazer?: () => void }>();
  const [erro, setErro] = useState<string | null>(null);
  const condicoesRef = useRef<HTMLElement>(null);

  useEffect(() => { try { sessionStorage.setItem(CHAVE_FILTRO_ATUAL, JSON.stringify(atual)); } catch { /* sem armazenamento */ } }, [atual]);
  useEffect(() => { Promise.all([dados.retiros(), dados.anos()]).then(([r, a]) => { setRetiros(r); setAnos(a); }); }, [dados, versao]);
  useEffect(() => { carregarFiltrosSalvos(dados).then(setSalvos, () => setErro('Não consegui abrir os filtros criados. Recarregue a página.')); }, [dados, versao]);

  const prontos = useMemo(() => filtrosProntos(ano), [ano]);
  // Ao trocar o ano, um filtro pronto escolhido é recalculado para o novo ano (ao abrir a tela, continua como estava).
  const anoAntes = useRef(ano);
  useEffect(() => {
    if (anoAntes.current === ano) return;
    anoAntes.current = ano;
    const f = prontos.find((x) => x.id === selecionado);
    if (f) setAtual((a) => ({ ...a, condicoes: f.condicoes, modo: f.modo }));
  }, [prontos]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (condicoes.length === 0) { setResultado(null); return; }
    let vivo = true;
    dados.buscarPorCondicoes(condicoes, modo, ano).then((r) => { if (vivo) setResultado(r); }, () => { if (vivo) setErro('Não consegui buscar. Tente de novo.'); });
    return () => { vivo = false; };
  }, [dados, condicoes, modo, ano, versao]);

  const escolhido: (FiltroSalvo & { descricao?: string }) | null = [...prontos, ...salvos].find((f) => f.id === selecionado) ?? null;
  const alterado = !!escolhido && (JSON.stringify(escolhido.condicoes) !== JSON.stringify(condicoes) || escolhido.modo !== modo);
  const meu = escolhido && salvos.some((f) => f.id === escolhido.id) ? escolhido : null;

  const aplicar = (f: FiltroSalvo) => {
    setAtual({ selecionado: f.id, condicoes: f.condicoes, modo: f.modo, busca: '' });
    // No celular a lista de filtros é longa: leva direto para as condições e o resultado.
    requestAnimationFrame(() => condicoesRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }));
  };
  const novaCondicao = (): Condicao => ({ tipo: 'participou_retiros', grupo: 'goff', quantos: [2], ano: ano - 1 });
  const mudarCondicoes = (f: (l: Condicao[]) => Condicao[]) => setAtual((a) => ({ ...a, condicoes: f(a.condicoes) }));
  const limpar = () => setAtual(VAZIO);

  const salvarNovo = async () => {
    const novo: FiltroSalvo = { id: crypto.randomUUID(), nome: nomeNovo.trim(), condicoes, modo };
    try { await dados.salvarFiltro(novo); } catch { setErro('Não consegui salvar o filtro. Tente de novo.'); return; }
    setSalvos((l) => [...l, novo]); setNomeNovo(''); setAtual((a) => ({ ...a, selecionado: novo.id }));
    setAviso({ texto: `Filtro "${novo.nome}" salvo para todo o Núcleo` });
  };
  const salvarMudancas = async () => {
    if (!meu) return;
    const f = { ...meu, condicoes, modo };
    try { await dados.salvarFiltro(f); } catch { setErro('Não consegui salvar o filtro. Tente de novo.'); return; }
    setSalvos((l) => l.map((x) => (x.id === f.id ? f : x)));
    setAviso({ texto: `Mudanças salvas em "${f.nome}"` });
  };
  const apagar = async (f: FiltroSalvo) => {
    try { await dados.apagarFiltro(f.id); } catch { setErro('Não consegui apagar o filtro. Tente de novo.'); return; }
    setSalvos((l) => l.filter((x) => x.id !== f.id));
    setAviso({
      texto: `Filtro "${f.nome}" apagado`,
      desfazer: async () => {
        try { await dados.restaurarFiltro(f.id); setSalvos(await carregarFiltrosSalvos(dados)); setAviso(null); setErro(null); } catch { setErro('Não consegui desfazer. Tente de novo.'); setAviso((a) => a && { ...a }); }
      },
    });
  };

  const visiveis = useMemo(() => {
    if (!resultado) return [];
    const b = normalizar(busca.trim());
    return b ? resultado.filter((p) => normalizar(p.nome).includes(b)) : resultado;
  }, [resultado, busca]);
  const nomeArquivo = (escolhido?.nome ?? 'filtro').toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const baixar = () => {
    const linhas = visiveis.map((p) => [p.nome, p.idade, p.anoCrisma, formatarTelefone(p.telefone), p.gruposNoAno.map(nomeDoGrupo).join(', ')]);
    baixarArquivo(`${nomeArquivo}-${hojeIso()}.csv`, gerarCsv(['Nome', 'Idade', 'Crismou em', 'Celular', 'Serve em'], linhas), 'text/csv;charset=utf-8');
  };
  const copiar = async () => {
    const texto = visiveis.map((p) => [p.nome, formatarTelefone(p.telefone)].filter(Boolean).join(' · ')).join('\n');
    try {
      await navigator.clipboard.writeText(texto);
      setAviso({ texto: `Copiado: ${plural(visiveis.length, 'pessoa', 'pessoas')}, com nome e celular. Cole no WhatsApp ou numa planilha.` });
    } catch { setErro('Não consegui copiar. Use "Baixar planilha".'); }
  };

  const antes = ano - 1;
  return (
    <div className="tela">
      <CabecalhoPagina titulo="Filtros">
        Encontre pessoas pelo histórico: quem crismou, foi ou serviu nos retiros, frequentou célula ou está numa equipe.
        Os filtros prontos olham o que aconteceu em {antes} para planejar {ano}.
      </CabecalhoPagina>
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      {aviso && (
        <Aviso tipo="sucesso" titulo={aviso.texto}
          acao={aviso.desfazer ? <Botao variante="secundario" onClick={aviso.desfazer}>Desfazer</Botao> : undefined} aoFechar={() => setAviso(null)} />
      )}

      <section aria-labelledby="titulo-prontos" className="filtros-lista">
        <h2 id="titulo-prontos" className="titulo-3">Prontos</h2>
        <ListaFiltros filtros={prontos} selecionado={selecionado} retiros={retiros} aoEscolher={aplicar} />
        {salvos.length > 0 && (
          <>
            <h2 className="titulo-3">Filtros criados</h2>
            <ListaFiltros filtros={salvos} selecionado={selecionado} retiros={retiros} aoEscolher={aplicar} aoApagar={apagar} />
          </>
        )}
      </section>

      <section className="cartao montador" ref={condicoesRef} aria-labelledby="titulo-condicoes">
        <div className="montador__cab">
          <div>
            <h2 id="titulo-condicoes" className="titulo-3" style={{ margin: 0 }}>{escolhido && !alterado ? escolhido.nome : condicoes.length ? 'Meu filtro' : 'Montar meu filtro'}</h2>
            {escolhido && (alterado || escolhido.descricao) && (
              <p className="apoio" style={{ margin: 0 }}>{alterado ? `Ajustado a partir de "${escolhido.nome}".` : escolhido.descricao}</p>
            )}
          </div>
          {condicoes.length > 0 && <Botao variante="discreto" icone="x" onClick={limpar}>Limpar</Botao>}
        </div>
        {condicoes.length === 0 ? (
          <div className="linha-botoes">
            <p className="apoio" style={{ margin: 0, flex: '1 1 260px' }}>Escolha um filtro acima ou monte o seu, juntando condições.</p>
            <Botao variante="secundario" icone="mais" onClick={() => setAtual({ ...VAZIO, condicoes: [novaCondicao()] })}>Montar filtro</Botao>
          </div>
        ) : (
          <>
            {condicoes.length > 1 && (
              <div className="montador__modo" role="group" aria-label="A pessoa precisa atender">
                <span className="apoio">A pessoa precisa atender</span>
                <div className="opcoes">
                  {([['todas', 'Todas as condições'], ['alguma', 'Pelo menos uma']] as [ModoFiltro, string][]).map(([m, t]) => (
                    <button key={m} type="button" className={`opcoes__item${modo === m ? ' opcoes__item--marcado' : ''}`} aria-pressed={modo === m}
                      onClick={() => setAtual((a) => ({ ...a, modo: m }))}>{t}</button>
                  ))}
                </div>
              </div>
            )}
            {condicoes.map((c, i) => (
              <LinhaCondicao key={i} indice={i} c={c} anos={anos} retiros={retiros} ligacao={modo === 'alguma' ? 'ou' : 'e'}
                aoMudar={(x) => mudarCondicoes((l) => l.map((y, k) => (k === i ? x : y)))} aoRemover={() => mudarCondicoes((l) => l.filter((_, k) => k !== i))} />
            ))}
            <div className="linha-botoes">
              <Botao variante="secundario" icone="mais" onClick={() => mudarCondicoes((l) => [...l, novaCondicao()])}>Adicionar condição</Botao>
              {meu && alterado && <Botao variante="secundario" onClick={salvarMudancas}>Salvar mudanças em "{meu.nome}"</Botao>}
            </div>
            {(!escolhido || alterado) && (
              <div className="montador__salvar">
                <label className="fnl-campo" htmlFor="nome-filtro" style={{ flex: 1 }}>
                  <span className="fnl-campo__rotulo">Salvar como filtro novo (todo o Núcleo vê)</span>
                  <input id="nome-filtro" className="fnl-campo__entrada" value={nomeNovo} onChange={(e) => setNomeNovo(e.target.value)} placeholder="Ex.: Convidar para o Master" />
                </label>
                <Botao disabled={!nomeNovo.trim()} onClick={salvarNovo}>Salvar filtro</Botao>
              </div>
            )}
          </>
        )}
      </section>

      {resultado && (
        resultado.length === 0 ? (
          <EstadoVazio icone="busca" titulo="Ninguém atende a essas condições">Tente marcar outra caixinha, tirar ou mudar alguma condição.</EstadoVazio>
        ) : (
          <section aria-labelledby="titulo-resultado" className="filtros-resultado">
            <div className="resultado-topo">
              <h2 id="titulo-resultado" className="titulo-3" style={{ margin: 0 }} aria-live="polite">
                {busca.trim() ? `${visiveis.length} de ${resultado.length}` : resultado.length} {resultado.length === 1 ? 'pessoa' : 'pessoas'}
              </h2>
              <div className="linha-botoes">
                <Botao variante="discreto" icone="equipe" onClick={() => navegar('/nucleo/carometro', { state: { ids: visiveis.map((p) => p.pessoaId), origem: 'Filtros' } satisfies ListaEscolhida })}>Ver no carômetro</Botao>
                <Botao variante="discreto" icone="copiar" onClick={copiar}>Copiar nomes e celulares</Botao>
                <Botao variante="discreto" icone="baixar" onClick={baixar}>Baixar planilha</Botao>
              </div>
            </div>
            <label className="fnl-campo" htmlFor="busca-resultado">
              <span className="fnl-campo__rotulo">Buscar no resultado</span>
              <input id="busca-resultado" type="search" className="fnl-campo__entrada" value={busca} placeholder="Nome ou parte do nome"
                onChange={(e) => setAtual((a) => ({ ...a, busca: e.target.value }))} />
            </label>
            {visiveis.length === 0 && <p className="apoio">Ninguém com esse nome no resultado.</p>}
            {visiveis.length > 200 && <Aviso tipo="info" titulo={`Mostrando as primeiras 200 de ${visiveis.length}`}>Busque pelo nome ou adicione uma condição. A planilha e o "Copiar" levam todas.</Aviso>}
            <ul className="lista-servos">
              {visiveis.slice(0, 200).map((p) => (
                <li key={p.pessoaId}>
                  <Link className="lista-servos__linha" to={`/g/${p.grupo}/pessoas/${p.pessoaId}`} state={{ voltar: { para: '/nucleo/filtros', rotulo: 'Filtros' } }}
                    aria-label={`Ver a ficha de ${p.nome}`}>
                    <span className="lista-servos__pessoa">
                      <span className="fnl-chamada__nome">{p.nome}</span>
                      <span className="fnl-chamada__apoio">{p.idade != null ? `${p.idade} anos` : ''}{p.anoCrisma ? ` · crismou em ${p.anoCrisma}` : ''}</span>
                    </span>
                    <span className="lista-servos__etiquetas">
                      {p.gruposNoAno.map((g) => <EtiquetaGrupo key={g} grupo={g}>{nomeDoGrupo(g)}</EtiquetaGrupo>)}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )
      )}
    </div>
  );
}

/** Cartões dos filtros. No celular, só o nome (a explicação aparece nas condições). */
function ListaFiltros({ filtros, selecionado, retiros, aoEscolher, aoApagar }: {
  filtros: (FiltroSalvo & { descricao?: string })[]; selecionado: string | null; retiros: RetiroInfo[]; aoEscolher: (f: FiltroSalvo) => void; aoApagar?: (f: FiltroSalvo) => void;
}) {
  return (
    <ul className="filtros-prontos">
      {filtros.map((f) => (
        <li key={f.id}>
          <button type="button" className={`filtros-prontos__item${selecionado === f.id ? ' filtros-prontos__item--ativo' : ''}${aoApagar ? ' filtros-prontos__item--meu' : ''}`}
            aria-pressed={selecionado === f.id} onClick={() => aoEscolher(f)}>
            <span className="titulo-3">{f.nome}</span>
            <span className="apoio filtros-prontos__descricao">{f.descricao ?? descreverFiltro(f, retiros)}</span>
          </button>
          {aoApagar && <button type="button" className="fnl-btn fnl-btn--discreto filtros-prontos__apagar" onClick={() => aoApagar(f)} aria-label={`Apagar o filtro ${f.nome}`}>Apagar</button>}
        </li>
      ))}
    </ul>
  );
}
