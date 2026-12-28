import { describe, expect, it } from 'vitest';
import type { CrismandoSalinha, Salinha } from '../../core/dados/tipos';
import { foraDaRegra, lugaresDe, vinculosDe, type Vinculos } from './regrasGrupinhos';
import { dividirEmSalinhas, emComum, resumoDaSalinha, sugestoesDeTroca, tamanhos, trocasCasadas } from './regras';

const nada: Vinculos = { familias: [], grupinhos: [] };
const tudo = { genero: true, idade: true, escola: true, irmaos: true };
const turma: CrismandoSalinha[] = Array.from({ length: 30 }, (_, i) => ({
  id: `p${i}`, nome: `Pessoa ${i}`, nomeBusca: `pessoa ${String(i).padStart(2, '0')}`, idade: 15 + (i % 3),
  genero: i % 2 ? 'masculino' : 'feminino', escola: i % 5 < 2 ? 'Colégio Modelo' : `Escola ${i % 5}`, salinhaId: null, observacao: null, naSalinha: null, ajustada: false,
}));
const salas = (...ids: string[]): Salinha[] => ids.map((id) => ({ id, nome: id, vagas: null, maisVelhos: false }));
const aplicar = (lista: CrismandoSalinha[], m: ReturnType<typeof dividirEmSalinhas>) =>
  lista.map((p) => ({ ...p, salinhaId: m.find((x) => x.pessoaId === p.id)?.salinhaId ?? p.salinhaId }));
const naSalinha = (l: CrismandoSalinha[], s: string) => l.filter((p) => p.salinhaId === s);

describe('dividir em salinhas', () => {
  it('reparte por igual, com meninos, meninas, idades e escolas espalhados', () => {
    const depois = aplicar(turma, dividirEmSalinhas(turma, salas('a', 'b', 'c'), nada, tudo));
    for (const s of ['a', 'b', 'c']) {
      const r = resumoDaSalinha(naSalinha(depois, s), []);
      expect(r.total).toBe(10);
      expect(Math.abs(r.meninas - r.meninos)).toBeLessThanOrEqual(2);
      expect(r.idades).toBe('15 a 17 anos');
      expect(naSalinha(depois, s).filter((p) => p.escola === 'Colégio Modelo').length).toBe(4);
    }
  });

  it('separa irmãos, e avisa quando ficam juntos', () => {
    const familias = [['p0', 'p1', 'p2']];
    const depois = aplicar(turma, dividirEmSalinhas(turma, salas('a', 'b', 'c'), vinculosDe(familias, []), tudo));
    expect(new Set(depois.slice(0, 3).map((p) => p.salinhaId)).size).toBe(3);
    expect(resumoDaSalinha(turma.slice(0, 3), familias).irmaosJuntos).toBe(3);
  });

  it('não mexe em quem já tem salinha, só completa as menores', () => {
    const antes = turma.map((p, i) => ({ ...p, salinhaId: i < 20 ? 'a' : null }));
    const m = dividirEmSalinhas(antes, salas('a', 'b'), nada, tudo);
    expect(m).toHaveLength(10);
    expect(m.every((x) => x.salinhaId === 'b')).toBe(true);
    const refeito = aplicar(antes, dividirEmSalinhas(antes, salas('a', 'b'), nada, tudo, true));
    expect(naSalinha(refeito, 'a')).toHaveLength(15);
  });

  it('respeita o tamanho de cada salinha', () => {
    const s = salas('a', 'b', 'c').map((x, i) => ({ ...x, vagas: [6, null, null][i] }));
    const depois = aplicar(turma, dividirEmSalinhas(turma, s, nada, tudo));
    expect(['a', 'b', 'c'].map((id) => naSalinha(depois, id).length)).toEqual([6, 12, 12]);
    const apertadas = salas('a', 'b').map((x, i) => ({ ...x, vagas: [5, 15][i] }));
    expect([...tamanhos(apertadas, 30).values()].reduce((a, b) => a + b)).toBe(30);
  });

  it('a salinha dos mais velhos recebe quem tem mais idade, e as outras equilibram as idades', () => {
    const s = salas('a', 'b', 'c').map((x) => ({ ...x, maisVelhos: x.id === 'a' }));
    const depois = aplicar(turma, dividirEmSalinhas(turma, s, nada, tudo));
    expect(naSalinha(depois, 'a').every((p) => p.idade === 17)).toBe(true);
    for (const id of ['b', 'c']) {
      const idades = naSalinha(depois, id).map((p) => p.idade);
      expect(idades.filter((i) => i === 15)).toHaveLength(5);
      expect(idades.filter((i) => i === 16)).toHaveLength(5);
    }
  });

  it('sorteia: a mesma turma pode dar divisões diferentes', () => {
    const com = (v: number) => JSON.stringify(dividirEmSalinhas(turma, salas('a', 'b'), nada, tudo, false, () => v));
    expect(com(0.1)).not.toBe(com(0.9));
  });

  it('sem salinha criada, não faz nada', () => {
    expect(dividirEmSalinhas(turma, [], nada, tudo)).toEqual([]);
  });
});

