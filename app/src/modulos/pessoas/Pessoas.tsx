import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useAvisoTemporario } from '../../design-system/avisoTemporario';
import { Aviso, Botao, EstadoVazio, Seletor } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { baixarArquivo } from '../../core/arquivos';
import { hojeIso } from '../../core/datas';
import { gerarCsv } from '../../core/importacao/planilha';
import { buscaCombina } from '../../core/importacao/texto';
import { NOME_PARTICIPANTE, doGrupo, type PessoaLista, type SlugGrupo } from '../../core/dados/tipos';
import { podeEditarPessoas, podeVerContatos } from '../../core/permissoes/perfis';
import type { ListaEscolhida } from '../carometro/regras';
import { semelhantes } from './semelhantes';
import { formatarData, formatarTelefone, formatarIdade } from './formato';

interface Filtros { busca: string; vinculo: 'todos' | 'turma' | 'equipe' | 'retiro'; situacao: 'atuais' | 'sairam' | 'todas'; casa: string; anoEscolar: string }
const INICIAL: Filtros = { busca: '', vinculo: 'todos', situacao: 'atuais', casa: 'todas', anoEscolar: 'todos' };
interface Visao { nome: string; filtros: Omit<Filtros, 'busca'> }

const POR_PAGINA = 100;
const chaveVisoes = (g: SlugGrupo) => `fanuel.visoesPessoas.${g}`;
function lerVisoes(g: SlugGrupo): Visao[] {
  try { return JSON.parse(localStorage.getItem(chaveVisoes(g)) ?? '[]') as Visao[]; } catch { return []; }
}
function gravarVisoes(g: SlugGrupo, v: Visao[]) {
  try { localStorage.setItem(chaveVisoes(g), JSON.stringify(v)); } catch { /* sem armazenamento: vale só nesta visita */ }
}

const nomeCasa = (c: NonNullable<PessoaLista['casa']>) => `${c.nome}${c.subdivisao ? ` · ${c.subdivisao === 'claro' ? 'Claro' : 'Escuro'}` : ''}`;

function passa(p: PessoaLista, f: Filtros): boolean {
  if (f.vinculo !== 'todos' && !p.vinculos.includes(f.vinculo)) return false;
  if (f.situacao === 'atuais' && p.situacao === 'saiu') return false;
  if (f.situacao === 'sairam' && p.situacao !== 'saiu') return false;
  if (f.casa !== 'todas' && (!p.casa || nomeCasa(p.casa) !== f.casa)) return false;
  if (f.anoEscolar !== 'todos' && p.anoEscolar !== f.anoEscolar) return false;
  return buscaCombina(f.busca, p.nomeBusca);
}

