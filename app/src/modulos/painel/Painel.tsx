import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Aviso, CartaoNumero } from '../../design-system/componentes';
import { dataEscrita, porcentagem } from '../../core/datas';
import { BarrasDeitadas, CartaoGrafico, Colunas, type PontoGrafico } from '../../design-system/graficos';
import { useApp } from '../../core/contexto';
import type { DadosPainel, SlugGrupo } from '../../core/dados/tipos';
import { plural } from '../../core/plural';
import { bairros, escolas, faltasDeQuemSaiu, generos, idades, idadesAoSair, media, motivos, presencaPorEncontro, recente, retiros, saidasPorMes, turma, type Item } from './regras';

const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const pessoas = (n: number) => plural(n, 'pessoa', 'pessoas');
/** Um teto "redondo" para o eixo. */
const teto = (m: number) => { const passo = m <= 10 ? 2 : m <= 50 ? 10 : m <= 100 ? 20 : m <= 250 ? 50 : 100; return { max: Math.max(passo, Math.ceil((m * 1.1) / passo) * passo), passo }; };
const parte = (v: number, total: number) => (total ? `${v} (${Math.round((v / total) * 100)}%)` : String(v));

const SECOES = [['turma', 'Turma'], ['presenca', 'Presença'], ['saidas', 'Saídas']] as const;
const maior = (l: PontoGrafico[]) => Math.max(1, ...l.map((x) => x.valor));
const marcas = (x: { max: number; passo: number }) => Array.from({ length: Math.floor(x.max / x.passo) + 1 }, (_, k) => k * x.passo);
const barras = (l: Item[], total: number): PontoGrafico[] => l.map((x) => ({ ...x, texto: parte(x.valor, total) }));

function CartaoBarras({ titulo, frase, vazio, itens, total, coluna }: { titulo: string; frase: string; vazio?: string | null; itens: Item[]; total: number; coluna: string }) {
  const pontos = barras(itens, total);
  return <CartaoGrafico titulo={titulo} frase={frase} vazio={vazio} pontos={pontos} coluna={[coluna, 'Pessoas']}><BarrasDeitadas pontos={pontos} max={maior(pontos)} /></CartaoGrafico>;
}

function CartaoColunas({ titulo, frase, vazio, itens, coluna, dica }: { titulo: string; frase: string; vazio?: string | null; itens: Item[]; coluna: string; dica?: (x: Item) => string }) {
  const pontos: PontoGrafico[] = itens.map((x) => ({ ...x, texto: pessoas(x.valor), titulo: dica?.(x) }));
  const t = teto(maior(pontos));
  return <CartaoGrafico titulo={titulo} frase={frase} vazio={vazio} pontos={pontos} coluna={[coluna, 'Pessoas']}><Colunas pontos={pontos} max={t.max} marcas={marcas(t)} formato={String} nome={titulo} altura={160} rotularTodos /></CartaoGrafico>;
}
const anos = (x: Item) => `${x.rotulo} anos`;

/** Os números da turma, abertos dentro do Início em três seções. A seção fica no endereço: ao voltar de uma ficha, continua nela. */
export function Painel({ grupo }: { grupo: SlugGrupo }) {
  const { dados, versao, ano } = useApp();
  const [busca, setBusca] = useSearchParams();
  const [d, setD] = useState<DadosPainel | null>(null);
  const [erro, setErro] = useState(false);
  useEffect(() => {
    let vivo = true;
    dados.painel(grupo, ano).then((a) => { if (vivo) { setD(a); setErro(false); } }, () => { if (vivo) setErro(true); });
    return () => { vivo = false; };
  }, [dados, versao, grupo, ano]);

  if (erro) return <Aviso tipo="erro" titulo="Não consegui abrir o painel">Recarregue a página.</Aviso>;
  if (!d) return <p className="carregando">Carregando…</p>;
  const secao = SECOES.find(([s]) => s === busca.get('painel'))?.[0] ?? 'turma';
  return (
    <div className="tela painel" id="painel" style={{ ['--serie' as string]: `var(--grupo-${grupo})` }}>
      <div className="opcoes" role="group" aria-label="Seções do painel">
        {SECOES.map(([s, nome]) => (
          <button key={s} type="button" className={`opcoes__item${secao === s ? ' opcoes__item--marcado' : ''}`} aria-pressed={secao === s} onClick={() => setBusca({ painel: s }, { replace: true })}>{nome}</button>
        ))}
      </div>
      {secao === 'turma' ? <SecaoTurma d={d} /> : secao === 'presenca' ? <SecaoPresenca d={d} grupo={grupo} ano={ano} /> : <SecaoSaidas d={d} ano={ano} />}
    </div>
  );
}

