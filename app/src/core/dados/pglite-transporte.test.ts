import { beforeAll, describe, expect, it } from 'vitest';
import { RepositorioPGliteLocal } from './pglite-local';
import { gerarDatasetFicticio } from './seed-ficticio';
import { SEM_MARCA } from './tipos';
import { DE_ONIBUS } from './tipos-transporte';

describe('ônibus e carros de um retiro', () => {
  const repo = new RepositorioPGliteLocal();
  let id: string;
  let servos: string[];
  beforeAll(async () => {
    await repo.iniciar();
    await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
    // O primeiro retiro do ano não tem exemplo de transporte.
    id = (await repo.retiros()).find((r) => r.chave === 'crisma:kerigma:2026')!.id;
    servos = (await repo.retiro(id))!.equipe.map((p) => p.id);
  }, 60_000);
  const onibus = async (n: number) => (await repo.transporte(id)).onibus.find((o) => o.numero === n)!;

  it('os exemplos: o último retiro tem ônibus, líderes e carros', async () => {
    const ultimo = (await repo.retiros()).filter((r) => r.grupo === 'crisma' && r.ano === 2026).sort((a, b) => b.data.localeCompare(a.data))[0];
    const t = await repo.transporte(ultimo.id);
    expect(t.onibus.length).toBeGreaterThan(2);
    expect(t.onibus[0].lideres).toHaveLength(2);
    expect(t.trechos.filter((x) => x.como === 'dirige')).toHaveLength(3);
  });

  it('conta toque por toque, separa ida e volta e nunca fica abaixo de zero', async () => {
    expect(await repo.transporte(id)).toEqual({ onibus: [], trechos: [] });
    await repo.adicionarOnibus(id, 46);
    await repo.adicionarOnibus(id, 40);
    const o = await onibus(1);
    await Promise.all([1, 1, 1].map((q) => repo.contarNoOnibus(o.id, 'ida', q)));
    await repo.contarNoOnibus(o.id, 'ida', -1);
    await repo.contarNoOnibus(o.id, 'ida', -5);
    await repo.contarNoOnibus(o.id, 'volta', 10);
    expect((await onibus(1)).entraram).toEqual({ ida: 2, volta: 10 });
    expect((await onibus(2))).toMatchObject({ lugares: 40, entraram: { ida: 0, volta: 0 } });
  });

  it('marca a saída e desfaz; tira o ônibus e traz de volta', async () => {
    const o = await onibus(2);
    await repo.marcarSaidaDoOnibus(o.id, 'ida', '2026-05-01T22:10:00.000Z');
    const { saiu } = await onibus(2);
    expect(new Date(saiu.ida!).toISOString()).toBe('2026-05-01T22:10:00.000Z');
    expect(saiu.volta).toBeNull();
    await repo.marcarSaidaDoOnibus(o.id, 'ida', null);
    expect((await onibus(2)).saiu.ida).toBeNull();
    await repo.mudarLugaresDoOnibus(o.id, 44);
    await repo.tirarOnibus(o.id, true);
    expect(await onibus(2)).toBeUndefined();
    await repo.tirarOnibus(o.id, false);
    expect((await onibus(2)).lugares).toBe(44);
  });

  it('cada pessoa lidera um ônibus só', async () => {
    const [a, b] = [await onibus(1), await onibus(2)];
    await repo.liderarOnibus(id, servos[0], a.id);
    await repo.liderarOnibus(id, servos[1], a.id);
    await repo.liderarOnibus(id, servos[0], b.id);
    expect([(await onibus(1)).lideres, (await onibus(2)).lideres]).toEqual([[servos[1]], [servos[0]]]);
    await repo.liderarOnibus(id, servos[0], a.id);
    await repo.liderarOnibus(id, servos[1], null);
    expect([(await onibus(1)).lideres, (await onibus(2)).lideres]).toEqual([[servos[0]], []]);
  });

  it('guarda, troca e apaga como o servo vai; limpa o que não vale para a escolha', async () => {
    const [a, b] = servos;
    await repo.mudarTransporte(id, a, 'ida', { ...DE_ONIBUS, como: 'dirige', lugares: 4, carroDe: b, dia: -1, hora: '19:00', lugar: ' Buritis ' });
    await repo.mudarTransporte(id, b, 'ida', { ...DE_ONIBUS, como: 'carona', carroDe: a, lugares: 3 });
    const de = async (p: string) => (await repo.transporte(id)).trechos.find((x) => x.pessoaId === p);
    expect(await de(a)).toEqual({ pessoaId: a, sentido: 'ida', como: 'dirige', carroDe: null, dia: -1, hora: '19:00', lugar: 'Buritis', lugares: 4 });
    expect(await de(b)).toMatchObject({ como: 'carona', carroDe: a, lugares: null });
    await repo.mudarTransporte(id, a, 'ida', null);
    expect(await de(a)).toBeUndefined();
    await repo.mudarTransporte(id, a, 'ida', DE_ONIBUS);
    expect(await de(a)).toMatchObject({ como: 'onibus', dia: null });
  });

  it('o credenciamento guarda quem não volta de ônibus', async () => {
    const alvo = (await repo.credenciamento(id)).pessoas[0].id;
    await repo.marcarNoCredenciamento(id, alvo, { ...SEM_MARCA, naoVoltaDeOnibus: true });
    expect((await repo.credenciamento(id)).pessoas.find((p) => p.id === alvo)!.naoVoltaDeOnibus).toBe(true);
  });
});
