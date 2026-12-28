import { beforeAll, describe, expect, it } from 'vitest';
import { RepositorioPGliteLocal } from './pglite-local';
import { gerarDatasetFicticio } from './seed-ficticio';

describe('inscritos num retiro', () => {
  const repo = new RepositorioPGliteLocal();
  let kerigma: string;
  beforeAll(async () => {
    await repo.iniciar();
    await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
    kerigma = (await repo.retiros()).find((r) => r.chave === 'crisma:kerigma:2026')!.id;
  }, 60_000);
  const contar = async () => (await repo.retiros()).find((r) => r.id === kerigma)!.participantes;

  it('separa quem se inscreveu de quem é da turma e falta, e a lista bate com a contagem', async () => {
    const r = (await repo.retiro(kerigma))!;
    expect([r.nome, r.data, r.dataFim]).toEqual(['Kerigma', '2026-05-01', '2026-05-03']);
    expect(r.inscritos.length).toBe(await contar());
    const inscritos = new Set(r.inscritos.map((p) => p.id));
    expect(r.semInscricao!.length).toBeGreaterThan(0);
    expect(r.semInscricao!.some((p) => inscritos.has(p.id))).toBe(false);
    expect(r.inscritos.some((p) => p.respostas.some((x) => x.resposta === 'Alergia a amendoim'))).toBe(true);
    expect(r.inscritos.some((p) => p.responsaveis.length > 0)).toBe(true);
  });

  it('cancelar tira da lista e da contagem; desfazer volta como estava', async () => {
    const antes = await contar();
    const quem = (await repo.retiro(kerigma))!.inscritos[0].id;
    const status = await repo.mudarInscricaoNoRetiro(kerigma, quem, 'cancelado');
    expect(status).toBe('confirmado');
    expect(await contar()).toBe(antes - 1);
    expect((await repo.retiro(kerigma))!.inscritos.some((p) => p.id === quem)).toBe(false);
    await repo.mudarInscricaoNoRetiro(kerigma, quem, status);
    expect(await contar()).toBe(antes);
  });

  it('inscrever quem faltava, cancelar e desfazer tudo', async () => {
    const quem = (await repo.retiro(kerigma))!.semInscricao![0].id;
    expect(await repo.mudarInscricaoNoRetiro(kerigma, quem, 'inscrito')).toBeNull();
    expect((await repo.retiro(kerigma))!.inscritos.some((p) => p.id === quem)).toBe(true);
    await repo.mudarInscricaoNoRetiro(kerigma, quem, 'cancelado');
    expect((await repo.retiro(kerigma))!.semInscricao!.find((p) => p.id === quem)?.cancelou).toBe(true);
    await repo.mudarInscricaoNoRetiro(kerigma, quem, null);
    expect((await repo.retiro(kerigma))!.semInscricao!.find((p) => p.id === quem)?.cancelou).toBe(false);
  });

  it('quem está na equipe do retiro não vira participante', async () => {
    const pg = (repo as unknown as { pg: { query<T>(s: string, p: unknown[]): Promise<{ rows: T[] }> } }).pg;
    const servo = (await pg.query<{ id: string }>(`select pessoa_id as id from participacoes where evento_id = $1 and tipo = 'servo' limit 1`, [kerigma])).rows[0].id;
    await expect(repo.mudarInscricaoNoRetiro(kerigma, servo, 'inscrito')).rejects.toThrow('equipe do retiro');
  });

  it('grupo sem turma fixa não tem "sem inscrição"; retiro que não existe devolve null', async () => {
    const goff = (await repo.retiros()).find((r) => r.grupo === 'goff')!.id;
    expect((await repo.retiro(goff))!.semInscricao).toBeNull();
    expect(await repo.retiro(crypto.randomUUID())).toBeNull();
  });
});
