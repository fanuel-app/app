import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAvisoTemporario } from '../../design-system/avisoTemporario';
import { Aviso, Botao, EstadoVazio, Filtros } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { buscaCombina } from '../../core/importacao/texto';
import { NOME_PARTICIPANTE, doGrupo, type PainelFaltas, type ServoSecretaria, type SlugGrupo } from '../../core/dados/tipos';
import { LinhaFaltas } from './LinhaFaltas';
import { acompanhamento, faixaDe, faixasDe, precisaContato } from './regras';

const POR_PAGINA = 50;

/** Faixas de faltas da turma e o acompanhamento de cada pessoa. */
export function Faltas({ grupo }: { grupo: SlugGrupo }) {
  const { dados, versao, ano } = useApp();
  const [painel, setPainel] = useState<PainelFaltas | null>(null);
  const [erro, setErro] = useState(false);
  const [faixa, setFaixa] = useState<string | null>(null);
  const [divisao, setDivisao] = useState('todas');
  const [quem, setQuem] = useState<'contatar' | 'todos'>('contatar');
  const [busca, setBusca] = useState('');
  const [aberta, setAberta] = useState<string | null>(null);
  const [mostrar, setMostrar] = useState(POR_PAGINA);
  const [feito, setFeito] = useAvisoTemporario<{ texto: string; desfazer: () => Promise<void> }>();
  const [servos, setServos] = useState<ServoSecretaria[]>([]);
  const [servo, setServo] = useState('todos');
  const carregar = useCallback(() => Promise.all([dados.faltas(grupo, ano), dados.secretaria(grupo, ano)]).then(([p, sv]) => { setPainel(p); setServos(sv); setErro(false); }, () => setErro(true)), [dados, grupo, ano]);
  useEffect(() => { void carregar(); }, [carregar, versao]);
  useEffect(() => { setMostrar(POR_PAGINA); }, [faixa, divisao, servo, quem, busca]);

  const faixas = useMemo(() => (painel ? faixasDe(painel.faixas, painel.seguidas) : []), [painel]);
  const linhas = useMemo(() => (painel?.pessoas ?? []).map((p) => ({ p, faixa: faixaDe(p, faixas), a: acompanhamento(p) })).filter((x) => x.faixa), [painel, faixas]);
  const divisoes = useMemo(() => [...new Set(linhas.map((x) => x.p.divisao))].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true })), [linhas]);
  const naDivisao = linhas.filter((x) => (divisao === 'todas' || x.p.divisao === divisao) && (servo === 'todos' || (servo === 'nenhum' ? !x.p.servoId : x.p.servoId === servo)));
  const visiveis = naDivisao.filter((x) => (!faixa || x.faixa!.chave === faixa) && (quem === 'todos' || precisaContato(x.a) || x.p.id === aberta) && buscaCombina(busca, x.p.nomeBusca));

  if (erro) return <Aviso tipo="erro" titulo="Não consegui abrir as faltas">Recarregue a página.</Aviso>;
  if (!painel) return <p className="carregando">Carregando…</p>;
  const nomePor = { casa: 'Casa', salinha: 'Salinha', celula: 'Célula', turma: 'Turma' }[painel.por];

  return (
    <div className="tela">
      <div>
        <h1 className="titulo-1" style={{ margin: 0 }}>Faltas</h1>
        <p className="apoio">Quem {doGrupo(grupo)} {ano} chegou a uma faixa de faltas. Cada pessoa aparece só na mais grave.</p>
        <Link to={`/g/${grupo}/crismandos/distribuir`} className="voltar"><Icone nome="trocar" />Distribuir {NOME_PARTICIPANTE[grupo].varios.toLowerCase()} entre a secretaria</Link>
      </div>
      {feito && (
        <div className="aviso-flutuante">
          <Aviso tipo="sucesso" titulo={feito.texto} acao={<Botao variante="secundario" onClick={async () => { await feito.desfazer(); setFeito(null); await carregar(); }}>Desfazer</Botao>} aoFechar={() => setFeito(null)} />
        </div>
      )}
      <div className="faixas" role="group" aria-label="Faixas de faltas">
        {faixas.map((f) => {
          const daqui = naDivisao.filter((x) => x.faixa!.chave === f.chave);
          const falta = daqui.filter((x) => precisaContato(x.a)).length;
          return (
            <button key={f.chave} type="button" className={`faixas__item faixas__item--${f.nivel}${faixa === f.chave ? ' faixas__item--ativa' : ''}`} aria-pressed={faixa === f.chave} onClick={() => setFaixa(faixa === f.chave ? null : f.chave)}>
              <span className="faixas__nome">{f.nome}</span><span className="faixas__valor">{daqui.length}</span>
              <span className="faixas__apoio">{daqui.length === 0 ? 'ninguém' : falta ? `${falta} a contatar` : 'todos contatados'}</span>
            </button>
          );
        })}
      </div>
      <Filtros resumo={[quem === 'contatar' ? 'Quem falta contatar' : 'Todos', divisao !== 'todas' && divisao, servo !== 'todos' && (servo === 'nenhum' ? 'sem acompanhante' : servos.find((x) => x.id === servo)?.nome), busca.trim() && `busca “${busca.trim()}”`]}
        aoLimpar={busca || divisao !== 'todas' || servo !== 'todos' || quem !== 'contatar' ? () => { setBusca(''); setDivisao('todas'); setServo('todos'); setQuem('contatar'); } : undefined}>
        <label className="fnl-campo filtros__busca" htmlFor="busca-faltas"><span className="fnl-campo__rotulo">Buscar pelo nome</span>
          <input id="busca-faltas" type="search" className="fnl-campo__entrada" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder="Ex.: Ana Souza" autoComplete="off" /></label>
        <label className="fnl-campo" htmlFor="quem-faltas"><span className="fnl-campo__rotulo">Mostrar</span>
          <select id="quem-faltas" className="fnl-campo__entrada" value={quem} onChange={(e) => setQuem(e.target.value as 'todos')}>
            <option value="contatar">Quem falta contatar</option><option value="todos">Todos</option>
          </select></label>
        {divisoes.length > 1 && (
          <label className="fnl-campo" htmlFor="div-faltas"><span className="fnl-campo__rotulo">{nomePor}</span>
            <select id="div-faltas" className="fnl-campo__entrada" value={divisao} onChange={(e) => setDivisao(e.target.value)}>
              <option value="todas">Todas</option>{divisoes.map((d) => <option key={d} value={d}>{d}</option>)}
            </select></label>
        )}
        {servos.length > 0 && (
          <label className="fnl-campo" htmlFor="servo-faltas"><span className="fnl-campo__rotulo">Quem acompanha</span>
            <select id="servo-faltas" className="fnl-campo__entrada" value={servo} onChange={(e) => setServo(e.target.value)}>
              <option value="todos">Todos</option><option value="nenhum">Ninguém</option>{servos.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
            </select></label>
        )}
</Filtros>

      <p className="apoio" role="status"><strong>{visiveis.length}</strong> {visiveis.length === 1 ? 'pessoa' : 'pessoas'}{faixa ? ` em “${faixas.find((f) => f.chave === faixa)?.nome}”` : ''}</p>
      {visiveis.length === 0 ? (
        linhas.length === 0
          ? <EstadoVazio icone="check" titulo="Ninguém nas faixas de faltas">Quando alguém chegar a uma faixa, aparece aqui.</EstadoVazio>
          : <EstadoVazio icone="check" titulo="Ninguém com esses filtros" acao={<Botao variante="secundario" onClick={() => { setFaixa(null); setDivisao('todas'); setServo('todos'); setQuem('todos'); setBusca(''); }}>Ver todos</Botao>}>Quem já foi contatado aparece em “Todos”.</EstadoVazio>
      ) : (
        <ul className="lista-servos lista-pessoas">
          {visiveis.slice(0, mostrar).map((x) => (
            <LinhaFaltas key={x.p.id} {...x} grupo={grupo} painel={painel} servos={servos} aberta={aberta === x.p.id} aoAbrir={() => setAberta(aberta === x.p.id ? null : x.p.id)}
              aoFazer={async (f) => { setFeito(f); setAberta(null); await carregar(); }} />
          ))}
        </ul>
      )}
      {visiveis.length > mostrar && <Botao variante="secundario" onClick={() => setMostrar((m) => m + POR_PAGINA)}>Mostrar mais ({visiveis.length - mostrar})</Botao>}
    </div>
  );
}
