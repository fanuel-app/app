// Componentes do design system em React. Cada um segue a prévia e as diretrizes
// do artefato Design System Fanuel (https://claude.ai/artifact/2QjymJ5ofYseu7t82Nb68Z).
import { useState, type ButtonHTMLAttributes, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { NOME_EXIBIDO, type SlugGrupo } from '../core/dados/tipos';
import type { Feito } from './avisoTemporario';
import { Icone, type NomeIcone } from './icones';

const marca = (arquivo: string) => `${import.meta.env.BASE_URL}marca/${arquivo}`;

type VarianteBotao = 'principal' | 'secundario' | 'discreto' | 'perigo';
export function Botao({ variante = 'principal', largo, icone, children, className = '', ...resto }:
  { variante?: VarianteBotao; largo?: boolean; icone?: NomeIcone; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" className={`fnl-btn fnl-btn--${variante}${largo ? ' fnl-btn--largo' : ''} ${className}`} {...resto}>
      {icone && <Icone nome={icone} />}
      {children}
    </button>
  );
}

type TipoAviso = 'info' | 'sucesso' | 'atencao' | 'erro';
const ICONE_AVISO: Record<TipoAviso, NomeIcone> = { info: 'info', sucesso: 'check', atencao: 'alerta', erro: 'alerta' };
export function Aviso({ tipo, titulo, children, acao, aoFechar }: { tipo: TipoAviso; titulo: string; children?: ReactNode; acao?: ReactNode; aoFechar?: () => void }) {
  return (
    <div className={`fnl-aviso fnl-aviso--${tipo}${aoFechar ? ' fnl-aviso--fechavel' : ''}`} role={tipo === 'erro' ? 'alert' : 'status'}>
      <Icone nome={ICONE_AVISO[tipo]} />
      <div className="fnl-aviso__texto">
        <div className="fnl-aviso__titulo">{titulo}</div>
        {children && <div className="fnl-aviso__corpo">{children}</div>}
      </div>
      {acao}
      {aoFechar && <button type="button" className="fnl-aviso__fechar" aria-label="Fechar aviso" onClick={aoFechar}><Icone nome="x" /></button>}
    </div>
  );
}

/** Aviso flutuante do que acabou de ser feito, com "Desfazer". Se desfazer falhar, o próprio aviso diz e o botão continua ali. */
export function AvisoDesfazer<T extends object>({ feito, mudar, titulo, desfazer, children }: {
  feito: Feito<T>; mudar: (f: Feito<T> | null) => void; titulo: string; desfazer: () => Promise<unknown>; children?: ReactNode;
}) {
  const [ocupado, setOcupado] = useState(false);
  const tentar = async () => {
    setOcupado(true);
    try { await desfazer(); mudar(null); } catch (e) { console.error(e); mudar({ ...feito, falhou: true }); }
    setOcupado(false);
  };
  return (
    <div className="aviso-flutuante">
      <Aviso tipo={feito.falhou ? 'erro' : 'sucesso'} titulo={feito.falhou ? 'Não consegui desfazer. Tente de novo.' : titulo}
        acao={<Botao variante="secundario" disabled={ocupado} onClick={tentar}>Desfazer</Botao>} aoFechar={() => mudar(null)}>{feito.falhou ? null : children}</Aviso>
    </div>
  );
}

/** Espera dos dados da tela. Se a busca falhou (`useBusca`), diz o que fazer. `oQue`: "as pessoas", "a ficha". */
export function Carregando({ falhou, oQue }: { falhou: boolean; oQue: string }) {
  if (falhou) return <Aviso tipo="erro" titulo={`Não consegui abrir ${oQue}`}>Recarregue a página.</Aviso>;
  return <p className="carregando">Carregando…</p>;
}

export function EstadoVazio({ icone, titulo, children, acao }: { icone: NomeIcone; titulo: string; children?: ReactNode; acao?: ReactNode }) {
  return (
    <div className="fnl-vazio">
      <div className="fnl-vazio__icone"><Icone nome={icone} /></div>
      <p className="fnl-vazio__titulo">{titulo}</p>
      {children && <p className="fnl-vazio__texto">{children}</p>}
      {acao}
    </div>
  );
}

export function CartaoNumero({ rotulo, valor, contexto, alerta }: { rotulo: string; valor: string; contexto?: ReactNode; alerta?: boolean }) {
  return (
    <div className="fnl-kpi">
      <div className="fnl-kpi__rotulo">{rotulo}</div>
      <div className="fnl-kpi__valor">{valor}</div>
      {contexto && <div className={`fnl-kpi__contexto${alerta ? ' fnl-kpi__contexto--alerta' : ''}`}>{contexto}</div>}
    </div>
  );
}

export function EtiquetaGrupo({ grupo, children }: { grupo: SlugGrupo | 'celulas'; children: ReactNode }) {
  return <span className={`fnl-grupo fnl-grupo--${grupo}`}>{children}</span>;
}

/** Barra do Fanuel com o nome oficial (imagem). Sempre no topo. */
export function TopoApp({ aoAbrirMenu, aoAjuda, contexto, paraInicio }: { aoAbrirMenu?: () => void; aoAjuda?: () => void; contexto?: ReactNode; paraInicio?: string }) {
  const nome = <img className="fnl-topo__marca" src={marca('fanuel-palavra-branca.png')} alt="Fanuel" />;
  return (
    <header className="fnl-topo">
      {aoAbrirMenu && (
        <button className="fnl-topo__icone" type="button" aria-label="Abrir menu" onClick={aoAbrirMenu}><Icone nome="menu" /></button>
      )}
      {paraInicio ? <Link to={paraInicio} className="fnl-topo__inicio" aria-label="Fanuel: ir para o início">{nome}</Link> : nome}
      <span className="fnl-topo__espaco" />
      {contexto && <span className="topo-contexto">{contexto}</span>}
      {aoAjuda && (
        <button className="fnl-topo__icone" type="button" aria-label="Ajuda desta tela" onClick={aoAjuda}><Icone nome="ajuda" /></button>
      )}
    </header>
  );
}


/** Faixa do grupo, logo abaixo do topo: cor do ano + fonte do nome do grupo. */
export function CabecalhoGrupo({ grupo, ano, papel, aoTrocar, seletorAno }: { grupo: SlugGrupo; ano: number; papel: string; aoTrocar?: () => void; seletorAno?: ReactNode }) {
  return (
    <div className="fnl-cab" style={{ ['--grupo' as string]: `var(--grupo-${grupo})` }}>
      <div style={{ display: 'grid', gap: 6 }}>
        <h1 className={`fnl-cab__nome fnl-nome-${grupo}`} style={{ margin: 0 }}>{NOME_EXIBIDO[grupo]}</h1>
        <span className="fnl-cab__papel">
          <span>{papel}</span>
          {aoTrocar && <button className="fnl-cab__trocar" type="button" onClick={aoTrocar}>trocar perfil</button>}
        </span>
      </div>
      <span className="fnl-cab__meta">{seletorAno ?? <span className="fnl-cab__ano">{ano}</span>}</span>
    </div>
  );
}

/** Logo das chamas do Fanuel. `alt` vazio quando o texto ao lado já diz "Fanuel". */
export function LogoChamas({ className, alt, branco }: { className: string; alt: string; /** Sobre fundo de cor. */ branco?: boolean }) {
  return <img className={className} src={marca(branco ? 'fanuel-chamas-branca.png' : 'fanuel-chamas.png')} alt={alt} />;
}

/** Seletor de ano em formato de etiqueta. `escuro`: sobre a faixa do grupo ou o topo. */
export function SeletorAno({ anos, ano, aoMudar, escuro, id = 'seletor-ano' }: { anos: number[]; ano: number; aoMudar: (a: number) => void; escuro?: boolean; id?: string }) {
  return (
    <label className={`fnl-ano${escuro ? ' fnl-ano--escuro' : ''}`} htmlFor={id}>
      <span className="fnl-ano__rotulo">Ano</span>
      <select id={id} className="fnl-ano__select" value={ano} onChange={(e) => aoMudar(Number(e.target.value))} aria-label="Ano">
        {(anos.includes(ano) ? anos : [ano, ...anos]).map((a) => <option key={a} value={a}>{a}</option>)}
      </select>
    </label>
  );
}

/** Campo de escolha com rótulo visível. `opcoes`: pares [valor, texto]. */
export function Seletor({ id, rotulo, valor, aoMudar, opcoes, ajuda }: { id: string; rotulo: string; valor: string; aoMudar: (v: string) => void; opcoes: [string, string][]; ajuda?: string }) {
  return (
    <label className="fnl-campo" htmlFor={id}>
      <span className="fnl-campo__rotulo">{rotulo}</span>
      <select id={id} className="fnl-campo__entrada" value={valor} onChange={(e) => aoMudar(e.target.value)}>
        {opcoes.map(([v, t]) => <option key={v} value={v}>{t}</option>)}
      </select>
      {ajuda && <span className="fnl-campo__ajuda">{ajuda}</span>}
    </label>
  );
}

/** Campo de busca. Para procurar pessoas, compare com `buscaCombina`, que aceita acento faltando e letra errada. */
export function CampoBusca({ id, rotulo = 'Buscar pelo nome', valor, aoMudar, exemplo, ajuda, focar }: { id: string; rotulo?: string; valor: string; aoMudar: (v: string) => void; exemplo?: string; ajuda?: string; focar?: boolean }) {
  return (
    <label className="fnl-campo filtros__busca" htmlFor={id}>
      <span className="fnl-campo__rotulo">{rotulo}</span>
      <input id={id} type="search" className="fnl-campo__entrada" value={valor} onChange={(e) => aoMudar(e.target.value)} placeholder={exemplo} autoComplete="off" autoFocus={focar} />
      {ajuda && <span className="fnl-campo__ajuda">{ajuda}</span>}
    </label>
  );
}

/** Escolhe um jeito de ver a mesma coisa (ex.: Lista ou Fotos). */
export function ChaveVista<T extends string>({ rotulo, opcoes, valor, aoMudar }: { rotulo: string; opcoes: [T, string][]; valor: T; aoMudar: (v: T) => void }) {
  return (
    <div className="chave-vista" role="group" aria-label={rotulo}>
      {opcoes.map(([v, nome]) => <button key={v} type="button" aria-pressed={v === valor} onClick={() => aoMudar(v)}>{nome}</button>)}
    </div>
  );
}

/** Ações menos usadas de uma tela, guardadas atrás de um botão. Fecha ao escolher, ao tocar fora ou com Esc. */
export function MaisOpcoes({ rotulo = 'Mais opções', children }: { rotulo?: string; children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  return (
    <div className="mais-opcoes nao-imprimir" onKeyDown={(e) => { if (e.key === 'Escape') setAberto(false); }}>
      <button type="button" className="fnl-btn fnl-btn--discreto" aria-expanded={aberto} onClick={() => setAberto(!aberto)}>{rotulo}<Icone nome="seta" className="mais-opcoes__seta" /></button>
      {aberto && <div className="mais-opcoes__fundo" onClick={() => setAberto(false)} aria-hidden="true" />}
      {aberto && <div className="mais-opcoes__lista" onClick={() => setAberto(false)}>{children}</div>}
    </div>
  );
}

/**
 * Busca e filtros de uma lista, fechados atrás de um botão. Fechado, o `resumo` diz o que está ligado;
 * passe `aoLimpar` quando houver o que limpar.
 */
export function Filtros({ acao, resumo, aoLimpar, abertoSempre, children }: { /** Fica ao lado do botão. */ acao?: ReactNode; resumo: (string | false | null | undefined)[]; aoLimpar?: () => void; abertoSempre?: boolean; children: ReactNode }) {
  const [aberto, setAberto] = useState(false);
  const ver = aberto || !!abertoSempre;
  const ligados = resumo.filter(Boolean).join(' · ');
  return (
    <div className="filtros-caixa nao-imprimir">
      <div className={acao ? 'filtros-caixa__barra filtros-caixa__barra--com-acao' : 'filtros-caixa__barra'}>
        <button type="button" className="fnl-btn fnl-btn--secundario" aria-expanded={ver} onClick={() => setAberto(!ver)}>
          <Icone nome="busca" />{ver ? 'Esconder busca e filtros' : 'Buscar e filtrar'}
        </button>
        {acao}
        {!ver && ligados && <span className="apoio">{ligados}</span>}
        {aoLimpar && <button type="button" className="fnl-btn fnl-btn--discreto" onClick={aoLimpar}>Limpar filtros</button>}
      </div>
      {ver && <section className="cartao filtros" aria-label="Busca e filtros">{children}</section>}
    </div>
  );
}
