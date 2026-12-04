// Leitor de Markdown pequeno, só com o que os artigos do manual usam:
// títulos, parágrafos, listas (com subitens), tabelas, citações, imagens sozinhas na linha, **negrito**, `código` e [links](x).
// Aqui fica só a leitura do texto; markdown.tsx monta a tela.

export type Item = { texto: string; sublista: Lista | null };
export type Lista = { tipo: 'lista'; ordenada: boolean; inicio: number; itens: Item[] };
export type Bloco =
  | { tipo: 'titulo'; nivel: number; texto: string }
  | { tipo: 'paragrafo'; texto: string }
  | Lista
  | { tipo: 'tabela'; cabecalho: string[]; linhas: string[][] }
  | { tipo: 'citacao'; texto: string }
  | { tipo: 'imagem'; descricao: string; caminho: string };

const MARCA = /^(\s*)([-*]|\d+\.)\s+(.*)$/;
const ehTitulo = (l: string) => /^#{1,6}\s/.test(l);
const ehTabela = (l: string) => l.trim().startsWith('|');
const IMAGEM = /^!\[([^\]]*)\]\(([^)]+)\)$/;
const ehImagem = (l: string) => IMAGEM.test(l.trim());
const recuo = (l: string) => /^\s*/.exec(l)![0].length;

function celulas(l: string): string[] {
  return l.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
}

/** Lê uma lista a partir da linha i, com itens no recuo `base`. Devolve a lista e a próxima linha. */
function lerLista(linhas: string[], i: number, base: number): [Lista, number] {
  const primeira = MARCA.exec(linhas[i])!;
  const ordenada = /\d/.test(primeira[2]);
  const lista: Lista = { tipo: 'lista', ordenada, inicio: ordenada ? parseInt(primeira[2], 10) : 1, itens: [] };
  while (i < linhas.length) {
    const l = linhas[i];
    if (!l.trim()) {
      // Linha em branco: a lista continua se a próxima linha com texto ainda for dela.
      let j = i + 1;
      while (j < linhas.length && !linhas[j].trim()) j++;
      const prox = linhas[j] ?? '';
      const m = MARCA.exec(prox);
      if (j < linhas.length && ((m && recuo(prox) > base) || (m && recuo(prox) === base && /\d/.test(m[2]) === ordenada))) { i = j; continue; }
      break;
    }
    const m = MARCA.exec(l);
    if (m && m[1].length === base) {
      if (/\d/.test(m[2]) !== ordenada) break;
      lista.itens.push({ texto: m[3], sublista: null });
      i++;
    } else if (m && m[1].length > base && lista.itens.length) {
      const [sub, prox] = lerLista(linhas, i, m[1].length);
      const ultimo = lista.itens[lista.itens.length - 1];
      if (ultimo.sublista) ultimo.sublista.itens.push(...sub.itens);
      else ultimo.sublista = sub;
      i = prox;
    } else if (!m && recuo(l) > base && lista.itens.length) {
      lista.itens[lista.itens.length - 1].texto += ` ${l.trim()}`;
      i++;
    } else break;
  }
  return [lista, i];
}

export function lerMarkdown(texto: string): Bloco[] {
  const linhas = texto.replace(/\r\n/g, '\n').split('\n');
  const blocos: Bloco[] = [];
  let i = 0;
  while (i < linhas.length) {
    const l = linhas[i];
    if (!l.trim()) { i++; continue; }
    const t = /^(#{1,6})\s+(.*)$/.exec(l);
    if (t) { blocos.push({ tipo: 'titulo', nivel: t[1].length, texto: t[2].trim() }); i++; continue; }
    const img = IMAGEM.exec(l.trim());
    if (img) { blocos.push({ tipo: 'imagem', descricao: img[1], caminho: img[2] }); i++; continue; }
    if (ehTabela(l)) {
      const grupo: string[] = [];
      while (i < linhas.length && ehTabela(linhas[i])) grupo.push(linhas[i++]);
      const [cab, ...resto] = grupo;
      blocos.push({ tipo: 'tabela', cabecalho: celulas(cab), linhas: resto.filter((x) => !/^[\s|:-]+$/.test(x)).map(celulas) });
      continue;
    }
    if (MARCA.test(l)) {
      const [lista, prox] = lerLista(linhas, i, recuo(l));
      blocos.push(lista);
      i = prox;
      continue;
    }
    if (l.trim().startsWith('>')) {
      const partes: string[] = [];
      while (i < linhas.length && linhas[i].trim().startsWith('>')) partes.push(linhas[i++].trim().replace(/^>\s?/, ''));
      blocos.push({ tipo: 'citacao', texto: partes.join(' ') });
      continue;
    }
    const partes: string[] = [];
    while (i < linhas.length && linhas[i].trim() && !ehTitulo(linhas[i]) && !ehTabela(linhas[i]) && !ehImagem(linhas[i]) && !MARCA.test(linhas[i]) && !linhas[i].trim().startsWith('>')) partes.push(linhas[i++].trim());
    blocos.push({ tipo: 'paragrafo', texto: partes.join(' ') });
  }
  return blocos;
}

/** Para onde vai um link de um artigo: outro artigo (dentro do app), um site, ou nada (arquivos internos do projeto). */
export function destinoDoLink(href: string): { tipo: 'artigo'; slug: string } | { tipo: 'site'; url: string } | { tipo: 'nenhum' } {
  if (/^https?:\/\//.test(href)) return { tipo: 'site', url: href };
  const m = /^(?:\.\/)?([a-z0-9-]+)\.md(#.*)?$/.exec(href);
  return m ? { tipo: 'artigo', slug: m[1] } : { tipo: 'nenhum' };
}

