import { describe, expect, it } from 'vitest';
import { anosDeDestino } from '../anos';
import { RepositorioPGliteLocal } from './pglite-local';

describe('aparelho sem dados', () => {
  it('importa no primeiro uso, depois de apagar tudo e depois de carregar os fictícios', async () => {
    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    const importar = (nome: string) => repo.importar({ grupo: 'crisma', ano: 2027, arquivo: 'x', assinatura: 'x', mapeamento: {}, linhas: [{ linha: 2, dados: { nome }, decisao: { tipo: 'nova' } }] });
    expect((await importar('Pessoa Inventada')).criadas).toBe(1);
    await repo.carregarFicticios();
    await repo.apagarTudo();
    expect(await repo.anos()).toEqual([]);
    expect((await importar('Outra Inventada')).criadas).toBe(1);
    expect(await repo.anos()).toEqual([2027]);
    expect((await repo.resumoGrupo('crisma', 2027)).participantesAtivos).toBe(1);
  }, 120_000);

  it('oferece o ano que vem mesmo sem dados', () => {
    expect(anosDeDestino([], 2026)).toEqual([2027, 2026]);
    expect(anosDeDestino([2026, 2025], 2025)).toEqual([2027, 2026, 2025]);
  });
});
