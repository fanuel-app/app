import { useEffect, useMemo, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Aviso, Botao, EstadoVazio, Filtros, Seletor } from '../../design-system/componentes';
import { useApp } from '../../core/contexto';
import { CabecalhoPagina } from '../../core/layout/CabecalhoPagina';
import { buscaCombina, normalizar } from '../../core/importacao/texto';
import { ehNucleo, podeEditarPessoas } from '../../core/permissoes/perfis';
import { doGrupo, NOME_PARTICIPANTE, type PessoaCarometro, type SlugGrupo } from '../../core/dados/tipos';
import { plural } from '../../core/plural';
import { AjustarFoto } from './AjustarFoto';
import { CapaImpressao } from './CapaImpressao';
import { FotoDrive } from './FotoDrive';
import { quemAparece, secoes, separacoesPossiveis, type ListaEscolhida, type QuemAparece, type Separacao } from './regras';

const NOME_SEPARACAO: Record<Separacao, string> = { casa: 'Casa', salinha: 'Salinha', celula: 'Célula', ministerio: 'Ministério', alfabetica: 'Ordem alfabética' };

const Conteudo = ({ p }: { p: PessoaCarometro }) => (
  <>
    <div className="carometro__foto">
      <FotoDrive key={p.fotoDriveId} driveId={p.fotoDriveId} ajuste={p.fotoAjuste} reserva={<span className="carometro__inicial" aria-hidden="true">{p.nome.trim()[0]?.toUpperCase()}</span>} />
    </div>
    <span className="carometro__nome">{p.nome}</span>
    {p.apelido && <span className="carometro__apelido">{p.apelido}</span>}
  </>
);

/**
 * Carômetro: foto, nome e apelido, separados por casa, salinha, célula ou ministério.
 * Com `grupo`, mostra o grupo no ano. Uma lista escolhida (lista de Pessoas filtrada, Filtros do Núcleo)
 * chega pelo estado da navegação, nunca pelo endereço.
 */
