import { strToU8, zipSync } from 'fflate';
import type { ConfigCredenciamento, PessoaNoCredenciamento, RetiroComInscritos } from '../../core/dados/tipos';
import { linhaDaPlanilha, type Mesa } from './credenciamento';

/** Linhas em branco no fim de cada aba, já com a lista de situações, para quem chega sem estar inscrito. */
const LINHAS_EXTRAS = 20;
const CORES = ['--fanuel-marinho', '--on-color', '--success', '--success-tint', '--info', '--info-tint', '--danger', '--danger-tint'] as const;
type Cores = Record<(typeof CORES)[number], string>;
const SITUACOES = [['Chegou', 'success'], ['Vai direto', 'info'], ['Cancelou', 'danger']] as const;
/** As posições em `cellXfs`, no arquivo de estilos. */
const ESTILO = { titulo: 1, nome: 2, texto: 3 };

const xml = (t: string) => t.replace(/\p{Cc}/gu, ' ').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const CABECALHO = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
const PRINCIPAL = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const RELACOES = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const PACOTE = 'http://schemas.openxmlformats.org/package/2006';

/** Texto sempre como texto: um nome ou uma observação que comece com "=" não vira fórmula. */
const texto = (ref: string, t: string, estilo: number) => `<c r="${ref}" s="${estilo}" t="inlineStr"><is><t xml:space="preserve">${xml(t)}</t></is></c>`;
const conta = (ref: string, formula: string, valor: number) => `<c r="${ref}" s="${ESTILO.texto}"><f>${xml(formula)}</f><v>${valor}</v></c>`;
const linha = (n: number, celulas: string[]) => `<row r="${n}" ht="24" customHeight="1">${celulas.join('')}</row>`;
const titulos = (nomes: string[]) => linha(1, nomes.map((t, i) => texto(`${'ABCDEF'[i]}1`, t, ESTILO.titulo)));
const folha = (larguras: number[], linhas: string[], fim = '') => `${CABECALHO}<worksheet xmlns="${PRINCIPAL}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${
  larguras.map((l, i) => `<col min="${i + 1}" max="${i + 1}" width="${l}" customWidth="1"/>`).join('')}</cols><sheetData>${linhas.join('')}</sheetData>${fim}</worksheet>`;

