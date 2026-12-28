import { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { Aviso, Botao } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { textoDoErro } from '../../core/erros';
import { baixarArquivo } from '../../core/arquivos';
import { gerarCsv, lerArquivo, type Planilha } from '../../core/importacao/planilha';
import { lerLinkPlanilha } from '../../core/importacao/linkGoogle';
import { lerChave, type ChaveGoogle } from '../../core/google/chave';
import { lerPlanilhaGoogle } from '../../core/google/planilhas';
import { CONFIG } from '../../core/dados/base';
import { doGrupo, NOME_PARTICIPANTE, type Comparacao, type LinhaHistorico, type ModeloHistorico, type ResumoImportacao, type SlugGrupo } from '../../core/dados/tipos';
import { ImportacoesFeitas } from '../pessoas/Importar';
import { CampoLinkPlanilha, CopiarEmail } from '../pessoas/LinkPlanilha';
import { acharPessoas, cabecalhoModelo, candidatos, chaveParecido, lerHistorico, modelosDoGrupo, montarLinhas, podeCriarFicha, type Achado, type Leitura, type LinhaLida, type Modelo } from './regras';

interface Lida { arquivo: string; leitura: Leitura; achados: Achado[] }
type DeQuem = 'saiu' | 'crismado';

/**
 * Importar histórico: planilhas de anos anteriores, já organizadas, em modelos fixos (salinhas e células, quem saiu,
 * presenças, retiros). As pessoas da turma entram antes, pela importação normal. Tudo pode ser desfeito.
 */
export function Historico({ grupo }: { grupo: SlugGrupo }) {
  const { dados, ano, anos, versao, atualizarEstado } = useApp();
  const modelos = useMemo(() => modelosDoGrupo(grupo), [grupo]);
  const [anoHist, setAnoHist] = useState(ano - 1);
  const [escolhido, setEscolhido] = useState<ModeloHistorico>(modelos[0].modelo);
  const [pessoas, setPessoas] = useState<Comparacao['pessoas'] | null>(null);
  const [aberta, setAberta] = useState<{ arquivo: string; planilha: Planilha } | null>(null);
  const [deQuem, setDeQuem] = useState<DeQuem | undefined>(undefined);
  /** Presenças: os dias marcados como retiro (data → nome). */
  const [retiros, setRetiros] = useState<Record<string, string>>({});
  const [recusados, setRecusados] = useState<Set<string>>(new Set());
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResumoImportacao | null>(null);
  const [feitas, setFeitas] = useState<ResumoImportacao[]>([]);
  const [link, setLink] = useState('');
  const topo = useRef<HTMLDivElement>(null);
  const modelo = modelos.find((m) => m.modelo === escolhido)!;
  const opcoesAno = [...new Set([ano, ano - 1, ano - 2, ano - 3, ano - 4, ano - 5, ...anos.filter((a) => a <= ano)])].sort((a, b) => b - a);

  useEffect(() => { dados.comparacao(grupo, anoHist).then((c) => setPessoas(c.pessoas)).catch((e: unknown) => setErro(textoDoErro(e, 'Não consegui abrir as pessoas deste ano. Recarregue a página.'))); }, [dados, grupo, anoHist, versao]);
  useEffect(() => { dados.importacoes(grupo).then((f) => setFeitas(f.filter((i) => i.tipo.startsWith('historico_'))), console.error); }, [dados, grupo, versao]);
  const naTurma = pessoas?.filter((p) => p.naTurma).length ?? 0;

  /** Lê a planilha (do arquivo ou do link), para conferir antes de importar. */
  const abrir = async (ler: () => Promise<{ nome: string; planilha: Planilha }>) => {
    if (!pessoas) return;
    setErro(null); setOcupado('Lendo a planilha…');
    try {
      const { nome, planilha } = await ler();
      setAberta({ arquivo: nome, planilha });
      setRecusados(new Set()); setDeQuem(undefined); setRetiros({});
    } catch (e) {
      setErro(textoDoErro(e, 'Não consegui ler esta planilha. Baixe de novo em .xlsx ou .csv e tente outra vez.'));
    } finally { setOcupado(null); }
  };

  const lida = useMemo((): Lida | null => {
    if (!aberta || !pessoas) return null;
    const leitura = lerHistorico(aberta.planilha, modelo.modelo, grupo, anoHist, deQuem);
    const achados = acharPessoas(leitura.linhas, candidatos(pessoas, modelo.soDaTurma), modelo.modelo === 'retiros');
    return { arquivo: aberta.arquivo, leitura, achados };
  }, [aberta, pessoas, modelo, grupo, anoHist, deQuem]);

  const linhas = lida ? montarLinhas(lida.leitura.linhas, lida.achados, recusados, modelo.modelo, grupo) : [];

  const importar = async () => {
    if (!lida) return;
    setOcupado('Importando… Não feche esta página.'); setErro(null);
    try {
      const r = await dados.importarHistorico({
        grupo, ano: anoHist, modelo: modelo.modelo, arquivo: lida.arquivo, linhas, retiros, ignoradas: lida.leitura.linhas.length - linhas.length,
      });
      await atualizarEstado();
      setResultado(r); setAberta(null); setLink('');
    } catch (e) {
      console.error(e);
      setErro('A importação não deu certo e nada foi salvo. Tente de novo.');
    } finally { setOcupado(null); }
  };

  const desfazer = async (id: string) => {
    setErro(null); setOcupado('Desfazendo…');
    try {
      await dados.desfazerImportacao(id);
      await atualizarEstado();
      if (resultado?.id === id) setResultado({ ...resultado, desfeitaEm: new Date().toISOString() });
    } catch (e) {
      setErro(textoDoErro(e, 'Não consegui desfazer a importação. Nada mudou; tente de novo.'));
      topo.current?.scrollIntoView({ block: 'start' });
    } finally { setOcupado(null); }
  };

  return (
    <div className="tela importar" ref={topo}>
      <Link to="../importar" relative="path" className="voltar"><Icone nome="voltar" />Importar planilha</Link>
      <div>
        <h1 className="titulo-1" style={{ margin: 0 }}>Importar histórico</h1>
        <p className="apoio">Planilhas de anos anteriores {doGrupo(grupo)}, já organizadas. Daqui para frente, as inscrições entram pelos formulários. Tudo acontece neste aparelho.</p>
      </div>
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      {ocupado && <p className="carregando" role="status">{ocupado}</p>}

      {resultado && !ocupado && (
        <>
          {resultado.desfeitaEm
            ? <Aviso tipo="info" titulo="Importação desfeita">Tudo voltou a como estava antes.</Aviso>
            : <Aviso tipo="sucesso" titulo="Histórico importado">
              {resultado.atualizadas + resultado.criadas} {resultado.atualizadas + resultado.criadas === 1 ? 'linha entrou' : 'linhas entraram'}
              {resultado.criadas ? ` (${resultado.criadas} ${resultado.criadas === 1 ? 'ficha nova' : 'fichas novas'})` : ''}
              {resultado.ignoradas ? `. ${resultado.ignoradas} ${resultado.ignoradas === 1 ? 'ficou' : 'ficaram'} de fora` : ''}.
            </Aviso>}
          <div className="formulario__acoes">
            {!resultado.desfeitaEm && <Botao variante="secundario" icone="voltar" onClick={() => desfazer(resultado.id)}>Desfazer importação</Botao>}
            <Botao variante="discreto" onClick={() => setResultado(null)}>Importar outra planilha</Botao>
          </div>
        </>
      )}

      {!resultado && !lida && !ocupado && (
        <>
          <section className="cartao">
            <label className="fnl-campo" htmlFor="ano-historico">
              <span className="fnl-campo__rotulo">Ano das planilhas</span>
              <select id="ano-historico" className="fnl-campo__entrada" value={anoHist} onChange={(e) => setAnoHist(Number(e.target.value))}>
                {opcoesAno.map((a) => <option key={a} value={a}>{a}</option>)}
              </select>
            </label>
            <h2 className="titulo-3" style={{ margin: 0 }}>Primeiro: as pessoas {doGrupo(grupo)} em {anoHist}</h2>
            <p className="apoio">
              {pessoas == null ? 'Contando…' : naTurma
                ? `Já há ${naTurma} ${naTurma === 1 ? NOME_PARTICIPANTE[grupo].um.toLowerCase() : NOME_PARTICIPANTE[grupo].varios.toLowerCase()} de ${anoHist} no app.`
                : `Ainda não há ${NOME_PARTICIPANTE[grupo].varios.toLowerCase()} de ${anoHist} no app.`}
              {' '}A lista da turma entra pela importação normal (uma linha por pessoa, com nome e o que mais tiver). As outras planilhas procuram as pessoas nela.
            </p>
            <Link to="../importar" relative="path" state={{ ano: anoHist }} className="fnl-btn fnl-btn--secundario importar__baixar"><Icone nome="upload" />Importar a turma de {anoHist}</Link>
          </section>

          <section className="cartao">
            <fieldset className="repetida__opcoes">
              <legend className="titulo-3" style={{ marginBottom: 'var(--space-2)' }}>Depois: qual planilha?</legend>
              {modelos.map((m) => (
                <label key={m.modelo} className={`opcoes__item${escolhido === m.modelo ? ' opcoes__item--marcado' : ''}`}>
                  <input type="radio" name="modelo-historico" checked={escolhido === m.modelo} onChange={() => setEscolhido(m.modelo)} />
                  <span><strong>{m.titulo}</strong><br /><span className="apoio">{m.descricao}</span></span>
                </label>
              ))}
            </fieldset>
            <ColunasDoModelo m={modelo} />
            <p className="apoio">
              <button type="button" className="link" onClick={() => baixarArquivo(`modelo-historico-${modelo.modelo}.csv`, gerarCsv(cabecalhoModelo(modelo, anoHist), modelo.exemplo), 'text/csv;charset=utf-8')}>
                Baixar a planilha modelo
              </button>{' '}com pessoas inventadas, para copiar e colar os seus dados nas colunas certas.
            </p>
            {modelo.soDaTurma && pessoas != null && naTurma === 0 && (
              <Aviso tipo="atencao" titulo={`Ninguém na turma de ${anoHist} ainda`}>Importe a turma primeiro: esta planilha procura as pessoas nela.</Aviso>
            )}
            <label className="arquivo">
              <input type="file" disabled={pessoas == null} accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => { const f = e.target.files?.[0]; if (f) void abrir(async () => ({ nome: f.name, planilha: await lerArquivo(f) })); e.target.value = ''; }} />
              <Icone nome="upload" />
              <span><strong>Escolher a planilha de {modelo.titulo.toLowerCase()}</strong><br /><span className="apoio">Arquivo .xlsx (Excel) ou .csv, de {anoHist}</span></span>
            </label>
            <PeloLink link={link} setLink={setLink} desabilitado={pessoas == null} aoLer={(chave, id, gid) => abrir(() => lerPlanilhaGoogle(chave, id, gid))} />
          </section>

          <ImportacoesFeitas feitas={feitas} aoDesfazer={desfazer} />
        </>
      )}

      {lida && !ocupado && (
        <Conferir lida={lida} grupo={grupo} modelo={modelo} ano={anoHist} prontas={linhas} recusados={recusados} setRecusados={setRecusados}
          deQuem={deQuem} setDeQuem={setDeQuem} retiros={retiros} setRetiros={setRetiros}
          aoImportar={importar} aoVoltar={() => setAberta(null)} />
      )}
    </div>
  );
}

