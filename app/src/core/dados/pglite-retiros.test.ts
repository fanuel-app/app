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

  const cozinha = { ministerioId: null, nome: 'Cozinha' };
  const equipe = async () => (await repo.retiro(kerigma))!.equipe;

  it('equipe: funções de cada um, convidados e contagem', async () => {
    const e = await equipe();
    const info = (await repo.retiros()).find((r) => r.id === kerigma)!;
    expect(e.length).toBe(info.servos + info.intercessores);
    expect(e.some((p) => p.funcoes.length > 1)).toBe(true);
    expect(e.some((p) => !p.convidado && p.funcoes.some((f) => f.ministerioId))).toBe(true);
    expect(e.filter((p) => p.convidado).every((p) => !p.serveEm.includes('crisma'))).toBe(true);
    expect(e.some((p) => p.convidado && p.serveEm.includes('inter') && p.funcoes.some((f) => f.nome === 'Intercessão'))).toBe(true);
  });

  it('trocar funções, tirar e desfazer voltam como estavam', async () => {
    const p = (await equipe()).find((x) => x.funcoes.length > 1)!;
    const dela = async () => (await equipe()).find((x) => x.id === p.id);
    const antes = await repo.mudarEquipeDoRetiro(kerigma, [{ pessoaId: p.id, funcoes: [p.funcoes[0], cozinha] }]);
    expect((await dela())!.funcoes.map((f) => f.nome).sort()).toEqual([p.funcoes[0].nome, 'Cozinha'].sort());
    await repo.mudarEquipeDoRetiro(kerigma, antes);
    expect((await dela())!.funcoes).toEqual(p.funcoes);
    const saiu = await repo.mudarEquipeDoRetiro(kerigma, [{ pessoaId: p.id, funcoes: null }]);
    expect(await dela()).toBeUndefined();
    await repo.mudarEquipeDoRetiro(kerigma, saiu);
    expect((await dela())!.funcoes).toEqual(p.funcoes);
  });

  it('convidado sem ficha: cria só a ficha e entra na equipe; a busca não mostra quem já está no retiro', async () => {
    const id = await repo.criarPessoa({ nome: 'Convidada Inventada' }, 'crisma', 2026, 'convidado');
    expect((await repo.pessoasDoGrupo('crisma', 2026)).some((p) => p.id === id)).toBe(false);
    expect((await repo.buscarParaRetiro(kerigma, 'convidada inv')).map((p) => p.id)).toEqual([id]);
    const antes = await repo.mudarEquipeDoRetiro(kerigma, [{ pessoaId: id, funcoes: [cozinha, cozinha] }]);
    expect((await equipe()).find((p) => p.id === id)).toMatchObject({ convidado: true, serveEm: [], funcoes: [cozinha] });
    expect(await repo.buscarParaRetiro(kerigma, 'convidada inv')).toEqual([]);
    expect((await repo.ficha(id, 2026, 'crisma'))!.historico[0].descricao).toBe('Serviu no Kerigma · Cozinha');
    expect(antes).toEqual([{ pessoaId: id, funcoes: null }]);
    await repo.mudarEquipeDoRetiro(kerigma, antes);
    expect((await equipe()).some((p) => p.id === id)).toBe(false);
  });

  it('participante inscrito não entra na equipe, e nada muda para os outros do mesmo pedido', async () => {
    const r = (await repo.retiro(kerigma))!;
    const novo = await repo.criarPessoa({ nome: 'Outra Inventada' }, 'crisma', 2026, 'convidado');
    await expect(repo.mudarEquipeDoRetiro(kerigma, [{ pessoaId: novo, funcoes: [cozinha] }, { pessoaId: r.inscritos[0].id, funcoes: [cozinha] }])).rejects.toThrow('entre os participantes');
    expect((await equipe()).some((p) => p.id === novo)).toBe(false);
  });
});

it('cópia antiga, com uma função por pessoa: vira ministério ou função do retiro', async () => {
  const repo = new RepositorioPGliteLocal();
  await repo.iniciar();
  const d = gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') });
  const kerigma = d.eventos.find((e) => e.nome === 'Kerigma' && String(e.data_inicio).startsWith('2026'))!;
  const [a, b, c] = d.participacoes.filter((p) => p.evento_id === kerigma.id && p.tipo === 'servo' && !p.funcao);
  a.funcao = 'música'; b.funcao = 'Braço da fila'; c.funcao = null;
  await repo.carregarDataset({ ...d, participacao_funcoes: [] });
  const e = (await repo.retiro(String(kerigma.id)))!.equipe;
  const dela = (p: typeof a) => e.find((x) => x.id === p.pessoa_id)!.funcoes;
  expect(dela(a)).toEqual([{ ministerioId: expect.any(String), nome: 'Música' }]);
  expect(dela(b)).toEqual([{ ministerioId: null, nome: 'Braço da fila' }]);
  expect(dela(c)).toEqual([]);
}, 60_000);
