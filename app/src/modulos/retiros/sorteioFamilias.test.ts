import { describe, expect, it } from 'vitest';
import type { PessoaDaFamilia } from '../../core/dados/tipos';
import { daMesmaCelula, dividirPais, familiasPorCelula, intervalosDe, intervalosSugeridos, lugaresParaQuemFalta, montarFamilias, nomeAutomatico, nomeDasCelulas, porFamilia, problemaDoIntervalo, resumoDaFamilia, sortearFamilias, type RegrasDoSorteio } from './sorteioFamilias';

/** Sorteio que se repete igual, para o teste não variar. */
const dado = (semente = 7) => () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; };
const pessoa = (i: number, extra: Partial<PessoaDaFamilia> = {}): PessoaDaFamilia => ({
  id: `p${i}`, nome: `Pessoa ${i}`, idade: 14 + (i % 4), nasc: `${2012 - (i % 4)}-0${1 + (i % 9)}-10`, genero: i % 5 < 3 ? 'feminino' : 'masculino',
  escola: `Escola ${i % 11}`, celula: 1 + (i % 20), familiaId: null, ...extra,
});
const turma = Array.from({ length: 226 }, (_, i) => pessoa(i));
const por = new Map(turma.map((p) => [p.id, p]));
const regras: RegrasDoSorteio = { idades: 'parecidas', genero: true, celula: true, escola: true };
const abertura = (f: string[]) => { const n = f.map((id) => Number(por.get(id)!.nasc!.slice(0, 4))); return Math.max(...n) - Math.min(...n); };
const media = (l: number[]) => l.reduce((a, b) => a + b, 0) / l.length;

