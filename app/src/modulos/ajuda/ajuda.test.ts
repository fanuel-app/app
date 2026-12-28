import { describe, expect, it } from 'vitest';
import { ARTIGOS, SECOES, urlDaImagem } from './artigos';
import { artigoDaTela, buscarArtigo, lerArtigo, montarSecoes, serveParaPerfil } from './manual';
import { destinoDoLink, lerMarkdown } from './ler-markdown';

const NOMES = Object.keys(import.meta.glob('../../../../docs/manual/*.md')).map((c) => c.split('/').pop()!.replace('.md', ''));
const APP = Object.values(import.meta.glob<string>('../../App.tsx', { query: '?raw', import: 'default', eager: true }))[0];

describe('artigos do manual na Ajuda', () => {
  it('todo arquivo do manual entra, na ordem e nas seções do README', () => {
    const arquivos = NOMES.filter((n) => n !== 'README').sort();
    expect(ARTIGOS.map((a) => a.slug).sort()).toEqual(arquivos);
    expect(SECOES.map((s) => s.titulo)).not.toContain('Outros');
    expect(ARTIGOS[0].slug).toBe('encontrar-uma-pessoa');
  });

  it('cada artigo tem título, "para que serve" e só usa perfis e grupos conhecidos', () => {
    for (const a of ARTIGOS) {
      expect(a.titulo, a.slug).not.toMatch(/^Como <|^$/);
      expect(a.resumo, a.slug).not.toBe('');
      for (const p of a.perfis) expect(['coord_geral', 'coord_ministerio', 'nucleo'], a.slug).toContain(p);
      for (const g of a.grupos) expect(['perse', 'crisma', 'goff', 'master', 'inter', 'acorda'], a.slug).toContain(g);
    }
  });

  it('as telas citadas existem no app e os links entre artigos funcionam', () => {
    const rotas = [...APP.matchAll(/path: '([^']+)'/g)].map((m) => m[1]);
    const slugs = new Set(ARTIGOS.map((a) => a.slug));
    for (const a of ARTIGOS) {
      for (const t of a.telas) expect(rotas, `${a.slug}: ${t}`).toContain(t);
      for (const m of a.corpo.matchAll(/\]\(([^)]+)\)/g)) {
        const d = destinoDoLink(m[1]);
        if (d.tipo === 'artigo') expect(slugs.has(d.slug), `${a.slug} → ${m[1]}`).toBe(true);
      }
    }
  });

  it('todo print citado existe, e todo print é usado', () => {
    const prints = Object.keys(import.meta.glob('../../../../docs/manual/img/*.jpg')).map((c) => c.split('/').pop()!);
    const citados = ARTIGOS.flatMap((a) => [...a.corpo.matchAll(/!\[[^\]]*\]\(img\/([^)]+)\)/g)].map((m) => m[1]));
    for (const c of citados) expect(urlDaImagem(`img/${c}`), c).not.toBeNull();
    expect([...new Set(citados)].sort()).toEqual(prints.sort());
    for (const a of ARTIGOS) for (const m of a.corpo.matchAll(/!\[([^\]]*)\]/g)) expect(m[1], a.slug).not.toBe('');
  });

  it('o "?" abre o artigo mais específico da tela', () => {
    const slug = (c: string) => artigoDaTela(c, ARTIGOS)?.slug ?? null;
    expect(slug('/g/crisma/pessoas/nova')).toBe('cadastrar-ou-editar-ficha');
    expect(slug('/g/crisma/pessoas/3f2a-11')).toBe('encontrar-uma-pessoa');
    expect(slug('/g/crisma/pessoas')).toBe('encontrar-uma-pessoa');
    expect(slug('/g/crisma/chamada/faltas')).toBe('acompanhar-faltas');
    expect(slug('/g/crisma/chamada/abc')).toBe('fazer-a-chamada');
    expect(slug('/nucleo/servos')).toBeNull();
  });

  it('a busca aceita sem acento, com erro de digitação e palavras do texto', () => {
    const achados = (b: string) => ARTIGOS.filter((a) => buscarArtigo(a, b)).map((a) => a.slug);
    expect(achados('irmaos')).toContain('repetidas-e-irmaos');
    expect(achados('planilia')).toContain('importar-planilha');
    expect(achados('intercâmbio')).toContain('marcar-que-saiu');
    expect(achados('xyzw')).toEqual([]);
  });

  it('mostra só o que serve para o perfil', () => {
    const chamada = ARTIGOS.find((a) => a.slug === 'fazer-a-chamada')!;
    expect(serveParaPerfil(chamada, { tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'secretaria' })).toBe(true);
    expect(serveParaPerfil(chamada, { tipo: 'coord_ministerio', grupo: 'perse', ministerio: 'secretaria' })).toBe(false);
    expect(serveParaPerfil(chamada, { tipo: 'coord_geral', grupo: 'crisma' })).toBe(false);
    const importar = ARTIGOS.find((a) => a.slug === 'importar-planilha')!;
    expect(serveParaPerfil(importar, { tipo: 'coord_geral_fanuel' })).toBe(true);
    expect(serveParaPerfil(importar, null)).toBe(true);
  });

  it('lê frontmatter e monta seções de um README qualquer', () => {
    const a = lerArtigo('x', '---\ntitulo: Como testar\nperfis: [nucleo]\ntelas: [/dados]\nvideo: "não tem"\n---\n\n# Como testar\n\n**Para que serve:** ver se **funciona**.\n');
    expect(a).toMatchObject({ titulo: 'Como testar', perfis: ['nucleo'], telas: ['/dados'], grupos: [], resumo: 'Ver se funciona.' });
    expect(a.corpo.startsWith('**Para que serve')).toBe(true);
    const s = montarSecoes('## Artigos\n### A\n- [x](x.md)\n', [a, { ...a, slug: 'y' }]);
    expect(s.map((x) => [x.titulo, x.artigos.map((y) => y.slug)])).toEqual([['A', ['x']], ['Outros', ['y']]]);
  });
});

describe('Markdown dos artigos', () => {
  it('lista numerada com subitens e linha em branco, tabela e parágrafo', () => {
    const b = lerMarkdown('1. Um\n2. Dois:\n   - a\n   - b\n\n3. Três\n\n| A | B |\n|---|---|\n| 1 | 2 |\n\nFim **x**.\n');
    expect(b.map((x) => x.tipo)).toEqual(['lista', 'tabela', 'paragrafo']);
    const l = b[0] as Extract<typeof b[number], { tipo: 'lista' }>;
    expect(l.itens.map((i) => i.texto)).toEqual(['Um', 'Dois:', 'Três']);
    expect(l.itens[1].sublista?.itens.map((i) => i.texto)).toEqual(['a', 'b']);
    expect(b[1]).toMatchObject({ cabecalho: ['A', 'B'], linhas: [['1', '2']] });
    expect(lerMarkdown('Texto\n![Tela X](img/x.jpg)\nMais')).toEqual([
      { tipo: 'paragrafo', texto: 'Texto' }, { tipo: 'imagem', descricao: 'Tela X', caminho: 'img/x.jpg' }, { tipo: 'paragrafo', texto: 'Mais' },
    ]);
  });

  it('links: artigo vira página da Ajuda; arquivo interno do projeto vira só texto', () => {
    expect(destinoDoLink('importar-planilha.md')).toEqual({ tipo: 'artigo', slug: 'importar-planilha' });
    expect(destinoDoLink('../operacao/chave-do-google.md')).toEqual({ tipo: 'nenhum' });
    expect(destinoDoLink('https://console.cloud.google.com')).toMatchObject({ tipo: 'site' });
  });
});
