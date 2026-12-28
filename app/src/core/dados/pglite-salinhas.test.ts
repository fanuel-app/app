import { beforeAll, describe, expect, it } from 'vitest';
import { RepositorioPGliteLocal } from './pglite-local';
import { gerarDatasetFicticio } from './seed-ficticio';

const repo = new RepositorioPGliteLocal();
beforeAll(async () => {
  await repo.iniciar();
  await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
}, 120_000);

describe('salinhas', () => {
  it('cria no ano novo com os nomes do ano anterior, sem repetir', async () => {
    const antes = await repo.salinhas('crisma', 2027);
    expect(antes.salinhas).toHaveLength(0);
    expect(antes.nomesAnoAnterior.length).toBeGreaterThan(2);
    const ids = await repo.criarSalinhas('crisma', 2027, [...antes.nomesAnoAnterior, ` ${antes.nomesAnoAnterior[0]} `]);
    expect(ids).toHaveLength(antes.nomesAnoAnterior.length);
    await expect(repo.criarSalinhas('crisma', 2027, [antes.nomesAnoAnterior[0]])).rejects.toThrow(/Já existe/);
    await expect(repo.renomearSalinha(ids[0], antes.nomesAnoAnterior[1])).rejects.toThrow(/Já existe/);
  });

  it('move de salinha e o Desfazer volta', async () => {
    const d = await repo.salinhas('crisma', 2026);
    const [a, b] = d.salinhas;
    const p = d.crismandos.find((x) => x.salinhaId === a.id)!;
    const volta = await repo.porNaSalinha('crisma', 2026, [{ pessoaId: p.id, salinhaId: b.id, funcao: 'crismando' }]);
    const lugar = async () => (await repo.salinhas('crisma', 2026)).crismandos.find((x) => x.id === p.id)!.salinhaId;
    expect(await lugar()).toBe(b.id);
    await repo.porNaSalinha('crisma', 2026, volta);
    expect(await lugar()).toBe(a.id);
  });

  it('apagar a salinha deixa as pessoas sem salinha, e restaurar devolve', async () => {
    const d = await repo.salinhas('crisma', 2026);
    const s = d.salinhas[0];
    const n = d.crismandos.filter((x) => x.salinhaId === s.id).length;
    const volta = await repo.apagarSalinha(s.id);
    const sem = await repo.salinhas('crisma', 2026);
    expect(sem.salinhas.map((x) => x.id)).not.toContain(s.id);
    expect(sem.servos.some((x) => x.salinhaId === s.id)).toBe(false);
    await repo.restaurarSalinha(volta);
    expect((await repo.salinhas('crisma', 2026)).crismandos.filter((x) => x.salinhaId === s.id)).toHaveLength(n);
  });

  it('guarda o tamanho e deixa uma só salinha dos mais velhos', async () => {
    const [a, b] = (await repo.salinhas('crisma', 2026)).salinhas;
    await repo.ajustarSalinha(a.id, { vagas: 40, maisVelhos: true });
    await repo.ajustarSalinha(b.id, { maisVelhos: true });
    const depois = (await repo.salinhas('crisma', 2026)).salinhas;
    expect(depois.find((s) => s.id === a.id)).toMatchObject({ vagas: 40, maisVelhos: false });
    expect(depois.filter((s) => s.maisVelhos).map((s) => s.id)).toEqual([b.id]);
    await expect(repo.ajustarSalinha(a.id, { vagas: 0 })).rejects.toThrow(/maior que zero/);
  });

  it('mostra a resposta na salinha, deixa editar ou esconder, e o Desfazer volta', async () => {
    const lista = async () => (await repo.salinhas('crisma', 2026)).crismandos.filter((x) => x.observacao);
    const [p] = await lista();
    expect(await lista()).toHaveLength(3); // o "Não" do quarto não conta
    expect(p).toMatchObject({ naSalinha: p.observacao, ajustada: false });
    const antes = await repo.anotarParaSalinha(p.id, { texto: ' alergia ', ajustada: true });
    expect((await lista())[0]).toMatchObject({ naSalinha: 'alergia', ajustada: true });
    await repo.anotarParaSalinha(p.id, { texto: null, ajustada: true });
    expect((await lista())[0]).toMatchObject({ naSalinha: null, ajustada: true });
    await repo.anotarParaSalinha(p.id, antes);
    expect((await lista())[0]).toMatchObject({ naSalinha: p.observacao, ajustada: false });
  });

  it('põe um servo como apoio, um lugar por pessoa', async () => {
    const d = await repo.salinhas('crisma', 2026);
    const livre = d.equipe.find((e) => !d.servos.some((x) => x.pessoaId === e.pessoaId))!;
    const volta = await repo.porNaSalinha('crisma', 2026, [{ pessoaId: livre.pessoaId, salinhaId: d.salinhas[1].id, funcao: 'apoio' }]);
    const dele = async () => (await repo.salinhas('crisma', 2026)).servos.filter((x) => x.pessoaId === livre.pessoaId);
    expect(await dele()).toMatchObject([{ salinhaId: d.salinhas[1].id, funcao: 'apoio' }]);
    await repo.porNaSalinha('crisma', 2026, volta);
    expect(await dele()).toHaveLength(0);
  });

  it('guarda, muda, apaga e devolve um grupinho', async () => {
    const [a, b, c] = (await repo.salinhas('crisma', 2026)).crismandos.map((p) => p.id);
    const lista = async () => (await repo.salinhas('crisma', 2026)).grupinhos;
    const id = await repo.salvarGrupinho('crisma', 2026, { regra: 'separar', pessoas: [a, b, a] });
    expect(await lista()).toEqual([{ id, regra: 'separar', pessoas: [a, b] }]);
    expect((await repo.salinhas('crisma', 2027)).grupinhos).toEqual([]);
    await repo.salvarGrupinho('crisma', 2026, { id, regra: 'juntos', pessoas: [b, c] });
    expect(await lista()).toEqual([{ id, regra: 'juntos', pessoas: [b, c] }]);
    await repo.apagarGrupinho(id);
    expect(await lista()).toEqual([]);
    await repo.restaurarGrupinho(id);
    expect(await lista()).toHaveLength(1);
    await expect(repo.salvarGrupinho('crisma', 2026, { regra: 'juntos', pessoas: [a, a] })).rejects.toThrow(/pelo menos 2/);
  });
});