describe('trocas casadas', () => {
  const pessoa = (id: string, salinhaId: string, outros: Partial<CrismandoSalinha> = {}): CrismandoSalinha => ({ ...turma[0], id, salinhaId, idade: 16, escola: 'Colégio Modelo', ...outros });
  const ana = pessoa('ana', 'a');

  it('sugere primeiro quem é mais parecido', () => {
    const lista = [ana, pessoa('menino', 'b', { genero: 'masculino' }), pessoa('mais-nova', 'b', { idade: 14 }), pessoa('igual', 'b'), pessoa('outra-escola', 'b', { escola: 'Outra' }), pessoa('longe', 'c')];
    expect(sugestoesDeTroca(ana, 'b', lista, nada).map((p) => p.id)).toEqual(['igual', 'outra-escola', 'menino', 'mais-nova']);
    expect(emComum(ana, lista[3])).toEqual(['também é menina', 'mesma idade', 'mesma escola']);
    expect(emComum({ ...ana, genero: null, idade: null, escola: null }, { ...ana, genero: null, idade: null, escola: null })).toEqual([]);
  });

  it('não sugere quem encontraria um irmão nem quem tem observação', () => {
    const lista = [ana, pessoa('irma-1', 'a'), pessoa('irma-2', 'b'), pessoa('com-obs', 'b', { naSalinha: 'Alergia' }), pessoa('livre', 'b', { idade: 18 })];
    expect(sugestoesDeTroca(ana, 'b', lista, vinculosDe([['irma-1', 'irma-2']], [])).map((p) => p.id)).toEqual(['livre']);
    // Se a irmã também está saindo, a outra pode vir.
    expect(sugestoesDeTroca(ana, 'b', lista, vinculosDe([['irma-1', 'irma-2']], []), ['ana', 'irma-1']).map((p) => p.id)).toEqual(['irma-2', 'livre']);
  });

  it('para vários, dá um par diferente a cada um e não junta irmãos', () => {
    const bia = pessoa('bia', 'a');
    const lista = [ana, bia, pessoa('x', 'b'), pessoa('y', 'b'), pessoa('z', 'b', { idade: 18 })];
    expect(trocasCasadas([ana, bia], 'b', lista, vinculosDe([['x', 'y']], [])).map((t) => t.vem.id)).toEqual(['x', 'z']);
    expect(trocasCasadas([ana, bia], 'b', lista.slice(0, 3), nada)).toHaveLength(1);
  });
});

