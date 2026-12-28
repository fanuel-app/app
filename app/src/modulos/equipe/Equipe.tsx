import { useCallback, useEffect, useMemo, useState } from 'react';
import { baixarArquivo } from '../../core/arquivos';
import { hojeIso } from '../../core/datas';
import { gerarCsv } from '../../core/importacao/planilha';
import { buscaCombina, normalizar } from '../../core/importacao/texto';
import { useAvisoTemporario } from '../../design-system/avisoTemporario';
import { Aviso, AvisoDesfazer, Botao, CampoBusca, Carregando, ChaveVista, EstadoVazio, Filtros, MaisOpcoes, Seletor } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { textoDoErro } from '../../core/erros';
import { NomeDaPessoa } from '../../core/layout/NomeDaPessoa';
import { podeEditarEquipe, podeEditarPessoas, podeVerContatos } from '../../core/permissoes/perfis';
import { NOME_PAPEL, type EquipeDoGrupo, type LinhaEquipe, type PapelEquipe, type SlugGrupo } from '../../core/dados/tipos';
import { plural } from '../../core/plural';
import { GradeFotos, OpcoesDeFoto } from '../carometro/GradeFotos';
import { nomeRecorte, secoes as secoesDeFotos } from '../carometro/regras';
import { useFotos } from '../carometro/useFotos';
import { formatarTelefone } from '../pessoas/formato';
import { AdicionarPessoas } from './AdicionarPessoas';
import { MinisteriosDoGrupo } from './MinisteriosDoGrupo';
import { TrazerEquipe } from './TrazerEquipe';
import { PAPEIS_ESCOLHA, resumo, secoes, type Executar } from './regras';
import './equipe.css';

