// Leitura de planilhas no navegador, sem biblioteca externa (ADR-0005).
// CSV: o que o Google Planilhas baixa em "Arquivo > Fazer download > Valores separados por vírgula".
// XLSX: o formato do Excel (e do download "Microsoft Excel" do Google Planilhas). Lemos só a primeira aba e os valores.
// Nada sai do aparelho: o arquivo é lido na memória.

import { ErroAmigavel } from '../dados/tipos';
import { normalizar } from './texto';

export interface Planilha {
  cabecalhos: string[];
  /** Número da linha dos títulos na planilha (1 = a primeira). */
  linhaTitulos: number;
  /** Todas as linhas como vieram, para planilhas com os títulos em mais de uma linha (a chamada do grupo). */
  tabela: string[][];
  /** Uma lista por linha de respostas, na mesma ordem dos cabeçalhos. */
  linhas: string[][];
}

/** Lê um arquivo escolhido pela pessoa (CSV ou XLSX). */
export async function lerArquivo(arquivo: File): Promise<Planilha> {
  const nome = arquivo.name.toLowerCase();
  const bytes = new Uint8Array(await arquivo.arrayBuffer());
  const ehZip = bytes[0] === 0x50 && bytes[1] === 0x4b; // "PK": XLSX é um zip
  if (nome.endsWith('.xlsx') || ehZip) return montar(await lerXlsx(bytes));
  if (nome.endsWith('.xls') || nome.endsWith('.ods')) {
    throw new ErroAmigavel('Este tipo de arquivo ainda não é aceito. No Google Planilhas ou no Excel, salve como .xlsx ou .csv e tente de novo.');
  }
  return montar(lerCsv(new TextDecoder('utf-8').decode(bytes)));
}

const preenchidas = (l: string[]) => l.filter((c) => c.trim() !== '').length;
const ehColunaDeNome = (c: string) => /^(nome\b|crismando$)/.test(normalizar(c));

/**
 * Onde estão os títulos: na primeira linha preenchida, a não ser que acima da linha com a coluna do nome só haja
 * um cabeçalho (linhas com menos coisas escritas que ela).
 */
function linhaDosTitulos(tabela: string[][]): number {
  const nome = tabela.slice(0, 8).findIndex((l) => l.some(ehColunaDeNome));
  if (nome > 0 && tabela.slice(0, nome).every((l) => preenchidas(l) < preenchidas(tabela[nome]))) return nome;
  return tabela.findIndex((l) => preenchidas(l) > 0);
}

/** Separa cabeçalho e linhas, tira linhas vazias e completa colunas faltando. */
export function montar(tabela: string[][]): Planilha {
  const inicio = linhaDosTitulos(tabela);
  if (inicio < 0) throw new ErroAmigavel('A planilha está vazia.');
  const cab = tabela[inicio];
  const resto = tabela.slice(inicio + 1).filter((l) => preenchidas(l) > 0);
  // Colunas sem nome ganham "Coluna N"; nomes repetidos ganham um número.
  const vistos = new Map<string, number>();
  const cabecalhos = cab.map((c, i) => {
    const base = c.trim() || `Coluna ${i + 1}`;
    const n = (vistos.get(base) ?? 0) + 1;
    vistos.set(base, n);
    return n > 1 ? `${base} (${n})` : base;
  });
  const linhas = resto.map((l) => cabecalhos.map((_, i) => (l[i] ?? '').trim()));
  return { cabecalhos, linhas, linhaTitulos: inicio + 1, tabela };
}

// ---------------- CSV ----------------

/** CSV com aspas, quebras de linha dentro de células e separador , ; ou tab (detectado). */
export function lerCsv(texto: string): string[][] {
  const t = texto.replace(/^\uFEFF/, '');
  const primeira = t.slice(0, t.search(/\r?\n/) === -1 ? t.length : t.search(/\r?\n/));
  const sep = [',', ';', '\t'].map((s) => [s, contarFora(primeira, s)] as const).sort((a, b) => b[1] - a[1])[0][0];
  const linhas: string[][] = [];
  let linha: string[] = [];
  let celula = '';
  let aspas = false;
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (aspas) {
      if (c === '"' && t[i + 1] === '"') { celula += '"'; i++; }
      else if (c === '"') aspas = false;
      else celula += c;
    } else if (c === '"') aspas = true;
    else if (c === sep) { linha.push(celula); celula = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      linha.push(celula); linhas.push(linha); linha = []; celula = '';
    } else celula += c;
  }
  if (celula !== '' || linha.length) { linha.push(celula); linhas.push(linha); }
  return linhas;
}

function contarFora(s: string, sep: string): number {
  let n = 0;
  let aspas = false;
  for (const c of s) {
    if (c === '"') aspas = !aspas;
    else if (c === sep && !aspas) n++;
  }
  return n;
}

