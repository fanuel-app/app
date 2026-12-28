import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Aviso, Botao } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { textoDoErro } from '../../core/erros';
import { baixarArquivo } from '../../core/arquivos';
import { lerArquivo, type Planilha } from '../../core/importacao/planilha';
import { temInscricoes } from '../../core/dados/base';
import { doGrupo, ErroAmigavel, type DecisaoLinha, type ResumoImportacao, type SlugGrupo } from '../../core/dados/tipos';
import { assinatura, mapearColunas, TEXTO_COLUNAS, type CampoFicha } from './campos';
import { confirmarProntas } from '../inscricoes/carregar';
import { triar, type Triagem } from '../inscricoes/triagem';
import { analisarLinhas, decisoesIniciais, impressaoDe, type Analise } from './analise';
import { ColunasPlanilha } from './ColunasPlanilha';
import { PassoRepetidas, Resumo } from './PassoRepetidas';
import { EscolhaFormulario } from './EscolhaFormulario';
import { descreverImportacao, destinoInicial, destinoPronto, pedidoDoDestino, textoDestino, useRetiros } from './destino';

type Passo = 'arquivo' | 'colunas' | 'repetidas' | 'confirmar' | 'pronto';
const PASSOS: [Passo, string][] = [['arquivo', 'Formulário e arquivo'], ['colunas', 'Conferir colunas'], ['repetidas', 'Pessoas repetidas'], ['confirmar', 'Confirmar']];

