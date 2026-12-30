import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAvisoTemporario } from '../../design-system/avisoTemporario';
import { Aviso, AvisoDesfazer, Botao, EstadoVazio, Filtros } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { podeUsarDados } from '../../core/permissoes/perfis';
import { hojeIso } from '../../core/datas';
import { depoisDeRetiro, doGrupo, ErroAmigavel, type SlugGrupo } from '../../core/dados/tipos';
import type { ConfigEspera, Espera, PessoaEspera, RepoEspera } from '../../core/dados/tipos-espera';
import { buscaCombina, normalizar } from '../../core/importacao/texto';
import { formatarData, formatarIdade, formatarTelefone, linkWhatsapp } from '../pessoas/formato';
import { atualizarEspera } from './atualizarEspera';
import type { Conferencia } from './carregar';
import { contarVagas, filaDeEspera, mensagemPadrao, mensagemVaga, podeChamarEscrito, type ItemEspera, type Vagas } from './espera';
import './espera.css';

const POR_PAGINA = 30;
const pessoas = (n: number) => (n === 1 ? '1 pessoa nova' : `${n} pessoas novas`);

/** A espera da turma do ano. */
export function EsperaDaTurma({ conferencia, espera, ...resto }: { grupo: SlugGrupo; conferencia: Conferencia; repo: RepoEspera; espera: Espera; aoMudar: () => Promise<void> }) {
  // Comparar com todas as inscrições do ano custa caro: só quando a lista ou as inscrições mudam.
  const itens = useMemo(() => filaDeEspera(espera.pessoas, conferencia.regra, conferencia.inscricoes), [espera.pessoas, conferencia]);
  const contar = (total: number | null) => contarVagas(total, conferencia.inscricoes, itens);
  const vagas = contar(espera.config.vagas);
  return (
    <ListaEspera {...resto} espera={espera} secoes={[{ titulo: null, itens }]}
      resumo={vagas && <Aviso tipo={vagas.podeChamar ? 'sucesso' : 'info'} titulo={podeChamarEscrito(vagas.podeChamar)}>{situacaoDasVagas(espera.config.vagas!, vagas)}</Aviso>}
      explicarVagas={(total) => { const c = contar(total); return c && `${c.naTurma} na turma agora. ${podeChamarEscrito(c.podeChamar)} da lista de espera.`; }} />
  );
}

