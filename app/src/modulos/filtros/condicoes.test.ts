import { describe, expect, it } from 'vitest';
import { atualizarCondicao, descreverCondicao, filtrosProntos, opcoesQuantos } from './condicoes';

describe('condições dos filtros', () => {
  it('as caixinhas de quantos retiros', () => {
    expect(opcoesQuantos(2)).toEqual([[2, 'Nos dois'], [1, 'Só em um'], [0, 'Em nenhum']]);
    expect(opcoesQuantos(1)).toEqual([[1, 'Em um'], [0, 'Em nenhum']]);
  });

  it('frases de quantos retiros, pelo nome do grupo (os nomes dos retiros mudam todo ano)', () => {
    const d = (quantos: number[], tipo: 'participou_retiros' | 'serviu_retiros' = 'participou_retiros') => descreverCondicao({ tipo, grupo: 'goff', quantos, ano: 2026 }, []);
    expect(d([2])).toBe('Foi aos dois retiros do Goff em 2026');
    expect(d([1])).toBe('Foi a um retiro só do Goff em 2026');
    expect(d([2, 1])).toBe('Foi a pelo menos um retiro do Goff em 2026');
    expect(d([0])).toBe('Não foi a nenhum retiro do Goff em 2026');
    expect(d([2], 'serviu_retiros')).toBe('Serviu nos dois retiros do Goff em 2026');
    expect(descreverCondicao({ tipo: 'serviu_retiros', grupo: 'perse', quantos: [0], ano: 2026 }, [])).toBe('Não serviu em nenhum retiro da Persê em 2026');
    expect(descreverCondicao({ tipo: 'crismou', ano: null }, [])).toBe('Crismou (em qualquer ano)');
  });

  it('condições antigas viram "quantos retiros"', () => {
    expect(atualizarCondicao({ tipo: 'participou', grupo: 'goff', serie: 'qualquer', ano: 2026 })).toEqual({ tipo: 'participou_retiros', grupo: 'goff', quantos: [1, 2], ano: 2026 });
    expect(atualizarCondicao({ tipo: 'nao_serviu', grupo: 'perse', serie: 'qualquer', ano: 2026 })).toEqual({ tipo: 'serviu_retiros', grupo: 'perse', quantos: [0], ano: 2026 });
  });

  it('os prontos olham o ano anterior ao escolhido', () => {
    const f = filtrosProntos(2027);
    expect(f.find((x) => x.id === 'celula-crisma')?.condicoes).toEqual([{ tipo: 'serviu_retiros', grupo: 'perse', quantos: [1, 2], ano: 2026 }]);
    expect(f.some((x) => x.nome.startsWith('Crismaram em'))).toBe(false);
  });
});