/** Assistente de importação em 4 passos: arquivo → conferir colunas → "parece ser a mesma pessoa?" → confirmar. */
export function Importar({ grupo }: { grupo: SlugGrupo }) {
  const { dados, ano, versao, atualizarEstado } = useApp();
  const [passo, setPasso] = useState<Passo>('arquivo');
  const [arquivo, setArquivo] = useState<string>('');
  const [planilha, setPlanilha] = useState<Planilha | null>(null);
  const [mapa, setMapa] = useState<Record<string, CampoFicha>>({});
  const [lembrado, setLembrado] = useState(false);
  // Vindo do histórico ("importe antes as pessoas da turma de 2025"), o ano já vem escolhido.
  const anoPedido = (useLocation().state as { ano?: number } | null)?.ano;
  const [destino, setDestino] = useState(() => destinoInicial(anoPedido ?? ano));
  const retiros = useRetiros(grupo, destino.ano);
  const [analise, setAnalise] = useState<Analise | null>(null);
  const [decisoes, setDecisoes] = useState<DecisaoLinha[]>([]);
  /** Só nos grupos com a tela Inscrições: quem entra direto e quem espera lá. */
  const [triagem, setTriagem] = useState<Triagem | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResumoImportacao | null>(null);
  const [feitas, setFeitas] = useState<ResumoImportacao[]>([]);
  const topo = useRef<HTMLDivElement>(null);

  useEffect(() => { dados.importacoes(grupo).then(setFeitas, console.error); }, [dados, grupo, versao]);
  const primeiro = useRef(true);
  useEffect(() => {
    // Ao trocar de passo, volta para o topo (mas não ao abrir a tela).
    if (primeiro.current) { primeiro.current = false; return; }
    topo.current?.scrollIntoView({ block: 'start' });
  }, [passo]);

  // ---------- Passo 1: arquivo ----------
  const escolher = async (f: File | undefined) => {
    if (!f) return;
    setErro(null);
    setOcupado('Lendo a planilha…');
    try {
      const p = await lerArquivo(f);
      if (p.linhas.length === 0) throw new ErroAmigavel('A planilha só tem o cabeçalho, sem nenhuma resposta.');
      const salvo = await dados.mapeamentoLembrado(assinatura(p.cabecalhos));
      setArquivo(f.name);
      setPlanilha(p);
      setMapa(mapearColunas(p.cabecalhos, salvo, destino.tipo));
      setLembrado(!!salvo);
      setPasso('colunas');
    } catch (e) {
      setErro(textoDoErro(e, 'Não consegui ler este arquivo. Baixe a planilha de novo em .xlsx ou .csv e tente outra vez.'));
    } finally {
      setOcupado(null);
    }
  };

  // ---------- Passo 2 → 3: converte e procura pessoas parecidas ----------
  const analisar = async () => {
    if (!planilha) return;
    setOcupado('Procurando pessoas que já estão no app…');
    const a = await analisarLinhas(dados, planilha, mapa);
    setAnalise(a);
    setDecisoes(decisoesIniciais(a));
    setOcupado(null);
    setPasso('repetidas');
  };

  // ---------- Passo 3 → 4: separa o que entra e o que espera em Inscrições ----------
  const separar = async () => {
    if (!planilha || !analise) return;
    if (destino.tipo === 'turma' && temInscricoes(grupo)) {
      setOcupado('Conferindo as inscrições…');
      const impressoes = await Promise.all(planilha.linhas.map((l) => impressaoDe(l, planilha.cabecalhos, mapa)));
      setTriagem(await triar(dados, grupo, destino.ano, analise, impressoes, () => false, decisoes));
      setOcupado(null);
    } else setTriagem(null);
    setPasso('confirmar');
  };

  // ---------- Passo 4: importar ----------
  const importar = async () => {
    if (!planilha || !analise) return;
    setOcupado('Importando… Não feche esta página.');
    try {
      const r = await dados.importar({
        grupo, ...pedidoDoDestino(destino), arquivo, assinatura: assinatura(planilha.cabecalhos),
        mapeamento: Object.fromEntries(Object.entries(mapa).filter(([, c]) => c !== 'ignorar')),
        linhas: triagem?.entram ?? analise.linhas.map((l, i) => ({ linha: l.linha, dados: l.dados, decisao: decisoes[i], respostas: l.respostas })),
        esperam: triagem?.esperam,
      });
      if (triagem?.esperam.some((n) => n.substitui)) await confirmarProntas(dados, grupo, destino.ano);
      await atualizarEstado();
      setResultado(r);
      setPasso('pronto');
    } catch (e) {
      console.error(e);
      setErro('A importação não deu certo e nada foi salvo. Tente de novo.');
    } finally {
      setOcupado(null);
    }
  };

  const desfazer = async (id: string) => {
    setErro(null);
    setOcupado('Desfazendo…');
    try {
      await dados.desfazerImportacao(id);
      await atualizarEstado();
      if (resultado?.id === id) setResultado({ ...resultado, desfeitaEm: new Date().toISOString() });
    } catch (e) {
      setErro(textoDoErro(e, 'Não consegui desfazer a importação. Nada mudou; tente de novo.'));
      topo.current?.scrollIntoView({ block: 'start' });
    } finally { setOcupado(null); }
  };

  const recomecar = () => { setPasso('arquivo'); setPlanilha(null); setAnalise(null); setResultado(null); setErro(null); };
  const indice = PASSOS.findIndex(([p]) => p === passo);

  return (
    <div className="tela importar" ref={topo}>
      <Link to=".." relative="path" className="voltar"><Icone nome="voltar" />Pessoas</Link>
      <div>
        <h1 className="titulo-1" style={{ margin: 0 }}>Importar planilha</h1>
        <p className="apoio">Respostas de um formulário de inscrição {doGrupo(grupo)}: no grupo, num retiro ou de servos. Tudo acontece neste aparelho: a planilha não é enviada para lugar nenhum.</p>
      </div>

      {passo !== 'pronto' && (
        <ol className="passos" aria-label="Passos da importação">
          {PASSOS.map(([p, t], i) => (
            <li key={p} className={`passos__item${i < indice ? ' passos__item--feito' : ''}${i === indice ? ' passos__item--atual' : ''}`} aria-current={i === indice ? 'step' : undefined}>
              <span className="passos__num">{i < indice ? <Icone nome="check" /> : i + 1}</span><span className="passos__nome">{t}</span>
            </li>
          ))}
        </ol>
      )}

      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      {ocupado && <p className="carregando" role="status">{ocupado}</p>}

      {passo === 'arquivo' && !ocupado && (
        <>
          <EscolhaFormulario grupo={grupo} destino={destino} aoMudar={setDestino} retiros={retiros} />
          <section className="cartao">
            <h2 className="titulo-3" style={{ margin: 0 }}>Pelo link da planilha</h2>
            <p className="apoio">Conecte a planilha do Google uma vez e o app traz as respostas novas sozinho, sem baixar nada.</p>
            <Link to="../planilhas" relative="path" className="fnl-btn fnl-btn--principal importar__baixar"><Icone nome="trocar" />Conectar planilha</Link>
          </section>
          <section className="cartao">
            <h2 className="titulo-3" style={{ margin: 0 }}>Escolher o arquivo</h2>
            <label className="arquivo">
              <input type="file" disabled={!destinoPronto(destino)} accept=".csv,.xlsx,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" onChange={(e) => escolher(e.target.files?.[0])} />
              <Icone nome="upload" />
              <span><strong>Escolher a planilha</strong><br /><span className="apoio">{destinoPronto(destino) ? 'Arquivo .xlsx (Excel) ou .csv' : 'Antes, escolha o retiro lá em cima.'}</span></span>
            </label>
          </section>
          <section className="cartao">
            <h2 className="titulo-3" style={{ margin: 0 }}>Como baixar as respostas</h2>
            <ol className="lista-passos">
              <li>No formulário, abra a aba <strong>Respostas</strong> e toque em <strong>Ver no Planilhas</strong>.</li>
              <li>Na planilha, vá em <strong>Arquivo › Fazer download › Microsoft Excel (.xlsx)</strong>.</li>
              <li>Volte aqui e escolha o arquivo baixado.</li>
            </ol>
            <p className="apoio">Quer só testar? <button type="button" className="link" onClick={() => baixarExemplo(dados, grupo, ano)}>Baixe uma planilha de exemplo</button> com pessoas inventadas.</p>
          </section>
          <section className="cartao">
            <h2 className="titulo-3" style={{ margin: 0 }}>Planilhas de anos anteriores</h2>
            <p className="apoio">Casas, salinhas, presenças, quem saiu, quem crismou e retiros passados, em planilhas já organizadas (não de formulário).</p>
            <Link to="../historico" relative="path" className="fnl-btn fnl-btn--secundario importar__baixar"><Icone nome="upload" />Importar histórico</Link>
          </section>
          <ImportacoesFeitas feitas={feitas} aoDesfazer={desfazer} />
        </>
      )}

      {passo === 'colunas' && planilha && !ocupado && (
        <>
          <Aviso tipo={lembrado ? 'sucesso' : 'info'} titulo={lembrado
            ? 'Usamos as mesmas escolhas da última importação desta planilha'
            : `Reconhecemos ${Object.values(mapa).filter((c) => c !== 'ignorar' && c !== 'resposta').length} de ${planilha.cabecalhos.length} colunas`}>
            {arquivo} · {planilha.linhas.length} {planilha.linhas.length === 1 ? 'resposta' : 'respostas'}. Confira para onde vai cada coluna. {TEXTO_COLUNAS}
          </Aviso>
          <ColunasPlanilha planilha={planilha} mapa={mapa} aoMudar={setMapa} tipo={destino.tipo} />
          <div className="formulario__acoes">
            <Botao largo onClick={analisar} disabled={!Object.values(mapa).includes('nome')}>Continuar</Botao>
            <Botao variante="discreto" onClick={recomecar}>Escolher outro arquivo</Botao>
          </div>
        </>
      )}

      {passo === 'repetidas' && analise && !ocupado && (
        <PassoRepetidas analise={analise} decisoes={decisoes} setDecisoes={setDecisoes} aoVoltar={() => setPasso('colunas')} aoContinuar={separar} />
      )}

      {passo === 'confirmar' && analise && !ocupado && (
        <>
          <section className="cartao">
            <h2 className="titulo-3" style={{ margin: 0 }}>Pronto para importar</h2>
            {triagem ? (
              <ul className="resumo-importacao">
                <li><strong>{triagem.entram.length}</strong> {triagem.entram.length === 1 ? 'entra' : 'entram'} na turma, sem nenhum problema.</li>
                <li><strong>{triagem.esperam.length}</strong> {triagem.esperam.length === 1 ? 'espera' : 'esperam'} alguém conferir, em Inscrições. {triagem.esperam.length === 1 ? 'Ainda não entra' : 'Ainda não entram'} na turma.</li>
                {analise.linhas.length > triagem.usadas.length && <li><strong>{analise.linhas.length - triagem.usadas.length}</strong> {analise.linhas.length - triagem.usadas.length === 1 ? 'resposta fica' : 'respostas ficam'} de fora: sem nome, repetida ou já conferida antes.</li>}
              </ul>
            ) : <Resumo decisoes={decisoes} />}
            <p className="apoio">{textoDestino(destino, grupo, retiros)} Fichas atualizadas recebem o que veio preenchido na planilha; o que veio em branco não apaga nada.</p>
            <p className="apoio">Se algo sair errado, dá para desfazer a importação inteira depois.</p>
          </section>
          <div className="formulario__acoes">
            <Botao largo onClick={importar} disabled={triagem ? triagem.usadas.length === 0 : !decisoes.some((d) => d.tipo !== 'ignorar')}>Importar agora</Botao>
            <Botao variante="discreto" onClick={() => setPasso('repetidas')}>Voltar</Botao>
          </div>
        </>
      )}

      {passo === 'pronto' && resultado && !ocupado && (
        <>
          {resultado.desfeitaEm ? (
            <Aviso tipo="info" titulo="Importação desfeita">As fichas criadas foram apagadas e as atualizadas voltaram como estavam.</Aviso>
          ) : (
            <Aviso tipo="sucesso" titulo="Importação concluída">
              {resultado.criadas} {resultado.criadas === 1 ? 'ficha nova' : 'fichas novas'}, {resultado.atualizadas} {resultado.atualizadas === 1 ? 'atualizada' : 'atualizadas'}
              {resultado.ignoradas ? ` e ${resultado.ignoradas} ${resultado.ignoradas === 1 ? 'linha ficou' : 'linhas ficaram'} de fora` : ''}.
              {resultado.esperando > 0 && <> {resultado.esperando === 1 ? 'Uma espera' : `${resultado.esperando} esperam`} você em <Link to={`/g/${grupo}/inscricoes`}>Inscrições</Link>.</>}
            </Aviso>
          )}
          <div className="formulario__acoes">
            <Link to=".." relative="path" className="fnl-btn fnl-btn--principal fnl-btn--largo">Ver as pessoas</Link>
            {!resultado.desfeitaEm && <Botao variante="secundario" icone="voltar" onClick={() => desfazer(resultado.id)}>Desfazer importação</Botao>}
            <Botao variante="discreto" onClick={recomecar}>Importar outra planilha</Botao>
          </div>
        </>
      )}
    </div>
  );
}