/** Quem espera abrir vaga, na ordem da fila. O app só prepara a mensagem: quem chama é a pessoa. */
export function ListaEspera({ grupo, retiro, secoes, resumo, explicarVagas, repo, espera, aoMudar }: {
  grupo: SlugGrupo; repo: RepoEspera; espera: Espera;
  /** Sem ele, a espera é da turma. */
  retiro?: { id: string; nome: string };
  /** A fila, inteira ou separada (meninas e meninos). */
  secoes: { titulo: string | null; itens: ItemEspera[] }[];
  /** Quantas pessoas dá para chamar; vazio enquanto ninguém disse o total de vagas. */
  resumo: ReactNode;
  /** A conta mostrada nos ajustes enquanto a pessoa escreve o total. */
  explicarVagas: (total: number) => string | null;
  /** Busca a lista de novo: a espera não muda nada nas outras telas, então não precisa reler o resto. */
  aoMudar: () => Promise<void>;
}) {
  const { ano, perfil } = useApp();
  const usaDados = !!perfil && podeUsarDados(perfil, grupo);
  const { config } = espera;
  const [ajustando, setAjustando] = useState(false);
  const [aberta, setAberta] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [ocupado, setOcupado] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const [lido, setLido] = useAvisoTemporario<{ texto: string }>();
  const [tirada, setTirada] = useAvisoTemporario<{ id: string; nome: string }>();

  const visiveis = secoes.map((s) => ({ ...s, itens: s.itens.filter((x) => buscaCombina(busca, normalizar(x.pessoa.nome))) })).filter((s) => s.itens.length > 0);

  const tentar = async (acao: () => Promise<void>) => {
    setErro(null); setOcupado(true);
    try { await acao(); await aoMudar(); } catch (e) {
      console.error(e);
      setErro(e instanceof ErroAmigavel ? e.message : 'Não deu certo e nada mudou. Tente de novo.');
    }
    setOcupado(false);
  };
  const atualizar = () => tentar(async () => {
    const novas = await atualizarEspera(repo, grupo, ano, retiro?.id);
    setLido({ texto: novas ? `Lista atualizada: ${pessoas(novas)}.` : 'Lista atualizada: ninguém novo.' });
  });

  return (
    <>
      <div className="inscricoes__espera-topo">
        {resumo || <p className="apoio">Escreva o total de vagas para o app dizer quantas pessoas dá para chamar.</p>}
        <div className="linha-botoes">
          {config.googleId && <Botao variante="secundario" icone="trocar" disabled={ocupado} onClick={atualizar}>{ocupado ? 'Lendo…' : 'Atualizar lista'}</Botao>}
          <Botao variante="discreto" aria-expanded={ajustando} onClick={() => setAjustando(!ajustando)}>{retiro ? 'Vagas e mensagens' : 'Ajustes da lista'}</Botao>
        </div>
      </div>

      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      {lido && <div className="aviso-flutuante"><Aviso tipo="sucesso" titulo={lido.texto} aoFechar={() => setLido(null)} /></div>}
      {tirada && (
        <AvisoDesfazer feito={tirada} mudar={setTirada} titulo={`${tirada.nome}: fora da lista.`}
          desfazer={async () => { await repo.tirarDaEspera(tirada.id, false); await aoMudar(); }} />
      )}

      {ajustando && (
        <Ajustes grupo={grupo} espera={espera} retiro={retiro} explicarVagas={explicarVagas} ocupado={ocupado}
          aoSalvar={(mudancas) => tentar(async () => { await repo.salvarEspera(grupo, ano, mudancas, retiro?.id); setAjustando(false); })}
          aoCancelar={() => setAjustando(false)} />
      )}

      {espera.pessoas.length > 8 && (
        <Filtros resumo={[busca.trim() && `busca “${busca.trim()}”`]} aoLimpar={busca ? () => setBusca('') : undefined}>
          <label className="fnl-campo filtros__busca" htmlFor="busca-espera"><span className="fnl-campo__rotulo">Buscar pelo nome</span>
            <input id="busca-espera" type="search" className="fnl-campo__entrada" value={busca} onChange={(e) => { setBusca(e.target.value); }} placeholder="Ex.: Ana Souza" autoComplete="off" /></label>
        </Filtros>
      )}

      {visiveis.length === 0 ? (
        espera.pessoas.length
          ? <EstadoVazio icone="busca" titulo="Ninguém com essa busca" acao={<Botao variante="secundario" onClick={() => setBusca('')}>Ver todos</Botao>} />
          : <EstadoVazio icone="pessoas" titulo="Ninguém na lista de espera" acao={usaDados ? <Link to={`/dados/${grupo}/planilhas`} className="fnl-btn fnl-btn--secundario">Conectar a planilha</Link> : undefined}>A lista chega pela aba do formulário da lista de espera.</EstadoVazio>
      ) : (
        visiveis.map((s) => (
          <Secao key={`${s.titulo}-${busca}`} titulo={s.titulo} itens={s.itens} linha={(x) => (
            <Linha key={x.pessoa.id} item={x} grupo={grupo} retiro={retiro ? depoisDeRetiro(retiro.nome) : null} config={config} ocupado={ocupado}
              aberta={aberta === x.pessoa.id} aoAbrir={() => setAberta(aberta === x.pessoa.id ? null : x.pessoa.id)}
              aoChamar={(dia) => tentar(() => repo.marcarChamada(x.pessoa.id, dia))}
              aoTirar={(p) => tentar(async () => { await repo.tirarDaEspera(p.id, true); setAberta(null); setTirada({ id: p.id, nome: p.nome }); })} />
          )} />
        ))
      )}
    </>
  );
}

