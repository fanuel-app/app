import { beforeAll, describe, expect, it } from 'vitest';
import { RepositorioPGliteLocal } from './pglite-local';
import { gerarDatasetFicticio } from './seed-ficticio';
import { SEM_MARCA } from './tipos';

describe('credenciamento de um retiro', () => {
  const repo = new RepositorioPGliteLocal();
  let id: string;
  beforeAll(async () => {
    await repo.iniciar();
    await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
    id = (await repo.retiros()).find((r) => r.chave === 'crisma:kerigma:2026')!.id;
  }, 60_000);
  const pessoa = async (pid: string) => (await repo.credenciamento(id)).pessoas.find((p) => p.id === pid)!;

  it('começa com todos os inscritos sem marca, com a casa e a família', async () => {
    const retiro = (await repo.retiro(id))!;
    const alvo = retiro.inscritos[0].id;
    await repo.guardarFamilias(id, [{ id: crypto.randomUUID(), nome: 'Sabedoria', idadeDe: null, idadeAte: null, pessoas: [alvo] }]);
    const c = await repo.credenciamento(id);
    expect(c.config).toBeNull();
    expect(c.pessoas.filter((p) => !p.cancelou)).toHaveLength(retiro.inscritos.length);
    expect(c.pessoas.every((p) => !p.chegou && !p.vaiDireto && p.recado === null)).toBe(true);
    expect(c.pessoas.some((p) => p.casa)).toBe(true);
    expect((await pessoa(alvo)).familia).toEqual({ numero: 1, nome: 'Sabedoria' });
  });

  it('marca e desfaz; o dia de chegada só vale para quem vai direto', async () => {
    const alvo = (await repo.credenciamento(id)).pessoas[1].id;
    expect(await repo.marcarNoCredenciamento(id, alvo, { ...SEM_MARCA, vaiDireto: true, chegaDia: 1, recado: ' Sai domingo às 12h ' })).toEqual(SEM_MARCA);
    expect(await pessoa(alvo)).toMatchObject({ vaiDireto: true, chegaDia: 1, recado: 'Sai domingo às 12h' });
    const antes = await repo.marcarNoCredenciamento(id, alvo, { ...SEM_MARCA, chegou: true, chegaDia: 1 });
    expect(await pessoa(alvo)).toMatchObject({ chegou: true, vaiDireto: false, chegaDia: null });
    await repo.marcarNoCredenciamento(id, alvo, antes);
    expect(await pessoa(alvo)).toMatchObject({ chegou: false, vaiDireto: true, chegaDia: 1 });
  });

  it('quem cancela sai dos inscritos, continua na lista de cancelados e volta com o que tinha', async () => {
    const alvo = (await repo.credenciamento(id)).pessoas[2].id;
    await repo.marcarNoCredenciamento(id, alvo, { ...SEM_MARCA, faltaAutorizacao: true });
    const antes = await repo.mudarInscricaoNoRetiro(id, alvo, 'cancelado');
    expect((await pessoa(alvo)).cancelou).toBe(true);
    expect((await repo.retiro(id))!.inscritos.some((p) => p.id === alvo)).toBe(false);
    await repo.mudarInscricaoNoRetiro(id, alvo, antes);
    expect(await pessoa(alvo)).toMatchObject({ cancelou: false, faltaAutorizacao: true });
  });

  it('guarda as mesas e volta ao padrão', async () => {
    const mesas = { por: 'letra' as const, inicios: ['A', 'D', 'M'], avisaRemedio: true };
    expect(await repo.configurarCredenciamento(id, mesas)).toBeNull();
    expect((await repo.credenciamento(id)).config).toEqual(mesas);
    expect(await repo.configurarCredenciamento(id, null)).toEqual(mesas);
    expect((await repo.credenciamento(id)).config).toBeNull();
  });
});
