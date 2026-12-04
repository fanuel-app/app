// Mostra um artigo em Markdown com elementos do React (nada de innerHTML), então nenhum texto vira código na página.
import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { destinoDoLink, lerMarkdown, type Lista } from './ler-markdown';

const INLINE = /(\*\*[^*]+\*\*|`[^`]+`|\[[^\]]+\]\([^)]+\))/;

function inline(texto: string): ReactNode {
  return texto.split(INLINE).filter(Boolean).map((p, k) => {
    if (p.startsWith('**') && p.endsWith('**') && p.length > 4) return <strong key={k}>{inline(p.slice(2, -2))}</strong>;
    if (p.startsWith('`') && p.endsWith('`') && p.length > 2) return <code key={k}>{p.slice(1, -1)}</code>;
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(p);
    if (link) {
      const d = destinoDoLink(link[2]);
      if (d.tipo === 'artigo') return <Link key={k} to={`/ajuda/${d.slug}`}>{inline(link[1])}</Link>;
      if (d.tipo === 'site') return <a key={k} href={d.url} target="_blank" rel="noopener noreferrer">{inline(link[1])}</a>;
      return <Fragment key={k}>{inline(link[1])}</Fragment>;
    }
    return <Fragment key={k}>{p}</Fragment>;
  });
}

function ListaMd({ l }: { l: Lista }) {
  const itens = l.itens.map((it, k) => <li key={k}>{inline(it.texto)}{it.sublista && <ListaMd l={it.sublista} />}</li>);
  return l.ordenada ? <ol start={l.inicio}>{itens}</ol> : <ul>{itens}</ul>;
}

/** `imagem` diz o endereço de cada imagem do artigo (ex.: img/faltas.jpg); sem endereço, a imagem não aparece. */
export function Markdown({ texto, imagem }: { texto: string; imagem?: (caminho: string) => string | null }) {
  return (
    <>
      {lerMarkdown(texto).map((b, k) => {
        switch (b.tipo) {
          case 'titulo': return b.nivel <= 2 ? <h2 key={k} className="titulo-2">{inline(b.texto)}</h2> : <h3 key={k} className="titulo-3">{inline(b.texto)}</h3>;
          case 'paragrafo': return <p key={k}>{inline(b.texto)}</p>;
          case 'lista': return <ListaMd key={k} l={b} />;
          case 'imagem': {
            const url = imagem?.(b.caminho);
            return url ? <img key={k} className="artigo__print" src={url} alt={b.descricao} loading="lazy" /> : null;
          }
          case 'citacao': return <blockquote key={k}>{inline(b.texto)}</blockquote>;
          case 'tabela': return (
            <div key={k} className="artigo__tabela" tabIndex={0} role="region" aria-label="Tabela">
              <table>
                <thead><tr>{b.cabecalho.map((c, j) => <th key={j} scope="col">{inline(c)}</th>)}</tr></thead>
                <tbody>{b.linhas.map((ln, j) => <tr key={j}>{ln.map((c, x) => <td key={x}>{inline(c)}</td>)}</tr>)}</tbody>
              </table>
            </div>
          );
        }
      })}
    </>
  );
}