/** Uma fila. O título só aparece quando há mais de uma. */
function Secao({ titulo, itens, linha }: { titulo: string | null; itens: ItemEspera[]; linha: (x: ItemEspera) => ReactNode }) {
  const [mostrar, setMostrar] = useState(POR_PAGINA);
  return (
    <section className="inscricoes__fila">
      {titulo && <h2 className="titulo-3">{titulo}</h2>}
      <ul className="lista-servos lista-pessoas">{itens.slice(0, mostrar).map(linha)}</ul>
      {itens.length > mostrar && <Botao variante="secundario" onClick={() => setMostrar((m) => m + POR_PAGINA)}>Mostrar mais ({itens.length - mostrar})</Botao>}
    </section>
  );
}

/** A conta por trás do número. Se alguém já saiu da turma, Confirmadas fica maior que a turma e o texto diz por quê. */
const situacaoDasVagas = (total: number, v: Vagas) => [
  `${total} vagas, ${v.naTurma} ${v.sairam ? `na turma (${v.sairam === 1 ? '1 saiu' : `${v.sairam} saíram`})` : 'confirmadas'}`,
  v.desistiram ? `, ${v.desistiram === 1 ? '1 desistência' : `${v.desistiram} desistências`}` : '',
  v.chamadas ? `, ${v.chamadas === 1 ? '1 chamada' : `${v.chamadas} chamadas`} sem inscrição ainda` : '',
  '.',
].join('');

function situacaoEscrita({ situacao, idade, pessoa, repetidaDe, homonimo }: ItemEspera): string {
  return [
    idade != null && formatarIdade(idade),
    situacao === 'inscrito' ? 'já se inscreveu' : pessoa.chamadaEm && `chamada em ${formatarData(pessoa.chamadaEm)}`,
    situacao === 'fora_da_regra' && 'fora da regra de idade',
    situacao === 'repetida' && `parece repetida de ${repetidaDe}`,
    homonimo && 'há outra pessoa com o mesmo nome (confira)',
    situacao === 'sem_nascimento' && (pessoa.nascimentoEscrito ? `nascimento “${pessoa.nascimentoEscrito}” não deu para ler` : 'sem data de nascimento'),
  ].filter(Boolean).join(' · ');
}

