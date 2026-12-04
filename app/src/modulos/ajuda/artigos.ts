// Carrega os arquivos de docs/manual/ no build (o Vite embute o texto no app).
import { lerArtigo, montarSecoes, type Artigo, type Secao } from './manual';

const arquivos = import.meta.glob<string>('../../../../docs/manual/*.md', { query: '?raw', import: 'default', eager: true });

const nomeDoArquivo = (caminho: string) => caminho.split('/').pop()!.replace(/\.md$/, '');

const README = Object.entries(arquivos).find(([c]) => nomeDoArquivo(c) === 'README')?.[1] ?? '';

/** Todos os artigos, na ordem da lista do README do manual. */
export const SECOES: Secao[] = montarSecoes(
  README,
  Object.entries(arquivos).filter(([c]) => nomeDoArquivo(c) !== 'README').map(([c, texto]) => lerArtigo(nomeDoArquivo(c), texto)),
);
export const ARTIGOS: Artigo[] = SECOES.flatMap((s) => s.artigos);
// Prints do manual (docs/manual/img/). Não entram na cópia offline do app: carregam quando o artigo abre.
const IMAGENS = import.meta.glob<string>('../../../../docs/manual/img/*.jpg', { query: '?url', import: 'default', eager: true });
/** Endereço de uma imagem citada num artigo (ex.: img/faltas.jpg). */
export const urlDaImagem = (caminho: string) => Object.entries(IMAGENS).find(([c]) => c.endsWith(`/manual/${caminho.replace(/^\.\//, '')}`))?.[1] ?? null;

export const artigoPorSlug = (slug: string | undefined) => ARTIGOS.find((a) => a.slug === slug) ?? null;
