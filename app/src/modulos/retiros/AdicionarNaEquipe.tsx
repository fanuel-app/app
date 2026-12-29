import { useEffect, useMemo, useState } from 'react';
import { Aviso, Botao, CampoBusca, Carregando, ChaveVista, EstadoVazio } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { doGrupo, nomeDoGrupo, type EquipeDoGrupo, type FuncaoNoRetiro, type LugarNoRetiro, type PessoaParaRetiro, type RetiroComInscritos, type SlugGrupo } from '../../core/dados/tipos';
import { textoDoErro } from '../../core/erros';
import { plural } from '../../core/plural';
import { useBusca } from '../../core/useBusca';
import { secoes } from '../equipe/regras';
import { arrumarNome, lerTelefone } from '../pessoas/campos';
import { formatarIdade } from '../pessoas/formato';
import { validarPessoa } from '../pessoas/schemas';
import '../equipe/equipe.css';
import { EscolherFuncoes } from './EscolherFuncoes';
import type { MudancaNaEquipe } from './EquipeRetiro';

type Vista = 'grupo' | 'convidado';
type Adicionar = (preparar: () => Promise<LugarNoRetiro[]>) => Promise<void>;
interface Props { retiro: RetiroComInscritos; equipe: EquipeDoGrupo; adicionar: Adicionar; ocupado: boolean }

/** Adicionar à equipe do retiro: os servos do grupo, já marcados, ou alguém de fora. */
export function AdicionarNaEquipe({ grupo, retiro, aoVoltar, aoAdicionar }: {
  grupo: SlugGrupo; retiro: RetiroComInscritos; aoVoltar: () => void; aoAdicionar: (feito: MudancaNaEquipe) => Promise<void>;
}) {
  const { dados, atualizarEstado } = useApp();
  const [vista, setVista] = useState<Vista>('grupo');
  const [equipe, setEquipe] = useState<EquipeDoGrupo | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const { falhou, buscar } = useBusca();
  useEffect(() => buscar(dados.equipeDoGrupo(grupo, retiro.ano), setEquipe), [buscar, dados, grupo, retiro.ano]);

  const adicionar: Adicionar = async (preparar) => {
    setErro(null);
    setOcupado(true);
    try {
      const itens = await preparar();
      const antes = await dados.mudarEquipeDoRetiro(retiro.id, itens);
      await atualizarEstado();
      await aoAdicionar({ texto: `${plural(itens.length, 'pessoa entrou', 'pessoas entraram')} na equipe do retiro`, antes });
    } catch (e) { setErro(textoDoErro(e)); setOcupado(false); }
  };

  return (
    <div className="tela">
      <button type="button" className="voltar" onClick={aoVoltar}><Icone nome="voltar" />Equipe</button>
      <h1 className="titulo-1" style={{ margin: 0 }}>Adicionar à equipe</h1>
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      <ChaveVista<Vista> rotulo="Quem adicionar" valor={vista} aoMudar={setVista} opcoes={[['grupo', `${doGrupo(grupo)[0].toUpperCase()}${doGrupo(grupo).slice(1)}`], ['convidado', 'Convidado']]} />
      {falhou || !equipe ? <Carregando falhou={falhou} oQue="a equipe" /> : vista === 'grupo'
        ? <DoGrupo retiro={retiro} equipe={equipe} adicionar={adicionar} ocupado={ocupado} />
        : <Convidado grupo={grupo} retiro={retiro} equipe={equipe} adicionar={adicionar} ocupado={ocupado} />}
    </div>
  );
}

