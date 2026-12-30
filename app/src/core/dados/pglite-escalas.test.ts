import { beforeAll, describe, expect, it } from 'vitest';
import { RepositorioPGliteLocal } from './pglite-local';
import { gerarDatasetFicticio } from './seed-ficticio';
import type { EscalasDoRetiro, TurnoDaEscala } from './tipos';

describe('escalas de um retiro', () => {
  const repo = new RepositorioPGliteLocal();
  let id: string;
  let quem: string[];
  let escalas: EscalasDoRetiro;
  const turno = (inicio: number, dele: string[]): TurnoDaEscala => ({ id: crypto.randomUUID(), dia: 0, inicio, fim: inicio + 60, nome: null, lugar: 'Cozinha', pessoas: 2, pontos: 2, genero: null, quem: dele });
  const guardadas = async () => (await repo.escalasDoRetiro(id))!;
  beforeAll(async () => {
    await repo.iniciar();
    await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
    id = (await repo.retiros()).find((r) => r.chave === 'crisma:kerigma:2026')!.id;
    const equipe = (await repo.retiro(id))!.equipe;
    quem = equipe.slice(0, 3).map((p) => p.id);
    const limpeza = { id: crypto.randomUUID(), nome: 'Limpeza', ligada: true, turnos: [turno(1170, quem.slice(0, 2)), turno(1560, [])] };
    const banho = { id: crypto.randomUUID(), nome: 'Banho', ligada: false, turnos: [] };
    const funcao = equipe.flatMap((p) => p.funcoes).find((f) => f.ministerioId)!;
    escalas = {
      escalas: [limpeza, banho], montada: true,
      regras: [{ id: crypto.randomUUID(), funcao, dia: 1, tipo: 'so', escalaId: limpeza.id, outraEscalaId: null, valor: null }, { id: crypto.randomUUID(), funcao: { ministerioId: null, nome: 'Cozinha' }, dia: null, tipo: 'fora', escalaId: null, outraEscalaId: null, valor: null },
        { id: crypto.randomUUID(), funcao: null, dia: null, tipo: 'max_dia', escalaId: null, outraEscalaId: null, valor: 2 }, { id: crypto.randomUUID(), funcao: null, dia: null, tipo: 'exclui', escalaId: limpeza.id, outraEscalaId: banho.id, valor: null }],
    };
  }, 60_000);

  it('guarda tudo como foi configurado, e desfazer volta ao que era', async () => {
    expect(await repo.escalasDoRetiro(id)).toBeNull();
    expect(await repo.guardarEscalas(id, escalas)).toBeNull();
    const g = await guardadas();
    expect({ ...g, escalas: g.escalas.map((x) => ({ ...x, turnos: x.turnos.map((t) => ({ ...t, quem: [...t.quem].sort() })) })) })
      .toEqual({ ...escalas, escalas: escalas.escalas.map((x) => ({ ...x, turnos: x.turnos.map((t) => ({ ...t, quem: [...t.quem].sort() })) })) });
    expect((await repo.retiro(id))!.escalas).toBe(1);
    const antes = await repo.guardarEscalas(id, { ...escalas, regras: [], escalas: [] });
    expect((await guardadas()).escalas).toEqual([]);
    await repo.guardarEscalas(id, antes);
    expect(await guardadas()).toEqual(g);
  });

  it('troca uma pessoa no turno e desfaz', async () => {
    const t = escalas.escalas[0].turnos[0].id;
    const agora = async () => new Set((await guardadas()).escalas[0].turnos[0].quem);
    await repo.trocarNaEscala(t, quem[0], quem[2]);
    expect(await agora()).toEqual(new Set([quem[1], quem[2]]));
    await repo.trocarNaEscala(t, quem[2], quem[0]);
    expect(await agora()).toEqual(new Set([quem[0], quem[1]]));
  });

  it('quem sai da equipe deixa o lugar vazio', async () => {
    await repo.mudarEquipeDoRetiro(id, [{ pessoaId: quem[0], funcoes: null }]);
    expect((await guardadas()).escalas[0].turnos[0].quem).toEqual([quem[1]]);
  });
});