function Linha({ item, grupo, retiro, config, ocupado, aberta, aoAbrir, aoChamar, aoTirar }: {
  item: ItemEspera; grupo: SlugGrupo; retiro: string | null; config: ConfigEspera; ocupado: boolean; aberta: boolean; aoAbrir: () => void;
  aoChamar: (dia: string | null) => void; aoTirar: (p: PessoaEspera) => void;
}) {
  const { ano } = useApp();
  const p = item.pessoa;
  // Cada número recebe a mensagem escrita para quem atende.
  const contatos = [
    { quem: 'Responsável', telefone: p.responsavelTelefone, para: p.responsavelNome },
    { quem: 'Participante', telefone: p.telefone, para: null },
  ].filter((c) => c.telefone?.length === 11);
  const inscrito = item.situacao === 'inscrito';
  return (
    <li>
      <button type="button" className="lista-servos__linha" aria-expanded={aberta} onClick={aoAbrir}>
        {item.posicao != null && <span className="inscricoes__posicao">{item.posicao}º</span>}
        <span className="lista-servos__pessoa">
          <span className="fnl-chamada__nome">{p.nome}</span>
          <span className="fnl-chamada__apoio">{situacaoEscrita(item)}</span>
        </span>
        <Icone nome="seta" className={`lista-servos__seta${aberta ? ' lista-servos__seta--aberta' : ''}`} />
      </button>
      {aberta && (
        <div className="lista-servos__detalhe">
          <p className="apoio">
            {p.dataNascimento && <>Nascimento: {formatarData(p.dataNascimento)}<br /></>}
            {p.telefone && <>Celular: {formatarTelefone(p.telefone)}<br /></>}
            {(p.responsavelNome || p.responsavelTelefone) && <>Responsável: {[p.responsavelNome, formatarTelefone(p.responsavelTelefone)].filter(Boolean).join(', ')}</>}
          </p>
          {!inscrito && contatos.length > 0 && (
            <div className="linha-botoes inscricoes__acoes">
              <span className="apoio">WhatsApp</span>
              {contatos.map((c) => (
                <a key={c.quem} className="fnl-btn fnl-btn--secundario" target="_blank" rel="noreferrer" aria-label={`WhatsApp do ${c.quem.toLowerCase()}`}
                  href={`${linkWhatsapp(c.telefone!)}?text=${encodeURIComponent(mensagemVaga({ nome: p.nome, responsavel: c.para }, doGrupo(grupo), ano, config.linkFormulario, { responsavel: config.mensagemResponsavel, participante: config.mensagemParticipante }, retiro))}`}>
                  {c.quem}
                </a>
              ))}
            </div>
          )}
          <div className="linha-botoes inscricoes__acoes inscricoes__acoes--fila">
            {!inscrito && (p.chamadaEm
              ? <Botao variante="discreto" disabled={ocupado} onClick={() => aoChamar(null)}>Desmarcar chamada</Botao>
              : <Botao variante="secundario" icone="check" disabled={ocupado} onClick={() => aoChamar(hojeIso())}>Marcar que chamei</Botao>)}
            <Botao variante="discreto" className="inscricoes__tirar" disabled={ocupado} onClick={() => aoTirar(p)}>Tirar da lista</Botao>
          </div>
        </div>
      )}
    </li>
  );
}