type Modo = 'lista' | 'adicionar' | 'trazer' | 'ministerios';
/** Aba Servos: a equipe do grupo no ano, por ministério, em lista ou em fotos. A coordenação geral do grupo e a do Fanuel montam; as demais coordenações gerais e a Acolhida só veem. */
export function Equipe({ grupo }: { grupo: SlugGrupo }) {
  const { dados, versao, ano, perfil, atualizarEstado } = useApp();
  const pode = !!perfil && podeEditarEquipe(perfil, grupo);
  const [eq, setEq] = useState<EquipeDoGrupo | null>(null);
  const [modo, setModo] = useState<Modo>('lista');
  const [marcados, setMarcados] = useState<string[]>([]);
  const [feito, setFeito] = useAvisoTemporario<{ texto: string; antes: LinhaEquipe[] }>();
  const [erro, setErro] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [ministerio, setMinisterio] = useState('todos');
  const v = useFotos(grupo);
  useEffect(() => { dados.equipeDoGrupo(grupo, ano).then((e) => { setEq(e); setErro(null); }, () => setErro('Não consegui abrir a equipe. Recarregue a página.')); }, [dados, grupo, ano, versao]);
  useEffect(() => { setMarcados([]); setModo('lista'); setBusca(''); setMinisterio('todos'); }, [grupo, ano]);

  const executar: Executar = useCallback(async (acao, texto) => {
    setErro(null);
    try {
      const antes = await acao();
      setFeito(antes.length ? { texto, antes } : null);
      await atualizarEstado();
      return true;
    } catch (e) { setErro(textoDoErro(e)); return false; }
  }, [atualizarEstado, setFeito]);

  const filtrando = !!busca.trim() || ministerio !== 'todos';
  const visiveis = useMemo(() => (eq?.membros ?? []).filter((m) => (ministerio === 'todos' || (m.ministerioId ?? 'sem') === ministerio) && buscaCombina(busca, normalizar(m.nome))), [eq, busca, ministerio]);
  // Com filtro, os ministérios sem ninguém somem.
  const lista = useMemo(() => (eq ? secoes({ ...eq, membros: visiveis }).filter((s) => !filtrando || s.membros.length > 0) : []), [eq, visiveis, filtrando]);
  if (erro && !eq) return <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>;
  if (!eq) return <p className="carregando">Carregando…</p>;
  const n = resumo({ ...eq, membros: visiveis });
  const nomeMin = (id: string | null) => eq.ministerios.find((m) => m.id === id)?.nome ?? 'Sem ministério';
  const voltar = () => { setModo('lista'); setMarcados([]); };

  const aoMarcar = (id: string) => setMarcados((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  const pessoasMarcadas = [...new Set(eq.membros.filter((m) => marcados.includes(m.id)).map((m) => m.pessoaId))];

  const mover = async (valor: string) => {
    if (!valor) return;
    const destino = valor === 'sem' ? null : valor;
    if (await executar(() => dados.moverMembros(grupo, ano, marcados, destino), `${plural(pessoasMarcadas.length, 'pessoa mudou', 'pessoas mudaram')} para ${nomeMin(destino)}`)) setMarcados([]);
  };
  const tambem = async (valor: string) => {
    if (!valor) return;
    if (await executar(() => dados.adicionarNaEquipe(grupo, ano, pessoasMarcadas.map((pessoaId) => ({ pessoaId, ministerioId: valor, papel: 'servo' as PapelEquipe }))),
      `${plural(pessoasMarcadas.length, 'pessoa também está', 'pessoas também estão')} em ${nomeMin(valor)}`)) setMarcados([]);
  };
  const papel = async (valor: string) => {
    if (!valor) return;
    if (await executar(() => dados.definirPapel(grupo, ano, marcados, valor as PapelEquipe), `Papel mudou para ${NOME_PAPEL[valor as PapelEquipe]}`)) setMarcados([]);
  };
  const tirar = async () => {
    if (await executar(() => dados.tirarDaEquipe(grupo, ano, pessoasMarcadas), `${plural(pessoasMarcadas.length, 'pessoa saiu', 'pessoas saíram')} da equipe de ${ano}`)) setMarcados([]);
  };

  // Fotos: as mesmas pessoas da lista, cada uma só nos ministérios que o filtro deixou.
  const ondeServe = new Map<string, string[]>();
  for (const m of visiveis) ondeServe.set(m.pessoaId, [...(ondeServe.get(m.pessoaId) ?? []), ...(m.ministerioId ? [nomeMin(m.ministerioId)] : [])]);
  const cartoes = (v.pessoas ?? []).flatMap((p) => { const ministerios = ondeServe.get(p.id); return ministerios ? [{ ...p, ministerios }] : []; });
  const comFoto = cartoes.filter((p) => p.fotoDriveId).length;
  const ajustaFotos = !!perfil && podeEditarPessoas(perfil, grupo) && comFoto > 0;
  const modoAjuste = v.fotos && v.ajustando && ajustaFotos;

  const baixar = async () => {
    const contatos = !!perfil && podeVerContatos(perfil);
    try {
      const telefones = new Map(contatos ? (await dados.pessoasDoGrupo(grupo, ano)).map((p) => [p.id, p.telefone]) : []);
      const linhas = [...ondeServe].map(([id, ministerios]) => {
        const dela = visiveis.filter((m) => m.pessoaId === id);
        return [dela[0].nome, dela[0].idade, ministerios.join(', ') || 'Sem ministério', [...new Set(dela.map((m) => NOME_PAPEL[m.papel]))].join(', '), ...(contatos ? [formatarTelefone(telefones.get(id) ?? null)] : [])];
      }).sort((a, b) => String(a[0]).localeCompare(String(b[0]), 'pt-BR'));
      baixarArquivo(`servos-${grupo}-${ano}-${hojeIso()}.csv`, gerarCsv(['Nome', 'Idade', 'Ministério', 'Papel', ...(contatos ? ['Celular'] : [])], linhas), 'text/csv;charset=utf-8');
    } catch (e) { setErro(textoDoErro(e)); }
  };

  const toast = feito && <AvisoDesfazer feito={feito} mudar={setFeito} titulo={feito.texto} desfazer={async () => { await dados.desfazerEquipe(feito.antes); await atualizarEstado(); }} />;
  const aviso = erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>;

  if (modo !== 'lista') {
    return (
      <div className="tela">
        <button type="button" className="voltar" onClick={voltar}><Icone nome="voltar" />Servos</button>
        {aviso}
        {modo === 'adicionar' && <AdicionarPessoas grupo={grupo} ano={ano} equipe={eq} executar={executar} aoTerminar={voltar} />}
        {modo === 'trazer' && <TrazerEquipe grupo={grupo} ano={ano} equipe={eq} executar={executar} aoTerminar={voltar} />}
        {modo === 'ministerios' && <MinisteriosDoGrupo grupo={grupo} ano={ano} equipe={eq} aoMudar={atualizarEstado} />}
        {toast}
      </div>
    );
  }

  return (
    <div className={v.fotos ? 'tela carometro' : 'tela'}>
      <div className="pessoas-topo">
        <h1 className="titulo-1" style={{ margin: 0 }}>Servos</h1>
        {pode && eq.membros.length > 0 && <Botao icone="mais" onClick={() => setModo('adicionar')}>Adicionar</Botao>}
      </div>
      {aviso}

      {eq.membros.length > 0 && (
        <Filtros acao={<ChaveVista rotulo="Jeito de ver" opcoes={[['lista', 'Lista'], ['fotos', 'Fotos']]} valor={v.fotos ? 'fotos' : 'lista'} aoMudar={v.verComo} />}
          resumo={[busca.trim() && `busca “${busca.trim()}”`, ministerio !== 'todos' && nomeMin(ministerio)]} aoLimpar={filtrando ? () => { setBusca(''); setMinisterio('todos'); } : undefined}>
          <CampoBusca id="busca-servo" valor={busca} aoMudar={setBusca} exemplo="Ex.: Ana Souza" />
          <Seletor id="servos-ministerio" rotulo="Ministério" valor={ministerio} aoMudar={setMinisterio}
            opcoes={[['todos', 'Todos'], ['sem', 'Sem ministério'], ...eq.ministerios.filter((m) => !m.encerrado).map((m) => [m.id, m.nome] as [string, string])]} />
        </Filtros>
      )}

      {(eq.membros.length > 0 || pode) && (
        <div className="pessoas-contagem">
          <p className="apoio" role="status">{eq.membros.length > 0 && <><strong>{n.servos}</strong> {n.servos === 1 ? 'servo' : 'servos'}{n.semMinisterio > 0 && ministerio !== 'sem' && `, ${n.semMinisterio} sem ministério`}</>}</p>
          {modoAjuste ? <Botao variante="secundario" onClick={() => v.setAjustando(false)}>Terminar ajustes</Botao> : (pode || visiveis.length > 0) && (
            <MaisOpcoes>
              {v.fotos && cartoes.length > 0 && <OpcoesDeFoto v={v} podeAjustar={ajustaFotos} />}
              {visiveis.length > 0 && <button type="button" onClick={baixar}><Icone nome="baixar" />Baixar planilha</button>}
              {pode && <button type="button" onClick={() => setModo('ministerios')}><Icone nome="cracha" />Ministérios do grupo</button>}
            </MaisOpcoes>
          )}
        </div>
      )}
      {v.preparando && <p className="apoio nao-imprimir" role="status">Preparando as fotos…</p>}

      {eq.membros.length === 0 ? (
        <EstadoVazio icone="cruz" titulo={`A equipe de ${ano} ainda está vazia`}
          acao={pode ? (
            <div className="linha-botoes">
              <Botao onClick={() => setModo('trazer')}>Trazer a equipe de {ano - 1}</Botao>
              <Botao variante="secundario" onClick={() => setModo('adicionar')}>Adicionar pessoas</Botao>
            </div>
          ) : undefined}>
          {pode ? `Comece trazendo quem serviu em ${ano - 1} ou escolha as pessoas uma a uma.` : 'Quando a coordenação montar a equipe, ela aparece aqui.'}
        </EstadoVazio>
      ) : visiveis.length === 0 ? (
        <EstadoVazio icone="busca" titulo="Ninguém encontrado">Confira o nome ou tire o filtro.</EstadoVazio>
      ) : v.fotos ? (v.pessoas
        ? <GradeFotos grupo={grupo} ano={ano} lista={secoesDeFotos(cartoes, 'ministerio')} recorte={['Servos', ministerio === 'todos' ? nomeRecorte('ministerio') : nomeMin(ministerio)].join(' · ')} ajustando={modoAjuste} voltar={{ para: `/g/${grupo}/equipe?ver=fotos`, rotulo: 'Servos' }} />
        : <Carregando falhou={v.falhou} oQue="as fotos" />
      ) : (
        <>
          {pode && marcados.length > 0 && (
            <section className="cartao equipe__barra" aria-label="Mudar os escolhidos">
              <div className="equipe__barra-topo">
                <strong>{plural(marcados.length, 'escolhido', 'escolhidos')}</strong>
                <Botao variante="discreto" onClick={() => setMarcados([])}>Limpar escolha</Botao>
              </div>
              <div className="equipe__barra-campos equipe__barra-campos--duplo">
                <select className="fnl-campo__entrada" aria-label="Mudar de ministério" value="" onChange={(e) => mover(e.target.value)}>
                  <option value="">Ministério…</option>
                  <option value="sem">Sem ministério</option>
                  {eq.ministerios.filter((m) => !m.encerrado).map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                </select>
                <select className="fnl-campo__entrada" aria-label="Mudar o papel" value="" onChange={(e) => papel(e.target.value)}>
                  <option value="">Papel…</option>
                  {PAPEIS_ESCOLHA.map((p) => <option key={p} value={p}>{NOME_PAPEL[p]}</option>)}
                </select>
                <select className="fnl-campo__entrada equipe__campo-largo" aria-label="Incluir também em outro ministério" value="" onChange={(e) => tambem(e.target.value)}>
                  <option value="">Incluir também em…</option>
                  {eq.ministerios.filter((m) => !m.encerrado).map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
                </select>
              </div>
              <Botao variante="perigo" icone="lixeira" onClick={tirar}>Tirar da equipe de {ano}</Botao>
            </section>
          )}
          {lista.map((s) => (
            <section key={s.ministerio?.id ?? 'sem'} className={`cartao equipe__secao${s.ministerio === null ? ' equipe__secao--sem' : ''}`} aria-label={s.nome}>
              <h2 className="titulo-3" style={{ margin: 0 }}>{s.nome} <span className="apoio equipe__contagem">{s.membros.length}</span></h2>
              {s.ministerio === null && <p className="apoio">Estas pessoas entraram na equipe, mas ainda não têm ministério.{pode ? ' Escolha quem for de um ministério e use a caixa “Ministério…”.' : ''}</p>}
              {s.membros.length === 0 ? <p className="apoio">Ninguém neste ministério ainda.</p> : (
                <ul className="equipe__lista">
                  {s.membros.map((m) => (
                    <li key={m.id} className="equipe__linha">
                      <div className="equipe__escolha">
                        {pode && <label className="equipe__marcar"><input type="checkbox" aria-label={`Escolher ${m.nome}`} checked={marcados.includes(m.id)} onChange={() => aoMarcar(m.id)} /></label>}
                        <Pessoa grupo={grupo} m={m} />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </>
      )}
      {toast}
    </div>
  );
}

function Pessoa({ grupo, m }: { grupo: SlugGrupo; m: { pessoaId: string; nome: string; idade: number | null; papel: PapelEquipe } }) {
  return (
    <span className="equipe__pessoa">
      <NomeDaPessoa grupo={grupo} pessoaId={m.pessoaId} nome={m.nome} voltar={{ para: `/g/${grupo}/equipe`, rotulo: 'Servos' }} />
      <span className="fnl-chamada__apoio">{m.idade != null ? `${m.idade} anos` : 'Idade não informada'}{m.papel !== 'servo' ? ` · ${NOME_PAPEL[m.papel]}` : ''}</span>
    </span>
  );
}
