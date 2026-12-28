import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAvisoTemporario } from '../../design-system/avisoTemporario';
import { Aviso, AvisoDesfazer, Botao, Carregando, ChaveVista, EstadoVazio, Filtros, MaisOpcoes, Seletor, CampoBusca } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { useBusca } from '../../core/useBusca';
import { baixarArquivo } from '../../core/arquivos';
import { hojeIso } from '../../core/datas';
import { gerarCsv } from '../../core/importacao/planilha';
import { buscaCombina, normalizar } from '../../core/importacao/texto';
import { NOME_PARTICIPANTE, doGrupo, ehParticipante, type PessoaLista, type SlugGrupo } from '../../core/dados/tipos';
import { podeEditarPessoas, podeUsarDados, podeVerContatos, podeVerEquipe } from '../../core/permissoes/perfis';
import { GradeFotos, OpcoesDeFoto } from '../carometro/GradeFotos';
import { nomeRecorte, NOME_SEPARACAO, secoes, separacoesPossiveis, type Separacao } from '../carometro/regras';
import { useFotos } from '../carometro/useFotos';
import { semelhantes } from './semelhantes';
import { formatarData, formatarTelefone, formatarIdade } from './formato';

interface Filtros { busca: string; situacao: 'atuais' | 'sairam' | 'todas'; anoEscolar: string }
const INICIAL: Filtros = { busca: '', situacao: 'atuais', anoEscolar: 'todos' };
interface Visao { nome: string; filtros: Omit<Filtros, 'busca'> }

const POR_PAGINA = 100;
const chaveVisoes = (g: SlugGrupo) => `fanuel.visoesPessoas.${g}`;
function lerVisoes(g: SlugGrupo): Visao[] {
  try {
    const salvas = JSON.parse(localStorage.getItem(chaveVisoes(g)) ?? '[]') as { nome: string; filtros: Partial<Visao['filtros']> & { vinculo?: string } }[];
    // Visões antigas podiam guardar a casa e quem aparecia (equipe, retiros), que não são mais filtro.
    return salvas.filter((v) => v.filtros.vinculo !== 'equipe' && v.filtros.vinculo !== 'retiro')
      .map(({ nome, filtros: { situacao = INICIAL.situacao, anoEscolar = INICIAL.anoEscolar } }) => ({ nome, filtros: { situacao, anoEscolar } }))
      .filter((v) => v.filtros.situacao !== INICIAL.situacao || v.filtros.anoEscolar !== INICIAL.anoEscolar);
  } catch { return []; }
}
function gravarVisoes(g: SlugGrupo, v: Visao[]) {
  try { localStorage.setItem(chaveVisoes(g), JSON.stringify(v)); } catch { /* sem armazenamento: vale só nesta visita */ }
}

function passa(p: PessoaLista, f: Filtros): boolean {
  if (f.situacao === 'atuais' && p.situacao === 'saiu') return false;
  if (f.situacao === 'sairam' && p.situacao !== 'saiu') return false;
  if (f.anoEscolar !== 'todos' && p.anoEscolar !== f.anoEscolar) return false;
  return buscaCombina(f.busca, `${p.nomeBusca} ${normalizar(p.apelido ?? '')}`.trim());
}

/**
 * Tela Participantes: só quem participa do grupo no ano (`ehParticipante`), em lista ou em fotos (o carômetro do grupo).
 * A busca e os filtros valem para os dois jeitos de ver. Quem serve fica em Servos.
 */