export function Carometro({ grupo }: { grupo: SlugGrupo | null }) {
  const { dados, versao, ano, perfil } = useApp();
  const escolhidos = (useLocation().state as ListaEscolhida | null) ?? null;
  const [carometro, setCarometro] = useState<PessoaCarometro[] | null>(null);
  const [erro, setErro] = useState(false);
  const [quem, setQuem] = useState<QuemAparece>('turma');
  const [escolhida, setEscolhida] = useState<Separacao | null>(null);
  const [busca, setBusca] = useState('');
  const [ajustando, setAjustando] = useState(false);
  const [ajustar, setAjustar] = useState<PessoaCarometro | null>(null);
  const [preparando, setPreparando] = useState(false);
  const idsEscolhidos = escolhidos?.ids;

  useEffect(() => {
    let vivo = true;
    const pedido = grupo ? dados.carometro(grupo, ano) : dados.carometroDePessoas(idsEscolhidos ?? [], ano);
    pedido.then((c) => { if (vivo) { setCarometro(c); setErro(false); } }, () => { if (vivo) setErro(true); });
    return () => { vivo = false; };
  }, [dados, grupo, ano, versao, idsEscolhidos]);

  const pessoas = useMemo(() => {
    if (!carometro) return [];
    if (!idsEscolhidos) return quemAparece(carometro, quem);
    const ids = new Set(idsEscolhidos);
    return carometro.filter((p) => ids.has(p.id));
  }, [carometro, quem, idsEscolhidos]);
  const possiveis = useMemo(() => separacoesPossiveis(pessoas), [pessoas]);
  const preferida = escolhidos?.por;
  const padrao = preferida && possiveis.includes(preferida) ? preferida : possiveis[0];
  const por = escolhida && possiveis.includes(escolhida) ? escolhida : padrao;
  const lista = useMemo(() => secoes(pessoas.filter((p) => buscaCombina(busca, `${p.nomeBusca} ${normalizar(p.apelido ?? '')}`.trim())), por), [pessoas, busca, por]);

  if (erro) return <Aviso tipo="erro" titulo="Não consegui abrir o carômetro">Recarregue a página.</Aviso>;
  if (!grupo && !escolhidos) {
    return (
      <div className="tela carometro">
        <CabecalhoPagina titulo="Carômetro" />
        <EstadoVazio icone="listaLupa" titulo="Escolha quem entra no carômetro" acao={<Link to="/nucleo/filtros" className="fnl-btn fnl-btn--principal">Abrir Filtros</Link>}>
          Em <strong>Filtros</strong>, escolha um filtro e toque em <strong>Ver no carômetro</strong>.
        </EstadoVazio>
      </div>
    );
  }
  if (!carometro) return <p className="carregando">Carregando…</p>;

  const comFoto = pessoas.filter((p) => p.fotoDriveId).length;
  // No carômetro do Núcleo (sem grupo) quem chega é do Núcleo, que edita todos os grupos.
  const podeAjustar = comFoto > 0 && !!perfil && (grupo ? podeEditarPessoas(perfil, grupo) : ehNucleo(perfil));
  const modoAjuste = ajustando && podeAjustar;
  const mostraQuem = !!grupo && !escolhidos;
  const participantes = grupo ? NOME_PARTICIPANTE[grupo].varios : '';
  const nomeQuem: Record<QuemAparece, string> = { turma: participantes, equipe: 'Servos', todos: `${participantes} e servos` };
  const descricao = grupo ? `Foto, nome e apelido de quem é ${doGrupo(grupo)} em ${ano}.` : `Foto, nome e apelido. Casa, salinha, célula e ministério de ${ano}.`;

  const recorte = [escolhidos ? escolhidos.origem : mostraQuem && nomeQuem[quem], por === 'alfabetica' ? 'em ordem alfabética' : por && `por ${NOME_SEPARACAO[por].toLowerCase()}`];
  // As fotos só carregam quando aparecem na tela: antes de imprimir, busca todas (e não espera para sempre).
  const imprimir = async () => {
    setPreparando(true);
    const fotos = [...document.querySelectorAll<HTMLImageElement>('.carometro__secao img')];
    const carregadas = Promise.allSettled(fotos.map((f) => { f.loading = 'eager'; return f.decode(); }));
    await Promise.race([carregadas, new Promise((pronto) => setTimeout(pronto, 30_000))]);
    setPreparando(false);
    window.print();
  };

  return (
    <div className="tela carometro">
      <CabecalhoPagina titulo="Carômetro">{descricao}</CabecalhoPagina>

      {escolhidos && (
        <Aviso tipo="info" titulo={`Mostrando ${plural(pessoas.length, 'pessoa', 'pessoas')} de ${escolhidos.origem}`}
          acao={grupo
            ? <Link to={`/g/${grupo}/carometro`} replace className="fnl-btn fnl-btn--discreto">Ver o grupo todo</Link>
            : <Link to="/nucleo/filtros" className="fnl-btn fnl-btn--discreto">Voltar aos filtros</Link>} />
      )}

      {grupo && !escolhidos && carometro.length === 0 ? (
        <EstadoVazio icone="pessoas" titulo={`Ninguém ${doGrupo(grupo)} em ${ano} ainda`}
          acao={perfil && podeEditarPessoas(perfil, grupo) ? <Link to={`/g/${grupo}/pessoas/importar`} className="fnl-btn fnl-btn--principal">Importar inscrições</Link> : undefined}>
          O carômetro mostra as pessoas da lista de Pessoas.
        </EstadoVazio>
      ) : (
        <>
          <Filtros resumo={[mostraQuem && nomeQuem[quem], NOME_SEPARACAO[por], busca.trim() && `busca “${busca.trim()}”`]}
            aoLimpar={busca ? () => setBusca('') : undefined} abertoSempre={pessoas.length === 0}>
              <label className="fnl-campo filtros__busca" htmlFor="busca-carometro"><span className="fnl-campo__rotulo">Buscar pelo nome ou apelido</span>
                <input id="busca-carometro" type="search" className="fnl-campo__entrada" value={busca} onChange={(e) => setBusca(e.target.value)} autoComplete="off" /></label>
              {mostraQuem && (
                <Seletor id="quem-carometro" rotulo="Quem aparece" valor={quem} aoMudar={(v) => setQuem(v as QuemAparece)}
                  opcoes={(['turma', 'equipe', 'todos'] as const).map((q) => [q, nomeQuem[q]])} />
              )}
              <Seletor id="separar-carometro" rotulo="Separar por" valor={por} aoMudar={(v) => setEscolhida(v as Separacao)}
                opcoes={possiveis.map((s) => [s, NOME_SEPARACAO[s]])} />
          </Filtros>

          <p className="apoio nao-imprimir">
            {plural(pessoas.length, 'pessoa', 'pessoas')} · {comFoto} com foto. As fotos vêm do Drive e só aparecem para quem tem acesso à pasta de fotos. Para os outros, aparece a inicial do nome.
            {por === 'ministerio' && ' Quem serve em mais de um ministério aparece em cada um.'}
          </p>

          {pessoas.length === 0 ? (
            <EstadoVazio icone="pessoas" titulo={escolhidos ? 'Ninguém desta lista neste ano' : quem === 'equipe' ? `Nenhum servo em ${ano}` : `Ninguém em ${ano}`}>
              {escolhidos ? 'Confira o ano no alto da tela.' : <>Troque em <strong>Quem aparece</strong>.</>}
            </EstadoVazio>
          ) : lista.length === 0 ? (
            <EstadoVazio icone="busca" titulo="Ninguém com esse nome">Confira o nome ou o apelido.</EstadoVazio>
          ) : (
            <>
              <nav className="carometro__indice nao-imprimir" aria-label="Seções do carômetro">
                {lista.map((s) => (
                  <a key={s.chave} href={`#${s.chave}`} className="carometro__atalho" onClick={(e) => { e.preventDefault(); document.getElementById(s.chave)?.scrollIntoView({ behavior: 'smooth' }); }}>
                    {s.titulo} <span>{s.pessoas.length}</span>
                  </a>
                ))}
                <span className="carometro__acoes">
                  {podeAjustar && (
                    <Botao variante="secundario" aria-pressed={modoAjuste} onClick={() => setAjustando(!modoAjuste)}>
                      {modoAjuste ? 'Terminar ajustes' : 'Ajustar fotos'}
                    </Botao>
                  )}
                  <Botao variante="secundario" disabled={preparando} onClick={imprimir}>{preparando ? 'Preparando as fotos…' : 'Imprimir carômetro'}</Botao>
                </span>
              </nav>
              {modoAjuste && <p className="apoio nao-imprimir" role="status">Toque em quem tem foto para ajustar.</p>}
              <CapaImpressao grupo={grupo} ano={ano} recorte={recorte.filter(Boolean).join(' · ')} />
              {lista.map((s) => (
                <section key={s.chave} id={s.chave} className="carometro__secao" style={s.cor ? { ['--cor-secao' as string]: `var(--${s.cor})` } : undefined}>
                  <h2 className="carometro__titulo">{s.titulo} <span>{s.pessoas.length}</span></h2>
                  <ul className="carometro__grade">
                    {s.pessoas.map((p) => (
                      <li key={p.id}>
                        {modoAjuste && p.fotoDriveId ? (
                          <button type="button" className="carometro__cartao carometro__cartao--ajustar" aria-label={`Ajustar foto de ${p.nome}`} onClick={() => setAjustar(p)}><Conteudo p={p} /></button>
                        ) : grupo ? (
                          <Link to={`/g/${grupo}/pessoas/${p.id}`} className="carometro__cartao"><Conteudo p={p} /></Link>
                        ) : (
                          <div className="carometro__cartao"><Conteudo p={p} /></div>
                        )}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </>
          )}
        </>
      )}
      {ajustar?.fotoDriveId && <AjustarFoto pessoa={{ ...ajustar, fotoDriveId: ajustar.fotoDriveId }} aoFechar={() => setAjustar(null)} />}
    </div>
  );
}
