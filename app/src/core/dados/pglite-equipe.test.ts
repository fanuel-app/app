import { beforeAll, describe, expect, it } from 'vitest';
import { RepositorioPGliteLocal } from './pglite-local';
import { gerarDatasetFicticio } from './seed-ficticio';
import { GRUPOS, type SlugGrupo } from './tipos';

const repo = new RepositorioPGliteLocal();
beforeAll(async () => {
  await repo.iniciar();
  await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
}, 120_000);

describe('equipe e ministérios', () => {
  it('cria, renomeia e encerra ministério, sem apagar o histórico', async () => {
    const id = await repo.criarMinisterio('perse', '  Teatro  ');
    let eq = await repo.equipeDoGrupo('perse', 2026);
    expect(eq.ministerios.find((m) => m.id === id)).toMatchObject({ nome: 'Teatro', tipo: 'outro', fixo: false });
    await expect(repo.criarMinisterio('perse', 'teatro')).rejects.toThrow(/Já existe/);
    await repo.renomearMinisterio(id, 'Teatro e dança');
    await repo.encerrarMinisterio(id, 2026);
    eq = await repo.equipeDoGrupo('perse', 2026);
    expect(eq.ministerios.find((m) => m.id === id)?.encerrado).toBe(true);
    await repo.reabrirMinisterio(id);
    expect((await repo.equipeDoGrupo('perse', 2026)).ministerios.find((m) => m.id === id)?.encerrado).toBe(false);
  });

  it('não encerra ministério fixo nem com gente dentro', async () => {
    const eq = await repo.equipeDoGrupo('crisma', 2026);
    const secretaria = eq.ministerios.find((m) => m.tipo === 'secretaria')!;
    await expect(repo.encerrarMinisterio(secretaria.id, 2026)).rejects.toThrow(/não pode ser encerrado/);
    const braco = eq.ministerios.find((m) => m.tipo === 'braco')!;
    expect(eq.membros.some((m) => m.ministerioId === braco.id)).toBe(true);
    await expect(repo.encerrarMinisterio(braco.id, 2026)).rejects.toThrow(/Ainda há/);
  });

  it('monta a equipe de um ano novo trazendo o anterior, e o Desfazer volta tudo', async () => {
    await repo.comecarAno(2027);
    expect(await repo.anos()).toContain(2027);
    expect((await repo.equipeDoGrupo('goff', 2027)).membros).toHaveLength(0);
    const candidatos = await repo.equipeDoAnoAnterior('goff', 2027);
    expect(candidatos.length).toBeGreaterThan(5);
    const escolhidos = candidatos.slice(0, 5);
    const antes = await repo.adicionarNaEquipe('goff', 2027, escolhidos.flatMap((c) => c.linhas.map((l) => ({ pessoaId: c.pessoaId, ...l }))));
    const depois = await repo.equipeDoGrupo('goff', 2027);
    expect(new Set(depois.membros.map((m) => m.pessoaId)).size).toBe(5);
    expect((await repo.equipeDoAnoAnterior('goff', 2027)).length).toBe(candidatos.length - 5);
    await repo.desfazerEquipe(antes);
    expect((await repo.equipeDoGrupo('goff', 2027)).membros).toHaveLength(0);
  });

  it('distribui quem veio sem ministério, muda o papel e tira da equipe', async () => {
    const [pessoa] = await repo.buscarParaEquipe('inter', 2027, 'a');
    expect(pessoa).toBeUndefined(); // menos de 2 letras: não busca
    const achadas = await repo.buscarParaEquipe('inter', 2027, 'ma');
    expect(achadas.length).toBeGreaterThan(0);
    const p = achadas[0];
    await repo.adicionarNaEquipe('inter', 2027, [{ pessoaId: p.id, ministerioId: null, papel: 'servo' }]);
    expect((await repo.buscarParaEquipe('inter', 2027, 'ma')).some((x) => x.id === p.id)).toBe(false);
    let eq = await repo.equipeDoGrupo('inter', 2027);
    const linha = eq.membros.find((m) => m.pessoaId === p.id)!;
    expect(linha.ministerioId).toBeNull();
    const musica = eq.ministerios.find((m) => m.tipo === 'musica')!;
    const midia = eq.ministerios.find((m) => m.tipo === 'midia')!;
    // "Sem ministério" vira Música (a mesma linha); depois entra também na Mídia (segunda linha)
    await repo.adicionarNaEquipe('inter', 2027, [{ pessoaId: p.id, ministerioId: musica.id, papel: 'servo' }]);
    await repo.adicionarNaEquipe('inter', 2027, [{ pessoaId: p.id, ministerioId: midia.id, papel: 'coord_ministerio' }]);
    eq = await repo.equipeDoGrupo('inter', 2027);
    expect(eq.membros.filter((m) => m.pessoaId === p.id).map((m) => m.ministerioId).sort()).toEqual([midia.id, musica.id].sort());
    // Mover a linha da Mídia para a Música: já está lá, então a linha some
    const daMidia = eq.membros.find((m) => m.pessoaId === p.id && m.ministerioId === midia.id)!;
    const antes = await repo.moverMembros('inter', 2027, [daMidia.id], musica.id);
    expect((await repo.equipeDoGrupo('inter', 2027)).membros.filter((m) => m.pessoaId === p.id)).toHaveLength(1);
    await repo.desfazerEquipe(antes);
    expect((await repo.equipeDoGrupo('inter', 2027)).membros.filter((m) => m.pessoaId === p.id)).toHaveLength(2);
    await repo.definirPapel('inter', 2027, [daMidia.id], 'coord_geral');
    expect((await repo.equipeDoGrupo('inter', 2027)).membros.find((m) => m.id === daMidia.id)?.papel).toBe('coord_geral');
    const saiu = await repo.tirarDaEquipe('inter', 2027, [p.id]);
    expect((await repo.equipeDoGrupo('inter', 2027)).membros.some((m) => m.pessoaId === p.id)).toBe(false);
    await repo.desfazerEquipe(saiu);
    expect((await repo.equipeDoGrupo('inter', 2027)).membros.filter((m) => m.pessoaId === p.id)).toHaveLength(2);
  });

  it('ano desfeito some do seletor: equipe tirada ou encontro apagado não contam', async () => {
    const [pessoa] = (await repo.equipeDoGrupo('goff', 2026)).membros;
    await repo.adicionarNaEquipe('goff', 2031, [{ pessoaId: pessoa.pessoaId, ministerioId: null, papel: 'servo' }]);
    expect(await repo.anos()).toContain(2031);
    await repo.tirarDaEquipe('goff', 2031, [pessoa.pessoaId]);
    expect(await repo.anos()).not.toContain(2031);

    const encontro = await repo.criarEncontro({ grupo: 'crisma', ano: 2032, data: '2032-03-07', formato: 'pregacao', nome: 'Encontro de teste', conteudo: null });
    expect(await repo.anos()).toContain(2032);
    await repo.apagarEncontro(encontro);
    expect(await repo.anos()).not.toContain(2032);
  });

  it('ministério encerrado não volta na equipe trazida do ano anterior', async () => {
    const eq = await repo.equipeDoGrupo('master', 2026);
    const min = eq.ministerios.find((m) => m.tipo === 'animacao')!;
    const gente = eq.membros.filter((m) => m.ministerioId === min.id);
    expect(gente.length).toBeGreaterThan(0);
    // O ano de 2027 do Master está vazio; o ministério é encerrado por não ter ninguém em 2027.
    await repo.encerrarMinisterio(min.id, 2027);
    const candidatos = await repo.equipeDoAnoAnterior('master', 2027);
    const c = candidatos.find((x) => gente.some((g) => g.pessoaId === x.pessoaId))!;
    expect(c.linhas.every((l) => l.ministerioId !== min.id)).toBe(true);
    await repo.reabrirMinisterio(min.id);
  });
});

