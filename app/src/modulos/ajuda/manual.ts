// Artigos do manual (docs/manual/*.md) dentro do app.
// A fonte é uma só: os mesmos arquivos do repositório viram a página Ajuda no build.
// A ordem e as seções vêm da lista em docs/manual/README.md.
import { normalizar, buscaCombina } from '../../core/importacao/texto';
import type { Perfil } from '../../core/permissoes/perfis';
import { gruposVisiveis } from '../../core/permissoes/perfis';
import type { SlugGrupo } from '../../core/dados/tipos';

export type Artigo = {
  slug: string;
  titulo: string;
  /** Perfis do frontmatter: coord_geral, coord_ministerio, nucleo. */
  perfis: string[];
  /** Rotas do app que o artigo explica (ex.: /g/:grupo/pessoas). */
  telas: string[];
  /** Só para estes grupos (vazio = todos). */
  grupos: string[];
  atualizadoEm: string | null;
  /** Texto do artigo, sem o frontmatter e sem o título. */
  corpo: string;
  /** A frase de "Para que serve", sem marcação. */
  resumo: string;
};
export type Secao = { titulo: string; artigos: Artigo[] };

const lista = (v: string | undefined) => (v ?? '').replace(/^\[|\]$/g, '').split(',').map((x) => x.trim()).filter(Boolean);

/** Tira a marcação de um trecho em Markdown (negrito, código, links). */
export function semMarcacao(t: string): string {
  return t.replace(/\[([^\]]+)\]\([^)]+\)/g, '$1').replace(/\*\*([^*]+)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').trim();
}

const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

export function lerArtigo(slug: string, texto: string): Artigo {
  const t = texto.replace(/\r\n/g, '\n');
  const fm = /^---\n([\s\S]*?)\n---\n?/.exec(t);
  const campos: Record<string, string> = {};
  for (const linha of (fm?.[1] ?? '').split('\n')) {
    const m = /^([a-z_]+):\s*(.*)$/.exec(linha);
    if (m) campos[m[1]] = m[2].trim().replace(/^"(.*)"$/, '$1');
  }
  let corpo = fm ? t.slice(fm[0].length) : t;
  const h1 = /^\s*# (.+)\n/.exec(corpo);
  if (h1) corpo = corpo.slice(h1[0].length);
  const serve = /\*\*Para que serve:\*\*\s*(.+)/.exec(corpo);
  return {
    slug,
    titulo: campos.titulo || h1?.[1] || slug,
    perfis: lista(campos.perfis),
    telas: lista(campos.telas),
    grupos: lista(campos.grupos),
    atualizadoEm: campos.atualizado_em || null,
    corpo: corpo.trim(),
    resumo: serve ? maiuscula(semMarcacao(serve[1])) : '',
  };
}

/** Lê as seções da lista "## Artigos" do README do manual. Artigo que não está na lista vai para "Outros". */
export function montarSecoes(readme: string, artigos: Artigo[]): Secao[] {
  const porSlug = new Map(artigos.map((a) => [a.slug, a]));
  const secoes: Secao[] = [];
  const usados = new Set<string>();
  const parte = readme.split(/^## Artigos\s*$/m)[1] ?? '';
  for (const linha of parte.split('\n')) {
    const s = /^### (.+)$/.exec(linha);
    if (s) { secoes.push({ titulo: s[1].trim(), artigos: [] }); continue; }
    const l = /^- \[[^\]]+\]\(([^)]+)\.md\)/.exec(linha);
    const a = l && porSlug.get(l[1]);
    if (a && !usados.has(a.slug)) {
      if (secoes.length === 0) secoes.push({ titulo: 'Artigos', artigos: [] });
      secoes[secoes.length - 1].artigos.push(a);
      usados.add(a.slug);
    }
  }
  const resto = artigos.filter((a) => !usados.has(a.slug));
  if (resto.length) secoes.push({ titulo: 'Outros', artigos: resto });
  return secoes.filter((s) => s.artigos.length > 0);
}

/** Como cada perfil aparece no campo `perfis:` dos artigos. */
function chavesDoPerfil(p: Perfil): string[] {
  switch (p.tipo) {
    case 'coord_geral_fanuel': return ['nucleo', 'coord_geral'];
    case 'coord_geral': return ['coord_geral', 'nucleo'];
    case 'coord_ministerio':
    case 'servo_ministerio': return ['coord_ministerio'];
  }
}

/** O artigo serve para este perfil? Sem perfil escolhido, mostra todos. */
export function serveParaPerfil(a: Artigo, p: Perfil | null): boolean {
  if (!p) return true;
  const chaves = chavesDoPerfil(p);
  const doPerfil = a.perfis.length === 0 || a.perfis.some((x) => chaves.includes(x));
  const visiveis: string[] = gruposVisiveis(p);
  const doGrupo = a.grupos.length === 0 || a.grupos.some((g) => visiveis.includes(g as SlugGrupo));
  return doPerfil && doGrupo;
}

export function buscarArtigo(a: Artigo, busca: string): boolean {
  if (!busca.trim()) return true;
  if (buscaCombina(busca, normalizar(`${a.titulo} ${a.resumo}`))) return true;
  const corpo = normalizar(semMarcacao(a.corpo));
  return normalizar(busca).split(' ').filter(Boolean).every((t) => corpo.includes(t));
}

/** Transforma "/g/:grupo/pessoas/:pessoa" numa expressão que reconhece o caminho de uma tela. */
function padraoDaTela(tela: string): { re: RegExp; fixos: number } {
  const partes = tela.split('/').filter(Boolean);
  const re = new RegExp(`^/${partes.map((p) => (p.startsWith(':') ? '[^/]+' : p.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))).join('/')}/?$`);
  return { re, fixos: partes.filter((p) => !p.startsWith(':')).length };
}

/** O artigo que explica a tela deste caminho. Quando vários servem, fica o mais específico e, no empate, o primeiro da lista. */
export function artigoDaTela(caminho: string, artigos: Artigo[]): Artigo | null {
  let melhor: { a: Artigo; fixos: number } | null = null;
  for (const a of artigos) {
    for (const t of a.telas) {
      const { re, fixos } = padraoDaTela(t);
      if (re.test(caminho) && (!melhor || fixos > melhor.fixos)) melhor = { a, fixos };
    }
  }
  return melhor?.a ?? null;
}
