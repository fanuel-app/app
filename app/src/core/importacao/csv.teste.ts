// Só para os testes: lê de volta o CSV que o app gera.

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
