import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { CartaoNumero, EstadoVazio, EtiquetaGrupo, Seletor } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { CabecalhoPagina } from '../../core/layout/CabecalhoPagina';
import {
  GRUPOS, NOME_PAPEL, NOME_RECOMENDACAO, nomeDoGrupo,
  type PapelEquipe, type Recomendacao, type ServicoNoGrupo, type ServoResumo, type SlugGrupo,
} from '../../core/dados/tipos';

interface Filtros { busca: string; grupo: 'todos' | SlugGrupo; ministerio: string; papel: 'todos' | PapelEquipe; variosGrupos: boolean }
const INICIAL: Filtros = { busca: '', grupo: 'todos', ministerio: 'todos', papel: 'todos', variosGrupos: false };

const semAcento = (s: string) => s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();
const CLASSE_REC: Record<Recomendacao | 'sem', string> = {
  continuar: 'presente', trocar_grupo: 'justificada', trocar_ministerio: 'justificada', pausar: 'atraso', sem: 'pendente',
};

/** O serviço (num grupo) passa nos filtros de grupo, ministério e papel? */
function servicoPassa(s: ServicoNoGrupo, f: Filtros): boolean {
  if (f.grupo !== 'todos' && s.grupo !== f.grupo) return false;
  if (f.ministerio !== 'todos' && !s.ministerios.includes(f.ministerio)) return false;
  if (f.papel !== 'todos' && s.papel !== f.papel) return false;
  return true;
}

