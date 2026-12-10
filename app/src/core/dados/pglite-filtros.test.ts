import { beforeAll, describe, expect, it } from 'vitest';
import { RepositorioPGliteLocal } from './pglite-local';
import { gerarDatasetFicticio } from './seed-ficticio';
import { filtrosProntos } from '../../modulos/filtros/condicoes';

const repo = new RepositorioPGliteLocal();
beforeAll(async () => {
  await repo.iniciar();
  await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
}, 120_000);

const ids = (l: { pessoaId: string }[]) => new Set(l.map((p) => p.pessoaId));

describe('filtros por histórico', () => {
  it('quantos retiros: nos dois, só em um e em nenhum se completam', async () => {
    const goff = (quantos: number[]) => repo.buscarPorCondicoes([{ tipo: 'crismou', ano: 2025 }, { tipo: 'participou_retiros', grupo: 'goff', quantos, ano: 2026 }]);
    const [dois, um, nenhum, algum, turma] = await Promise.all([goff([2]), goff([1]), goff([0]), goff([1, 2]), repo.buscarPorCondicoes([{ tipo: 'crismou', ano: 2025 }])]);
    expect(dois.length).toBeGreaterThan(0);
    expect(um.length).toBeGreaterThan(0);
    expect(nenhum.length).toBeGreaterThan(0);
    expect(dois.length + um.length).toBe(algum.length);
    expect(dois.length + um.length + nenhum.length).toBe(turma.length);
    // A antiga "participou de qualquer retiro" dá o mesmo que "pelo menos um".
    const antiga = await repo.buscarPorCondicoes([{ tipo: 'crismou', ano: 2025 }, { tipo: 'participou', grupo: 'goff', serie: 'qualquer', ano: 2026 }]);
    expect(ids(antiga)).toEqual(ids(algum));
  });

  it('crismou em qualquer ano inclui todas as turmas', async () => {
    const qualquer = await repo.buscarPorCondicoes([{ tipo: 'crismou', ano: null }]);
    const em2025 = await repo.buscarPorCondicoes([{ tipo: 'crismou', ano: 2025 }]);
    expect(qualquer.length).toBeGreaterThanOrEqual(em2025.length);
  });

  it('célula do Goff e "não está em nenhuma equipe"', async () => {
    const celula = await repo.buscarPorCondicoes([{ tipo: 'na_celula', grupo: 'goff', ano: 2026 }]);
    expect(celula.length).toBeGreaterThan(50);
    const lideres = await repo.buscarPorCondicoes([{ tipo: 'conduziu_celula', ano: 2026 }]);
    const livres = await repo.buscarPorCondicoes([{ tipo: 'conduziu_celula', ano: 2026 }, { tipo: 'sem_equipe', ano: 2026 }]);
    // Em 2026 todo líder de célula está na equipe (ministério Células).
    expect(lideres.length).toBeGreaterThan(0);
    expect(livres).toHaveLength(0);
  });

  it('"pelo menos uma" junta as pessoas das condições', async () => {
    const a = { tipo: 'serviu_retiros', grupo: 'perse', quantos: [2], ano: 2026 } as const;
    const b = { tipo: 'participou_retiros', grupo: 'goff', quantos: [2], ano: 2026 } as const;
    const [sa, sb, todas, alguma] = await Promise.all([repo.buscarPorCondicoes([{ ...a, quantos: [2] }]), repo.buscarPorCondicoes([{ ...b, quantos: [2] }]),
      repo.buscarPorCondicoes([{ ...a, quantos: [2] }, { ...b, quantos: [2] }]), repo.buscarPorCondicoes([{ ...a, quantos: [2] }, { ...b, quantos: [2] }], 'alguma')]);
    expect(ids(alguma)).toEqual(new Set([...ids(sa), ...ids(sb)]));
    expect(todas.length).toBeLessThanOrEqual(Math.min(sa.length, sb.length));
    // A ficha abre num grupo; o celular vem junto (para copiar e baixar).
    expect(alguma.every((p) => p.grupo)).toBe(true);
    expect(alguma.some((p) => p.telefone)).toBe(true);
  });

  it('os filtros prontos de 2027 (olhando 2026) acham gente', async () => {
    for (const f of filtrosProntos(2027)) {
      const r = await repo.buscarPorCondicoes(f.condicoes, f.modo);
      expect(r.length, f.nome).toBeGreaterThan(0);
    }
  });
});

describe('filtros salvos', () => {
  it('salva, muda, apaga e desfaz', async () => {
    const id = crypto.randomUUID();
    await repo.salvarFiltro({ id, nome: 'Música da Persê', condicoes: [{ tipo: 'no_ministerio', grupo: 'perse', ministerio: 'Música', ano: 2026 }], modo: 'todas' });
    expect((await repo.filtrosSalvos()).find((f) => f.id === id)?.condicoes[0]).toMatchObject({ tipo: 'no_ministerio', ministerio: 'Música' });
    await repo.salvarFiltro({ id, nome: 'Música', condicoes: [], modo: 'alguma' });
    expect((await repo.filtrosSalvos()).find((f) => f.id === id)).toMatchObject({ nome: 'Música', modo: 'alguma' });
    await repo.apagarFiltro(id);
    expect((await repo.filtrosSalvos()).some((f) => f.id === id)).toBe(false);
    await repo.restaurarFiltro(id);
    expect((await repo.filtrosSalvos()).some((f) => f.id === id)).toBe(true);
  });
});