describe('famílias do retiro', () => {
  it('todos entram uma vez só, em famílias do mesmo tamanho', () => {
    const f = sortearFamilias(turma, 16, regras, dado());
    expect(new Set(f.flat()).size).toBe(226);
    expect(f.flat()).toHaveLength(226);
    expect(new Set(f.map((x) => x.length))).toEqual(new Set([14, 15]));
    expect([porFamilia(224, 16), porFamilia(226, 16)]).toEqual(['14 em cada família', '14 ou 15 em cada família']);
  });

  it('quanto mais rígida a regra de idade, mais parecidas as idades', () => {
    const [bem, parecidas, misturadas] = (['bem_parecidas', 'parecidas', 'misturadas'] as const).map((idades) => media(sortearFamilias(turma, 16, { ...regras, idades }, dado()).map(abertura)));
    expect(bem).toBeLessThan(parecidas);
    expect(parecidas).toBeLessThan(misturadas);
  });

  it('equilibra meninos e meninas, e célula e escola quase nunca passam de uma dupla', () => {
    const f = sortearFamilias(turma, 16, { ...regras, idades: 'misturadas' }, dado()).map((x) => x.map((id) => por.get(id)!));
    const meninas = f.map((x) => x.filter((p) => p.genero === 'feminino').length / x.length);
    expect(Math.max(...meninas) - Math.min(...meninas)).toBeLessThan(0.12);
    const maisJuntos = (v: (p: PessoaDaFamilia) => unknown) => Math.max(...f.map((x) => Math.max(...x.map((p) => x.filter((q) => v(q) === v(p)).length))));
    expect(maisJuntos((p) => p.celula)).toBeLessThanOrEqual(2);
    expect(maisJuntos((p) => p.escola)).toBeLessThanOrEqual(3);
  });

  it('pelas células: cada uma é uma família, e as menores se juntam quando há menos famílias', () => {
    const p = [pessoa(1, { celula: 1 }), pessoa(2, { celula: 1 }), pessoa(3, { celula: 1 }), pessoa(4, { celula: 2 }), pessoa(5, { celula: 3 }), pessoa(6, { celula: null })];
    expect(familiasPorCelula(p, 3).map((f) => f.celulas)).toEqual([[1], [2], [3]]);
    expect(familiasPorCelula(p, 2).map((f) => f.celulas)).toEqual([[1], [2, 3]]);
    // Juntar várias não deixa uma família com o dobro das outras.
    const muitas = Array.from({ length: 525 }, (_, i) => pessoa(i, { celula: 1 + (i % 35) }));
    const tamanhos = familiasPorCelula(muitas, 14).map((f) => f.pessoas.length);
    expect(tamanhos).toHaveLength(14);
    expect(Math.max(...tamanhos) - Math.min(...tamanhos)).toBeLessThanOrEqual(15);
    const pais = [pessoa(10, { celula: 2, genero: 'masculino' }), pessoa(11, { celula: null })];
    const f = montarFamilias(p, { modo: 'celulas', quantas: 2, nomes: ['Maria'], regras, pais, longeDaCelula: true }, dado());
    expect(f.map((x) => x.nome)).toEqual(['Maria', 'Células 2 e 3']);
    expect(['Família 3', 'Célula 4', 'Células 2 e 3', nomeDasCelulas([1, 8, 29])].every(nomeAutomatico)).toBe(true);
    expect(['Maria', 'Família Sabedoria'].some(nomeAutomatico)).toBe(false);
    expect(f[1].pessoas).toContain('p10');
    // Quem não tem célula entra na menor família.
    expect(f[1].pessoas).toContain('p6');
  });

  const livre = { pelasCelulas: false, longeDaCelula: false };
  const vazias = (n: number) => Array.from({ length: n }, () => ({ filhos: [], pais: [] }));

  it('pais: todos entram uma vez, em quantidades próximas, com um homem em cada família', () => {
    const pais = Array.from({ length: 14 }, (_, i) => pessoa(i, { celula: null, genero: i < 9 ? 'feminino' : 'masculino' }));
    const r = dividirPais(pais, vazias(5), livre, dado());
    expect(new Set(r.flat()).size).toBe(14);
    expect(r.map((f) => f.length).sort()).toEqual([2, 3, 3, 3, 3]);
    expect(r.every((f) => f.some((id) => Number(id.slice(1)) >= 9))).toBe(true);
    // Faltando homens, os que há ficam em famílias diferentes.
    const poucos = dividirPais(pais.slice(0, 11), vazias(5), livre, dado());
    expect(poucos.filter((f) => f.some((id) => Number(id.slice(1)) >= 9))).toHaveLength(2);
  });

  it('pais longe da própria célula: nem com outro pai dela, nem com participantes dela', () => {
    const familias = sortearFamilias(turma, 16, regras, dado()).map((f) => ({ filhos: f.map((id) => por.get(id)!), pais: [] }));
    const pais = Array.from({ length: 40 }, (_, i) => pessoa(1000 + i, { celula: 1 + (i % 20), genero: i % 5 < 3 ? 'feminino' : 'masculino' }));
    const conflitos = (longeDaCelula: boolean) => dividirPais(pais, familias, { pelasCelulas: false, longeDaCelula }, dado())
      .reduce((s, ids, i) => { const dela = pais.filter((p) => ids.includes(p.id)); return s + dela.reduce((x, p) => x + daMesmaCelula(p, [...dela, ...familias[i].filhos]), 0); }, 0);
    expect(conflitos(false)).toBeGreaterThan(10);
    expect(conflitos(true)).toBe(0);
  });

  it('no Kerigma, quem conduz fica com a sua célula, e os outros completam onde falta homem', () => {
    const familias = [1, 2].map((celula) => ({ filhos: [pessoa(celula, { celula })], pais: [] }));
    const pais = [pessoa(10, { celula: 1, genero: 'feminino' }), pessoa(11, { celula: 1, genero: 'feminino' }), pessoa(12, { celula: 2, genero: 'masculino' }), pessoa(13, { celula: null, genero: 'masculino' })];
    const r = dividirPais(pais, familias, { pelasCelulas: true, longeDaCelula: false }, dado());
    expect(r.map((f) => [...f].sort())).toEqual([['p10', 'p11', 'p13'], ['p12']]);
  });

  it('quem já é pai de uma família não muda de lugar', () => {
    const [a, b, c] = [pessoa(1, { celula: null }), pessoa(2, { celula: null }), pessoa(3, { celula: null, genero: 'masculino' })];
    expect(dividirPais([a, b, c], [{ filhos: [], pais: [a, b] }, { filhos: [], pais: [] }], livre, dado())).toEqual([['p1', 'p2'], ['p3']]);
  });

  it('quem se inscreve depois vai para a menor família, ou para a da sua célula', () => {
    const p = [pessoa(1, { familiaId: 'a', celula: 5 }), pessoa(2, { familiaId: 'a' }), pessoa(3, { familiaId: 'b' }), pessoa(4, { celula: 5 })];
    const ab = ['a', 'b'].map((id) => ({ id, idadeDe: null, idadeAte: null }));
    expect(lugaresParaQuemFalta(p, ab)).toEqual([{ pessoaId: 'p4', familiaId: 'b' }]);
    expect(lugaresParaQuemFalta(p, ab, true)).toEqual([{ pessoaId: 'p4', familiaId: 'a' }]);
    expect(resumoDaFamilia([pessoa(0), pessoa(1), pessoa(3)])).toBe('2 meninas · 1 menino · 14 a 17 anos');
  });

  it('por intervalo de idade: cada um no seu, várias famílias no mesmo intervalo, e quem não cabe fica sem família', () => {
    const intervalos = [{ de: 16, ate: 16, familias: 2 }, { de: 14, ate: 15, familias: 5 }];
    const f = montarFamilias(turma, { modo: 'intervalos', quantas: 0, intervalos, nomes: [], regras, pais: [], longeDaCelula: false }, dado());
    expect(f.map((x) => [x.idadeDe, x.idadeAte])).toEqual([[14, 15], [14, 15], [14, 15], [14, 15], [14, 15], [16, 16], [16, 16]]);
    expect(f.every((x) => x.pessoas.every((id) => por.get(id)!.idade! >= x.idadeDe! && por.get(id)!.idade! <= x.idadeAte!))).toBe(true);
    expect(f.flatMap((x) => x.pessoas)).toHaveLength(turma.filter((p) => p.idade! <= 16).length);
    expect(intervalosDe(f)).toEqual([{ de: 14, ate: 15, familias: 5 }, { de: 16, ate: 16, familias: 2 }]);
    // Quem chega depois só entra no próprio intervalo.
    expect(lugaresParaQuemFalta([pessoa(2), pessoa(3)], f).map((l) => l.familiaId)).toEqual([f[5].id]);
  });

  it('sugere intervalos de dois anos e avisa o que falta acertar', () => {
    const s = intervalosSugeridos(turma, 14);
    expect(s).toEqual([{ de: 14, ate: 15, familias: 8 }, { de: 16, ate: 17, familias: 8 }]);
    expect(problemaDoIntervalo(s[0], s, turma)).toBeNull();
    const problema = (i: { de: number; ate: number; familias: number }) => problemaDoIntervalo(i, [...s.slice(1), i], turma);
    expect(problema({ de: 15, ate: 14, familias: 1 })).toMatch(/menor/);
    expect(problema({ de: 14, ate: 16, familias: 1 })).toMatch(/outro intervalo/);
    expect(problema({ de: 10, ate: 12, familias: 1 })).toMatch(/Ninguém/);
    expect(problema({ de: 14, ate: 15, familias: NaN })).toMatch(/Preencha/);
  });
});
