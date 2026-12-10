import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Aviso, Botao, CartaoNumero, EstadoVazio } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { CabecalhoPagina } from '../../core/layout/CabecalhoPagina';
import { podeEditarEquipe } from '../../core/permissoes/perfis';
import { NOME_PAPEL, nomeDoGrupo, type EquipeDoGrupo, type LinhaEquipe, type PapelEquipe, type SlugGrupo } from '../../core/dados/tipos';
import { AdicionarPessoas } from './AdicionarPessoas';
import { MinisteriosDoGrupo } from './MinisteriosDoGrupo';
import { TrazerEquipe } from './TrazerEquipe';
import { PAPEIS_ESCOLHA, resumo, secoes, textoDoErro, type Executar } from './regras';
import './equipe.css';

type Modo = 'lista' | 'adicionar' | 'trazer' | 'ministerios';
/** Equipe do grupo no ano, por ministério. Núcleo: a coordenação geral do grupo e a do Fanuel montam; as demais coordenações gerais só veem. */
export function Equipe({ grupo }: { grupo: SlugGrupo }) {
  const { dados, versao, ano, anos, perfil, atualizarEstado, escolherAno } = useApp();
  const pode = !!perfil && podeEditarEquipe(perfil, grupo);
  const [eq, setEq] = useState<EquipeDoGrupo | null>(null);
  const [modo, setModo] = useState<Modo>('lista');
  const [marcados, setMarcados] = useState<string[]>([]);
  const [feito, setFeito] = useState<{ texto: string; antes: LinhaEquipe[] } | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => { dados.equipeDoGrupo(grupo, ano).then((e) => { setEq(e); setErro(null); }, () => setErro('Não consegui abrir a equipe. Recarregue a página.')); }, [dados, grupo, ano, versao]);
  useEffect(() => { setMarcados([]); setModo('lista'); }, [grupo, ano]);
  useEffect(() => { if (!feito) return; const t = setTimeout(() => setFeito(null), 12000); return () => clearTimeout(t); }, [feito]);

  const executar: Executar = useCallback(async (acao, texto) => {
    setErro(null);
    try {
      const antes = await acao();
      setFeito(antes.length ? { texto, antes } : null);
      await atualizarEstado();
      return true;
    } catch (e) { setErro(textoDoErro(e)); return false; }
  }, [atualizarEstado]);

  const lista = useMemo(() => (eq ? secoes(eq) : []), [eq]);
  if (erro && !eq) return <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>;
  if (!eq) return <p className="carregando">Carregando…</p>;
  const n = resumo(eq);
  const nomeMin = (id: string | null) => eq.ministerios.find((m) => m.id === id)?.nome ?? 'Sem ministério';
  const voltar = () => { setModo('lista'); setMarcados([]); };

  const desfazer = async () => {
    if (!feito) return;
    try { await dados.desfazerEquipe(feito.antes); setFeito(null); await atualizarEstado(); } catch { setErro('Não consegui desfazer. Tente de novo.'); }
  };
  const comecarProximo = async () => {
    await dados.comecarAno(ano + 1);
    await atualizarEstado();
    escolherAno(ano + 1);
  };
  const aoMarcar = (id: string) => setMarcados((m) => (m.includes(id) ? m.filter((x) => x !== id) : [...m, id]));
  const pessoasMarcadas = [...new Set(eq.membros.filter((m) => marcados.includes(m.id)).map((m) => m.pessoaId))];

  const mover = async (valor: string) => {
    if (!valor) return;
    const destino = valor === 'sem' ? null : valor;
    if (await executar(() => dados.moverMembros(grupo, ano, marcados, destino), `${pessoasMarcadas.length} ${pessoasMarcadas.length === 1 ? 'pessoa mudou' : 'pessoas mudaram'} para ${nomeMin(destino)}`)) setMarcados([]);
  };
  const tambem = async (valor: string) => {
    if (!valor) return;
    if (await executar(() => dados.adicionarNaEquipe(grupo, ano, pessoasMarcadas.map((pessoaId) => ({ pessoaId, ministerioId: valor, papel: 'servo' as PapelEquipe }))),
      `${pessoasMarcadas.length} ${pessoasMarcadas.length === 1 ? 'pessoa também está' : 'pessoas também estão'} em ${nomeMin(valor)}`)) setMarcados([]);
  };
  const papel = async (valor: string) => {
    if (!valor) return;
    if (await executar(() => dados.definirPapel(grupo, ano, marcados, valor as PapelEquipe), `Papel mudou para ${NOME_PAPEL[valor as PapelEquipe]}`)) setMarcados([]);
  };
  const tirar = async () => {
    if (await executar(() => dados.tirarDaEquipe(grupo, ano, pessoasMarcadas), `${pessoasMarcadas.length} ${pessoasMarcadas.length === 1 ? 'pessoa saiu' : 'pessoas saíram'} da equipe de ${ano}`)) setMarcados([]);
  };
  const podeComecarProximo = pode && eq.membros.length > 0 && ano === Math.max(...anos, ano) && !anos.includes(ano + 1);

  const toast = feito && (
    <div className="aviso-flutuante">
      <Aviso tipo="sucesso" titulo={feito.texto} acao={<Botao variante="secundario" onClick={desfazer}>Desfazer</Botao>} />
    </div>
  );
  const aviso = erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>;

  if (modo !== 'lista') {
    return (
      <div className="tela">
        <button type="button" className="voltar" onClick={voltar}><Icone nome="voltar" />Equipe de {nomeDoGrupo(grupo)}</button>
        {aviso}
        {modo === 'adicionar' && <AdicionarPessoas grupo={grupo} ano={ano} equipe={eq} executar={executar} aoTerminar={voltar} />}
        {modo === 'trazer' && <TrazerEquipe grupo={grupo} ano={ano} equipe={eq} executar={executar} aoTerminar={voltar} />}
        {modo === 'ministerios' && <MinisteriosDoGrupo grupo={grupo} ano={ano} equipe={eq} aoMudar={atualizarEstado} />}
        {toast}
      </div>
    );
  }

  return (
    <div className="tela">
      <CabecalhoPagina titulo="Equipe">
        {pode ? `Os servos de ${nomeDoGrupo(grupo)} em ${ano}, por ministério. Monte a equipe, distribua quem ainda está sem ministério e cuide dos ministérios.`
          : `Os servos de ${nomeDoGrupo(grupo)} em ${ano}, por ministério. Quem monta a equipe é a coordenação geral deste grupo e a do Fanuel.`}
      </CabecalhoPagina>
      {aviso}

      {pode && (
        <div className="linha-botoes equipe__acoes">
          {eq.membros.length > 0 && <Botao icone="mais" onClick={() => setModo('adicionar')}>Adicionar pessoas</Botao>}
          <Botao variante={eq.membros.length > 0 ? 'secundario' : 'discreto'} onClick={() => setModo('ministerios')}>Ministérios do grupo</Botao>
          {podeComecarProximo && <Botao variante="discreto" onClick={comecarProximo}>Começar a equipe de {ano + 1}</Botao>}
        </div>
      )}

      <section className="grade-numeros" aria-label="Resumo">
        <CartaoNumero rotulo="Servos" valor={String(n.servos)} contexto={`na equipe de ${ano}`} />
        <CartaoNumero rotulo="Ministérios" valor={String(n.ministerios)} contexto="do grupo" />
        <CartaoNumero rotulo="Sem ministério" valor={String(n.semMinisterio)} contexto={n.semMinisterio ? 'esperando distribuição' : 'todos distribuídos'} alerta={n.semMinisterio > 0} />
      </section>

      {eq.membros.length === 0 ? (
        <EstadoVazio icone="cracha" titulo={`A equipe de ${ano} ainda está vazia`}
          acao={pode ? (
            <div className="linha-botoes">
              <Botao onClick={() => setModo('trazer')}>Trazer a equipe de {ano - 1}</Botao>
              <Botao variante="secundario" onClick={() => setModo('adicionar')}>Adicionar pessoas</Botao>
            </div>
          ) : undefined}>
          {pode ? `Comece trazendo quem serviu em ${ano - 1} ou escolha as pessoas uma a uma.` : 'Quando a coordenação montar a equipe, ela aparece aqui.'}
        </EstadoVazio>
      ) : (
        <>
          {pode && marcados.length > 0 && (
            <section className="cartao equipe__barra" aria-label="Mudar os escolhidos">
              <div className="equipe__barra-topo">
                <strong>{marcados.length} {marcados.length === 1 ? 'escolhido' : 'escolhidos'}</strong>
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
                      {pode ? (
                        <label className="equipe__escolha">
                          <input type="checkbox" checked={marcados.includes(m.id)} onChange={() => aoMarcar(m.id)} />
                          <Pessoa m={m} />
                        </label>
                      ) : <div className="equipe__escolha"><Pessoa m={m} /></div>}
                      <Link className="equipe__ficha" to={`/g/${grupo}/pessoas/${m.pessoaId}`} state={{ voltar: { para: `/g/${grupo}/equipe`, rotulo: 'Equipe' } }} aria-label={`Ver a ficha de ${m.nome}`}>Ficha</Link>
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

function Pessoa({ m }: { m: { nome: string; idade: number | null; papel: PapelEquipe } }) {
  return (
    <span className="equipe__pessoa">
      <span className="fnl-chamada__nome">{m.nome}</span>
      <span className="fnl-chamada__apoio">{m.idade != null ? `${m.idade} anos` : 'Idade não informada'}{m.papel !== 'servo' ? ` · ${NOME_PAPEL[m.papel]}` : ''}</span>
    </span>
  );
}
