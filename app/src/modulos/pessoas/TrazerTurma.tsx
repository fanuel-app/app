import { useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Aviso, Botao } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { textoDoErro } from '../../core/erros';
import type { ChaveGoogle } from '../../core/google/chave';
import { lerPlanilhaGoogle } from '../../core/google/planilhas';
import type { Planilha } from '../../core/importacao/planilha';
import { temInscricoes } from '../../core/dados/base';
import { NOME_PARTICIPANTE, doGrupo, ErroAmigavel, type DecisaoLinha, type ResumoImportacao, type SlugGrupo } from '../../core/dados/tipos';
import { plural } from '../../core/plural';
import { CabecalhoPagina } from '../../core/layout/CabecalhoPagina';
import { assinatura, mapearColunas, TEXTO_COLUNAS, type CampoFicha } from './campos';
import { confirmarProntas } from '../inscricoes/carregar';
import { triar, type Triagem } from '../inscricoes/triagem';
import { analisarLinhas, decisoesIniciais, impressaoDe, type Analise } from './analise';
import { ColunasPlanilha } from './ColunasPlanilha';
import { PassoRepetidas, Resumo } from './PassoRepetidas';
import { LerPeloLink } from './LinkPlanilha';

type Passo = 'link' | 'colunas' | 'repetidas' | 'confirmar' | 'pronto';
const PASSOS: [Passo, string][] = [['link', 'Link da planilha'], ['colunas', 'Conferir colunas'], ['repetidas', 'Pessoas repetidas'], ['confirmar', 'Confirmar']];