/** Só quem está na turma hoje. */
function SecaoTurma({ d }: { d: DadosPainel }) {
  const { atual } = turma(d);
  const id = idades(d);
  return (
    <div className="duas-colunas">
      <CartaoBarras titulo="Meninas e meninos" frase="Da turma atual." itens={generos(d)} total={atual} coluna="Gênero" />
      <CartaoColunas titulo="Idade" frase={`Da turma atual, hoje.${id.semIdade ? ` ${pessoas(id.semIdade)} sem data de nascimento.` : ''}`} vazio={id.itens.length ? null : 'Ninguém com data de nascimento.'} itens={id.itens} coluna="Idade" dica={anos} />
      <CartaoBarras titulo="Onde estudam" frase="Escolas da turma atual." itens={escolas(d)} total={atual} coluna="Escola" />
      <CartaoBarras titulo="Onde moram" frase="Bairros da turma atual." itens={bairros(d)} total={atual} coluna="Bairro" />
    </div>
  );
}

function SecaoPresenca({ d, grupo, ano }: { d: DadosPainel; grupo: SlugGrupo; ano: number }) {
  const { atual } = turma(d);
  const pres = presencaPorEncontro(d);
  const rec = recente(pres);
  const ret = retiros(d);
  let mesAnterior = '';
  const pPres: PontoGrafico[] = pres.map((x) => {
    const m = x.data.slice(5, 7);
    const eixo = m !== mesAnterior ? MES[Number(m) - 1] : '';
    mesAnterior = m;
    return { chave: x.id, rotulo: dataEscrita(x.data, 'numerico'), eixo, valor: x.pct, texto: `${porcentagem(x.pct)} (${x.vieram} de ${x.total})`, titulo: `${dataEscrita(x.data, 'numerico')} · ${x.titulo}`, destaque: x.retiro };
  });
  const pRet = barras(ret.itens, atual);
  const faltam = ret.itens.filter((x) => x.chave === 'Nenhum' || x.chave.startsWith('Só '));
  return (
    <>
      <CartaoGrafico titulo="Presença por encontro" frase={`Parte da turma que veio, contando atrasos. Média dos encontros no ano: ${porcentagem(media(pres))}.${rec.antes == null ? '' : ` Nos 4 antes dos últimos 4: ${porcentagem(rec.antes)}.`}${pres.some((x) => x.retiro) ? ' A coluna listrada é retiro.' : ''}`}
        vazio={pres.length ? null : `Nenhuma chamada salva em ${ano}.`} pontos={pPres} coluna={['Encontro', 'Presença']}>
        <Colunas pontos={pPres} max={1} marcas={[0, 0.5, 1]} formato={porcentagem} nome="Presença por encontro" altura={200} />
      </CartaoGrafico>
      <CartaoGrafico titulo="Presença nos retiros" frase={`Da turma atual.${ret.futuros.length ? ` Ainda vai ter: ${ret.futuros.join(', ')}.` : ''}`} vazio={ret.itens.length ? null : 'Nenhum retiro aconteceu ainda.'} pontos={pRet} coluna={['Situação', 'Pessoas']}>
        <BarrasDeitadas pontos={pRet} max={atual} />
        {faltam.length > 0 && (
          <details className="grafico__tabela"><summary>Ver quem falta ({faltam.reduce((s, x) => s + x.valor, 0)})</summary>
            {faltam.map((x) => (
              <div key={x.chave}><p className="sobretitulo">{x.rotulo}</p><ul className="painel__nomes">{x.pessoas.map((p) => <li key={p.id}><Link to={`/g/${grupo}/pessoas/${p.id}`}>{p.nome}</Link></li>)}</ul></div>
            ))}
          </details>
        )}
      </CartaoGrafico>
    </>
  );
}

function SecaoSaidas({ d, ano }: { d: DadosPainel; ano: number }) {
  const t = turma(d);
  if (!t.sairam) return <p className="apoio">Ninguém saiu da turma em {ano}.</p>;
  const f = faltasDeQuemSaiu(d);
  const sm = saidasPorMes(d, ano);
  const id = idadesAoSair(d);
  return (
    <>
      <div className="grade-numeros grade-numeros--duas">
        <CartaoNumero rotulo="Média de faltas" valor={f.media == null ? '—' : f.media.toLocaleString('pt-BR', { maximumFractionDigits: 1 })} contexto="de cada um, até sair" />
        {f.pegaramRetiro > 0 && <CartaoNumero rotulo="Faltaram a um retiro" valor={porcentagem(f.faltaramRetiro / f.pegaramRetiro)} alerta={f.faltaramRetiro > 0}
          contexto={<><strong>{f.faltaramRetiro} de {f.pegaramRetiro}</strong> que saíram depois de um retiro</>} />}
      </div>
      <div className="duas-colunas">
        <CartaoBarras titulo="Por que saíram" frase="Motivo marcado na ficha." itens={motivos(d)} total={t.sairam} coluna="Motivo" />
        <CartaoColunas titulo="Saídas por mês" frase={`${t.sairam} de ${t.entraram} saíram (${Math.round((t.sairam / t.entraram) * 100)}%).${sm.semData ? ` ${sm.semData} sem data.` : ''}`} itens={sm.meses} coluna="Mês" />
        <CartaoColunas titulo="Idade de quem saiu" frase={`No dia da saída.${id.semIdade ? ` ${pessoas(id.semIdade)} sem alguma das datas.` : ''}`} vazio={id.itens.length ? null : 'Faltam as datas de nascimento ou de saída.'} itens={id.itens} coluna="Idade" dica={anos} />
      </div>
    </>
  );
}