/** Pessoas do grupo no ano: turma, equipe e quem está nos retiros. Busca tolerante, filtros e visões salvas. */
export function Pessoas({ grupo }: { grupo: SlugGrupo }) {
  const { dados, versao, ano, perfil } = useApp();
  const navegar = useNavigate();
  const local = useLocation();
  const [pessoas, setPessoas] = useState<PessoaLista[] | null>(null);
  const [f, setF] = useState<Filtros>(INICIAL);
  const [mostrar, setMostrar] = useState(POR_PAGINA);
  const [verFiltros, setVerFiltros] = useState(false);
  const [visoes, setVisoes] = useState<Visao[]>(() => lerVisoes(grupo));
  const [nomeVisao, setNomeVisao] = useState<string | null>(null);
  const [apagada, setApagada] = useAvisoTemporario((local.state as { apagada?: { id: string; nome: string } } | null)?.apagada);

  useEffect(() => { setPessoas(null); dados.pessoasDoGrupo(grupo, ano).then(setPessoas); }, [dados, versao, grupo, ano]);
  useEffect(() => { setMostrar(POR_PAGINA); }, [f]);

  const casas = useMemo(() => [...new Set((pessoas ?? []).flatMap((p) => (p.casa ? [nomeCasa(p.casa)] : [])))].sort(), [pessoas]);
  const anosEscolares = useMemo(() => [...new Set((pessoas ?? []).flatMap((p) => (p.anoEscolar ? [p.anoEscolar] : [])))]
    .sort((a, b) => a.localeCompare(b, 'pt-BR', { numeric: true })), [pessoas]);
  const filtradas = useMemo(() => (pessoas ?? []).filter((p) => passa(p, f)), [pessoas, f]);
  // Total sem a busca: "3 pessoas de 684" compara com o que os filtros mostram, não com todo mundo.
  const semBusca = useMemo(() => (pessoas ?? []).filter((p) => passa(p, { ...f, busca: '' })).length, [pessoas, f]);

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
  const contatos = podeVerContatos(perfil);
  const turma = NOME_PARTICIPANTE[grupo];
  const set = <K extends keyof Filtros>(k: K, v: Filtros[K]) => setF((x) => ({ ...x, [k]: v }));
  const ativos = (['vinculo', 'situacao', 'casa', 'anoEscolar'] as const).filter((k) => f[k] !== INICIAL[k]).length;
  const mudou = JSON.stringify(f) !== JSON.stringify(INICIAL);

  const fecharApagada = () => { setApagada(null); navegar('.', { replace: true, state: null }); };

  const desfazerApagar = async () => {
    if (!apagada) return;
    await dados.restaurarPessoa(apagada.id);
    fecharApagada();
    setPessoas(null);
    setPessoas(await dados.pessoasDoGrupo(grupo, ano));
  };

  const salvarVisao = () => {
    const nome = nomeVisao?.trim();
    if (!nome) return;
    const { busca: _busca, ...filtros } = f;
    void _busca;
    const nova = [...visoes.filter((v) => v.nome !== nome), { nome, filtros }];
    setVisoes(nova); gravarVisoes(grupo, nova); setNomeVisao(null);
  };
  const apagarVisao = (nome: string) => {
    const nova = visoes.filter((v) => v.nome !== nome);
    setVisoes(nova); gravarVisoes(grupo, nova);
  };

  const baixar = () => {
    const cab = ['Nome', 'Idade', 'Ano escolar', 'Situação', 'Saiu em', ...(contatos ? ['Motivo da saída'] : []), 'Equipe', 'Casa', ...(contatos ? ['Celular'] : [])];
    const linhas = filtradas.map((p) => [
      p.nome, p.idade, p.anoEscolar, p.situacao === 'saiu' ? 'Saiu' : p.situacao === 'crismado' ? 'Crismou' : p.vinculos.includes('turma') ? turma.um : '', formatarData(p.saida?.data), ...(contatos ? [p.saida?.motivo] : []),
      p.ministerios.join(', ') || (p.vinculos.includes('equipe') ? 'Equipe' : ''), p.casa ? nomeCasa(p.casa) : '', ...(contatos ? [formatarTelefone(p.telefone)] : []),
    ]);
    baixarArquivo(`pessoas-${grupo}-${ano}-${hojeIso()}.csv`, gerarCsv(cab, linhas), 'text/csv;charset=utf-8');
  };

  return (
    <div className="tela">
      <div>
        <h1 className="titulo-1" style={{ margin: 0 }}>Pessoas</h1>
        <p className="apoio">{turma.varios}, equipe e quem foi aos retiros {doGrupo(grupo)} em {ano}. Toque num nome para ver a ficha.</p>
      </div>

      {apagada && (
        <div className="aviso-flutuante">
          <Aviso tipo="sucesso" titulo={`A ficha de ${apagada.nome} foi apagada`}
            acao={<Botao variante="secundario" onClick={desfazerApagar}>Desfazer</Botao>} aoFechar={fecharApagada}>
            Se foi sem querer, toque em Desfazer.
          </Aviso>
        </div>
      )}

      {editar && (
        <div className="linha-botoes">
          <Link to="nova" className="fnl-btn fnl-btn--principal"><Icone nome="mais" />Nova pessoa</Link>
          <Link to="importar" className="fnl-btn fnl-btn--secundario"><Icone nome="upload" />Importar planilha</Link>
          <Link to="planilhas" className="fnl-btn fnl-btn--secundario"><Icone nome="trocar" />Planilhas conectadas</Link>
          <Link to="conferir" className="fnl-btn fnl-btn--secundario"><Icone nome="pessoas" />Repetidas e irmãos</Link>
        </div>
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

      <section className="cartao filtros" aria-label="Busca e filtros">
        <label className="fnl-campo filtros__busca" htmlFor="busca-pessoa">
          <span className="fnl-campo__rotulo">Buscar pelo nome</span>
          <input id="busca-pessoa" className="fnl-campo__entrada" type="search" value={f.busca} onChange={(e) => set('busca', e.target.value)}
            placeholder="Ex.: Ana Souza" autoComplete="off" />
          <span className="fnl-campo__ajuda">Pode digitar só o começo ou com erro: “gabriella” acha “Gabriela”.</span>
        </label>
        <button type="button" className="fnl-btn fnl-btn--secundario filtros__alternar" aria-expanded={verFiltros} onClick={() => setVerFiltros((v) => !v)}>
          {verFiltros ? 'Esconder filtros' : `Filtros${ativos ? ` (${ativos})` : ''}`}
        </button>
        <div className={`filtros__mais${verFiltros ? ' filtros__mais--aberto' : ''}`}>
          <Seletor id="f-vinculo" rotulo="Quem" valor={f.vinculo} aoMudar={(v) => set('vinculo', v as Filtros['vinculo'])}
            opcoes={[['todos', 'Todo mundo'], ['turma', turma.varios], ['equipe', 'Equipe (servos)'], ['retiro', 'Em retiros do ano']]} />
          <Seletor id="f-situacao" rotulo="Situação" valor={f.situacao} aoMudar={(v) => set('situacao', v as Filtros['situacao'])}
            opcoes={[['atuais', 'Sem quem saiu'], ['sairam', 'Só quem saiu'], ['todas', 'Todas']]} />
          {casas.length > 0 && (
            <Seletor id="f-casa" rotulo="Casa" valor={f.casa} aoMudar={(v) => set('casa', v)} opcoes={[['todas', 'Todas as casas'], ...casas.map((c) => [c, c] as [string, string])]} />
          )}
          {anosEscolares.length > 0 && (
            <Seletor id="f-ano-escolar" rotulo="Ano escolar" valor={f.anoEscolar} aoMudar={(v) => set('anoEscolar', v)}
              opcoes={[['todos', 'Todos os anos escolares'], ...anosEscolares.map((a) => [a, a] as [string, string])]} />
          )}
        </div>
        <div className="linha-botoes">
          {mudou && <button type="button" className="fnl-btn fnl-btn--discreto" onClick={() => setF(INICIAL)}>Limpar filtros</button>}
          {ativos > 0 && nomeVisao === null && <button type="button" className="fnl-btn fnl-btn--discreto" onClick={() => setNomeVisao('')}>Salvar esta visão</button>}
        </div>
        {nomeVisao !== null && (
          <form className="visoes__salvar" onSubmit={(e) => { e.preventDefault(); salvarVisao(); }}>
            <label className="fnl-campo" htmlFor="nome-visao">
              <span className="fnl-campo__rotulo">Nome da visão</span>
              <input id="nome-visao" className="fnl-campo__entrada" value={nomeVisao} onChange={(e) => setNomeVisao(e.target.value)} placeholder="Ex.: Casa Cruz sem quem saiu" autoFocus />
              <span className="fnl-campo__ajuda">Fica salva só neste aparelho.</span>
            </label>
            <div className="linha-botoes">
              <Botao type="submit" disabled={!nomeVisao.trim()}>Salvar</Botao>
              <Botao variante="discreto" onClick={() => setNomeVisao(null)}>Cancelar</Botao>
            </div>
          </form>
        )}
      </section>

      {!pessoas ? (
        <p className="carregando">Carregando…</p>
      ) : pessoas.length === 0 ? (
        <EstadoVazio icone="pessoas" titulo={`Ninguém ${doGrupo(grupo)} em ${ano} ainda`}
          acao={editar ? <Link to="importar" className="fnl-btn fnl-btn--principal">Importar planilha</Link> : undefined}>
          {editar ? 'Importe as respostas do formulário de inscrição ou cadastre as pessoas uma a uma.' : 'Quando a coordenação cadastrar as pessoas, elas aparecem aqui.'}
        </EstadoVazio>
      ) : (
        <>
          <div className="pessoas-contagem">
            <p className="apoio" role="status"><strong>{filtradas.length}</strong> {filtradas.length === 1 ? 'pessoa' : 'pessoas'}{f.busca.trim() ? ` de ${semBusca}` : ''}</p>
            {filtradas.length > 0 && <Botao variante="discreto" icone="equipe" className="pessoas-baixar"
              onClick={() => navegar(`/g/${grupo}/carometro`, { state: { ids: filtradas.map((p) => p.id), origem: 'Pessoas', por: f.vinculo === 'equipe' ? 'ministerio' : f.casa !== 'todas' ? 'casa' : undefined } satisfies ListaEscolhida })}>Ver no carômetro</Botao>}
            {filtradas.length > 0 && <Botao variante="discreto" icone="baixar" onClick={baixar}>Baixar planilha</Botao>}
          </div>
          {filtradas.length === 0 ? (
            <EstadoVazio icone="busca" titulo="Ninguém encontrado" acao={<Botao variante="secundario" onClick={() => setF(INICIAL)}>Limpar busca e filtros</Botao>}>
              Confira o nome ou tire algum filtro.
            </EstadoVazio>
          ) : (
            <ul className="lista-servos lista-pessoas" aria-label={`${filtradas.length} pessoas`}>
              {filtradas.slice(0, mostrar).map((p) => (
                <li key={p.id}>
                  <Link to={p.id} className="lista-servos__linha">
                    <span className="lista-servos__pessoa">
                      <span className="fnl-chamada__nome">{p.nome}</span>
                      <span className="fnl-chamada__apoio">
                        {descricao(p, turma.um, contatos)}
                        {p.casa && <span className="lista-pessoas__casa">{' · '}<span className="fnl-casa__cor" style={{ background: `var(--${p.casa.cor})` }} aria-hidden="true" />{nomeCasa(p.casa)}</span>}
                      </span>
                    </span>
                    <Icone nome="seta" className="lista-servos__seta" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {filtradas.length > mostrar && (
            <Botao variante="secundario" onClick={() => setMostrar((m) => m + POR_PAGINA)}>Mostrar mais ({filtradas.length - mostrar})</Botao>
          )}
        </>
      )}
    </div>
  );
}

/** O motivo da saída pode ser pessoal: só para quem vê contatos. */
function descricao(p: PessoaLista, umDaTurma: string, verMotivo: boolean): string {
  const partes: string[] = [];
  if (p.idade != null) partes.push(formatarIdade(p.idade));
  if (p.anoEscolar) partes.push(p.anoEscolar);
  if (p.situacao === 'saiu') partes.push(`Saiu${p.saida?.data ? ` em ${formatarData(p.saida.data)}` : ''}${verMotivo && p.saida?.motivo ? ` (${p.saida.motivo})` : ''}`);
  else if (p.situacao === 'crismado') partes.push('Crismou');
  else if (p.vinculos.includes('turma')) partes.push(umDaTurma);
  if (p.vinculos.includes('equipe')) partes.push(p.ministerios.length ? `Servo · ${p.ministerios.join(', ')}` : 'Equipe');
  else if (!p.vinculos.includes('turma') && p.vinculos.includes('retiro')) partes.push('Retiro');
  return partes.join(' · ');
}