/** A turma de um ano anterior, lida uma vez só pelo link: link → conferir colunas → "parece ser a mesma pessoa?" → confirmar. */
export function TrazerTurma({ grupo }: { grupo: SlugGrupo }) {
  const { dados, ano: anoAtual, atualizarEstado } = useApp();
  const [passo, setPasso] = useState<Passo>('link');
  const [arquivo, setArquivo] = useState<string>('');
  const [planilha, setPlanilha] = useState<Planilha | null>(null);
  const [mapa, setMapa] = useState<Record<string, CampoFicha>>({});
  const [lembrado, setLembrado] = useState(false);
  // O ano vem do histórico, onde a pessoa o escolheu.
  const ano = (useLocation().state as { ano?: number } | null)?.ano ?? anoAtual - 1;
  const [link, setLink] = useState('');
  const [analise, setAnalise] = useState<Analise | null>(null);
  const [decisoes, setDecisoes] = useState<DecisaoLinha[]>([]);
  /** Só nos grupos com a tela Inscrições: quem entra direto e quem espera lá. */
  const [triagem, setTriagem] = useState<Triagem | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState<string | null>(null);
  const [resultado, setResultado] = useState<ResumoImportacao | null>(null);
  const topo = useRef<HTMLDivElement>(null);

  const primeiro = useRef(true);
  useEffect(() => {
    // Ao trocar de passo, volta para o topo (mas não ao abrir a tela).
    if (primeiro.current) { primeiro.current = false; return; }
    topo.current?.scrollIntoView({ block: 'start' });
  }, [passo]);

  // ---------- Passo 1: link ----------
  const ler = async (chave: ChaveGoogle, googleId: string, gid: number | null) => {
    setErro(null);
    setOcupado('Lendo a planilha…');
    try {
      const { nome, planilha: p } = await lerPlanilhaGoogle(chave, googleId, gid);
      if (p.linhas.length === 0) throw new ErroAmigavel('A planilha só tem o cabeçalho, sem nenhuma resposta.');
      const salvo = await dados.mapeamentoLembrado(assinatura(p.cabecalhos));
      setArquivo(nome);
      setPlanilha(p);
      setMapa(mapearColunas(p.cabecalhos, salvo, 'turma'));
      setLembrado(!!salvo);
      setPasso('colunas');
    } catch (e) {
      setErro(textoDoErro(e, 'Não consegui ler esta planilha. Tente de novo.'));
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
    if (temInscricoes(grupo)) {
      setOcupado('Conferindo as inscrições…');
      const impressoes = await Promise.all(planilha.linhas.map((l) => impressaoDe(l, planilha.cabecalhos, mapa)));
      setTriagem(await triar(dados, grupo, ano, analise, impressoes, () => false, decisoes));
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
        grupo, tipo: 'turma', ano, arquivo, assinatura: assinatura(planilha.cabecalhos),
        mapeamento: Object.fromEntries(Object.entries(mapa).filter(([, c]) => c !== 'ignorar')),
        linhas: triagem?.entram ?? analise.linhas.map((l, i) => ({ linha: l.linha, dados: l.dados, decisao: decisoes[i], respostas: l.respostas })),
        esperam: triagem?.esperam,
      });
      if (triagem?.esperam.some((n) => n.substitui)) await confirmarProntas(dados, grupo, ano);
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

  const recomecar = () => { setPasso('link'); setPlanilha(null); setAnalise(null); setResultado(null); setErro(null); };
  const indice = PASSOS.findIndex(([p]) => p === passo);

  return (
    <div className="tela importar" ref={topo}>
      <Link to={`/dados/${grupo}/historico`} className="voltar"><Icone nome="voltar" />Trazer histórico</Link>
      <CabecalhoPagina titulo={`Trazer a turma de ${ano}`}>
        A lista {doGrupo(grupo)} em {ano}, uma linha por pessoa. O app lê uma vez só e nunca muda a planilha.
      </CabecalhoPagina>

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

      {passo === 'link' && !ocupado && (
        <section className="cartao">
          <LerPeloLink grupo={grupo} link={link} setLink={setLink} aoLer={ler} />
        </section>
      )}

      {passo === 'colunas' && planilha && !ocupado && (
        <>
          <Aviso tipo={lembrado ? 'sucesso' : 'info'} titulo={lembrado
            ? 'Usamos as mesmas escolhas da última importação desta planilha'
            : `Reconhecemos ${Object.values(mapa).filter((c) => c !== 'ignorar' && c !== 'resposta').length} de ${planilha.cabecalhos.length} colunas`}>
            {arquivo} · {plural(planilha.linhas.length, 'resposta', 'respostas')}. Confira para onde vai cada coluna. {TEXTO_COLUNAS}
          </Aviso>
          <ColunasPlanilha planilha={planilha} mapa={mapa} aoMudar={setMapa} tipo="turma" />
          <div className="formulario__acoes">
            <Botao largo onClick={analisar} disabled={!Object.values(mapa).includes('nome')}>Continuar</Botao>
            <Botao variante="discreto" onClick={recomecar}>Escolher outra planilha</Botao>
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
            <p className="apoio">As pessoas entram como {NOME_PARTICIPANTE[grupo].varios.toLowerCase()} {doGrupo(grupo)} em {ano}. Fichas atualizadas recebem o que veio preenchido na planilha; o que veio em branco não apaga nada.</p>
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
              {plural(resultado.criadas, 'ficha nova', 'fichas novas')}, {plural(resultado.atualizadas, 'atualizada', 'atualizadas')}
              {resultado.ignoradas ? ` e ${plural(resultado.ignoradas, 'linha ficou', 'linhas ficaram')} de fora` : ''}.
              {resultado.esperando > 0 && <> {resultado.esperando === 1 ? 'Uma espera' : `${resultado.esperando} esperam`} você em <Link to={`/g/${grupo}/inscricoes`}>Inscrições</Link>.</>}
            </Aviso>
          )}
          <div className="formulario__acoes">
            <Link to={`/g/${grupo}/pessoas`} className="fnl-btn fnl-btn--principal fnl-btn--largo">Ver as pessoas</Link>
            {!resultado.desfeitaEm && <Botao variante="secundario" icone="voltar" onClick={() => desfazer(resultado.id)}>Desfazer importação</Botao>}
            <Botao variante="discreto" onClick={recomecar}>Importar outra planilha</Botao>
          </div>
        </>
      )}
    </div>
  );
}