describe('montar o ano (Núcleo)', () => {
  it('mostra quem serviu, quem conduziu célula e quem é servo novo pelas células', async () => {
    await repo.comecarAno(2027);
    const lista = await repo.montagemDoAno(2027);
    expect(lista.some((p) => p.antes.length > 0)).toBe(true);
    const novos = lista.filter((p) => p.novo);
    expect(novos.length).toBeGreaterThan(10);
    // Quem conduziu célula e só serviu no ministério Células é "novo"
    for (const n of novos) expect(n.conduziuCelula).toBe(true);
    const r = await repo.resumoEquipes(2027);
    expect(r).toHaveLength(6);
  });

  it('com ids, devolve só essas pessoas; o filtro "conduziu célula" acha os condutores', async () => {
    const condutores = await repo.buscarPorCondicoes([{ tipo: 'conduziu_celula', ano: 2026 }]);
    expect(condutores.length).toBeGreaterThan(50);
    const lista = await repo.montagemDoAno(2027, condutores.slice(0, 3).map((p) => p.pessoaId));
    expect(lista).toHaveLength(3);
    expect(lista.every((p) => p.conduziuCelula)).toBe(true);
  });

  it('filtro por ministério acha quem serviu nele no ano, num grupo ou em todos', async () => {
    const naSecretaria = async (g: SlugGrupo) => {
      const eq = await repo.equipeDoGrupo(g, 2026);
      const sec = eq.ministerios.find((m) => m.nome === 'Secretaria');
      return eq.membros.filter((m) => m.ministerioId === sec?.id).map((m) => m.pessoaId);
    };
    const ids = (l: { pessoaId: string }[]) => [...new Set(l.map((p) => p.pessoaId))].sort();
    const daPerse = await repo.buscarPorCondicoes([{ tipo: 'no_ministerio', grupo: 'perse', ministerio: 'secretaria', ano: 2026 }]);
    expect(ids(daPerse)).toEqual([...new Set(await naSecretaria('perse'))].sort());
    const todas = (await Promise.all(GRUPOS.map((g) => naSecretaria(g.slug)))).flat();
    const deTodos = await repo.buscarPorCondicoes([{ tipo: 'no_ministerio', grupo: 'todos', ministerio: 'Secretaria', ano: 2026 }]);
    expect(ids(deTodos)).toEqual([...new Set(todas)].sort());
    expect(ids(deTodos).length).toBeGreaterThan(ids(daPerse).length);
  });

  it('concluir e reabrir a montagem do ano', async () => {
    await repo.comecarAno(2027);
    expect(await repo.montagemConcluida(2027)).toBe(false);
    await repo.concluirMontagem(2027, true);
    expect(await repo.montagemConcluida(2027)).toBe(true);
    await repo.concluirMontagem(2027, false);
    expect(await repo.montagemConcluida(2027)).toBe(false);
  });
});
