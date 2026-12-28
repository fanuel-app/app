import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Aviso, CartaoNumero, EstadoVazio } from '../../design-system/componentes';
import { dataEscrita, porcentagem } from '../../core/datas';
import { BarrasDeitadas, CartaoGrafico, Colunas, type PontoGrafico } from '../../design-system/graficos';
import { useApp } from '../../core/contexto';
import { doGrupo, type DadosPainel, type SlugGrupo } from '../../core/dados/tipos';
import { acompanhamento, faixaDe, faixasDe, precisaContato } from '../faltas/regras';
import type { PainelFaltas } from '../../core/dados/tipos';
import { plural } from '../../core/plural';
import { bairros, filtrar, idades, media, motivos, presencaPorDivisao, presencaPorEncontro, recente, retiros, saidasPorMes, turma, type Item } from './regras';

const MES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
const pessoas = (n: number) => plural(n, 'pessoa', 'pessoas');
/** Um teto "redondo" para o eixo. */
const teto = (m: number) => { const passo = m <= 10 ? 2 : m <= 50 ? 10 : m <= 100 ? 20 : m <= 250 ? 50 : 100; return { max: Math.max(passo, Math.ceil((m * 1.1) / passo) * passo), passo }; };
const parte = (v: number, total: number) => (total ? `${v} (${Math.round((v / total) * 100)}%)` : String(v));