function Ajustes({ grupo, espera, retiro, explicarVagas, ocupado, aoSalvar, aoCancelar }: {
  grupo: SlugGrupo; espera: Espera; retiro?: { nome: string }; explicarVagas: (total: number) => string | null; ocupado: boolean; aoCancelar: () => void;
  aoSalvar: (mudancas: Partial<Espera['config']>) => void;
}) {
  const { config } = espera;
  const { perfil } = useApp();
  const usaDados = !!perfil && podeUsarDados(perfil, grupo);
  const [vagas, setVagas] = useState(config.vagas?.toString() ?? '');
  const [femininas, setFemininas] = useState(config.vagasFemininas?.toString() ?? '');
  const [formulario, setFormulario] = useState(config.linkFormulario ?? '');
  // `null`: a pessoa não mexeu no texto, e o padrão acompanha o link.
  const [responsavel, setResponsavel] = useState(config.mensagemResponsavel);
  const [participante, setParticipante] = useState(config.mensagemParticipante);
  const n = vagas.trim() ? Number(vagas) : null;
  const vagasErradas = n != null && (!Number.isInteger(n) || n < 1);
  const m = retiro && n != null && femininas.trim() ? Number(femininas) : null;
  const femininasErradas = m != null && (!Number.isInteger(m) || m < 0 || m > n!);
  const formularioErrado = !!formulario.trim() && !/^https?:\/\/\S+$/i.test(formulario.trim());
  const conta = n != null && !vagasErradas ? explicarVagas(n) : null;
  const erro = vagasErradas ? 'Escreva as vagas só com números, a partir de 1.' : femininasErradas ? 'As vagas de meninas não podem passar do total.' : formularioErrado ? 'O link do formulário começa com https://.' : null;

  const salvar = (e: FormEvent) => {
    e.preventDefault();
    if (!erro) {
      const proprio = (texto: string | null, paraResponsavel: boolean) =>
        !texto?.trim() || [true, false].some((l) => texto.trim() === mensagemPadrao(paraResponsavel, doGrupo(grupo), l, !!retiro)) ? null : texto.trim();
      aoSalvar({ vagas: n, ...(retiro ? { vagasFemininas: m } : {}), linkFormulario: formulario.trim() || null, mensagemResponsavel: proprio(responsavel, true), mensagemParticipante: proprio(participante, false) });
    }
  };

  return (
    <form className="cartao" onSubmit={salvar} aria-label="Ajustes da lista de espera" noValidate>
      <label className="fnl-campo" htmlFor="vagas-turma"><span className="fnl-campo__rotulo">{retiro ? 'Total de vagas no retiro' : 'Total de vagas na turma'}</span>
        <input id="vagas-turma" type="number" inputMode="numeric" min={1} className="fnl-campo__entrada" value={vagas} onChange={(e) => setVagas(e.target.value)} />
        {conta && <span className="fnl-campo__ajuda" role="status">{conta}</span>}</label>
      {retiro && n != null && !vagasErradas && (
        <label className="fnl-campo" htmlFor="vagas-meninas"><span className="fnl-campo__rotulo">Dessas vagas, quantas são para meninas</span>
          <input id="vagas-meninas" type="number" inputMode="numeric" min={0} max={n} className="fnl-campo__entrada" value={femininas} onChange={(e) => setFemininas(e.target.value)} />
          <span className="fnl-campo__ajuda" role="status">{m != null && !femininasErradas ? `Ficam ${n - m} para meninos.` : 'Com esse número, o app diz se a vaga livre é de menina ou de menino.'}</span></label>
      )}
      <label className="fnl-campo" htmlFor="link-formulario"><span className="fnl-campo__rotulo">{retiro ? 'Link do formulário de inscrição' : 'Link do formulário principal'}</span>
        <input id="link-formulario" type="url" inputMode="url" autoComplete="off" className="fnl-campo__entrada" value={formulario} onChange={(e) => setFormulario(e.target.value)} />
        <span className="fnl-campo__ajuda">Vai na mensagem de quem você chamar.</span></label>
      {([['responsavel', 'Mensagem para o responsável', responsavel, setResponsavel, true], ['participante', 'Mensagem para o participante', participante, setParticipante, false]] as const).map(([id, rotulo, texto, mudar, paraResponsavel]) => {
        const valor = texto ?? mensagemPadrao(paraResponsavel, doGrupo(grupo), !!formulario.trim(), !!retiro);
        return (
          <label key={id} className="fnl-campo" htmlFor={`mensagem-${id}`}><span className="fnl-campo__rotulo">{rotulo}</span>
            <textarea id={`mensagem-${id}`} rows={4} className="fnl-campo__entrada inscricoes__mensagem" value={valor} onChange={(e) => mudar(e.target.value)} />
            {!!formulario.trim() && !valor.includes('{link}') && <span className="fnl-campo__ajuda">Sem {'{link}'}, o formulário não vai na mensagem.</span>}</label>
        );
      })}
      <p className="apoio">O app troca <strong>{'{nome}'}</strong>, <strong>{'{responsável}'}</strong>, <strong>{retiro ? '{retiro}' : '{ano}'}</strong> e <strong>{'{link}'}</strong> pelos dados de cada pessoa. Para voltar ao texto do app, apague tudo e salve.</p>
      {usaDados && <p className="apoio">A planilha da lista é conectada em <Link to={`/dados/${grupo}/planilhas`}>Planilhas conectadas</Link>.</p>}
      {erro && <Aviso tipo="erro" titulo={erro} />}
      <div className="linha-botoes">
        <Botao type="submit" disabled={ocupado || !!erro}>Salvar</Botao>
        <Botao variante="discreto" onClick={aoCancelar}>Cancelar</Botao>
      </div>
    </form>
  );
}
