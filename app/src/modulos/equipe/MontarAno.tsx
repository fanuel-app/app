import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAvisoTemporario } from '../../design-system/avisoTemporario';
import { Aviso, Botao, EstadoVazio, EtiquetaGrupo, Filtros, Seletor } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { textoDoErro } from '../../core/erros';
import { CabecalhoPagina } from '../../core/layout/CabecalhoPagina';
import { normalizar } from '../../core/importacao/texto';
import { podeEditarEquipe } from '../../core/permissoes/perfis';
import {
  GRUPOS, NOME_PAPEL, NOME_RECOMENDACAO, nomeDoGrupo,
  type Condicao, type LinhaEquipe, type PessoaMontagem, type ResumoEquipe, type RetiroInfo, type SlugGrupo,
} from '../../core/dados/tipos';
import { LinhaCondicao } from '../filtros/LinhaCondicao';
import { carregarFiltrosSalvos, descreverFiltro, type FiltroSalvo } from '../filtros/condicoes';
import { filtrarMontagem, type Lista } from './regras';
import './equipe.css';

const LISTAS: [Lista, string][] = [['serviram', 'Serviram no ano passado'], ['novos', 'Novos: líderes de célula']];

/** Núcleo: montar as equipes de todos os grupos para o ano, olhando quem serviu no ano anterior e os servos novos. */
export function MontarAno() {
  const { dados, versao, ano, perfil, atualizarEstado } = useApp();
  const editaveis = GRUPOS.filter((g) => perfil && podeEditarEquipe(perfil, g.slug)).map((g) => g.slug);
  const [lista, setLista] = useState<PessoaMontagem[] | null>(null);
  const [resumo, setResumo] = useState<ResumoEquipe[]>([]);
  const [listas, setListas] = useState<Lista[]>(['serviram']);
  const [busca, setBusca] = useState('');
  const [soSemEquipe, setSoSemEquipe] = useState(false);
  const [grupoAntes, setGrupoAntes] = useState<'todos' | SlugGrupo>('todos');
  const [condicoes, setCondicoes] = useState<Condicao[]>([{ tipo: 'conduziu_celula', ano: ano - 1 }]);
  const [salvos, setSalvos] = useState<FiltroSalvo[]>([]);
  const [salvosMarcados, setSalvosMarcados] = useState<string[]>([]);
  const [montando, setMontando] = useState(false);
  // Pessoas de cada filtro ativo: 'novo' (o que está sendo montado) e os salvos marcados, pelo id.
  const [resultados, setResultados] = useState<Record<string, PessoaMontagem[]>>({});
  const [nomeNovo, setNomeNovo] = useState('');
  const [retiros, setRetiros] = useState<RetiroInfo[]>([]);
  const [anosDados, setAnosDados] = useState<number[]>([]);
  const [feito, setFeito] = useAvisoTemporario<{ texto: string; antes: LinhaEquipe[] }>();
  const [erro, setErro] = useState<string | null>(null);
  const [concluida, setConcluida] = useState(false);

  useEffect(() => {
    Promise.all([dados.montagemDoAno(ano), dados.resumoEquipes(ano)]).then(([l, r]) => { setLista(l); setResumo(r); }, () => setErro('Não consegui abrir esta tela. Recarregue a página.'));
  }, [dados, ano, versao]);
  useEffect(() => { dados.montagemConcluida(ano).then(setConcluida); }, [dados, ano, versao]);
  useEffect(() => { Promise.all([dados.retiros(), dados.anos()]).then(([r, a]) => { setRetiros(r); setAnosDados(a); }); }, [dados, versao]);
  useEffect(() => { setCondicoes([{ tipo: 'conduziu_celula', ano: ano - 1 }]); }, [ano]);
  useEffect(() => { carregarFiltrosSalvos(dados).then(setSalvos, () => setSalvos([])); }, [dados, versao]);
  useEffect(() => {
    const ativos: [string, Condicao[], FiltroSalvo['modo']][] = [
      ...salvos.filter((f) => salvosMarcados.includes(f.id)).map((f) => [f.id, f.condicoes, f.modo] as [string, Condicao[], FiltroSalvo['modo']]),
      ...(montando ? [['novo', condicoes, 'todas'] as [string, Condicao[], FiltroSalvo['modo']]] : []),
    ];
    let vivo = true;
    (async () => {
      const r: Record<string, PessoaMontagem[]> = {};
      for (const [id, cs, modo] of ativos) {
        const achadas = cs.length ? await dados.buscarPorCondicoes(cs, modo, ano) : [];
        r[id] = achadas.length ? await dados.montagemDoAno(ano, achadas.map((p) => p.pessoaId)) : [];
      }
      if (vivo) setResultados(r);
    })();
    return () => { vivo = false; };
  }, [dados, salvos, salvosMarcados, montando, condicoes, ano, versao]);

  const visiveis = useMemo(
    () => {
      // Quem só aparece pelo filtro pode não estar na lista base (não serviu nem foi líder de célula).
      const base = new Map((lista ?? []).map((p) => [p.pessoaId, p]));
      const doFiltro = Object.values(resultados).flat();
      for (const p of doFiltro) if (!base.has(p.pessoaId)) base.set(p.pessoaId, p);
      const pessoas = [...base.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
      const comFiltro: Lista[] = Object.keys(resultados).length ? [...listas, 'filtro'] : listas;
      return filtrarMontagem(pessoas, { listas: comFiltro, doFiltro: doFiltro.map((p) => p.pessoaId), busca: normalizar(busca.trim()), soSemEquipe, grupoAntes });
    },
    [listas, lista, resultados, busca, soSemEquipe, grupoAntes]);

  const salvar = async () => {
    const novo: FiltroSalvo = { id: crypto.randomUUID(), nome: nomeNovo.trim(), condicoes, modo: 'todas' };
    try { await dados.salvarFiltro(novo); } catch { setErro('Não consegui salvar o filtro. Tente de novo.'); return; }
    setSalvos((l) => [...l, novo]); setNomeNovo('');
    // O filtro salvo passa a valer como os outros, já marcado.
    setSalvosMarcados((m) => [...m, novo.id]); setMontando(false);
  };

  /** Toque num círculo: põe a pessoa na equipe do grupo (sem ministério) ou tira, se ela já está. */
  const alternarGrupo = async (p: PessoaMontagem, g: SlugGrupo) => {
    setErro(null);
    const esta = p.agora.some((a) => a.grupo === g);
    const primeiro = p.nome.split(' ')[0];
    try {
      const antes = esta
        ? await dados.tirarDaEquipe(g, ano, [p.pessoaId])
        : await dados.adicionarNaEquipe(g, ano, [{ pessoaId: p.pessoaId, ministerioId: null, papel: 'servo' }]);
      setFeito({ texto: `${primeiro} ${esta ? 'saiu da' : 'entrou na'} equipe de ${nomeDoGrupo(g)} ${ano}`, antes });
      await atualizarEstado();
    } catch (e) { setErro(textoDoErro(e)); }
  };
  /** Concluir tira o atalho do início do Núcleo; reabrir traz de volta. */
  const marcarConcluida = async (sim: boolean) => {
    setErro(null);
    try { await dados.concluirMontagem(ano, sim); await atualizarEstado(); } catch { setErro('Não consegui salvar. Tente de novo.'); }
  };
  const desfazer = async () => {
    if (!feito) return;
    try { await dados.desfazerEquipe(feito.antes); setFeito(null); await atualizarEstado(); } catch { setErro('Não consegui desfazer. Tente de novo.'); }
  };

  if (erro && !lista) return <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>;
  if (!lista) return <p className="carregando">Carregando…</p>;
  const pode = editaveis.length > 0;
  const contagem = (l: Lista) => filtrarMontagem(lista, { listas: [l], busca: '', soSemEquipe, grupoAntes: 'todos' }).length;
  const alternarLista = (l: Lista) => setListas((ls) => (ls.includes(l) ? ls.filter((x) => x !== l) : [...ls, l]));
  const alternarSalvo = (id: string) => setSalvosMarcados((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  const nadaEscolhido = listas.length === 0 && salvosMarcados.length === 0 && !montando;

  return (
    <div className="tela">
      {/* Depois de finalizadas, a mesma tela serve para ajustar: o título deixa de falar em montar. */}
      <CabecalhoPagina titulo={concluida ? `Equipes de ${ano}` : `Montar a equipe de ${ano}`}>
        Todos os grupos num lugar só: veja quem serviu em {ano - 1}, os servos novos e quem ainda não está em nenhuma equipe de {ano}.
        {pode ? '' : ' Quem monta é a coordenação geral de cada grupo e a do Fanuel.'}
      </CabecalhoPagina>
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}

      <section aria-label={`Equipes de ${ano}`} className="montar__grupos">
        {GRUPOS.map((g) => {
          const r = resumo.find((x) => x.grupo === g.slug);
          return (
            <Link key={g.slug} to={`/g/${g.slug}/equipe`} className="cartao montar__grupo">
              <EtiquetaGrupo grupo={g.slug}>{g.nome}</EtiquetaGrupo>
              <span className="titulo-3">{r?.servos ?? 0} {r?.servos === 1 ? 'servo' : 'servos'}</span>
              <span className={`apoio${r?.semMinisterio ? ' montar__alerta' : ''}`}>{r?.semMinisterio ? `${r.semMinisterio} sem ministério` : 'Abrir a equipe'}</span>
            </Link>
          );
        })}
      </section>

      <section className="cartao montar__listas" aria-label="Quem mostrar">
        <div>
          <h2 className="titulo-3" style={{ margin: 0 }}>Quem mostrar</h2>
          <p className="apoio" style={{ margin: 0 }}>Pode marcar mais de uma lista: aparecem todas as pessoas juntas.</p>
        </div>
        <div className="opcoes" role="group" aria-label="Listas">
          {LISTAS.map(([v, t]) => (
            <button key={v} type="button" className={`opcoes__item${listas.includes(v) ? ' opcoes__item--marcado' : ''}`} aria-pressed={listas.includes(v)} onClick={() => alternarLista(v)}>
              {listas.includes(v) && <Icone nome="check" />}{t} ({contagem(v)})
            </button>
          ))}
        </div>
        {salvos.length > 0 && (
          <div className="montar__salvos">
            <span className="fnl-campo__rotulo">Filtros criados</span>
            <div className="opcoes" role="group" aria-label="Filtros criados">
              {salvos.map((f) => {
                const marcado = salvosMarcados.includes(f.id);
                return (
                  <button key={f.id} type="button" className={`opcoes__item${marcado ? ' opcoes__item--marcado' : ''}`} aria-pressed={marcado} title={descreverFiltro(f, retiros)} onClick={() => alternarSalvo(f.id)}>
                    {marcado && <Icone nome="check" />}{f.nome}{marcado && resultados[f.id] ? ` (${resultados[f.id].length})` : ''}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {!montando && <div><Botao variante="discreto" icone="mais" onClick={() => setMontando(true)}>Novo filtro</Botao></div>}
      </section>

      {montando && (
        <section className="cartao montar__novo" aria-label="Novo filtro">
          <div className="montador__cab">
            <div>
              <h2 className="titulo-3" style={{ margin: 0 }}>Novo filtro</h2>
              <p className="apoio" style={{ margin: 0 }}>Quem atende a <strong>todas</strong> estas condições{resultados.novo ? `: ${resultados.novo.length} ${resultados.novo.length === 1 ? 'pessoa' : 'pessoas'}` : ''}.</p>
            </div>
            <Botao variante="discreto" onClick={() => setMontando(false)}>Fechar</Botao>
          </div>
          {condicoes.map((c, i) => (
            <LinhaCondicao key={i} indice={i} c={c} anos={anosDados} retiros={retiros}
              aoMudar={(x) => setCondicoes((l) => l.map((y, k) => (k === i ? x : y)))} aoRemover={() => setCondicoes((l) => l.filter((_, k) => k !== i))} />
          ))}
          <div className="linha-botoes">
            <Botao variante="secundario" onClick={() => setCondicoes((l) => [...l, { tipo: 'participou', grupo: 'goff', serie: 'qualquer', ano: ano - 1 }])}>Adicionar condição</Botao>
          </div>
          {condicoes.length > 0 && (
            <div className="montador__salvar">
              <label className="fnl-campo" htmlFor="montar-nome-filtro" style={{ flex: 1 }}>
                <span className="fnl-campo__rotulo">Nome do filtro (todo o Núcleo vê)</span>
                <input id="montar-nome-filtro" className="fnl-campo__entrada" value={nomeNovo} onChange={(e) => setNomeNovo(e.target.value)} placeholder="Ex.: Música da Persê" />
              </label>
              <Botao disabled={!nomeNovo.trim()} onClick={salvar}>Salvar filtro</Botao>
            </div>
          )}
        </section>
      )}

      <Filtros resumo={[busca.trim() && `busca “${busca.trim()}”`, grupoAntes !== 'todos' && `serviu em ${GRUPOS.find((g) => g.slug === grupoAntes)?.nome}`, soSemEquipe && 'só sem equipe']}
        aoLimpar={busca || grupoAntes !== 'todos' || soSemEquipe ? () => { setBusca(''); setGrupoAntes('todos'); setSoSemEquipe(false); } : undefined}>
        <label className="fnl-campo filtros__busca" htmlFor="montar-busca">
          <span className="fnl-campo__rotulo">Buscar pelo nome</span>
          <input id="montar-busca" className="fnl-campo__entrada" type="search" value={busca} onChange={(e) => setBusca(e.target.value)} />
        </label>
        {listas.includes('serviram') && (
          <Seletor id="montar-grupo-antes" rotulo={`Onde serviu em ${ano - 1}`} valor={grupoAntes} aoMudar={(v) => setGrupoAntes(v as 'todos' | SlugGrupo)}
            opcoes={[['todos', 'Todos os grupos'], ...GRUPOS.map((g) => [g.slug, g.nome] as [string, string])]} />
        )}
        <label className="filtros__marcar" htmlFor="montar-sem-equipe">
          <input id="montar-sem-equipe" type="checkbox" checked={soSemEquipe} onChange={(e) => setSoSemEquipe(e.target.checked)} />
          Só quem ainda não está em nenhuma equipe de {ano}
        </label>
</Filtros>

      {visiveis.length === 0 ? (
        <EstadoVazio icone="busca" titulo="Ninguém aqui">
          {nadaEscolhido ? 'Escolha pelo menos uma lista ou filtro em “Quem mostrar”.' : soSemEquipe ? `Todo mundo desta lista já está numa equipe de ${ano}. Desmarque “Só quem ainda não está em nenhuma equipe” para ver todos.` : 'Ninguém nesta lista.'}
        </EstadoVazio>
      ) : (
        <section className="cartao" aria-label={`${visiveis.length} pessoas`}>
          <p className="apoio">{visiveis.length} {visiveis.length === 1 ? 'pessoa' : 'pessoas'}</p>
          <ul className="equipe__lista">
            {visiveis.slice(0, 300).map((p) => {
              return (
                <li key={p.pessoaId} className="equipe__linha montar__linha">
                  <Linha p={p} ano={ano} rotulo={concluida ? `Equipes de ${ano}` : 'Montar a equipe'} />
                  <div className="montar__para" role="group" aria-label={`Equipes de ${ano} de ${p.nome}`}>
                    <span className="fnl-chamada__apoio">{ano}:</span>
                    {GRUPOS.map((g) => {
                      const esta = p.agora.some((a) => a.grupo === g.slug);
                      const mexe = editaveis.includes(g.slug);
                      return (
                        <button key={g.slug} type="button" className="montar__circulo" style={{ '--cor': `var(--grupo-${g.slug})` } as React.CSSProperties}
                          aria-pressed={esta} disabled={!mexe} title={g.nome} onClick={() => alternarGrupo(p, g.slug)}
                          aria-label={esta ? `Tirar da equipe de ${g.nome} ${ano}` : `Pôr na equipe de ${g.nome} ${ano}`}>
                          <span>{g.nome[0]}</span>
                        </button>
                      );
                    })}
                  </div>
                </li>
              );
            })}
          </ul>
          {visiveis.length > 300 && <p className="apoio">Mostrando as primeiras 300. Use a busca para achar alguém.</p>}
        </section>
      )}

      {/* No fim da página: quando as equipes estão prontas, o atalho sai do início do Núcleo. */}
      {pode && (
        <div className="montar__concluir">
          {concluida ? (
            <>
              <span className="apoio"><Icone nome="check" /> Equipes de {ano} finalizadas: o atalho saiu do início do Núcleo.</span>
              <Botao variante="discreto" onClick={() => marcarConcluida(false)}>Reabrir</Botao>
            </>
          ) : (
            <Botao variante="secundario" icone="check" onClick={() => marcarConcluida(true)}>Equipes finalizadas</Botao>
          )}
        </div>
      )}
      {feito && (
        <div className="aviso-flutuante">
          <Aviso tipo="sucesso" titulo={feito.texto} acao={<Botao variante="secundario" onClick={desfazer}>Desfazer</Botao>} aoFechar={() => setFeito(null)} />
        </div>
      )}
    </div>
  );
}

function Linha({ p, ano, rotulo }: { p: PessoaMontagem; ano: number; rotulo: string }) {
  const recomendacoes = p.antes.filter((a) => a.recomendacao && a.recomendacao !== 'continuar');
  return (
    <span className="equipe__pessoa montar__pessoa">
      <Link className="fnl-chamada__nome montar__nome" to={`/g/${p.agora[0]?.grupo ?? p.antes[0]?.grupo ?? 'crisma'}/pessoas/${p.pessoaId}`}
        state={{ voltar: { para: '/nucleo/montar', rotulo } }} aria-label={`Ver a ficha de ${p.nome}`}>{p.nome}</Link>
      <span className="fnl-chamada__apoio">{p.idade != null ? `${p.idade} anos` : 'Idade não informada'}</span>
      <span className="montar__antes">
        <span className="fnl-chamada__apoio">{ano - 1}:</span>
        {p.antes.length === 0 && !p.conduziuCelula && <span className="fnl-chamada__apoio">não serviu</span>}
        {p.antes.map((a) => (
          <span key={a.grupo} className="montar__onde" style={{ '--cor': `var(--grupo-${a.grupo})` } as React.CSSProperties}>
            <strong>{nomeDoGrupo(a.grupo)}</strong>
            {a.papel !== 'servo' ? ` (${NOME_PAPEL[a.papel]})` : ''}
          </span>
        ))}
        {p.conduziuCelula && <span className="montar__onde montar__onde--celula">líder de célula</span>}
      </span>
      {recomendacoes.map((a) => <span key={a.grupo} className="fnl-chamada__apoio equipe__recomendacao">Recomendação de {nomeDoGrupo(a.grupo)}: {NOME_RECOMENDACAO[a.recomendacao!]}</span>)}
    </span>
  );
}