/** Os servos do ano que ainda não estão no retiro, por ministério. Cada um entra com o ministério em que serve. */
function DoGrupo({ retiro, equipe, adicionar, ocupado }: Props) {
  const partes = useMemo(() => {
    const ja = new Set([...retiro.equipe, ...retiro.inscritos].map((p) => p.id));
    return secoes({ ...equipe, membros: equipe.membros.filter((m) => !ja.has(m.pessoaId)) }).filter((s) => s.membros.length > 0);
  }, [equipe, retiro]);
  const [fora, setFora] = useState<Set<string>>(new Set());
  const [aberta, setAberta] = useState<string | null>(null);
  const marcar = (ids: string[], entra: boolean) => setFora((f) => { const n = new Set(f); for (const id of ids) if (entra) n.delete(id); else n.add(id); return n; });

  const funcoes = new Map<string, FuncaoNoRetiro[]>();
  for (const s of partes) for (const m of s.membros) {
    if (fora.has(m.pessoaId)) continue;
    funcoes.set(m.pessoaId, [...(funcoes.get(m.pessoaId) ?? []), ...(s.ministerio ? [{ ministerioId: s.ministerio.id, nome: s.ministerio.nome }] : [])]);
  }
  if (partes.length === 0) {
    return equipe.membros.length > 0
      ? <EstadoVazio icone="check" titulo="Todos os servos já estão no retiro" />
      : <EstadoVazio icone="cruz" titulo={`A equipe de ${retiro.ano} ainda não foi montada`}>Ela é montada na aba Servos.</EstadoVazio>;
  }
  return (
    <>
      <p className="apoio" style={{ margin: 0 }}>Já vêm todos marcados, cada um no seu ministério. Desmarque quem não vai.</p>
      <ul className="lista-servos">
        {partes.map((s) => {
          const ids = s.membros.map((m) => m.pessoaId);
          const vao = ids.filter((id) => !fora.has(id)).length;
          const estaAberta = aberta === s.nome;
          return (
            <li key={s.nome}>
              <button type="button" className="lista-servos__linha retiros__funcao" aria-expanded={estaAberta} onClick={() => setAberta(estaAberta ? null : s.nome)}>
                <span className="lista-servos__pessoa fnl-chamada__nome">{s.nome}</span>
                <span className="apoio">{vao} de {ids.length}</span>
                <Icone nome="seta" className={`lista-servos__seta${estaAberta ? ' lista-servos__seta--aberta' : ''}`} />
              </button>
              {estaAberta && (
                <div className="lista-servos__detalhe">
                  <ul className="equipe__lista">
                    {s.membros.map((m) => (
                      <li key={m.id} className="equipe__linha">
                        <label className="equipe__escolha">
                          <input type="checkbox" checked={!fora.has(m.pessoaId)} onChange={(e) => marcar([m.pessoaId], e.target.checked)} />
                          <span className="fnl-chamada__nome">{m.nome}</span>
                        </label>
                      </li>
                    ))}
                  </ul>
                  <div><Botao variante="discreto" onClick={() => marcar(ids, vao === 0)}>{vao === 0 ? 'Marcar todos' : 'Desmarcar todos'}</Botao></div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <div><Botao disabled={ocupado || funcoes.size === 0} onClick={() => adicionar(async () => [...funcoes].map(([pessoaId, f]) => ({ pessoaId, funcoes: f })))}>Adicionar {plural(funcoes.size, 'pessoa', 'pessoas')}</Botao></div>
    </>
  );
}

/** Alguém de fora: procura em todo o Fanuel ou cria a ficha na hora. */
function Convidado({ grupo, retiro, equipe, adicionar, ocupado }: Props & { grupo: SlugGrupo }) {
  const { dados } = useApp();
  const [texto, setTexto] = useState('');
  const [achadas, setAchadas] = useState<PessoaParaRetiro[] | null>(null);
  const [escolhidas, setEscolhidas] = useState<Map<string, PessoaParaRetiro>>(new Map());
  const [funcoes, setFuncoes] = useState<FuncaoNoRetiro[]>([]);
  const [nova, setNova] = useState<{ nome: string; telefone: string } | null>(null);
  const [erros, setErros] = useState<Record<string, string | undefined>>({});
  useEffect(() => {
    if (texto.trim().length < 2) { setAchadas(null); return; }
    let vale = true;
    const t = setTimeout(() => { dados.buscarParaRetiro(retiro.id, texto).then((r) => { if (vale) setAchadas(r); }).catch(console.error); }, 200);
    return () => { vale = false; clearTimeout(t); };
  }, [dados, retiro.id, texto]);

  // Escolher limpa a busca: ficam à vista só os escolhidos e as funções, e dá para procurar outro nome.
  const alternar = (p: PessoaParaRetiro) => {
    if (!escolhidas.has(p.id)) setTexto('');
    setEscolhidas((m) => { const n = new Map(m); if (n.has(p.id)) n.delete(p.id); else n.set(p.id, p); return n; });
  };
  const lista = [...escolhidas.values(), ...(achadas ?? []).filter((p) => !escolhidas.has(p.id))];

  const salvar = () => {
    if (!nova) { void adicionar(async () => [...escolhidas.keys()].map((pessoaId) => ({ pessoaId, funcoes }))); return; }
    const ficha = { nome: arrumarNome(nova.nome), telefone: lerTelefone(nova.telefone) };
    const v = validarPessoa(ficha);
    const e = v.ok ? {} : v.erros;
    setErros(e);
    if (v.ok) void adicionar(async () => [{ pessoaId: await dados.criarPessoa(ficha, grupo, retiro.ano, 'convidado'), funcoes }]);
  };

  return (
    <>
      <section className="cartao retiros__escolha">
        {nova ? (
          <>
            {([['nome', 'Nome completo', 'text'], ['telefone', 'Celular (opcional)', 'tel']] as const).map(([k, rotulo, tipo]) => (
              <label key={k} className={`fnl-campo${erros[k] ? ' fnl-campo--erro' : ''}`}>
                <span className="fnl-campo__rotulo">{rotulo}</span>
                <input type={tipo} className="fnl-campo__entrada" value={nova[k]} onChange={(e) => setNova({ ...nova, [k]: e.target.value })} autoComplete="off" aria-invalid={!!erros[k]} />
                {erros[k] && <span className="fnl-campo__ajuda">{erros[k]}</span>}
              </label>
            ))}
          </>
        ) : (
          <>
            <CampoBusca id="retiro-convidado" valor={texto} aoMudar={setTexto} exemplo="Ex.: Ana Souza" />
            {achadas?.length === 0 && <p className="apoio" style={{ margin: 0 }}>Ninguém encontrado, ou a pessoa já está no retiro.</p>}
            {lista.length > 0 && (
              <ul className="equipe__lista" aria-label="Pessoas encontradas">
                {lista.map((p) => (
                  <li key={p.id} className="equipe__linha">
                    <label className="equipe__escolha">
                      <input type="checkbox" checked={escolhidas.has(p.id)} onChange={() => alternar(p)} />
                      <span className="equipe__pessoa">
                        <span className="fnl-chamada__nome">{p.nome}</span>
                        <span className="fnl-chamada__apoio">{[p.idade == null ? 'Sem idade' : formatarIdade(p.idade), ...p.serveEm.map(nomeDoGrupo)].join(' · ')}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </>
        )}
        {(nova || escolhidas.size > 0) && <EscolherFuncoes titulo="O que vai fazer" ministerios={equipe.ministerios} valor={funcoes} aoMudar={setFuncoes} />}
      </section>
      <div className="linha-botoes">
        <Botao disabled={ocupado || (nova ? !nova.nome.trim() : escolhidas.size === 0)} onClick={salvar}>{nova ? 'Criar ficha e adicionar' : 'Adicionar à equipe'}</Botao>
        {nova
          ? <Botao variante="discreto" onClick={() => { setNova(null); setErros({}); }}>Voltar para a busca</Botao>
          : <Botao variante="discreto" onClick={() => { setNova({ nome: texto, telefone: '' }); setEscolhidas(new Map()); }}>Não está no app? Criar ficha</Botao>}
      </div>
    </>
  );
}
