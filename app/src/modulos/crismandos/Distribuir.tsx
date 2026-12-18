import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAvisoTemporario } from '../../design-system/avisoTemporario';
import { Aviso, Botao, EstadoVazio } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { NOME_PARTICIPANTE, type Atribuicao, type FaltasPessoa, type PainelFaltas, type ServoSecretaria, type SlugGrupo } from '../../core/dados/tipos';
import { dividir, servosDaLista } from './regras';

/** Divide a turma entre os servos da secretaria, uma casa de cada vez. */
export function Distribuir({ grupo }: { grupo: SlugGrupo }) {
  const { dados, versao, ano } = useApp();
  const [painel, setPainel] = useState<PainelFaltas | null>(null);
  const [servos, setServos] = useState<ServoSecretaria[]>([]);
  const [feito, setFeito] = useAvisoTemporario<{ texto: string; antes: Atribuicao[] }>();
  const [erro, setErro] = useState<string | null>(null);
  const carregar = useCallback(() => Promise.all([dados.faltas(grupo, ano), dados.secretaria(grupo, ano)]).then(([p, s]) => { setPainel(p); setServos(s); }, () => setErro('Não consegui abrir esta tela. Recarregue a página.')), [dados, grupo, ano]);
  useEffect(() => { void carregar(); }, [carregar, versao]);
  const nome = NOME_PARTICIPANTE[grupo].varios.toLowerCase();
  const voltar = <Link to=".." relative="path" className="voltar"><Icone nome="voltar" />Meus {nome}</Link>;
  if (erro && !painel) return <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>;
  if (!painel) return <p className="carregando">Carregando…</p>;
  if (!servos.length || !painel.pessoas.length) return <div className="tela">{voltar}<EstadoVazio icone="cracha" titulo="Ainda não dá para distribuir">É preciso ter a turma e a secretaria de {ano} cadastradas.</EstadoVazio></div>;

  const aplicar = async (itens: Atribuicao[], texto: string) => {
    setErro(null);
    const antes = itens.map((x) => ({ pessoaId: x.pessoaId, servoId: painel.pessoas.find((p) => p.id === x.pessoaId)!.servoId }));
    try { await dados.atribuir(grupo, ano, itens); setFeito({ texto, antes }); await carregar(); } catch { setErro('Não consegui salvar. Nada mudou; tente de novo.'); }
  };
  const listas = [...new Set(painel.pessoas.map((p) => p.divisao))].sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true }));
  const sem = painel.pessoas.filter((p) => !p.servoId).length;
  const nomePor = { casa: 'Casa ', salinha: 'Salinha ', celula: '', turma: '' }[painel.por];

  return (
    <div className="tela">
      {voltar}
      <div>
        <h1 className="titulo-1" style={{ margin: 0 }}>Distribuir {nome}</h1>
        <p className="apoio">{sem ? `${sem} de ${painel.pessoas.length} ainda sem ninguém acompanhando.` : `Todos os ${painel.pessoas.length} têm alguém acompanhando.`} Escolha os servos de cada lista e o app divide por igual.</p>
      </div>
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      {feito && <div className="aviso-flutuante"><Aviso tipo="sucesso" titulo={feito.texto} acao={<Botao variante="secundario" onClick={async () => { await dados.atribuir(grupo, ano, feito.antes); setFeito(null); await carregar(); }}>Desfazer</Botao>} aoFechar={() => setFeito(null)} /></div>}
      {listas.map((l) => (
        <Lista key={l} nome={`${l.startsWith('Sem ') ? '' : nomePor}${l}`} pessoas={painel.pessoas.filter((p) => p.divisao === l)} todos={painel.pessoas} servos={servos} aoAplicar={aplicar} />
      ))}
      <section className="cartao">
        <h2 className="titulo-3" style={{ margin: 0 }}>Quantos cada um acompanha</h2>
        <ul className="carga">{servos.map((s) => <li key={s.id}><span>{s.nome}</span><strong>{painel.pessoas.filter((p) => p.servoId === s.id).length}</strong></li>)}</ul>
      </section>
    </div>
  );
}

function Lista({ nome, pessoas, todos, servos, aoAplicar }: { nome: string; pessoas: FaltasPessoa[]; todos: FaltasPessoa[]; servos: ServoSecretaria[]; aoAplicar: (i: Atribuicao[], texto: string) => Promise<void> }) {
  const [escolhidos, setEscolhidos] = useState<string[]>(() => servosDaLista(pessoas));
  const cor = pessoas.find((p) => p.cor)?.cor;
  const sem = pessoas.filter((p) => !p.servoId).length;
  const fazer = (refazer: boolean) => {
    const itens = dividir(pessoas, todos, escolhidos, refazer);
    void aoAplicar(itens, `${nome}: ${itens.length} ${itens.length === 1 ? 'pessoa distribuída' : 'pessoas distribuídas'}`);
  };
  const mudaria = escolhidos.length > 0 && dividir(pessoas, todos, escolhidos, true).length > 0;
  return (
    <section className="cartao">
      <h2 className="titulo-3 distribuir__titulo">{cor && <span className="fnl-casa__cor" style={{ background: `var(--${cor})` }} aria-hidden="true" />}{nome}</h2>
      <p className="apoio">{pessoas.length} {pessoas.length === 1 ? 'pessoa' : 'pessoas'} · {sem ? `${sem} sem ninguém` : 'todas com alguém'}</p>
      <div className="opcoes" role="group" aria-label={`Servos de ${nome}`}>
        {servos.map((s) => {
          const on = escolhidos.includes(s.id);
          const n = pessoas.filter((p) => p.servoId === s.id).length;
          return <button key={s.id} type="button" className={`opcoes__item${on ? ' opcoes__item--marcado' : ''}`} aria-pressed={on} onClick={() => setEscolhidos(on ? escolhidos.filter((x) => x !== s.id) : [...escolhidos, s.id])}>{on && <Icone nome="check" />}{s.nome}{n ? ` (${n})` : ''}</button>;
        })}
      </div>
      <div className="linha-botoes">
        {sem > 0 && <Botao disabled={!escolhidos.length} onClick={() => fazer(false)}>Dividir {sem === pessoas.length ? 'por igual' : `os ${sem} sem ninguém`}</Botao>}
        {sem < pessoas.length && <Botao variante="discreto" disabled={!mudaria} onClick={() => fazer(true)}>Refazer a divisão toda</Botao>}
        {sem < pessoas.length && <Botao variante="discreto" onClick={() => { const itens = pessoas.filter((p) => p.servoId).map((p) => ({ pessoaId: p.id, servoId: null })); setEscolhidos([]); void aoAplicar(itens, `${nome}: ninguém acompanhando`); }}>Tirar todos</Botao>}
      </div>
    </section>
  );
}