/** Gera CSV para baixar. Usa ";" e BOM para abrir certo no Excel em português e no Google Planilhas. */
export function gerarCsv(cabecalhos: string[], linhas: (string | number | null | undefined)[][]): string {
  const cel = (v: string | number | null | undefined) => {
    const s = v == null ? '' : String(v);
    return /[";\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  return '\uFEFF' + [cabecalhos, ...linhas].map((l) => l.map(cel).join(';')).join('\r\n');
}

// ---------------- XLSX ----------------

/** Lê a primeira aba de um .xlsx (zip com XML). */
export async function lerXlsx(bytes: Uint8Array): Promise<string[][]> {
  const arquivos = await abrirZip(bytes);
  const texto = (nome: string) => (arquivos.has(nome) ? new TextDecoder().decode(arquivos.get(nome)) : null);
  const xml = (s: string) => new DOMParser().parseFromString(s, 'application/xml');

  // Textos compartilhados (o xlsx guarda cada texto uma vez só).
  const compartilhados: string[] = [];
  const sst = texto('xl/sharedStrings.xml');
  if (sst) for (const si of porNome(xml(sst), 'si')) compartilhados.push(porNome(si, 't').map((t) => t.textContent ?? '').join(''));

  // Primeira aba, na ordem do livro.
  const caminho = primeiraAba(texto('xl/workbook.xml'), texto('xl/_rels/workbook.xml.rels')) ?? 'xl/worksheets/sheet1.xml';
  const aba = texto(caminho);
  if (!aba) throw new ErroAmigavel('Não achei nenhuma aba nesta planilha.');

  const linhas: string[][] = [];
  for (const row of porNome(xml(aba), 'row')) {
    const r = Number(row.getAttribute('r') ?? linhas.length + 1) - 1;
    const valores: string[] = [];
    for (const c of porNome(row, 'c')) {
      const col = colunaDe(c.getAttribute('r') ?? '') ?? valores.length;
      const tipo = c.getAttribute('t');
      const v = porNome(c, 'v')[0]?.textContent ?? '';
      let valor: string;
      if (tipo === 's') valor = compartilhados[Number(v)] ?? '';
      else if (tipo === 'inlineStr') valor = porNome(c, 't').map((t) => t.textContent ?? '').join('');
      else if (tipo === 'b') valor = v === '1' ? 'Sim' : 'Não';
      else valor = v;
      valores[col] = valor;
    }
    linhas[r] = Array.from(valores, (x) => x ?? '');
  }
  return Array.from(linhas, (l) => l ?? []);
}

/** Elementos pelo nome local, sem depender de prefixo de namespace. */
function porNome(raiz: Document | Element, nome: string): Element[] {
  return Array.from(raiz.getElementsByTagName('*')).filter((e) => e.localName === nome);
}

/** "C12" → 2 (A = 0). */
function colunaDe(ref: string): number | null {
  const m = /^([A-Z]+)/.exec(ref);
  if (!m) return null;
  return [...m[1]].reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
}

function primeiraAba(workbook: string | null, rels: string | null): string | null {
  if (!workbook || !rels) return null;
  const p = new DOMParser();
  const sheet = porNome(p.parseFromString(workbook, 'application/xml'), 'sheet')[0];
  const rid = sheet?.getAttribute('r:id') ?? sheet?.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
  const rel = porNome(p.parseFromString(rels, 'application/xml'), 'Relationship').find((r) => r.getAttribute('Id') === rid);
  const alvo = rel?.getAttribute('Target');
  if (!alvo) return null;
  return alvo.startsWith('/') ? alvo.slice(1) : `xl/${alvo.replace(/^\.\//, '')}`;
}

/** Abre um zip (só o necessário para xlsx: arquivos guardados ou comprimidos com deflate). */
async function abrirZip(bytes: Uint8Array): Promise<Map<string, Uint8Array>> {
  const dv = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  // Fim do diretório central: assinatura 0x06054b50, procurada de trás para frente.
  let fim = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65557); i--) {
    if (dv.getUint32(i, true) === 0x06054b50) { fim = i; break; }
  }
  if (fim < 0) throw new ErroAmigavel('Este arquivo não parece ser uma planilha .xlsx válida.');
  const total = dv.getUint16(fim + 10, true);
  let p = dv.getUint32(fim + 16, true);
  const arquivos = new Map<string, Uint8Array>();
  for (let k = 0; k < total; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    const metodo = dv.getUint16(p + 10, true);
    const tamComprimido = dv.getUint32(p + 20, true);
    const tamNome = dv.getUint16(p + 28, true);
    const tamExtra = dv.getUint16(p + 30, true);
    const tamComentario = dv.getUint16(p + 32, true);
    const local = dv.getUint32(p + 42, true);
    const nome = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + tamNome));
    p += 46 + tamNome + tamExtra + tamComentario;
    if (!/\.(xml|rels)$/.test(nome)) continue;
    const inicio = local + 30 + dv.getUint16(local + 26, true) + dv.getUint16(local + 28, true);
    const dados = bytes.subarray(inicio, inicio + tamComprimido);
    if (metodo === 0) arquivos.set(nome, dados);
    else if (metodo === 8) arquivos.set(nome, await descomprimir(dados));
  }
  return arquivos;
}

async function descomprimir(dados: Uint8Array): Promise<Uint8Array> {
  const entrada = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(dados); c.close(); } });
  const fluxo = entrada.pipeThrough(new DecompressionStream('deflate-raw') as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
  return new Uint8Array(await new Response(fluxo).arrayBuffer());
}