/** Núcleo: todos os servos do ano, com filtros, segmentações e avaliações. */
export function ServosNucleo() {
  const { dados, versao, ano } = useApp();
  const [servos, setServos] = useState<ServoResumo[] | null>(null);
  const [f, setF] = useState<Filtros>(INICIAL);
  const [aberto, setAberto] = useState<string | null>(null);
  const [verFiltros, setVerFiltros] = useState(false);
  useEffect(() => { setServos(null); dados.servosDoAno(ano).then(setServos); }, [dados, versao, ano]);

  const ministerios = useMemo(
    () => [...new Set((servos ?? []).flatMap((s) => s.servicos.flatMap((x) => x.ministerios)))].sort((a, b) => a.localeCompare(b, 'pt-BR')),
    [servos],
  );

  const filtrados = useMemo(() => {
    const busca = semAcento(f.busca.trim());
    return (servos ?? []).filter((s) =>
      (!busca || semAcento(s.nome).includes(busca)) &&
      (!f.variosGrupos || s.servicos.length > 1) &&
      s.servicos.some((x) => servicoPassa(x, f)));
  }, [servos, f]);

  if (!servos) return <p className="carregando">Carregando…</p>;

  // Segmentações sobre o resultado filtrado
  const servicosFiltrados = filtrados.flatMap((s) => s.servicos.filter((x) => servicoPassa(x, f)));
  const porGrupo = GRUPOS.map((g) => ({ g, n: servicosFiltrados.filter((x) => x.grupo === g.slug).length }));
  const maxGrupo = Math.max(1, ...porGrupo.map((x) => x.n));
  const porRec = (['continuar', 'trocar_grupo', 'trocar_ministerio', 'pausar'] as Recomendacao[]).map((r) => ({ r, n: servicosFiltrados.filter((x) => x.avaliacao?.recomendacao === r).length }));
  const semAvaliacao = servicosFiltrados.filter((x) => !x.avaliacao).length;
  const coordenacoes = filtrados.filter((s) => s.servicos.some((x) => x.papel !== 'servo')).length;
  const varios = filtrados.filter((s) => s.servicos.length > 1).length;
  const mudou = JSON.stringify(f) !== JSON.stringify(INICIAL);
  const ativos = (['grupo', 'ministerio', 'papel'] as const).filter((k) => f[k] !== INICIAL[k]).length + (f.variosGrupos ? 1 : 0);
  const set = <K extends keyof Filtros>(k: K, v: Filtros[K]) => setF((x) => ({ ...x, [k]: v }));

  return (
    <div className="tela">
      <CabecalhoPagina titulo="Servos">Os servos do Fanuel em {ano}, onde servem e como foram avaliados. As avaliações são vistas só pelo Núcleo (as coordenações gerais).</CabecalhoPagina>

      <section className="cartao" aria-label="Ajustar as equipes">
        <h2 className="titulo-3" style={{ margin: 0 }}>Ajustar as equipes</h2>
        <p className="apoio">Quem está na equipe do ano, os ministérios e quem ainda está sem ministério. A coordenação geral de cada grupo e a do Fanuel podem mudar; as demais só veem.</p>
        <div className="opcoes">
          <Link to="/nucleo/montar" className="atalho-equipe">Todos os grupos</Link>
          {GRUPOS.map((g) => (
            <Link key={g.slug} to={`/g/${g.slug}/equipe`} className="atalho-equipe" style={{ '--cor': `var(--grupo-${g.slug})` } as React.CSSProperties}>{g.nome}</Link>
          ))}
        </div>
      </section>

      <section className="cartao filtros" aria-label="Filtros">
        <label className="fnl-campo filtros__busca" htmlFor="busca-servo">
          <span className="fnl-campo__rotulo">Buscar pelo nome</span>
          <input id="busca-servo" className="fnl-campo__entrada" type="search" value={f.busca} onChange={(e) => set('busca', e.target.value)} placeholder="Ex.: Ana" />
        </label>
        <button type="button" className="fnl-btn fnl-btn--secundario filtros__alternar" aria-expanded={verFiltros} onClick={() => setVerFiltros((v) => !v)}>
          {verFiltros ? 'Esconder filtros' : `Filtros${ativos ? ` (${ativos})` : ''}`}
        </button>
        <div className={`filtros__mais${verFiltros ? ' filtros__mais--aberto' : ''}`}>
        <Seletor id="f-grupo" rotulo="Grupo" valor={f.grupo} aoMudar={(v) => set('grupo', v as Filtros['grupo'])}
          opcoes={[['todos', 'Todos os grupos'], ...GRUPOS.map((g) => [g.slug, g.nome] as [string, string])]} />
        <Seletor id="f-ministerio" rotulo="Ministério" valor={f.ministerio} aoMudar={(v) => set('ministerio', v)}
          opcoes={[['todos', 'Todos os ministérios'], ...ministerios.map((m) => [m, m] as [string, string])]} />
        <Seletor id="f-papel" rotulo="Papel" valor={f.papel} aoMudar={(v) => set('papel', v as Filtros['papel'])}
          opcoes={[['todos', 'Todos os papéis'], ['coord_geral', NOME_PAPEL.coord_geral], ['coord_ministerio', NOME_PAPEL.coord_ministerio], ['servo', NOME_PAPEL.servo]]} />
        <label className="filtros__marcar" htmlFor="f-varios">
          <input id="f-varios" type="checkbox" checked={f.variosGrupos} onChange={(e) => set('variosGrupos', e.target.checked)} />
          Só quem serve em mais de um grupo
        </label>
        </div>
        {mudou && <button type="button" className="fnl-btn fnl-btn--discreto filtros__limpar" onClick={() => setF(INICIAL)}>Limpar filtros</button>}
      </section>

      <section className="grade-numeros" aria-label="Resumo">
        <CartaoNumero rotulo="Servos" valor={String(filtrados.length)} contexto={mudou ? `de ${servos.length} em ${ano}` : `pessoas diferentes em ${ano}`} />
        <CartaoNumero rotulo="Em mais de um grupo" valor={String(varios)} contexto="servem em 2 ou mais" />
        <CartaoNumero rotulo="Coordenações" valor={String(coordenacoes)} contexto="geral ou de ministério" />
        <CartaoNumero rotulo="Sem avaliação" valor={String(semAvaliacao)} contexto={<>de {servicosFiltrados.length} serviços</>} alerta={semAvaliacao > 0} />
      </section>

      <div className="duas-colunas">
        <section className="cartao">
          <h2 className="titulo-3" style={{ margin: 0 }}>Por grupo</h2>
          <ul className="barras">
            {porGrupo.map(({ g, n }) => (
              <li key={g.slug}>
                <span className="barras__rotulo">{g.nome}</span>
                <span className="barras__trilho"><span className="barras__barra" style={{ width: `${(n / maxGrupo) * 100}%`, background: `var(--grupo-${g.slug})` }} /></span>
                <span className="barras__valor">{n}</span>
              </li>
            ))}
          </ul>
        </section>
        <section className="cartao">
          <h2 className="titulo-3" style={{ margin: 0 }}>Recomendações para o próximo ano</h2>
          <ul className="barras">
            {porRec.map(({ r, n }) => (
              <li key={r}>
                <span className={`fnl-status fnl-status--${CLASSE_REC[r]}`}>{NOME_RECOMENDACAO[r]}</span>
                <span className="barras__valor">{n}</span>
              </li>
            ))}
            <li><span className="fnl-status fnl-status--pendente">Sem avaliação</span><span className="barras__valor">{semAvaliacao}</span></li>
          </ul>
        </section>
      </div>

      {filtrados.length === 0 ? (
        <EstadoVazio icone="busca" titulo="Nenhum servo com esses filtros" acao={<button type="button" className="fnl-btn fnl-btn--secundario" onClick={() => setF(INICIAL)}>Limpar filtros</button>}>
          Tente tirar algum filtro.
        </EstadoVazio>
      ) : (
        <ul className="lista-servos" aria-label={`${filtrados.length} servos`}>
          {filtrados.map((s) => {
            const servicos = s.servicos.filter((x) => servicoPassa(x, f));
            const estaAberto = aberto === s.pessoaId;
            return (
              <li key={s.pessoaId}>
                <button type="button" className="lista-servos__linha" aria-expanded={estaAberto} onClick={() => setAberto(estaAberto ? null : s.pessoaId)}>
                  <span className="lista-servos__pessoa">
                    <span className="fnl-chamada__nome">{s.nome}</span>
                    <span className="fnl-chamada__apoio">{s.idade != null ? `${s.idade} anos · ` : ''}{s.servicos.length > 1 ? `serve em ${s.servicos.length} grupos` : NOME_PAPEL[s.servicos[0].papel]}</span>
                  </span>
                  <span className="lista-servos__etiquetas">
                    {servicos.map((x) => <EtiquetaGrupo key={x.grupo} grupo={x.grupo}>{nomeDoGrupo(x.grupo)}</EtiquetaGrupo>)}
                  </span>
                  <Icone nome="seta" className={`lista-servos__seta${estaAberto ? ' lista-servos__seta--aberta' : ''}`} />
                </button>
                {estaAberto && (
                  <div className="lista-servos__detalhe">
                    {s.servicos.map((x) => (
                      <div key={x.grupo} className="lista-servos__servico">
                        <div className="lista-servos__cab">
                          <EtiquetaGrupo grupo={x.grupo}>{nomeDoGrupo(x.grupo)}</EtiquetaGrupo>
                          <span className="apoio">{NOME_PAPEL[x.papel]}{x.ministerios.length ? ` · ${x.ministerios.join(', ')}` : ''}</span>
                        </div>
                        {x.avaliacao ? (
                          <dl className="lista-servos__avaliacao">
                            <dt>Recomendação</dt><dd><span className={`fnl-status fnl-status--${CLASSE_REC[x.avaliacao.recomendacao]}`}>{NOME_RECOMENDACAO[x.avaliacao.recomendacao]}</span></dd>
                            {x.avaliacao.pontosFortes && <><dt>Pontos fortes</dt><dd>{x.avaliacao.pontosFortes}</dd></>}
                            {x.avaliacao.aDesenvolver && <><dt>A desenvolver</dt><dd>{x.avaliacao.aDesenvolver}</dd></>}
                            {x.avaliacao.observacao && <><dt>Observação</dt><dd>{x.avaliacao.observacao}</dd></>}
                          </dl>
                        ) : (
                          <p className="apoio">Ainda sem avaliação da coordenação deste grupo.</p>
                        )}
                      </div>
                    ))}
                    <Link to={`/g/${f.grupo !== 'todos' && s.servicos.some((x) => x.grupo === f.grupo) ? f.grupo : s.servicos[0].grupo}/pessoas/${s.pessoaId}`}
                      state={{ voltar: { para: '/nucleo/servos', rotulo: 'Servos' } }}
                      className="fnl-btn fnl-btn--secundario lista-servos__ficha"><Icone nome="pessoas" />Ver ficha completa</Link>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

