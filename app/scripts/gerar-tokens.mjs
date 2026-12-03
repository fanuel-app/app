// Gera src/design-system/tokens.css a partir de src/design-system/tokens.json
// (o mesmo tokens.json do artefato Design System Fanuel). Rode: npm run tokens
import { readFileSync, writeFileSync } from 'node:fs';

const dir = new URL('../src/design-system/', import.meta.url);
const t = JSON.parse(readFileSync(new URL('tokens.json', dir), 'utf8'));
const tema = t.color.themes[0].id;
const valor = (v) => (typeof v === 'string' ? v : v[tema]);
const linhas = [];
for (const c of t.color.tokens) linhas.push(`  --${c.name}: ${valor(c.value)};`);
for (const fam of ['spacing', 'radius', 'size', 'shadow']) for (const k of t[fam]?.tokens ?? []) linhas.push(`  --${k.name}: ${valor(k.value)};`);
for (const [k, v] of Object.entries(t.type.families)) linhas.push(`  --font-${k}: ${v};`);
const estilos = t.type.groups.flatMap((g) => g.styles.map((s) => {
  const fam = s.family ?? g.family;
  const p = [`font-family: var(--font-${fam})`, `font-size: ${s.fontSize}`, `line-height: ${s.lineHeight}`, `font-weight: ${s.fontWeight}`];
  if (s.letterSpacing) p.push(`letter-spacing: ${s.letterSpacing}`);
  if (s.fontStyle) p.push(`font-style: ${s.fontStyle}`);
  return `.${s.name} { ${p.join('; ')}; }`;
}));
writeFileSync(new URL('tokens.css', dir), `/* Fanuel: gerado de tokens.json por scripts/gerar-tokens.mjs. Não edite à mão. */\n:root {\n${linhas.join('\n')}\n}\n\n${estilos.join('\n')}\n`);
console.log(`tokens.css: ${linhas.length} variáveis, ${estilos.length} estilos de texto`);
