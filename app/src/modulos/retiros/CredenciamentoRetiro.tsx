import { useEffect, useState } from 'react';
import type { Feito } from '../../design-system/avisoTemporario';
import { Aviso, AvisoDesfazer, Botao, CampoBusca, Carregando, EstadoVazio, MaisOpcoes, Seletor } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import type { Transporte } from '../../core/dados/tipos-transporte';
import type { ConfigCredenciamento, Credenciamento, MarcaCredenciamento, PessoaNoCredenciamento, RetiroComInscritos } from '../../core/dados/tipos';
import { textoDoErro } from '../../core/erros';
import { ID_DO_CLIENTE } from '../../core/google/cliente';
import { criarPlanilhaGoogle, prepararGoogle } from '../../core/google/criarPlanilha';
import { buscaCombina } from '../../core/importacao/texto';
import { podeVerContatos } from '../../core/permissoes/perfis';
import { plural } from '../../core/plural';
import { useBusca } from '../../core/useBusca';
import { formatarTelefone } from '../pessoas/formato';
import { BotoesWhatsapp } from './BotoesWhatsapp';
import { avisosDe, configInicial, mesasDe, nomeDaFamilia, situacao, temPendencia, textoDireto, type Situacao } from './credenciamento';
import { diaDaSemana, diasDoRetiro, maiuscula } from './escalas';
import { contatosWhatsapp, mensagemNaoChegou } from './regras';
import { contaDosOnibus } from './transporte';

/** O que mudou no credenciamento, para o aviso com "Desfazer". */
export interface MudancaNoCredenciamento { texto: string; desfazer: () => Promise<unknown> }

const POR_PAGINA = 100;
const TODAS = '';
const SITUACOES: [Situacao, string][] = [['falta', 'Faltam'], ['chegou', 'Chegaram'], ['direto', 'Vão direto'], ['cancelou', 'Cancelaram']];
const NINGUEM: Record<Situacao, string> = { falta: 'Não falta ninguém', chegou: 'Ninguém chegou ainda', direto: 'Ninguém vai direto', cancelou: 'Ninguém cancelou' };

