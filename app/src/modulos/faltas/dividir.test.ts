import { describe, expect, it } from 'vitest';
import { RepositorioPGliteLocal } from '../../core/dados/pglite-local';
import { gerarDatasetFicticio } from '../../core/dados/seed-ficticio';
import { dividir, servosDaLista } from './dividir';

const p = (id: string, servoId: string | null = null) => ({ id, nomeBusca: id, servoId });
describe('dividir', () => {
  it('por igual, mantendo quem já tem servo e contando a carga total', () => {
    const l = [p('a'), p('b'), p('c'), p('d', 'x')];
    const fora = [p('z1', 'y'), p('z2', 'y')];
    const r = dividir(l, [...l, ...fora], ['x', 'y']);
    expect(r).toHaveLength(3);
    expect(r.some((i) => i.pessoaId === 'd')).toBe(false);
    const total = (s: string) => [...l, ...fora].filter((q) => q.servoId === s).length + r.filter((i) => i.servoId === s).length;
    expect([total('x'), total('y')]).toEqual([3, 3]);
    expect(dividir(l, l, [])).toEqual([]);
    expect(servosDaLista(l)).toEqual(['x']);
  });
  it('refazer troca só quem muda', () => {
    const l = [p('a', 'x'), p('b', 'x'), p('c', 'x'), p('d', 'x')];
    const r = dividir(l, l, ['x', 'y'], true);
    expect(r).toEqual([{ pessoaId: 'b', servoId: 'y' }, { pessoaId: 'd', servoId: 'y' }]);
  });
});

describe('carteira no repositório', () => {
  it('distribui, troca, tira, e esquece quem saiu da secretaria', async () => {
    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
    const servos = await repo.secretaria('crisma', 2026);
    expect(servos.length).toBeGreaterThan(1);
    let t = (await repo.faltas('crisma', 2026)).pessoas;
    expect(t).toHaveLength(544);
    expect(t.every((q) => q.servoId === null)).toBe(true);
    const itens = dividir(t, t, servos.map((s) => s.id));
    await repo.atribuir('crisma', 2026, itens);
    t = (await repo.faltas('crisma', 2026)).pessoas;
    const cargas = servos.map((s) => t.filter((q) => q.servoId === s.id).length);
    expect(Math.max(...cargas) - Math.min(...cargas)).toBeLessThanOrEqual(1);
    expect(cargas.reduce((a, b) => a + b)).toBe(544);

    const [a, b] = t;
    await repo.atribuir('crisma', 2026, [{ pessoaId: a.id, servoId: null }, { pessoaId: b.id, servoId: servos[0].id }]);
    const de = async (id: string) => (await repo.faltas('crisma', 2026)).pessoas.find((q) => q.id === id)!.servoId;
    expect([await de(a.id), await de(b.id)]).toEqual([null, servos[0].id]);
    await repo.atribuir('crisma', 2026, [{ pessoaId: a.id, servoId: servos[1].id }]);
    expect(await de(a.id)).toBe(servos[1].id);

    // servo apagado: as pessoas dele voltam a ficar sem ninguém
    await repo.apagarPessoa(servos[1].id);
    expect(await de(a.id)).toBeNull();
    await repo.restaurarPessoa(servos[1].id);
    expect(await de(a.id)).toBe(servos[1].id);
    expect((await repo.exportarTudo()).tabelas.carteira_acompanhamento).toHaveLength(544);
  }, 120_000);
});