/** Em vez do arquivo: cola o link da planilha do Google. Lê uma vez só, sem ficar acompanhando. */
function PeloLink({ link, setLink, desabilitado, aoLer }: {
  link: string; setLink: (v: string) => void; desabilitado: boolean; aoLer: (chave: ChaveGoogle, googleId: string, gid: number | null) => void;
}) {
  const [chave, setChave] = useState<ChaveGoogle | null | undefined>(undefined);
  useEffect(() => { lerChave().then(setChave, () => setChave(null)); }, []);
  const l = link.trim() ? lerLinkPlanilha(link) : null;
  if (chave === undefined) return null;
  if (chave === null) {
    return <p className="apoio">Para usar o link de uma planilha do Google, ligue o Google neste aparelho em <Link to="../planilhas" relative="path">Planilhas conectadas</Link>.</p>;
  }
  return (
    <>
      <h3 className="titulo-3" style={{ margin: 0 }}>Ou use o link da planilha</h3>
      <p className="apoio">Antes, compartilhe a planilha com este e-mail, como <strong>Leitor</strong>:</p>
      <p className="planilha__email">{chave.email}</p>
      <div className="linha-botoes"><CopiarEmail email={chave.email} /></div>
      <CampoLinkPlanilha valor={link} aoMudar={setLink} ajuda="Abra a aba que você quer importar e copie o endereço lá do alto." />
      <Botao variante="secundario" className="importar__baixar" disabled={desabilitado || !l?.ok} onClick={() => { if (l?.ok) aoLer(chave, l.googleId, l.gid); }}>Ler planilha</Botao>
    </>
  );
}