export function ImportacoesFeitas({ feitas, aoDesfazer }: { feitas: ResumoImportacao[]; aoDesfazer: (id: string) => void }) {
  const [confirmar, setConfirmar] = useState<string | null>(null);
  if (feitas.length === 0) return null;
  return (
    <section className="cartao">
      <h2 className="titulo-3" style={{ margin: 0 }}>Importações feitas</h2>
      <ul className="importacoes">
        {feitas.slice(0, 10).map((i) => (
          <li key={i.id}>
            <div>
              <span className="importacoes__arquivo">{i.arquivo}</span>
              <span className="apoio">
                {new Date(i.feitaEm + 'Z').toLocaleDateString('pt-BR')} · {descreverImportacao(i)} · {i.criadas} {i.criadas === 1 ? 'nova' : 'novas'}, {i.atualizadas} {i.atualizadas === 1 ? 'atualizada' : 'atualizadas'}{i.esperando ? `, ${i.esperando} para conferir` : ''}
                {i.desfeitaEm ? ' · desfeita' : ''}
              </span>
            </div>
            {!i.desfeitaEm && (confirmar === i.id ? (
              <span className="importacoes__confirmar">
                <span className="apoio">As fichas voltam a como eram antes desta importação. O que foi editado nelas depois também se perde.</span>
                <span className="linha-botoes">
                  <Botao variante="perigo" onClick={() => { setConfirmar(null); aoDesfazer(i.id); }}>Sim, desfazer</Botao>
                  <Botao variante="discreto" onClick={() => setConfirmar(null)}>Cancelar</Botao>
                </span>
              </span>
            ) : <Botao variante="discreto" onClick={() => setConfirmar(i.id)}>Desfazer</Botao>)}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Planilha de exemplo com pessoas inventadas (algumas já existem no app, para mostrar o passo "mesma pessoa"). */
async function baixarExemplo(dados: ReturnType<typeof useApp>['dados'], grupo: SlugGrupo, ano: number) {
  const { gerarPlanilhaExemplo } = await import('./exemplo');
  const existentes = (await dados.pessoasDoGrupo(grupo, ano)).slice(0, 6);
  const fichas = (await Promise.all(existentes.map((p) => dados.ficha(p.id, ano, grupo)))).filter((f) => f !== null);
  baixarArquivo(`exemplo-inscricoes-${grupo}.csv`, gerarPlanilhaExemplo(fichas), 'text/csv;charset=utf-8');
}

