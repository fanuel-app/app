import { describe, expect, it } from 'vitest';
import { RepositorioPGliteLocal } from '../../core/dados/pglite-local';
import { gerarDatasetFicticio } from '../../core/dados/seed-ficticio';
import { montar } from '../../core/importacao/planilha';
import { mapearColunas } from './campos';
import { resolverPendentes, sincronizar, type Leitor } from './sincronizar';

const CAB = ['Carimbo de data/hora', 'Nome completo', 'Data de nascimento', 'Celular'];
async function preparar() {
  const repo = new RepositorioPGliteLocal();
  await repo.iniciar();
  await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
  const mapeamento = Object.fromEntries(Object.entries(mapearColunas(CAB)).filter(([, c]) => c !== 'ignorar'));
  return { repo, base: { grupo: 'perse' as const, ano: 2026, nome: 'Inscrições', googleId: 'x', gid: 0, mapeamento } };
}
const leitor = (linhas: string[][], cab = CAB): Leitor => async () => ({ nome: 'x', planilha: montar([cab, ...linhas]) });

describe('sincronização de planilha conectada', () => {
  it('inscrição de retiro: traz só o que é novo, segura dúvidas e diferenças, e não desfaz o que foi desfeito', async () => {
    const { repo, base } = await preparar();
    const retiro = (await repo.retiros()).find((r) => r.grupo === 'perse' && r.ano === 2026)!;
    const ana = await repo.criarPessoa({ nome: 'Ana Inventada Souza', dataNascimento: '2012-03-01', telefone: '31911110000' }, 'perse', 2026);
    await repo.conectarPlanilha({ ...base, tipo: 'retiro', retiro: { eventoId: retiro.id, tipo: 'participante' } });
    const c = (await repo.planilhasConectadas('perse'))[0];
    expect(c).toMatchObject({ gid: 0, tipo: 'retiro', retiro: { eventoId: retiro.id, nome: retiro.nome } });
    const inscritos = async () => (await repo.retiros()).find((r) => r.id === retiro.id)!.participantes;
    const antes = await inscritos();

    const linhas = [
      ['1', 'Beto Inventado Lima', '40000', '31922220000'],
      ['2', 'Ana Inventada Souza', '01/03/2012', ''],
      ['3', 'Beto Inventado Lima', '40000', '31933330000'], // respondeu de novo: vale esta
      ['4', '', '', ''],
    ];
    const r1 = await sincronizar(repo, c, leitor(linhas));
    expect(r1).toMatchObject({ novas: 1, atualizadas: 1, semNome: 1, pendentes: [] });
    expect(await inscritos()).toBe(antes + 2);
    expect((await repo.ficha(ana, 2026, 'perse'))!.telefone).toBe('31911110000');
    // De novo, sem nada novo: nada acontece, nem quando a ordem muda
    expect(await sincronizar(repo, c, leitor([...linhas].reverse().sort((a, b) => Number(a[0]) - Number(b[0]))))).toMatchObject({ novas: 0, atualizadas: 0, pendentes: [] });
    expect(await repo.importacoes('perse')).toHaveLength(1);

    // Celular mudou na planilha e nome parecido com outra pessoa: esperam conferência
    linhas.push(['5', 'Ana Inventada Souza', '01/03/2012', '31944440000'], ['6', 'Ane Inventada Souza', '01/03/2012', '31955550000']);
    const r2 = await sincronizar(repo, c, leitor(linhas));
    expect(r2.pendentes.map((p) => p.diferencas.map((d) => d.campo))).toEqual([['telefone'], []]);
    expect((await repo.ficha(ana, 2026, 'perse'))!.telefone).toBe('31911110000');
    await resolverPendentes(repo, c, [
      { pendente: r2.pendentes[0], escolha: { tipo: 'planilha', pessoaId: ana } },
      { pendente: r2.pendentes[1], escolha: { tipo: 'nova' } },
    ]);
    expect((await repo.ficha(ana, 2026, 'perse'))!.telefone).toBe('31944440000');
    expect(await inscritos()).toBe(antes + 3);
    expect((await sincronizar(repo, c, leitor(linhas))).pendentes).toEqual([]);

    // Desfazer tira as inscrições, e a próxima atualização não traz de volta
    for (const i of await repo.importacoes('perse')) await repo.desfazerImportacao(i.id);
    expect(await inscritos()).toBe(antes);
    expect(await sincronizar(repo, c, leitor(linhas))).toMatchObject({ novas: 0, atualizadas: 0 });

    // Coluna sumiu: avisa em vez de adivinhar
    await expect(sincronizar(repo, c, leitor([['1', 'X Y', '1']], ['Carimbo de data/hora', 'Nome', 'Celular']))).rejects.toThrow(/colunas da planilha mudaram/);
    await repo.desconectarPlanilha(c.id);
    expect(await repo.planilhasConectadas('perse')).toEqual([]);
  }, 60_000);
});
