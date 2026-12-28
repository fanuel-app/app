import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAvisoTemporario } from '../../design-system/avisoTemporario';
import { Aviso, Botao, EstadoVazio } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { textoDoErro } from '../../core/erros';
import { dataEscrita, hojeIso } from '../../core/datas';
import type { Encontro, SlugGrupo } from '../../core/dados/tipos';

const titulo = (e: Encontro) => (e.tipo === 'retiro' ? `Retiro ${e.nome}` : e.conteudo || e.nome);

/** Encontros do ano: o de hoje em destaque, os que já passaram e os próximos. */
export function Encontros({ grupo }: { grupo: SlugGrupo }) {
  const { dados, versao, ano } = useApp();
  const [lista, setLista] = useState<Encontro[] | null>(null);
  const [novo, setNovo] = useState(false);
  const [verProximos, setVerProximos] = useState(false);
  const [apagado, setApagado] = useAvisoTemporario<Encontro>();
  const [erro, setErro] = useState<string | null>(null);
  const carregar = useCallback(() => dados.encontros(grupo, ano).then(setLista, () => setErro('Não consegui abrir os encontros. Recarregue a página.')), [dados, grupo, ano]);
  useEffect(() => { setLista(null); setApagado(null); void carregar(); }, [carregar, versao, setApagado]);

  const apagar = async (e: Encontro) => {
    setErro(null);
    try { await dados.apagarEncontro(e.id); setApagado(e); await carregar(); } catch (x) { setErro(textoDoErro(x, 'Não consegui apagar o encontro. Tente de novo.')); }
  };

  const hoje = hojeIso();
  const deHoje = (lista ?? []).filter((e) => e.data === hoje);
  const passados = (lista ?? []).filter((e) => e.data < hoje);
  const proximos = (lista ?? []).filter((e) => e.data > hoje).reverse();

  return (
    <div className="tela">
      <div>
        <h1 className="titulo-1" style={{ margin: 0 }}>Chamada</h1>
        <p className="apoio">Escolha o encontro de {ano}. Dá para corrigir a chamada de um encontro que já passou.</p>
      </div>
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      {apagado && (
        <div className="aviso-flutuante">
          <Aviso tipo="sucesso" titulo={`Encontro de ${dataEscrita(apagado.data, 'curto')} apagado`}
            acao={<Botao variante="secundario" onClick={async () => { await dados.restaurarEncontro(apagado.id); setApagado(null); await carregar(); }}>Desfazer</Botao>} aoFechar={() => setApagado(null)} />
        </div>
      )}
      {!lista ? !erro && <p className="carregando">Carregando…</p> : (
        <>
          {deHoje.map((e) => (
            <section key={e.id} className="cartao">
              <p className="sobretitulo">Hoje · {dataEscrita(e.data, 'longo')}</p>
              <h2 className="titulo-2" style={{ margin: 0 }}>{titulo(e)}</h2>
              <p className="apoio">{situacao(e)}</p>
              <Link to={e.id} className="fnl-btn fnl-btn--principal fnl-btn--largo"><Icone nome="check" />{!e.marcados ? 'Fazer chamada' : e.semMarcar ? 'Continuar chamada' : 'Ver chamada'}</Link>
            </section>
          ))}
          {novo ? <NovoEncontroForm grupo={grupo} aoFechar={() => setNovo(false)} aoCriar={async () => { setNovo(false); await carregar(); }} />
            : <Botao variante={deHoje.length ? 'secundario' : 'principal'} icone="mais" className="importar__baixar" onClick={() => setNovo(true)}>Novo encontro</Botao>}
          {lista.length === 0 && !novo && <EstadoVazio icone="calendario" titulo={`Nenhum encontro em ${ano}`}>Crie o encontro para fazer a chamada.</EstadoVazio>}
          {passados.length > 0 && (
            <>
              <h2 className="titulo-3" style={{ margin: 0 }}>Já passaram</h2>
              <ul className="lista-servos lista-pessoas">
                {passados.map((e) => <Linha key={e.id} e={e} aoApagar={apagar} />)}
              </ul>
            </>
          )}
          {proximos.length > 0 && (
            <>
              <button type="button" className="abrir" aria-expanded={verProximos} onClick={() => setVerProximos(!verProximos)}>
                <Icone nome="seta" className={`lista-servos__seta${verProximos ? ' lista-servos__seta--aberta' : ''}`} />Próximos encontros ({proximos.length})
              </button>
              {verProximos && <ul className="lista-servos">{proximos.map((e) => <Linha key={e.id} e={e} aoApagar={apagar} futuro />)}</ul>}
            </>
          )}
        </>
      )}
    </div>
  );
}