function ColunasDoModelo({ m }: { m: Modelo }) {
  return (
    <ul className="lista-passos modelo-form__colunas">
      {m.colunas.map((c) => (
        <li key={c.coluna}><strong>{c.titulo}</strong>{c.obrigatoria ? ' (obrigatória)' : ''}{c.ajuda && <span className="apoio"> · {c.ajuda}</span>}</li>
      ))}
      {m.modelo === 'presencas' && <li><strong>Uma coluna por encontro</strong>, com o dia e o mês no título (ex.: 02/03). Vale o ano escolhido acima. Pode pôr o tema depois da data.</li>}
    </ul>
  );
}

/** Passo de conferência: quem foi achado, quem é parecido (a pessoa confirma) e quem ficou de fora. */
function Conferir({ lida, grupo, modelo, ano, prontas, recusados, setRecusados, deQuem, setDeQuem, retiros, setRetiros, aoImportar, aoVoltar }: {
  lida: Lida; grupo: SlugGrupo; modelo: Modelo; ano: number; prontas: LinhaHistorico[]; recusados: Set<string>; setRecusados: (s: Set<string>) => void;
  deQuem: DeQuem | undefined; setDeQuem: (v: DeQuem) => void; retiros: Record<string, string>; setRetiros: (v: Record<string, string>) => void;
  aoImportar: () => void; aoVoltar: () => void;
}) {
  const { leitura, achados } = lida;
  if (leitura.erro) {
    return (
      <>
        <Aviso tipo="erro" titulo="Esta planilha não está no modelo">{leitura.erro} Confira os títulos das colunas e tente de novo.</Aviso>
        <Botao variante="secundario" onClick={aoVoltar}>Escolher outra planilha</Botao>
      </>
    );
  }
  const escolha = leitura.pedeLista && <DeQuemEALista deQuem={deQuem} setDeQuem={setDeQuem} />;
  if (leitura.pedeLista && !deQuem) {
    return (
      <>
        {escolha}
        <Botao variante="discreto" onClick={aoVoltar}>Escolher outra planilha</Botao>
      </>
    );
  }
  const semNomeDeRetiro = Object.values(retiros).some((n) => !n.trim());
  const linhas = leitura.linhas.map((l, i) => ({ l, a: achados[i] }));
  const comConteudo = linhas.filter((x) => x.l.conteudo);
  const parecidas = new Map<string, { nome: string; outro: string; linhas: number[]; outraLinha: string | null }>();
  for (const { l, a } of comConteudo) {
    if (a.tipo !== 'parecido') continue;
    const k = chaveParecido(l, a.pessoaId);
    const p = parecidas.get(k) ?? { nome: l.nome, outro: a.nome, linhas: [], outraLinha: a.pessoaId.startsWith('nova:') ? a.pessoaId.slice(5) : null };
    p.linhas.push(l.linha);
    parecidas.set(k, p);
  }
  const novas = new Map<string, { nome: string; linhas: number[] }>();
  for (const { pessoa, linha } of prontas) {
    if (!('nova' in pessoa)) continue;
    const n = novas.get(pessoa.chave) ?? { nome: pessoa.nova.nome, linhas: [] };
    n.linhas.push(linha);
    novas.set(pessoa.chave, n);
  }
  const fora = comConteudo.filter((x) => x.a.tipo === 'varias' || (x.a.tipo === 'nenhuma' && !(modelo.modelo === 'retiros' && podeCriarFicha(x.l))));
  const vazias = linhas.length - comConteudo.length;
  const marcas = prontas.flatMap((l) => (l.modelo === 'presencas' ? l.marcas : []));
  const conta = (s: string) => marcas.filter((m) => m.status === s).length;
  const outroAno = leitura.colunas.filter((c) => c.coluna === 'outro_ano').map((c) => c.titulo);
  const separa = modelo.modelo === 'retiros' && !CONFIG[grupo].retiro_com_inscricao;
  const emLinhas = (n: number[]) => `${n.length === 1 ? 'Linha' : 'Linhas'} ${n.join(', ')}`;
  const avisos = linhas.flatMap((x) => x.l.avisos.map((t) => `Linha ${x.l.linha} (${x.l.nome || 'sem nome'}): ${t}`));
  const usadas = leitura.colunas.filter((c) => c.coluna && c.coluna !== 'encontro' && c.coluna !== 'outro_ano').map((c) => c.titulo);
  const encontros = leitura.colunas.filter((c) => c.coluna === 'encontro').length;
  const ignoradas = leitura.colunas.filter((c) => !c.coluna).map((c) => c.titulo);
  const motivo = (l: LinhaLida, a: Achado) => (a.tipo === 'varias' ? `mais de uma pessoa com esse nome (${a.nomes.join(', ')}). Ponha a data de nascimento.`
    : modelo.soDaTurma ? `não está na turma de ${ano}.` : !podeCriarFicha(l) ? 'só o primeiro nome: não dá para criar a ficha.' : 'não achei.');

  return (
    <>
      <Aviso tipo="info" titulo={`${lida.arquivo} · ${modelo.titulo} de ${ano}`}>
        Colunas usadas: {usadas.join(', ')}{encontros ? ` e ${encontros} ${encontros === 1 ? 'encontro' : 'encontros'}` : ''}.
        {ignoradas.length > 0 && ` Ficaram de fora: ${ignoradas.join(', ')}.`}
      </Aviso>

      {escolha}
      {leitura.encontros.length > 0 && <DiasDeRetiro encontros={leitura.encontros} retiros={retiros} setRetiros={setRetiros} />}

      {outroAno.length > 0 && (
        <Aviso tipo="atencao" titulo={`Datas que não são de ${ano} ficam de fora`}>{outroAno.join(', ')}. Se o ano escolhido está errado, volte e troque.</Aviso>
      )}

      <section className="cartao">
        <h2 className="titulo-3" style={{ margin: 0 }}>{prontas.length} {prontas.length === 1 ? 'linha pronta' : 'linhas prontas'} para entrar</h2>
        <ul className="lista-passos">
          <li>{comConteudo.filter((x) => x.a.tipo === 'certo' && !x.a.pessoaId.startsWith('nova:')).length} com a pessoa achada pelo nome</li>
          {parecidas.size > 0 && <li>{parecidas.size} com nome parecido: confira abaixo</li>}
          {novas.size > 0 && <li>{novas.size} {novas.size === 1 ? 'pessoa ainda não está' : 'pessoas ainda não estão'} no app e {novas.size === 1 ? 'ganha uma ficha nova' : 'ganham fichas novas'}</li>}
          {fora.length > 0 && <li>{fora.length} de fora: não achei a pessoa</li>}
          {vazias > 0 && <li>{vazias} sem nada para importar (em branco ou com um valor que não deu para ler)</li>}
          {marcas.length > 0 && <li>Nos encontros: {conta('presente')} presenças, {conta('falta')} faltas, {conta('justificada')} justificadas e {conta('atraso')} atrasos</li>}
        </ul>
      </section>

      {parecidas.size > 0 && (
        <section className="cartao">
          <h2 className="titulo-3" style={{ margin: 0 }}>Nome parecido: é a mesma pessoa?</h2>
          <p className="apoio">{separa ? 'Desmarque quem não for: ganha uma ficha separada.' : 'Desmarque quem não for. Quem é comparado com uma ficha do app fica de fora.'}</p>
          <ul className="repetida__opcoes">
            {[...parecidas].map(([k, p]) => (
              <li key={k}>
                <label className={`opcoes__item${recusados.has(k) ? '' : ' opcoes__item--marcado'}`}>
                  <input type="checkbox" checked={!recusados.has(k)} onChange={(e) => {
                    const s = new Set(recusados);
                    if (e.target.checked) s.delete(k); else s.add(k);
                    setRecusados(s);
                  }} />
                  <span>{emLinhas(p.linhas)}: <strong>{p.nome}</strong> é <strong>{p.outro}</strong>{p.outraLinha ? ` (linha ${p.outraLinha})` : ''}</span>
                </label>
              </li>
            ))}
          </ul>
        </section>
      )}

      {(fora.length > 0 || novas.size > 0) && (
        <section className="cartao">
          {fora.length > 0 && (
            <>
              <h2 className="titulo-3" style={{ margin: 0 }}>Ficam de fora</h2>
              <p className="apoio">Corrija o nome na planilha (ou importe a pessoa na turma antes) e importe de novo: o que já entrou não se repete.</p>
              <ul className="lista-passos">{fora.slice(0, 50).map(({ l, a }) => <li key={l.linha}>Linha {l.linha}: <strong>{l.nome || 'sem nome'}</strong>, {motivo(l, a)}</li>)}</ul>
              {fora.length > 50 && <p className="apoio">E mais {fora.length - 50}.</p>}
            </>
          )}
          {novas.size > 0 && (
            <>
              <h2 className="titulo-3" style={{ margin: 0 }}>Fichas novas</h2>
              <ul className="lista-passos">{[...novas].slice(0, 50).map(([k, n]) => <li key={k}>{emLinhas(n.linhas)}: {n.nome}</li>)}</ul>
              {novas.size > 50 && <p className="apoio">E mais {novas.size - 50}.</p>}
            </>
          )}
        </section>
      )}

      {avisos.length > 0 && (
        <Aviso tipo="atencao" titulo={`${avisos.length} ${avisos.length === 1 ? 'valor não entendido' : 'valores não entendidos'}`}>
          Esses valores ficam de fora. {avisos.slice(0, 8).join(' ')}{avisos.length > 8 ? ` E mais ${avisos.length - 8}.` : ''}
        </Aviso>
      )}

      <div className="formulario__acoes">
        <Botao largo onClick={aoImportar} disabled={prontas.length === 0 || semNomeDeRetiro}>Importar {prontas.length} {prontas.length === 1 ? 'linha' : 'linhas'}</Botao>
        <Botao variante="discreto" onClick={aoVoltar}>Escolher outra planilha</Botao>
      </div>
    </>
  );
}