export function Pessoas({ grupo }: { grupo: SlugGrupo }) {
  const { dados, versao, ano, perfil, atualizarEstado } = useApp();
  const navegar = useNavigate();
  const local = useLocation();
  const [pessoas, setPessoas] = useState<PessoaLista[] | null>(null);
  const [f, setF] = useState<Filtros>(INICIAL);
  const v = useFotos(grupo);
  const { fotos } = v;
  const [mostrar, setMostrar] = useState(POR_PAGINA);
  const [visoes, setVisoes] = useState<Visao[]>(() => lerVisoes(grupo));
  const [nomeVisao, setNomeVisao] = useState<string | null>(null);
  const [apagada, setApagada] = useAvisoTemporario((local.state as { apagada?: { id: string; nome: string } } | null)?.apagada);

  const { falhou, buscar } = useBusca();
  useEffect(() => { setPessoas(null); return buscar(dados.pessoasDoGrupo(grupo, ano), (l) => setPessoas(l.filter((p) => ehParticipante(p, grupo)))); }, [buscar, dados, versao, grupo, ano]);
  useEffect(() => { setMostrar(POR_PAGINA); }, [f]);

  const anosEscolares = useMemo(() => [...new Set((pessoas ?? []).flatMap((p) => (p.anoEscolar ? [p.anoEscolar] : [])))]
    .sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true })), [pessoas]);
  const filtradas = useMemo(() => (pessoas ?? []).filter((p) => passa(p, f)), [pessoas, f]);
  // Total sem a busca: "3 pessoas de 684" compara com o que os filtros mostram, não com todo mundo.
  const semBusca = useMemo(() => (pessoas ?? []).filter((p) => passa(p, { ...f, busca: '' })).length, [pessoas, f]);

  // Fotos: as mesmas pessoas da lista, com o que o carômetro precisa.
  const cartoes = useMemo(() => { const ids = new Set(filtradas.map((p) => p.id)); return (v.pessoas ?? []).filter((p) => ids.has(p.id)); }, [v.pessoas, filtradas]);
  const [separar, setSeparar] = useState<Separacao | null>(null);
  const possiveis = useMemo(() => separacoesPossiveis(cartoes), [cartoes]);
  const por = separar && possiveis.includes(separar) ? separar : possiveis[0];
  const lista = useMemo(() => secoes(cartoes, por), [cartoes, por]);

  const podeConferir = !!perfil && podeEditarPessoas(perfil, grupo);
  const [repetidas, setRepetidas] = useState(0);
  useEffect(() => {
    if (!podeConferir) return;
    let vivo = true;
    dados.comparacao(grupo, ano).then((c) => { if (vivo) setRepetidas(semelhantes(c).repetidas.length); });
    return () => { vivo = false; };
  }, [dados, grupo, ano, versao, podeConferir]);

  if (!perfil) return null;
  const editar = podeEditarPessoas(perfil, grupo);
  const usaDados = podeUsarDados(perfil, grupo);
  const contatos = podeVerContatos(perfil);
  const turma = NOME_PARTICIPANTE[grupo];
  const set = <K extends keyof Filtros>(k: K, valor: Filtros[K]) => setF((x) => ({ ...x, [k]: valor }));
  const ativos = (['situacao', 'anoEscolar'] as const).filter((k) => f[k] !== INICIAL[k]).length;
  const mudou = JSON.stringify(f) !== JSON.stringify(INICIAL);

  const comFoto = cartoes.filter((p) => p.fotoDriveId).length;
  const modoAjuste = fotos && v.ajustando && editar && comFoto > 0;
  const recorte = [turma.varios, f.situacao === 'sairam' && 'só quem saiu', f.anoEscolar !== 'todos' && f.anoEscolar, nomeRecorte(por)].filter(Boolean).join(' · ');

  const fecharApagada = () => { setApagada(null); navegar('.', { replace: true, state: null }); };

  const desfazerApagar = async () => {
    if (!apagada) return;
    await dados.restaurarPessoa(apagada.id);
    await atualizarEstado();
  };

  const salvarVisao = () => {
    const nome = nomeVisao?.trim();
    if (!nome) return;
    const { busca: _busca, ...filtros } = f;
    void _busca;
    const nova = [...visoes.filter((x) => x.nome !== nome), { nome, filtros }];
    setVisoes(nova); gravarVisoes(grupo, nova); setNomeVisao(null);
  };
  const apagarVisao = (nome: string) => {
    const nova = visoes.filter((x) => x.nome !== nome);
    setVisoes(nova); gravarVisoes(grupo, nova);
  };

  const baixar = () => {
    const cab = ['Nome', 'Idade', 'Ano escolar', 'Situação', 'Saiu em', ...(contatos ? ['Motivo da saída'] : []), ...(contatos ? ['Celular'] : [])];
    const linhas = filtradas.map((p) => [
      p.nome, p.idade, p.anoEscolar, p.situacao === 'saiu' ? 'Saiu' : p.situacao === 'crismado' ? 'Crismou' : turma.um, formatarData(p.saida?.data), ...(contatos ? [p.saida?.motivo] : []),
      ...(contatos ? [formatarTelefone(p.telefone)] : []),
    ]);
    baixarArquivo(`participantes-${grupo}-${ano}-${hojeIso()}.csv`, gerarCsv(cab, linhas), 'text/csv;charset=utf-8');
  };

  return (
    <div className={fotos ? 'tela carometro' : 'tela'}>
      <div className="pessoas-topo">
        <h1 className="titulo-1" style={{ margin: 0 }}>Participantes</h1>
        {editar && <Link to="nova" className="fnl-btn fnl-btn--principal"><Icone nome="mais" />Nova pessoa</Link>}
      </div>

      {apagada && (
        <AvisoDesfazer feito={apagada} mudar={(x) => (x ? setApagada(x) : fecharApagada())} titulo={`A ficha de ${apagada.nome} foi apagada`} desfazer={desfazerApagar}>
          Se foi sem querer, toque em Desfazer.
        </AvisoDesfazer>
      )}

      {editar && repetidas > 0 && (
        <Aviso tipo="atencao" titulo={repetidas === 1 ? 'Um par de fichas pode ser a mesma pessoa' : `${repetidas} pares de fichas podem ser a mesma pessoa`}
          acao={<Link to="conferir" className="fnl-btn fnl-btn--secundario">Conferir</Link>}>
          Pode ser inscrição repetida.
        </Aviso>
      )}

      {visoes.length > 0 && (
        <div className="visoes" aria-label="Visões salvas">
          <span className="sobretitulo">Minhas visões</span>
          <div className="visoes__lista">
            {visoes.map((v) => {
              const ativa = JSON.stringify({ ...f, busca: '' }) === JSON.stringify({ ...INICIAL, ...v.filtros, busca: '' });
              return (
                <span key={v.nome} className={`visoes__item${ativa ? ' visoes__item--ativa' : ''}`}>
                  <button type="button" onClick={() => setF({ ...INICIAL, ...v.filtros, busca: f.busca })} aria-pressed={ativa}>{v.nome}</button>
                  <button type="button" className="visoes__apagar" aria-label={`Apagar a visão ${v.nome}`} onClick={() => apagarVisao(v.nome)}><Icone nome="x" /></button>
                </span>
              );
            })}
          </div>
        </div>
      )}

      <Filtros acao={<ChaveVista rotulo="Jeito de ver" opcoes={[['lista', 'Lista'], ['fotos', 'Fotos']]} valor={fotos ? 'fotos' : 'lista'} aoMudar={v.verComo} />}
        resumo={[f.busca.trim() && `busca “${f.busca.trim()}”`, f.situacao !== INICIAL.situacao && (f.situacao === 'sairam' ? 'Só quem saiu' : 'Todas as situações'), f.anoEscolar !== INICIAL.anoEscolar && f.anoEscolar]}
        aoLimpar={mudou ? () => setF(INICIAL) : undefined}>
        <CampoBusca id="busca-pessoa" valor={f.busca} aoMudar={(v) => set('busca', v)} exemplo="Ex.: Ana Souza"
          ajuda="Pode digitar só o começo ou com erro: “gabriella” acha “Gabriela”." />
          {pessoas?.some((p) => p.situacao === 'saiu') && <Seletor id="f-situacao" rotulo="Situação" valor={f.situacao} aoMudar={(v) => set('situacao', v as Filtros['situacao'])}
            opcoes={[['atuais', 'Sem quem saiu'], ['sairam', 'Só quem saiu'], ['todas', 'Todas']]} />}
          {anosEscolares.length > 0 && (
            <Seletor id="f-ano-escolar" rotulo="Ano escolar" valor={f.anoEscolar} aoMudar={(v) => set('anoEscolar', v)}
              opcoes={[['todos', 'Todos os anos escolares'], ...anosEscolares.map((a) => [a, a] as [string, string])]} />
          )}
          {fotos && <Seletor id="f-separar" rotulo="Separar fotos por" valor={por} aoMudar={(v) => setSeparar(v as Separacao)} opcoes={possiveis.map((x) => [x, NOME_SEPARACAO[x]])} />}
        <div className="linha-botoes">
          {ativos > 0 && nomeVisao === null && <button type="button" className="fnl-btn fnl-btn--discreto" onClick={() => setNomeVisao('')}>Salvar esta visão</button>}
        </div>
        {nomeVisao !== null && (
          <form className="visoes__salvar" onSubmit={(e) => { e.preventDefault(); salvarVisao(); }}>
            <label className="fnl-campo" htmlFor="nome-visao">
              <span className="fnl-campo__rotulo">Nome da visão</span>
              <input id="nome-visao" className="fnl-campo__entrada" value={nomeVisao} onChange={(e) => setNomeVisao(e.target.value)} placeholder="Ex.: Crismandos do 1º ano" autoFocus />
              <span className="fnl-campo__ajuda">Fica salva só neste aparelho.</span>
            </label>
            <div className="linha-botoes">
              <Botao type="submit" disabled={!nomeVisao.trim()}>Salvar</Botao>
              <Botao variante="discreto" onClick={() => setNomeVisao(null)}>Cancelar</Botao>
            </div>
          </form>
        )}
</Filtros>

      {!pessoas ? (
        <Carregando falhou={falhou} oQue="as pessoas" />
      ) : pessoas.length === 0 ? (
        <EstadoVazio icone="pessoas" titulo={`Ninguém ${doGrupo(grupo)} em ${ano} ainda`}
          acao={usaDados ? <Link to={`/dados?grupo=${grupo}`} className="fnl-btn fnl-btn--principal">Ir para Dados</Link> : undefined}>
          {usaDados ? 'Conecte a planilha das inscrições em Dados ou cadastre as pessoas uma a uma.' : editar ? 'Cadastre as pessoas uma a uma. A planilha quem traz é a coordenação.' : 'Quando a coordenação cadastrar as pessoas, elas aparecem aqui.'}
        </EstadoVazio>
      ) : (
        <>
          <div className="pessoas-contagem">
            <p className="apoio" role="status"><strong>{filtradas.length}</strong> {filtradas.length === 1 ? 'pessoa' : 'pessoas'}{f.busca.trim() ? ` de ${semBusca}` : ''}{fotos && filtradas.length > 0 && `, ${nomeRecorte(por)}`}</p>
            {modoAjuste ? <Botao variante="secundario" onClick={() => v.setAjustando(false)}>Terminar ajustes</Botao> : (editar || filtradas.length > 0) && (
              <MaisOpcoes>
                {fotos && filtradas.length > 0 && <OpcoesDeFoto v={v} podeAjustar={editar && comFoto > 0} />}
                {filtradas.length > 0 && <button type="button" onClick={baixar}><Icone nome="baixar" />Baixar planilha</button>}
                {editar && <Link to="conferir"><Icone nome="pessoas" />Repetidas e irmãos</Link>}
              </MaisOpcoes>
            )}
          </div>
          {v.preparando && <p className="apoio nao-imprimir" role="status">Preparando as fotos…</p>}
          {filtradas.length === 0 ? (
            <EstadoVazio icone="busca" titulo="Ninguém encontrado" acao={<Botao variante="secundario" onClick={() => setF(INICIAL)}>Limpar busca e filtros</Botao>}>
              Confira o nome ou tire algum filtro.{podeVerEquipe(perfil, grupo) && <> Quem serve fica em <Link to={`/g/${grupo}/equipe`}>Servos</Link>.</>}
            </EstadoVazio>
          ) : fotos ? (v.pessoas ? (
            <>
              <p className="apoio nao-imprimir">{comFoto} com foto. Quem não tem acesso à pasta de fotos no Drive vê só a inicial.</p>
              <GradeFotos grupo={grupo} ano={ano} lista={lista} recorte={recorte} ajustando={modoAjuste} />
            </>
          ) : <Carregando falhou={v.falhou} oQue="as fotos" />) : (
            <ul className="lista-servos lista-pessoas" aria-label={`${filtradas.length} pessoas`}>
              {filtradas.slice(0, mostrar).map((p) => (
                <li key={p.id}>
                  <Link to={p.id} className="lista-servos__linha">
                    <span className="lista-servos__pessoa">
                      <span className="fnl-chamada__nome">{p.nome}</span>
                      <span className="fnl-chamada__apoio">
                        {descricao(p, contatos)}
                      </span>
                    </span>
                    <Icone nome="seta" className="lista-servos__seta" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {!fotos && filtradas.length > mostrar && (
            <Botao variante="secundario" onClick={() => setMostrar((m) => m + POR_PAGINA)}>Mostrar mais ({filtradas.length - mostrar})</Botao>
          )}
        </>
      )}
    </div>
  );
}

/** O motivo da saída pode ser pessoal: só para quem vê contatos. */
function descricao(p: PessoaLista, verMotivo: boolean): string {
  const partes: string[] = [];
  if (p.idade != null) partes.push(formatarIdade(p.idade));
  if (p.anoEscolar) partes.push(p.anoEscolar);
  if (p.situacao === 'saiu') partes.push(`Saiu${p.saida?.data ? ` em ${formatarData(p.saida.data)}` : ''}${verMotivo && p.saida?.motivo ? ` (${p.saida.motivo})` : ''}`);
  else if (p.situacao === 'crismado') partes.push('Crismou');
  if (p.vinculos.includes('equipe')) partes.push(p.ministerios.length ? `Servo · ${p.ministerios.join(', ')}` : 'Servo');
  if (p.vinculos.includes('retiro') && !p.vinculos.includes('turma')) partes.push('Retiro');
  if (p.vinculos.includes('celula')) partes.push('Célula');
  return partes.join(' · ');
}

