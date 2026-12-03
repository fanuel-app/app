// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { gerarCsv, lerCsv, lerXlsx, montar } from './planilha';
import { buscaCombina, normalizar, semelhancaNomes } from './texto';

describe('CSV', () => {
  it('lê aspas, quebras de linha e detecta o separador', () => {
    expect(lerCsv('nome,obs\n"Silva, Ana","linha 1\nlinha 2"\n')).toEqual([['nome', 'obs'], ['Silva, Ana', 'linha 1\nlinha 2']]);
    expect(lerCsv('﻿nome;idade\r\nJoão;15\r\n')).toEqual([['nome', 'idade'], ['João', '15']]);
    expect(lerCsv('a\tb\n1\t"x ""y"""')).toEqual([['a', 'b'], ['1', 'x "y"']]);
  });

  it('monta cabeçalhos únicos e ignora linhas vazias', () => {
    const p = montar([['Nome', 'Nome', ''], ['Ana', 'B', ''], ['', '', ''], ['Bia']]);
    expect(p.cabecalhos).toEqual(['Nome', 'Nome (2)', 'Coluna 3']);
    expect(p.linhas).toEqual([['Ana', 'B', ''], ['Bia', '', '']]);
  });

  it('gera CSV que volta igual', () => {
    const csv = gerarCsv(['Nome', 'Obs'], [['Ana; Bia', 'diz "oi"'], ['Caio', null]]);
    expect(lerCsv(csv)).toEqual([['Nome', 'Obs'], ['Ana; Bia', 'diz "oi"'], ['Caio', '']]);
  });
});

/** Comprime com deflate puro (o mesmo método do Excel), usando a API do navegador. */
async function deflate(texto: string): Promise<Uint8Array> {
  const entrada = new ReadableStream<Uint8Array>({ start(c) { c.enqueue(new TextEncoder().encode(texto)); c.close(); } });
  const fluxo = entrada.pipeThrough(new CompressionStream('deflate-raw') as unknown as ReadableWritablePair<Uint8Array, Uint8Array>);
  return new Uint8Array(await new Response(fluxo).arrayBuffer());
}

/** Monta um .xlsx mínimo (zip) em memória. */
async function zip(arquivos: Record<string, string>): Promise<Uint8Array> {
  const partes: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let pos = 0;
  const bloco = (n: number, preencher: (d: DataView) => void) => { const b = new Uint8Array(n); preencher(new DataView(b.buffer)); return b; };
  for (const [nome, texto] of Object.entries(arquivos)) {
    const nomeB = new TextEncoder().encode(nome);
    const dados = await deflate(texto);
    const tam = new TextEncoder().encode(texto).length;
    partes.push(bloco(30, (d) => { d.setUint32(0, 0x04034b50, true); d.setUint16(8, 8, true); d.setUint32(18, dados.length, true); d.setUint32(22, tam, true); d.setUint16(26, nomeB.length, true); }), nomeB, dados);
    central.push(bloco(46, (d) => { d.setUint32(0, 0x02014b50, true); d.setUint16(10, 8, true); d.setUint32(20, dados.length, true); d.setUint32(24, tam, true); d.setUint16(28, nomeB.length, true); d.setUint32(42, pos, true); }), nomeB);
    pos += 30 + nomeB.length + dados.length;
  }
  const tamCentral = central.reduce((n, b) => n + b.length, 0);
  const n = Object.keys(arquivos).length;
  const fim = bloco(22, (d) => { d.setUint32(0, 0x06054b50, true); d.setUint16(8, n, true); d.setUint16(10, n, true); d.setUint32(12, tamCentral, true); d.setUint32(16, pos, true); });
  const tudo = [...partes, ...central, fim];
  const saida = new Uint8Array(tudo.reduce((x, b) => x + b.length, 0));
  let k = 0;
  for (const b of tudo) { saida.set(b, k); k += b.length; }
  return saida;
}

describe('XLSX', () => {
  it('lê a primeira aba com textos compartilhados, números e células vazias', async () => {
    const ns = 'xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"';
    const bytes = await zip({
      'xl/workbook.xml': `<workbook ${ns} xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Respostas" sheetId="1" r:id="rId1"/></sheets></workbook>`,
      'xl/_rels/workbook.xml.rels': '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Target="worksheets/sheet1.xml"/></Relationships>',
      'xl/sharedStrings.xml': `<sst ${ns}><si><t>Nome completo</t></si><si><t>Nascimento</t></si><si><r><t>Ana </t></r><r><t>Souza</t></r></si></sst>`,
      'xl/worksheets/sheet1.xml': `<worksheet ${ns}><sheetData>
        <row r="1"><c r="A1" t="s"><v>0</v></c><c r="B1" t="s"><v>1</v></c><c r="C1" t="inlineStr"><is><t>Celular</t></is></c></row>
        <row r="2"><c r="A2" t="s"><v>2</v></c><c r="C2"><v>31999998888</v></c></row>
        <row r="4"><c r="B4"><v>39512</v></c></row>
      </sheetData></worksheet>`,
    });
    const t = await lerXlsx(bytes);
    expect(t[0]).toEqual(['Nome completo', 'Nascimento', 'Celular']);
    expect(t[1]).toEqual(['Ana Souza', '', '31999998888']);
    expect(t[3]).toEqual(['', '39512']);
    expect(montar(t).linhas).toHaveLength(2);
  });
});

describe('busca tolerante', () => {
  it('ignora acento, aceita começo de palavra e erro pequeno de digitação', () => {
    const nome = normalizar('Gabriela Conceição de Araújo');
    expect(buscaCombina('gab', nome)).toBe(true);
    expect(buscaCombina('conceicao', nome)).toBe(true);
    expect(buscaCombina('Gabriella Araujo', nome)).toBe(true);
    expect(buscaCombina('Conseição', nome)).toBe(true);
    expect(buscaCombina('Mariana', nome)).toBe(false);
    expect(buscaCombina('ana', normalizar('Ana Luiza'))).toBe(true);
  });

  it('mede a semelhança de nomes ignorando "da", "de", "dos"', () => {
    expect(semelhancaNomes('Maria da Silva', 'MARIA SILVA')).toBe(1);
    expect(semelhancaNomes('João Pedro Souza', 'Joao Pedro Sousa')).toBeGreaterThan(0.9);
    expect(semelhancaNomes('João Pedro Souza', 'Ana Clara Lima')).toBeLessThan(0.5);
  });
});