/** O dia do credenciamento: quem falta, quem chegou, quem vai direto para a casa de retiro e quem cancelou. */
export function CredenciamentoRetiro({ retiro, editar, feito, setFeito, aoMudarMesas, aoVerOnibus }: {
  retiro: RetiroComInscritos; editar: boolean; feito: Feito<MudancaNoCredenciamento> | null; setFeito: (f: Feito<MudancaNoCredenciamento> | null) => void; aoMudarMesas: () => void; aoVerOnibus: () => void;
}) {
  const { dados, versao, perfil, atualizarEstado } = useApp();
  const [c, setC] = useState<Credenciamento | undefined>();
  const [t, setT] = useState<Transporte | undefined>();
  const [vista, setVista] = useState<Situacao | null>(null);
  // Quem foi marcado agora fica na lista, mesmo que não combine mais com o que está escolhido, até trocar a lista.
  const [mexidos, setMexidos] = useState<ReadonlySet<string>>(new Set());
  const [mesa, setMesa] = useState(TODAS);
  const [busca, setBusca] = useState('');
  const [soPendencia, setSoPendencia] = useState(false);
  const [aberta, setAberta] = useState<string | null>(null);
  const [mostrar, setMostrar] = useState(POR_PAGINA);
  const [planilha, setPlanilha] = useState<string | null>(null);
  const [criando, setCriando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const { falhou, buscar } = useBusca();
  useEffect(() => buscar(Promise.all([dados.credenciamento(retiro.id), dados.transporte(retiro.id)]), ([x, y]) => { setC(x); setT(y); }), [buscar, dados, versao, retiro.id]);
  // Se não carregar agora, o botão tenta de novo e diz o que aconteceu.
  useEffect(() => { if (editar && ID_DO_CLIENTE) prepararGoogle().catch(() => {}); }, [editar]);
  if (falhou || !c || !t) return <Carregando falhou={falhou} oQue="o credenciamento" />;
  if (c.pessoas.length === 0) return <EstadoVazio icone="cracha" titulo="Ninguém inscrito ainda">O credenciamento aparece quando chegarem as inscrições.</EstadoVazio>;

  const config = c.config ?? configInicial(retiro.grupo, c.pessoas);
  const mesas = mesasDe(config, c.pessoas);
  const escolhida = mesas.find((m) => m.nome === mesa);
  const mesaDe = new Map(mesasDe(config, c.pessoas, true).flatMap((m) => m.pessoas.map((p) => [p.id, m.nome])));
  const daMesa = escolhida ? c.pessoas.filter((p) => mesaDe.get(p.id) === mesa) : c.pessoas;
  const conta = (s: Situacao) => daMesa.filter((p) => situacao(p) === s).length;
  const onibus = contaDosOnibus(c.pessoas, retiro.equipe, t);
  const sairam = t.onibus.filter((o) => o.saiu.ida).length;
  const chegaram = conta('chegou');
  const total = daMesa.length - conta('cancelou');
  const procurando = busca.trim() !== '';
  const pendentes = c.pessoas.filter((p) => !p.cancelou && temPendencia(p)).length;
  // A busca olha tudo: quem procura um nome não sabe em que mesa ele está.
  const visiveis = procurando ? c.pessoas.filter((p) => buscaCombina(busca, p.nomeBusca))
    : (soPendencia ? c.pessoas : daMesa).filter((p) => mexidos.has(p.id) || (soPendencia ? !p.cancelou && temPendencia(p) : vista ? situacao(p) === vista : !p.cancelou));

  const fazer = async (acao: () => Promise<MudancaNoCredenciamento | null>) => {
    setErro(null);
    try { const f = await acao(); await atualizarEstado(); setFeito(f); } catch (x) { setC(c); setErro(textoDoErro(x)); }
  };
  /** `texto`: mostra o aviso com "Desfazer". Nos botões e nas caixinhas não precisa: tocar de novo já desfaz. */
  const marcar = (p: PessoaNoCredenciamento, { cancelou = p.cancelou, ...x }: Partial<MarcaCredenciamento & Pick<PessoaNoCredenciamento, 'cancelou'>>, texto?: string) => fazer(async () => {
    // Muda na tela na hora, sem esperar guardar: na mesa, a fila não pode parar.
    setMexidos(new Set([...mexidos, p.id]));
    setC({ ...c, pessoas: c.pessoas.map((y) => (y.id === p.id ? { ...y, ...x, cancelou } : y)) });
    if (cancelou !== p.cancelou) await dados.mudarInscricaoNoRetiro(retiro.id, p.id, cancelou ? 'cancelado' : 'inscrito');
    const { chegou, vaiDireto, chegaDia, faltaAutorizacao, pagamentoPendente, naoVoltaDeOnibus, recado } = p;
    const antes = await dados.marcarNoCredenciamento(retiro.id, p.id, { chegou, vaiDireto, chegaDia, faltaAutorizacao, pagamentoPendente, naoVoltaDeOnibus, recado, ...x });
    return texto ? { texto, desfazer: () => dados.marcarNoCredenciamento(retiro.id, p.id, antes) } : null;
  });
  const criarPlanilha = async () => {
    setErro(null); setPlanilha(null); setCriando(true);
    try {
      const { planilhaDoCredenciamento } = await import('./planilhaCredenciamento');
      setPlanilha(await criarPlanilhaGoogle(`Credenciamento: ${retiro.nome} ${retiro.data.slice(0, 4)}`, planilhaDoCredenciamento(retiro, mesas, config)));
      // As mesas da planilha não podem mudar no app se alguém se inscrever depois.
      if (!c.config) { await dados.configurarCredenciamento(retiro.id, config); await atualizarEstado(); }
    } catch (x) { setErro(textoDoErro(x)); } finally { setCriando(false); }
  };
  const trocarLista = () => { setMexidos(new Set()); setAberta(null); setMostrar(POR_PAGINA); };
  const irPara = (s: Situacao) => { setVista(vista === s && !procurando && !soPendencia ? null : s); setBusca(''); setSoPendencia(false); trocarLista(); };

  return (
    <>
      {feito && <AvisoDesfazer feito={feito} mudar={setFeito} titulo={feito.texto} desfazer={async () => { await feito.desfazer(); await atualizarEstado(); }} />}
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      {planilha && (
        <Aviso tipo="sucesso" titulo="Planilha criada no seu Google Drive" aoFechar={() => setPlanilha(null)}>
          <a href={planilha} target="_blank" rel="noreferrer">Abrir a planilha</a> e compartilhar com quem vai ajudar.
        </Aviso>
      )}
      <div className="cred__topo">
        <span role="status"><strong>{chegaram}</strong> de {total} chegaram{escolhida && ` · ${escolhida.nome}`}</span>
        <span className="cred__barra" aria-hidden="true"><span style={{ width: `${total ? (chegaram / total) * 100 : 0}%` }} /></span>
        <button type="button" className="cred__onibus" onClick={aoVerOnibus}>
          <span className="cred__onibus-nome">Ônibus</span><span><strong>{onibus.ida.total}</strong> vão</span><span><strong>{onibus.volta.total}</strong> voltam</span>
          <span className="cred__onibus-apoio"><span>{t.onibus.length === 0 ? 'Nenhum ônibus ainda' : `${t.onibus.reduce((s, o) => s + o.entraram.ida, 0)} já entraram · ${sairam} de ${t.onibus.length} ${sairam === 1 ? 'saiu' : 'saíram'}`}</span><span className="cred__onibus-abrir">Abrir</span></span>
        </button>
      </div>
      <div className="cred__situacoes" role="group" aria-label="Quem mostrar">
        {SITUACOES.map(([s, nome]) => (
          <button key={s} type="button" className={`cred__situacao cred__situacao--${s}`} aria-pressed={vista === s && !procurando && !soPendencia} onClick={() => irPara(s)}><strong>{conta(s)}</strong>{nome}</button>
        ))}
      </div>
      <div className="escalas__busca">
        <CampoBusca id="busca-credenciamento" valor={busca} aoMudar={(v) => { setBusca(v); setSoPendencia(false); trocarLista(); }} />
        <Seletor id="credenciamento-mesa" rotulo="Mesa" valor={escolhida ? mesa : TODAS} aoMudar={(v) => { setMesa(v); trocarLista(); }} opcoes={[[TODAS, 'Todas'], ...mesas.map((m): [string, string] => [m.nome, m.nome])]} />
      </div>
      <div className="pessoas-contagem">
        {pendentes > 0 && <Botao variante="discreto" aria-pressed={soPendencia} onClick={() => { setSoPendencia(!soPendencia); setBusca(''); trocarLista(); }}>{soPendencia ? 'Ver todos' : plural(pendentes, 'pendência', 'pendências')}</Botao>}
        {editar && (
          <div className="escalas__acoes">
            {criando && <span className="fnl-chamada__apoio" role="status">Criando a planilha…</span>}
            <MaisOpcoes>
              <button type="button" onClick={aoMudarMesas}><Icone nome="editar" />Configurar as mesas</button>
              {ID_DO_CLIENTE && <button type="button" disabled={criando} onClick={() => void criarPlanilha()}><Icone nome="copiar" />Criar cópia no Google Planilhas</button>}
            </MaisOpcoes>
          </div>
        )}
      </div>
      {visiveis.length === 0 ? <EstadoVazio icone={procurando ? 'busca' : 'check'} titulo={procurando ? 'Ninguém encontrado' : vista && !soPendencia ? NINGUEM[vista] : 'Ninguém aqui'} /> : (
        <ul className="lista-servos">
          {visiveis.slice(0, mostrar).map((p) => (
            <Linha key={p.id} p={p} retiro={retiro} config={config} comFamilias={retiro.familias > 0} mesa={escolhida ? undefined : mesaDe.get(p.id)?.split(':')[0]} editar={editar} contatos={!!perfil && podeVerContatos(perfil)}
              aberta={aberta === p.id} aoAbrir={() => setAberta(aberta === p.id ? null : p.id)} marcar={(x, texto) => void marcar(p, x, texto)} />
          ))}
        </ul>
      )}
      {visiveis.length > mostrar && <Botao variante="secundario" onClick={() => setMostrar((m) => m + POR_PAGINA)}>Mostrar mais ({visiveis.length - mostrar})</Botao>}
    </>
  );
}

function Linha({ p, retiro, config, comFamilias, mesa, editar, contatos, aberta, aoAbrir, marcar }: {
  p: PessoaNoCredenciamento; retiro: RetiroComInscritos; config: ConfigCredenciamento; comFamilias: boolean; mesa?: string; editar: boolean; contatos: boolean; aberta: boolean; aoAbrir: () => void;
  marcar: (x: Partial<MarcaCredenciamento & Pick<PessoaNoCredenciamento, 'cancelou'>>, texto?: string) => void;
}) {
  const [escolhendoDia, setEscolhendoDia] = useState(false);
  const [recado, setRecado] = useState(p.recado ?? '');
  const s = situacao(p);
  const avisos = avisosDe(p, config);
  const vaiDireto = (chegaDia: number | null) => { setEscolhendoDia(false); marcar({ cancelou: false, chegou: false, vaiDireto: true, chegaDia }); };
  const botao = (qual: Situacao, nome: string, aoTocar: () => void) => <button type="button" className={`cred__botao cred__situacao--${qual}`} aria-pressed={s === qual} aria-label={`${nome}: ${p.nome}`} onClick={aoTocar}>{nome}</button>;
  return (
    <li className="cred__pessoa">
      <button type="button" className="lista-servos__linha" aria-expanded={aberta} onClick={aoAbrir}>
        <span className="lista-servos__pessoa">
          <span className="fnl-chamada__nome">{p.nome}</span>
          {(p.familia || comFamilias || mesa) && (
            <span className="cred__lugar">
              {p.familia ? <span className="cred__familia">{nomeDaFamilia(p.familia)}</span> : comFamilias && <span className="cred__aviso">Sem família</span>}
              {mesa && <span className="fnl-chamada__apoio">{mesa}</span>}
            </span>
          )}
          {s === 'direto' && <span className="cred__aviso cred__aviso--direto">{textoDireto(p, retiro.data)}</span>}
          {avisos.length > 0 && <span className="cred__aviso">{avisos.join(' · ')}</span>}
        </span>
        <Icone nome="seta" className={`lista-servos__seta${aberta ? ' lista-servos__seta--aberta' : ''}`} />
      </button>
      {editar && (
        <div className="cred__acoes">
          {escolhendoDia ? (
            <>
              <span className="apoio cred__dias">Quando chega?</span>
              {Array.from({ length: diasDoRetiro(retiro) }, (_, d) => <Botao key={d} variante="secundario" onClick={() => vaiDireto(d)}>{maiuscula(diaDaSemana(retiro.data, d))}</Botao>)}
              <Botao variante="secundario" onClick={() => vaiDireto(null)}>Não sei</Botao>
            </>
          ) : (
            <>
              {botao('chegou', 'Chegou', () => marcar(s === 'chegou' ? { chegou: false } : { cancelou: false, chegou: true }))}
              {botao('direto', 'Vai direto', () => (s === 'direto' ? marcar({ vaiDireto: false, chegaDia: null }) : setEscolhendoDia(true)))}
              {botao('cancelou', 'Cancelou', () => marcar({ cancelou: s !== 'cancelou' }))}
            </>
          )}
        </div>
      )}
      {aberta && (
        <div className="lista-servos__detalhe">
          {contatos && (
            <div className="cred__contatos">
              {p.responsaveis.map((r, i) => r.telefone && <a key={i} className="cred__ligar" href={`tel:+55${r.telefone}`}>{r.nome} · {formatarTelefone(r.telefone)}</a>)}
              {p.telefone && <a className="cred__ligar" href={`tel:+55${p.telefone}`}>{p.nome} · {formatarTelefone(p.telefone)}</a>}
              <BotoesWhatsapp contatos={contatosWhatsapp(p)} mensagem={s === 'falta' ? (c) => mensagemNaoChegou(c, p.nome, retiro) : undefined} />
            </div>
          )}
          {editar && s !== 'cancelou' && (
            <>
              <div>
                <label className="filtros__marcar"><input type="checkbox" checked={p.pagamentoPendente} onChange={(e) => marcar({ pagamentoPendente: e.target.checked })} />Pagamento pendente</label>
                <label className="filtros__marcar"><input type="checkbox" checked={p.faltaAutorizacao} onChange={(e) => marcar({ faltaAutorizacao: e.target.checked })} />Falta a autorização</label>
                <label className="filtros__marcar"><input type="checkbox" checked={p.naoVoltaDeOnibus} onChange={(e) => marcar({ naoVoltaDeOnibus: e.target.checked })} />Não volta de ônibus</label>
              </div>
              <form className="cred__recado" onSubmit={(e) => { e.preventDefault(); marcar({ recado: recado.trim() || null }, 'Observação salva'); }}>
                <label className="fnl-campo"><span className="fnl-campo__rotulo">Observação</span><input className="fnl-campo__entrada" value={recado} maxLength={80} placeholder="Ex.: sai domingo às 12h" onChange={(e) => setRecado(e.target.value)} /></label>
                {recado.trim() !== (p.recado ?? '') && <Botao type="submit" variante="secundario">Salvar</Botao>}
              </form>
            </>
          )}
          {!contatos && !editar && <p className="apoio">{avisos.length ? 'Quem marca é a secretaria.' : 'Nada anotado.'}</p>}
        </div>
      )}
    </li>
  );
}