function situacao(e: Encontro): string {
  if (!e.marcados) return 'Sem chamada';
  if (!e.semMarcar) return `${e.presentes} presentes`;
  return e.presentes ? `${e.presentes} presentes · falta salvar ${e.semMarcar}` : 'Chamada começada, falta salvar';
}

function Linha({ e, futuro, aoApagar }: { e: Encontro; futuro?: boolean; aoApagar: (e: Encontro) => void }) {
  const conteudo = (
    <span className="lista-servos__pessoa">
      <span className="fnl-chamada__nome">{dataEscrita(e.data, 'curto')} · {titulo(e)}</span>
      <span className="fnl-chamada__apoio">{futuro ? 'A chamada abre no dia' : situacao(e)}</span>
    </span>
  );
  return (
    <li className="encontros__item">
      {futuro ? <span className="lista-servos__linha encontros__futuro">{conteudo}</span>
        : <Link to={e.id} className="lista-servos__linha">{conteudo}<Icone nome="seta" className="lista-servos__seta" /></Link>}
      {e.tipo === 'encontro' && e.marcados === 0 && (
        <button type="button" className="encontros__apagar" aria-label={`Apagar o encontro de ${dataEscrita(e.data, 'curto')}`} onClick={() => aoApagar(e)}><Icone nome="lixeira" /></button>
      )}
    </li>
  );
}

function NovoEncontroForm({ grupo, aoCriar, aoFechar }: { grupo: SlugGrupo; aoCriar: () => void; aoFechar: () => void }) {
  const { dados, ano, atualizarEstado } = useApp();
  const hoje = hojeIso();
  const [data, setData] = useState(hoje.startsWith(String(ano)) ? hoje : `${ano}-01-01`);
  const [formato, setFormato] = useState<'pregacao' | 'salinhas'>('pregacao');
  const [conteudo, setConteudo] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const criar = async (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!data.startsWith(`${ano}-`)) { setErro(`Escolha um dia de ${ano}.`); return; }
    const d = dataEscrita(data, 'semana').replace('-feira', '');
    const tema = conteudo.trim();
    try {
      await dados.criarEncontro({ grupo, ano, data, formato, nome: `Encontro de ${d}`, conteudo: formato === 'salinhas' ? (tema ? `Salinha: ${tema}` : 'Salinha') : tema ? `Pregação: ${tema}` : null });
      await atualizarEstado();
      aoCriar();
    } catch (e) { setErro(textoDoErro(e, 'Não consegui criar o encontro. Tente de novo.')); }
  };
  return (
    <form className="cartao" onSubmit={criar}>
      <h2 className="titulo-3" style={{ margin: 0 }}>Novo encontro</h2>
      <label className={`fnl-campo${erro ? ' fnl-campo--erro' : ''}`} htmlFor="enc-data">
        <span className="fnl-campo__rotulo">Dia</span>
        <input id="enc-data" type="date" className="fnl-campo__entrada" required min={`${ano}-01-01`} max={`${ano}-12-31`} value={data} onChange={(e) => { setData(e.target.value); setErro(null); }} />
        {erro && <span className="fnl-campo__ajuda" role="alert">{erro}</span>}
      </label>
      <label className="fnl-campo" htmlFor="enc-formato">
        <span className="fnl-campo__rotulo">Como vai ser</span>
        <select id="enc-formato" className="fnl-campo__entrada" value={formato} onChange={(e) => setFormato(e.target.value as 'pregacao')}>
          <option value="pregacao">Pregação</option><option value="salinhas">Salinhas</option>
        </select>
      </label>
      <label className="fnl-campo" htmlFor="enc-tema">
        <span className="fnl-campo__rotulo">Tema ou quem prega (opcional)</span>
        <input id="enc-tema" className="fnl-campo__entrada" value={conteudo} onChange={(e) => setConteudo(e.target.value)} autoComplete="off" />
      </label>
      <div className="formulario__acoes"><Botao type="submit">Criar encontro</Botao><Botao variante="discreto" onClick={aoFechar}>Cancelar</Botao></div>
    </form>
  );
}
