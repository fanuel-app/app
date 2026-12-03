import { describe, expect, it } from 'vitest';
import { RepositorioPGliteLocal } from '../../core/dados/pglite-local';
import { gerarDatasetFicticio } from '../../core/dados/seed-ficticio';
import { lerCsv, montar } from '../../core/importacao/planilha';
import { converterLinha, mapearColunas } from './campos';
import { gerarPlanilhaExemplo } from './exemplo';

describe('importação de ponta a ponta (dados fictícios)', () => {
  it('planilha de exemplo: reconhece as colunas, acha quem já existe e separa as linhas com problema', async () => {
    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
    const lista = (await repo.pessoasDoGrupo('crisma', 2026)).slice(0, 6);
    const fichas = (await Promise.all(lista.map((p) => repo.ficha(p.id, 2026, 'crisma')))).map((f) => f!);
    const p = montar(lerCsv(gerarPlanilhaExemplo(fichas)));
    const mapa = mapearColunas(p.cabecalhos);
    expect(Object.values(mapa).filter((c) => c !== 'ignorar')).toHaveLength(11);
    const linhas = p.linhas.map((l, i) => converterLinha(l, p.cabecalhos, mapa, i + 2));
    expect(linhas.filter((l) => l.erro)).toHaveLength(1);
    expect(linhas.filter((l) => l.avisos.some((a) => a.includes('CPF')))).toHaveLength(1);
    const achados = new Set((await repo.pessoasParecidas(linhas.map((l) => l.dados))).flat().map((x) => x.pessoaId));
    for (const f of fichas) expect(achados.has(f.id)).toBe(true);
  }, 60_000);

  it('não junta sozinho gêmeos nem irmãos com o mesmo CPF', async () => {
    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
    const id = await repo.criarPessoa({ nome: 'Luana Inventada Martins', dataNascimento: '2010-05-05', cpf: '52998224725' }, 'crisma', 2026);
    const r = await repo.pessoasParecidas([
      { nome: 'Luane Inventada Martins', dataNascimento: '2010-05-05' },
      { nome: 'Pedro Henrique Outro', dataNascimento: '2012-01-01', cpf: '52998224725' },
      { nome: 'luana inventada martins', dataNascimento: '2010-05-05' },
      { nome: 'Luana Martins Inventada', cpf: '11144477735' },
      { nome: 'Luana I. Martins', cpf: '52998224725' },
    ]);
    const motivo = (i: number) => r[i].find((x) => x.pessoaId === id)?.motivo;
    expect([motivo(0), motivo(1), motivo(2)]).toEqual(['nome', 'cpf_outro_nome', 'nome_nascimento']);
    expect(motivo(4)).toBe('cpf_outro_nome'); // abreviado: na dúvida, pergunta
  }, 60_000);

  it('importa 650 linhas, desfaz e importa de novo: as pessoas voltam para a turma', async () => {
    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
    const existentes = (await repo.pessoasDoGrupo('crisma', 2026)).slice(0, 650);
    const pedido = (grupo: 'crisma' | 'goff') => ({
      grupo, ano: 2027, arquivo: 'x.csv', assinatura: 'x', mapeamento: {},
      linhas: existentes.map((e, i) => ({ linha: i + 2, dados: { nome: e.nome }, decisao: { tipo: 'atualizar' as const, pessoaId: e.id } })),
    });
    for (const grupo of ['crisma', 'goff'] as const) {
      const r = await repo.importar(pedido(grupo));
      expect(await repo.pessoasDoGrupo(grupo, 2027)).toHaveLength(650);
      await repo.desfazerImportacao(r.id);
      expect(await repo.pessoasDoGrupo(grupo, 2027)).toHaveLength(0);
      await repo.importar(pedido(grupo));
      expect(await repo.pessoasDoGrupo(grupo, 2027)).toHaveLength(650);
    }
  }, 120_000);
});