/** Lista sem a coluna "Situação": a pessoa diz o que ela significa. */
function DeQuemEALista({ deQuem, setDeQuem }: { deQuem: DeQuem | undefined; setDeQuem: (v: DeQuem) => void }) {
  const opcoes: [DeQuem, string, string][] = [
    ['saiu', 'De quem saiu', 'Todos da lista ficam como "saiu". Se a observação falar em intercâmbio, como "intercâmbio".'],
    ['crismado', 'De quem crismou', 'Todos da lista ficam como "crismado".'],
  ];
  return (
    <section className="cartao">
      <fieldset className="repetida__opcoes">
        <legend className="titulo-3" style={{ marginBottom: 'var(--space-2)' }}>Esta lista é de quê?</legend>
        {opcoes.map(([valor, titulo, ajuda]) => (
          <label key={valor} className={`opcoes__item${deQuem === valor ? ' opcoes__item--marcado' : ''}`}>
            <input type="radio" name="de-quem" checked={deQuem === valor} onChange={() => setDeQuem(valor)} />
            <span><strong>{titulo}</strong><br /><span className="apoio">{ajuda}</span></span>
          </label>
        ))}
      </fieldset>
    </section>
  );
}

/** Na chamada, os retiros são colunas como os encontros: a pessoa diz quais dias foram retiro e o nome. */
function DiasDeRetiro({ encontros, retiros, setRetiros }: {
  encontros: Leitura['encontros']; retiros: Record<string, string>; setRetiros: (v: Record<string, string>) => void;
}) {
  const dia = (data: string) => data.split('-').reverse().slice(0, 2).join('/');
  const rotulo = (e: Leitura['encontros'][number]) => `${dia(e.data)}${e.tema ? ` · ${e.tema}` : ''}`;
  const marcar = (data: string) => {
    const tema = encontros.find((e) => e.data === data)?.tema ?? '';
    setRetiros({ ...retiros, [data]: /^retiro$/i.test(tema) ? '' : tema });
  };
  return (
    <section className="cartao">
      <h2 className="titulo-3" style={{ margin: 0 }}>Algum destes dias foi retiro?</h2>
      <p className="apoio">Marque aqui antes de importar: quem esteve presente fica com o retiro na ficha.</p>
      {encontros.filter((e) => e.data in retiros).map((e) => (
        <div key={e.data} className="fnl-campo">
          <label className="fnl-campo__rotulo" htmlFor={`retiro-${e.data}`}>Nome do retiro de {rotulo(e)}</label>
          <input id={`retiro-${e.data}`} className="fnl-campo__entrada" value={retiros[e.data]} onChange={(ev) => setRetiros({ ...retiros, [e.data]: ev.target.value })} />
          <button type="button" className="link" onClick={() => setRetiros(Object.fromEntries(Object.entries(retiros).filter(([d]) => d !== e.data)))}>
            {dia(e.data)} não foi retiro
          </button>
        </div>
      ))}
      <label className="fnl-campo" htmlFor="dia-retiro">
        <span className="fnl-campo__rotulo">Marcar um dia como retiro</span>
        <select id="dia-retiro" className="fnl-campo__entrada" value="" onChange={(e) => marcar(e.target.value)}>
          <option value="">Escolher o dia…</option>
          {encontros.filter((e) => !(e.data in retiros)).map((e) => <option key={e.data} value={e.data}>{rotulo(e)}</option>)}
        </select>
      </label>
    </section>
  );
}