/** Nome de aba tem até 31 letras e não aceita alguns sinais: "Mesa 1: A a B" vira "Mesa 1 - A a B". */
export const nomeDaAba = (mesa: string) => mesa.replace(/: /g, ' - ').replace(/[[\]:*?/\\']/g, ' ').slice(0, 31).trim();

function folhaDaMesa(pessoas: PessoaNoCredenciamento[], config: ConfigCredenciamento, data: string): string {
  const ultima = pessoas.length + 1 + LINHAS_EXTRAS;
  const linhas = Array.from({ length: ultima - 1 }, (_, i) => {
    const p = pessoas[i];
    const [nome, familia, situacao, avisos] = p ? linhaDaPlanilha(p, config, data) : ['', '', '', ''];
    const n = i + 2;
    // Célula vazia fica sem texto, senão o Resumo contaria a linha em branco como inscrito.
    const celula = (col: string, t: string, estilo: number) => (t ? texto(`${col}${n}`, t, estilo) : `<c r="${col}${n}" s="${estilo}"/>`);
    return linha(n, [celula('A', nome, ESTILO.nome), celula('B', situacao, ESTILO.texto), celula('C', familia, ESTILO.texto), celula('D', avisos, ESTILO.texto)]);
  });
  const area = `B2:B${ultima}`;
  const regras = SITUACOES.map(([s], i) => `<cfRule type="cellIs" dxfId="${i}" priority="${i + 1}" operator="equal"><formula>"${s}"</formula></cfRule>`).join('');
  return folha([34, 14, 24, 44], [titulos(['Nome', 'Situação', 'Família', 'Avisos']), ...linhas],
    `<conditionalFormatting sqref="${area}">${regras}</conditionalFormatting><dataValidations count="1"><dataValidation type="list" allowBlank="1" showErrorMessage="1" sqref="${area}"><formula1>"${SITUACOES.map(([s]) => s).join(',')}"</formula1></dataValidation></dataValidations>`);
}

/** O resumo se atualiza sozinho com o que for marcado nas abas das mesas. */
function folhaDoResumo(mesas: Mesa[], abas: string[], config: ConfigCredenciamento, data: string): string {
  const linhas = mesas.map((m, i) => {
    const n = i + 2;
    const ultima = m.pessoas.length + 1 + LINHAS_EXTRAS;
    const quantos = SITUACOES.map(([s]) => m.pessoas.filter((p) => linhaDaPlanilha(p, config, data)[2] === s).length);
    return linha(n, [texto(`A${n}`, abas[i], ESTILO.nome), conta(`B${n}`, `COUNTA('${abas[i]}'!A2:A${ultima})`, m.pessoas.length),
      conta(`C${n}`, `B${n}-SUM(D${n}:F${n})`, m.pessoas.length - quantos.reduce((a, b) => a + b, 0)),
      ...SITUACOES.map(([s], j) => conta(`${'DEF'[j]}${n}`, `COUNTIF('${abas[i]}'!B2:B${ultima},"${s}")`, quantos[j]))]);
  });
  const total = mesas.length + 2;
  const somas = [...'BCDEF'].map((col, i) => {
    const valor = mesas.flatMap((m) => m.pessoas).filter((p) => { const s = linhaDaPlanilha(p, config, data)[2]; return i === 0 || (i === 1 ? !s : s === SITUACOES[i - 2][0]); }).length;
    return conta(`${col}${total}`, `SUM(${col}2:${col}${total - 1})`, valor);
  });
  return folha([34, 12, 12, 12, 12, 12], [titulos(['Mesa', 'Inscritos', 'Faltam', 'Chegaram', 'Vão direto', 'Cancelaram']), ...linhas, linha(total, [texto(`A${total}`, 'Total', ESTILO.nome), ...somas])]);
}

/** Um arquivo .xlsx com o resumo e uma aba por mesa. Vai sem telefone, porque quem ajuda na mesa também vê. */
export function gerarPlanilha(mesas: Mesa[], config: ConfigCredenciamento, data: string, cores: Cores): Uint8Array<ArrayBuffer> {
  const abas = mesas.map((m) => nomeDaAba(m.nome));
  const folhas = [folhaDoResumo(mesas, abas, config, data), ...mesas.map((m) => folhaDaMesa(m.pessoas, config, data))];
  const cor = (nome: keyof Cores) => `rgb="FF${cores[nome].replace('#', '').toUpperCase()}"`;
  const fonte = (extra: string) => `<font>${extra}<sz val="11"/><name val="Arial"/></font>`;
  const alinhado = '<alignment vertical="center" wrapText="1"/>';
  const arquivos: Record<string, string> = {
    '[Content_Types].xml': `<Types xmlns="${PACOTE}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${
      folhas.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`,
    '_rels/.rels': `<Relationships xmlns="${PACOTE}/relationships"><Relationship Id="rId1" Type="${RELACOES}/officeDocument" Target="xl/workbook.xml"/></Relationships>`,
    'xl/workbook.xml': `<workbook xmlns="${PRINCIPAL}" xmlns:r="${RELACOES}"><sheets>${['Resumo', ...abas].map((a, i) => `<sheet name="${xml(a)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`,
    'xl/_rels/workbook.xml.rels': `<Relationships xmlns="${PACOTE}/relationships">${folhas.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${RELACOES}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${folhas.length + 1}" Type="${RELACOES}/styles" Target="styles.xml"/></Relationships>`,
    'xl/styles.xml': `<styleSheet xmlns="${PRINCIPAL}"><fonts count="3">${fonte('')}${fonte(`<b/><color ${cor('--on-color')}/>`)}${fonte('<b/>')}</fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor ${cor('--fanuel-marinho')}/></patternFill></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="4"><xf/><xf fontId="1" fillId="2" applyFont="1" applyFill="1" applyAlignment="1">${alinhado}</xf><xf fontId="2" applyFont="1" applyAlignment="1">${alinhado}</xf><xf applyAlignment="1">${alinhado}</xf></cellXfs><dxfs count="${SITUACOES.length}">${
      SITUACOES.map(([, c]) => `<dxf><font><b/><color ${cor(`--${c}`)}/></font><fill><patternFill patternType="solid"><fgColor ${cor(`--${c}-tint`)}/><bgColor ${cor(`--${c}-tint`)}/></patternFill></fill></dxf>`).join('')}</dxfs></styleSheet>`,
    ...Object.fromEntries(folhas.map((f, i) => [`xl/worksheets/sheet${i + 1}.xml`, f])),
  };
  return zipSync(Object.fromEntries(Object.entries(arquivos).map(([nome, t]) => [nome, strToU8(t.startsWith('<?xml') ? t : CABECALHO + t)])));
}

/** A planilha com as cores do app. */
export function planilhaDoCredenciamento(retiro: RetiroComInscritos, mesas: Mesa[], config: ConfigCredenciamento): Uint8Array<ArrayBuffer> {
  const estilo = getComputedStyle(document.documentElement);
  return gerarPlanilha(mesas, config, retiro.data, Object.fromEntries(CORES.map((c) => [c, estilo.getPropertyValue(c).trim()])) as Cores);
}