describe('grupinhos', () => {
  const g = (regra: 'juntos' | 'separar' | 'duplas', ...n: number[]) => ({ id: `${regra}-${n.join()}`, regra, pessoas: n.map((i) => `p${i}`) });
  const dividir = (grupinhos: ReturnType<typeof g>[], s = salas('a', 'b', 'c'), familias: string[][] = [], antes = turma, refazer = false) =>
    aplicar(antes, dividirEmSalinhas(antes, s, vinculosDe(familias, grupinhos), tudo, refazer));
  const grupo = (depois: CrismandoSalinha[], ...n: number[]) => n.map((i) => depois[i].salinhaId);

  it('cumpre as três regras sem mudar o tamanho das salinhas', () => {
    const grupinhos = [g('juntos', 0, 1, 2), g('separar', 3, 4, 5), g('duplas', 6, 7, 8, 9, 10, 11), g('duplas', 12, 13, 14, 15, 16)];
    for (let vez = 0; vez < 20; vez++) {
      const depois = dividir(grupinhos);
      expect(grupinhos.filter((x) => foraDaRegra(x, lugaresDe(depois)))).toEqual([]);
      for (const id of ['a', 'b', 'c']) expect(naSalinha(depois, id)).toHaveLength(10);
    }
  });

  it('irmãos em “Ficar juntos” não são separados nem avisados', () => {
    const familias = [['p0', 'p1', 'p2']];
    const v = vinculosDe(familias, [g('juntos', 0, 1)]);
    const depois = dividir([g('juntos', 0, 1)], undefined, familias);
    expect(depois[0].salinhaId).toBe(depois[1].salinhaId);
    expect(depois[2].salinhaId).not.toBe(depois[0].salinhaId);
    expect(resumoDaSalinha(turma.slice(0, 2), v.familias).irmaosJuntos).toBe(0);
  });

  it('ninguém mais novo entra na salinha dos mais velhos por causa de um grupinho', () => {
    // p2 tem 17 anos, p0 tem 15; p5 e p8 têm 17.
    const s = salas('a', 'b', 'c').map((x) => ({ ...x, maisVelhos: x.id === 'a' }));
    const depois = dividir([g('juntos', 0, 2), g('juntos', 5, 8)], s);
    expect(naSalinha(depois, 'a').every((p) => p.idade === 17 || p.idade === 16)).toBe(true);
    expect(depois[0].salinhaId).toBe(depois[2].salinhaId);
    expect(depois[2].salinhaId).not.toBe('a');
    expect(depois[5].salinhaId).toBe(depois[8].salinhaId);
  });

  it('quem falta vai para junto do grupinho, sem mexer em quem já tem salinha', () => {
    const antes = turma.map((p, i) => ({ ...p, salinhaId: i < 27 ? ['a', 'b', 'c'][i % 3] : null }));
    const depois = dividir([g('juntos', 1, 27), g('separar', 0, 2, 28), g('duplas', 3, 4, 5, 6, 7, 8)], undefined, [], antes);
    expect(depois[27].salinhaId).toBe('b');
    expect(depois[28].salinhaId).toBe('b');
    expect(depois.slice(0, 27)).toEqual(antes.slice(0, 27));
  });

  it('se não cabe inteiro, divide em pedaços e fica fora da regra', () => {
    const s = salas('a', 'b', 'c').map((x) => ({ ...x, vagas: 10 }));
    const grande = g('juntos', ...Array.from({ length: 13 }, (_, i) => i));
    const depois = dividir([grande], s);
    expect(['a', 'b', 'c'].map((id) => naSalinha(depois, id).length)).toEqual([10, 10, 10]);
    expect(foraDaRegra(grande, lugaresDe(depois))).toBe(true);
    expect(new Set(depois.slice(0, 13).map((p) => p.salinhaId)).size).toBe(2);
    expect(grupo(depois, 0, 1, 2).every(Boolean)).toBe(true);
  });

  it('sabe dizer quando duplas estão fora da regra', () => {
    const seis = g('duplas', 0, 1, 2, 3, 4, 5);
    const em = (...s: string[]) => new Map(s.map((x, i) => [`p${i}`, x]));
    expect(foraDaRegra(seis, em('a', 'a', 'b', 'b', 'c', 'c'))).toBe(false);
    expect(foraDaRegra(seis, em('a', 'a', 'a', 'b', 'b', 'b'))).toBe(true);
    expect(foraDaRegra(seis, em('a', 'a', 'b', 'b', 'c'))).toBe(false); // falta um: ainda dá para cumprir
    expect(foraDaRegra(g('duplas', 0, 1, 2, 3, 4), em('a', 'a', 'a', 'b', 'b'))).toBe(false);
  });

  it('a troca não sugere quem quebraria um grupinho', () => {
    const lista = turma.slice(0, 6).map((p, i) => ({ ...p, idade: 16, genero: 'feminino' as const, escola: null, salinhaId: i < 3 ? 'a' : 'b' }));
    const ids = (...grupinhos: ReturnType<typeof g>[]) => sugestoesDeTroca(lista[0], 'b', lista, vinculosDe([], grupinhos)).map((p) => p.id);
    expect(ids(g('juntos', 3, 4))).toEqual(['p5']);
    expect(ids(g('separar', 1, 5))).toEqual(['p3', 'p4']);
  });
});