/** Painel da turma: presença, quem entrou e saiu, idade, bairro e retiros. Só números; nomes só em "quem falta". */
export function Painel({ grupo }: { grupo: SlugGrupo }) {
  const { dados, versao, ano } = useApp();
  const [d, setD] = useState<DadosPainel | null>(null);
  const [faltas, setFaltas] = useState<PainelFaltas | null>(null);
  const [erro, setErro] = useState(false);
  const [divisao, setDivisao] = useState('');
  useEffect(() => {
    let vivo = true;
    Promise.all([dados.painel(grupo, ano), dados.faltas(grupo, ano)]).then(([a, b]) => { if (vivo) { setD(a); setFaltas(b); setErro(false); } }, () => { if (vivo) setErro(true); });
    return () => { vivo = false; };
  }, [dados, versao, grupo, ano]);
  const listas = useMemo(() => [...new Set((d?.pessoas ?? []).map((p) => p.divisao))].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true })), [d]);
  const f = useMemo(() => (d ? filtrar(d, listas.includes(divisao) ? divisao : null) : null), [d, divisao, listas]);

  if (erro) return <Aviso tipo="erro" titulo="Não consegui abrir o painel">Recarregue a página.</Aviso>;
  if (!d || !f || !faltas) return <p className="carregando">Carregando…</p>;
  const cab = (
    <div><h1 className="titulo-1" style={{ margin: 0 }}>Painel {doGrupo(grupo)}</h1><p className="apoio">Os números de {ano}.</p></div>
  );
  if (d.pessoas.length === 0) return <div className="tela">{cab}<EstadoVazio icone="painel" titulo={`Ninguém na turma de ${ano}`} acao={<Link to={`/g/${grupo}/pessoas`} className="fnl-btn fnl-btn--secundario">Ir para Pessoas</Link>}>Quando a turma for cadastrada, os números aparecem aqui.</EstadoVazio></div>;

  const t = turma(f);
  const pres = presencaPorEncontro(f);
  const rec = recente(pres);
  const faixas = faixasDe(faltas.faixas, faltas.seguidas);
  const naFaixa = faltas.pessoas.filter((p) => !divisao || p.divisao === divisao).map((p) => ({ p, faixa: faixaDe(p, faixas) })).filter((x) => x.faixa);
  const aContatar = naFaixa.filter((x) => precisaContato(acompanhamento(x.p))).length;
  const ret = retiros(f);
  const id = idades(f);
  const sm = saidasPorMes(f, ano);
  const nomePor = { casa: 'Casa', salinha: 'Salinha', celula: 'Célula', turma: 'Turma' }[d.por];

  let mesAnterior = '';
  const pPres: PontoGrafico[] = pres.map((x) => {
    const m = x.data.slice(5, 7);
    const eixo = m !== mesAnterior ? MES[Number(m) - 1] : '';
    mesAnterior = m;
    return { chave: x.id, rotulo: dataEscrita(x.data, 'numerico'), eixo, valor: x.pct, texto: `${porcentagem(x.pct)} (${x.vieram} de ${x.total})`, titulo: `${dataEscrita(x.data, 'numerico')} · ${x.titulo}`, destaque: x.retiro };
  });
  const barras = (l: Item[], total: number): PontoGrafico[] => l.map((x) => ({ ...x, texto: parte(x.valor, total) }));
  const pCasa: PontoGrafico[] = presencaPorDivisao(d).map((x) => ({ ...x, texto: x.detalhe ?? porcentagem(x.valor) }));
  const pMeses: PontoGrafico[] = sm.meses.map((x) => ({ ...x, texto: pessoas(x.valor) }));
  const pIdade: PontoGrafico[] = id.itens.map((x) => ({ ...x, texto: pessoas(x.valor), titulo: `${x.rotulo} anos` }));
  const pMotivo = barras(motivos(f), t.sairam);
  const pBairro = barras(bairros(f), t.atual);
  const pRet = barras(ret.itens, t.atual);
  const maior = (l: PontoGrafico[]) => Math.max(1, ...l.map((x) => x.valor));
  const tm = teto(maior(pMeses));
  const ti = teto(maior(pIdade));
  const faltam = ret.itens.filter((x) => x.chave === 'Nenhum' || x.chave.startsWith('Só '));
  const marcas = (x: { max: number; passo: number }) => Array.from({ length: Math.floor(x.max / x.passo) + 1 }, (_, k) => k * x.passo);

  return (
    <div className="tela painel" style={{ ['--serie' as string]: `var(--grupo-${grupo})` }}>
      {cab}
      {listas.length > 1 && (
        <label className="fnl-campo" htmlFor="painel-divisao"><span className="fnl-campo__rotulo">{nomePor}</span>
          <select id="painel-divisao" className="fnl-campo__entrada" value={listas.includes(divisao) ? divisao : ''} onChange={(e) => setDivisao(e.target.value)}>
            <option value="">A turma toda</option>{listas.map((l) => <option key={l} value={l}>{l}</option>)}
          </select></label>
      )}
      <section className="grade-numeros" aria-label="Resumo">
        <CartaoNumero rotulo={t.crismaram && t.crismaram === t.atual ? 'Crismaram' : 'Turma atual'} valor={String(t.atual)} contexto={`entraram ${t.entraram} · saíram ${t.sairam}`} />
        <CartaoNumero rotulo="Presença recente" valor={porcentagem(rec.agora)} contexto={rec.agora == null ? 'sem chamada' : rec.antes == null ? 'últimos 4 encontros' : `4 anteriores: ${porcentagem(rec.antes)}`} />
        <CartaoNumero rotulo="Nas faixas de faltas" valor={String(naFaixa.length)} contexto={naFaixa.length ? <Link to={`/g/${grupo}/faltas`}>{aContatar} a contatar</Link> : 'ninguém'} alerta={aContatar > 0} />
        <CartaoNumero rotulo="Sem nenhum retiro" valor={ret.nomes.length ? String(ret.itens.find((x) => x.chave === 'Nenhum')?.valor ?? 0) : '—'} contexto={ret.nomes.length ? ret.nomes.join(' e ') : 'nenhum aconteceu ainda'} />
      </section>

      <CartaoGrafico titulo="Presença por encontro" frase={`Parte da turma que veio, contando atrasos. Média dos encontros no ano: ${porcentagem(media(pres))}.${pres.some((x) => x.retiro) ? ' A coluna listrada é retiro.' : ''}`}
        vazio={pres.length ? null : `Nenhuma chamada salva em ${ano}.`} pontos={pPres} coluna={['Encontro', 'Presença']}>
        <Colunas pontos={pPres} max={1} marcas={[0, 0.5, 1]} formato={porcentagem} nome="Presença por encontro" altura={200} />
      </CartaoGrafico>

      <div className="duas-colunas">
        {listas.length > 1 && (
          <CartaoGrafico titulo={`Presença por ${nomePor.toLowerCase()}`} frase="Média dos últimos 4 encontros, na turma toda." vazio={pres.length ? null : 'Nenhuma chamada salva.'} pontos={pCasa} coluna={[nomePor, 'Presença']}>
            <BarrasDeitadas pontos={pCasa} max={1} />
          </CartaoGrafico>
        )}
        <CartaoGrafico titulo="Quem fez os retiros" frase={`Da turma atual.${ret.futuros.length ? ` Ainda vai ter: ${ret.futuros.join(', ')}.` : ''}`} vazio={ret.itens.length ? null : 'Nenhum retiro aconteceu ainda.'} pontos={pRet} coluna={['Situação', 'Pessoas']}>
          <BarrasDeitadas pontos={pRet} max={t.atual} />
          {faltam.length > 0 && (
            <details className="grafico__tabela"><summary>Ver quem falta ({faltam.reduce((s, x) => s + x.valor, 0)})</summary>
              {faltam.map((x) => (
                <div key={x.chave}><p className="sobretitulo">{x.rotulo}</p><ul className="painel__nomes">{x.pessoas.map((p) => <li key={p.id}><Link to={`/g/${grupo}/pessoas/${p.id}`}>{p.nome}</Link></li>)}</ul></div>
              ))}
            </details>
          )}
        </CartaoGrafico>
        <CartaoGrafico titulo="Saídas por mês" frase={`${t.sairam} de ${t.entraram} saíram${t.entraram ? ` (${Math.round((t.sairam / t.entraram) * 100)}%)` : ''}.${sm.semData ? ` ${sm.semData} sem data.` : ''}`} vazio={t.sairam ? null : 'Ninguém saiu.'} pontos={pMeses} coluna={['Mês', 'Saíram']}>
          <Colunas pontos={pMeses} max={tm.max} marcas={marcas(tm)} formato={String} nome="Saídas por mês" altura={160} rotularTodos />
        </CartaoGrafico>
        <CartaoGrafico titulo="Por que saíram" frase="Motivo marcado na ficha." vazio={t.sairam ? null : 'Ninguém saiu.'} pontos={pMotivo} coluna={['Motivo', 'Pessoas']}>
          <BarrasDeitadas pontos={pMotivo} max={maior(pMotivo)} />
        </CartaoGrafico>
        <CartaoGrafico titulo="Idade" frase={`Da turma atual, hoje.${id.semIdade ? ` ${pessoas(id.semIdade)} sem data de nascimento.` : ''}`} vazio={id.itens.length ? null : 'Ninguém com data de nascimento.'} pontos={pIdade} coluna={['Idade', 'Pessoas']}>
          <Colunas pontos={pIdade} max={ti.max} marcas={marcas(ti)} formato={String} nome="Idade" altura={160} rotularTodos />
        </CartaoGrafico>
        <CartaoGrafico titulo="Onde moram" frase="Bairros da turma atual." pontos={pBairro} coluna={['Bairro', 'Pessoas']}>
          <BarrasDeitadas pontos={pBairro} max={maior(pBairro)} />
        </CartaoGrafico>
      </div>
    </div>
  );
}
