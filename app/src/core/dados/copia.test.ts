import { beforeAll, describe, expect, it } from 'vitest';
import { RepositorioPGliteLocal } from './pglite-local';
import type { Copia } from './repositorio';
import { gerarDatasetFicticio } from './seed-ficticio';
import { ErroAmigavel } from './tipos';

const repo = new RepositorioPGliteLocal();
let boa: Copia;
beforeAll(async () => {
  await repo.iniciar();
  await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
  boa = await repo.exportarTudo();
}, 120_000);

const copiar = (): Copia => JSON.parse(JSON.stringify(boa)) as Copia;
/** Importa, espera uma recusa com texto para a pessoa ler e confere que o aparelho ficou igual. */
async function recusa(copia: unknown, texto: RegExp) {
  const erro = await repo.importarTudo(copia as Copia).then(() => null, (e: unknown) => e);
  expect(erro).toBeInstanceOf(ErroAmigavel);
  expect((erro as Error).message).toMatch(texto);
  expect((await repo.exportarTudo()).tabelas).toEqual(boa.tabelas);
}

describe('Importar tudo: nunca perde o que já estava no aparelho', () => {
  it('cópia com defeito no meio: nada muda', async () => {
    const colunaEstranha = copiar();
    colunaEstranha.tabelas.eventos[3].coluna_que_nao_existe = 'x';
    await recusa(colunaEstranha, /Nada foi alterado/);

    const semPessoa = copiar();
    semPessoa.tabelas.presencas[0].pessoa_id = crypto.randomUUID();
    await recusa(semPessoa, /Nada foi alterado/);
  }, 120_000);

  it('cópia vazia ou que não é do app: recusada antes de mexer nos dados', async () => {
    await recusa({ ...boa, tabelas: {} }, /não tem nenhuma pessoa.*Nada foi alterado/);
    await recusa({ ...boa, tabelas: { ...boa.tabelas, pessoas: [] } }, /não tem nenhuma pessoa/);
    await recusa({ ...boa, tabelas: { ...boa.tabelas, pessoas: boa.tabelas.pessoas.map((p) => ({ ...p, deleted_at: '2026-01-01' })) } }, /não tem nenhuma pessoa/);
    for (const x of [null, {}, { app: 'fanuel', versao: 1 }, { ...boa, tabelas: null }, { ...boa, tabelas: [] }, { ...boa, tabelas: { pessoas: 'x' } }, { ...boa, versao: 2 }]) {
      await recusa(x, /não é uma cópia do app do Fanuel/);
    }
  }, 120_000);

  it('cópia boa: ida e volta sem perder nada, por cima do que havia', async () => {
    const outro = new RepositorioPGliteLocal();
    await outro.iniciar();
    await outro.criarPessoa({ nome: 'Pessoa Que Sai' }, 'crisma', 2026);
    await outro.importarTudo(copiar());
    expect((await outro.exportarTudo()).tabelas).toEqual(boa.tabelas);
  }, 120_000);

  it('cópia só com as pessoas: os grupos e ministérios padrão existem depois', async () => {
    const outro = new RepositorioPGliteLocal();
    await outro.iniciar();
    const padrao = (await outro.equipeDoGrupo('crisma', 2026)).ministerios.map((m) => m.nome);
    expect(padrao.length).toBeGreaterThan(0);
    await outro.importarTudo({ ...boa, tabelas: { pessoas: boa.tabelas.pessoas } });
    expect((await outro.equipeDoGrupo('crisma', 2026)).ministerios.map((m) => m.nome)).toEqual(padrao);
    // Grupos na cópia, mas sem os ministérios.
    await outro.importarTudo({ ...boa, tabelas: { pessoas: boa.tabelas.pessoas, grupos: boa.tabelas.grupos.slice(0, 2) } });
    const { grupos, ministerios } = (await outro.exportarTudo()).tabelas;
    expect(grupos).toHaveLength(6);
    for (const g of grupos) expect(ministerios.some((m) => m.grupo_id === g.id)).toBe(true);
  }, 120_000);
});
