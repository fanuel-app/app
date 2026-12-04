import { useState } from 'react';
import { Link, useLocation, useParams } from 'react-router-dom';
import { EstadoVazio } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { ARTIGOS, SECOES, artigoPorSlug, urlDaImagem } from './artigos';
import { artigoDaTela, buscarArtigo, serveParaPerfil } from './manual';
import { Markdown } from './markdown';

/** Quem abre a Ajuda leva junto o caminho da tela onde estava (state.de). */
type Estado = { de?: string } | null;

/** Ajuda: os artigos do manual (docs/manual/), separados por assunto, só os que servem para o perfil. */
export function Ajuda() {
  const { perfil } = useApp();
  const de = (useLocation().state as Estado)?.de;
  const [busca, setBusca] = useState('');
  const daTela = de ? artigoDaTela(de, ARTIGOS) : null;
  const secoes = SECOES
    .map((s) => ({ ...s, artigos: s.artigos.filter((a) => serveParaPerfil(a, perfil) && buscarArtigo(a, busca)) }))
    .filter((s) => s.artigos.length > 0);

  return (
    <div className="tela">
      <div>
        <h1 className="titulo-1" style={{ margin: 0 }}>Ajuda</h1>
        <p className="apoio">O passo a passo de cada tarefa do app.</p>
      </div>

      {daTela && !busca && (
        <Link to={`/ajuda/${daTela.slug}`} state={{ de }} className="cartao ajuda__atalho">
          <Icone nome="ajuda" className="ajuda__atalho-icone" />
          <span style={{ flex: 1 }}>
            <span className="sobretitulo">Sobre a tela onde você estava</span>
            <span className="titulo-3" style={{ display: 'block' }}>{daTela.titulo}</span>
          </span>
          <Icone nome="seta" className="lista-grupos__seta" />
        </Link>
      )}

      <label className="fnl-campo" htmlFor="busca-ajuda">
        <span className="fnl-campo__rotulo">Buscar na ajuda</span>
        <input id="busca-ajuda" className="fnl-campo__entrada" type="search" value={busca} onChange={(e) => setBusca(e.target.value)}
          placeholder="Ex.: importar, faltas, irmãos" autoComplete="off" />
      </label>

      {secoes.length === 0 && (
        <EstadoVazio icone="ajuda" titulo="Nenhum artigo encontrado">Tente outra palavra, como “planilha” ou “ficha”.</EstadoVazio>
      )}
      {secoes.map((s) => (
        <section key={s.titulo} className="ajuda__secao" aria-label={s.titulo}>
          <h2 className="sobretitulo">{s.titulo}</h2>
          <ul className="lista-grupos">
            {s.artigos.map((a) => (
              <li key={a.slug}>
                <Link to={`/ajuda/${a.slug}`} state={{ de }} className="lista-grupos__item">
                  <span className="ajuda__item">
                    <strong>{a.titulo}</strong>
                    {a.resumo && <span className="lista-grupos__info">{a.resumo}</span>}
                  </span>
                  <Icone nome="seta" className="lista-grupos__seta" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}

      {!busca && (
        <section className="ajuda__secao" aria-label="Sobre o app">
          <h2 className="sobretitulo">Sobre o app</h2>
          <section className="cartao">
            <h3 className="titulo-3" style={{ margin: 0 }}>O que é este protótipo</h3>
            <p className="apoio">Uma demonstração do app do Fanuel. Use para ver como cada pessoa vai enxergar o app: coordenação geral (que faz parte do Núcleo), coordenação geral do Fanuel ou secretaria.</p>
          </section>
          <section className="cartao">
            <h3 className="titulo-3" style={{ margin: 0 }}>Instalar como aplicativo</h3>
            <p className="apoio"><strong>No computador (Chrome ou Edge):</strong> clique no ícone de instalar na barra de endereço.</p>
            <p className="apoio"><strong>No Android:</strong> menu ⋮ do Chrome → "Instalar app".</p>
            <p className="apoio"><strong>No iPhone:</strong> botão Compartilhar do Safari → "Adicionar à Tela de Início".</p>
          </section>
          <section className="cartao">
            <h3 className="titulo-3" style={{ margin: 0 }}>Onde ficam os dados</h3>
            <p className="apoio">Só neste aparelho. Nada é enviado para a internet. Se você limpar os dados do navegador, eles somem. Para não perder, use <strong>Exportar tudo</strong> em <strong>Dados</strong>.</p>
          </section>
        </section>
      )}
    </div>
  );
}

/** Um artigo do manual. */
export function ArtigoAjuda() {
  const { artigo } = useParams();
  const de = (useLocation().state as Estado)?.de;
  const a = artigoPorSlug(artigo);
  if (!a) {
    return (
      <div className="tela">
        <EstadoVazio icone="ajuda" titulo="Artigo não encontrado" acao={<Link to="/ajuda" className="fnl-btn fnl-btn--secundario">Ver todos os artigos</Link>}>
          Ele pode ter mudado de nome.
        </EstadoVazio>
      </div>
    );
  }
  return (
    <div className="tela">
      {de
        ? <Link to={de} className="voltar"><Icone nome="voltar" />Voltar para a tela</Link>
        : <Link to="/ajuda" className="voltar"><Icone nome="voltar" />Ajuda</Link>}
      <article className="artigo">
        <h1 className="titulo-1">{a.titulo}</h1>
        <Markdown texto={a.corpo} imagem={urlDaImagem} />
        {a.atualizadoEm && <p className="apoio">Atualizado em {a.atualizadoEm.split('-').reverse().join('/')}.</p>}
      </article>
      {de && <Link to="/ajuda" state={{ de }} className="fnl-btn fnl-btn--secundario" style={{ justifySelf: 'start' }}>Ver todos os artigos</Link>}
    </div>
  );
}
