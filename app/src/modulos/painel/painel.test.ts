import { describe, expect, it } from 'vitest';
import { RepositorioPGliteLocal } from '../../core/dados/pglite-local';
import { gerarDatasetFicticio } from '../../core/dados/seed-ficticio';
import { agrupar, bairros, filtrar, idades, media, motivos, presencaPorDivisao, presencaPorEncontro, recente, retiros, saidasPorMes, turma } from './regras';

describe('agrupar', () => {
  it('junta acento e maiúscula, põe o resto em Outros e os vazios no fim', () => {
    expect(agrupar(['Sion', 'SION ', 'Lourdes', null, ''], 8)).toEqual([{ chave: 'sion', rotulo: 'Sion', valor: 2 }, { chave: 'lourdes', rotulo: 'Lourdes', valor: 1 }, { chave: 'vazio*', rotulo: 'Não informado', valor: 2 }]);
    const r = agrupar(['a', 'a', 'b', 'b', 'c', 'd', 'e'], 2);
    expect(r.map((x) => [x.rotulo, x.valor])).toEqual([['a', 2], ['b', 2], ['Outros', 3]]);
    expect(agrupar(['Não informou', null], 8, 'Não informou')).toEqual([{ chave: 'vazio*', rotulo: 'Não informou', valor: 2 }]);
  });
});

describe('números do painel, contra a contagem dos dados', () => {
  it('turma, presença, saídas, idade, bairro e retiros batem', async () => {
    const ds = gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') });
    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    await repo.carregarDataset(ds);
    const d = { ...(await repo.painel('crisma', 2026)), hoje: '2026-11-29' };
    expect(turma(d)).toEqual({ entraram: 653, atual: 544, sairam: 109, crismaram: 0 });

    // presença: um encontro contado direto do gerador
    const pres = presencaPorEncontro(d);
    const ev = pres[10];
    const linhas = ds.presencas.filter((x) => x.evento_id === ev.id);
    expect([ev.vieram, ev.total]).toEqual([linhas.filter((x) => x.status === 'presente' || x.status === 'atraso').length, linhas.length]);
    expect(pres.filter((x) => x.retiro).map((x) => x.titulo)).toEqual(['Retiro Kerigma', 'Retiro Jovens Sarados']);
    expect(recente(pres).agora).toBeCloseTo((await repo.resumoGrupo('crisma', 2026)).presencaMediaRecente!, 10);
    expect(media(pres)).toBeGreaterThan(0.5);

    // por casa: a soma das casas é a turma
    const casas = presencaPorDivisao(d);
    expect(casas.map((c) => c.rotulo)).toEqual(['Cruz', 'Eucaristia', 'Juventude', 'Virgem Maria']);
    const soma = casas.map((c) => turma(filtrar(d, c.chave)).atual).reduce((a, b) => a + b);
    expect(soma).toBe(544);
    const cruz = filtrar(d, 'Cruz');
    expect(recente(presencaPorEncontro(cruz)).agora).toBeCloseTo(casas[0].valor, 10);

    const s = saidasPorMes(d, 2026);
    expect(s.meses).toHaveLength(11);
    expect(s.meses.reduce((t, m) => t + m.valor, 0) + s.semData).toBe(109);
    expect(motivos(d).reduce((t, m) => t + m.valor, 0)).toBe(109);
    const i = idades(d);
    expect(i.itens.reduce((t, m) => t + m.valor, 0) + i.semIdade).toBe(544);
    expect(bairros(d).reduce((t, m) => t + m.valor, 0)).toBe(544);

    // retiros: contado direto do gerador
    const ids = new Set(d.eventos.filter((e) => e.tipo === 'retiro').map((e) => e.id));
    const ativos = new Set(ds.crisma_matriculas.filter((m) => m.status === 'ativo').map((m) => m.pessoa_id));
    const n = new Map<unknown, number>();
    for (const p of ds.presencas) if (ids.has(String(p.evento_id)) && p.status === 'presente' && ativos.has(p.pessoa_id)) n.set(p.pessoa_id, (n.get(p.pessoa_id) ?? 0) + 1);
    const r = retiros(d);
    expect(r.itens.find((x) => x.chave === 'Fez os dois')!.valor).toBe([...n.values()].filter((x) => x === 2).length);
    expect(r.itens.reduce((t, x) => t + x.valor, 0)).toBe(544);
    expect(r.itens[r.itens.length - 1].chave).toBe('Nenhum');
    // antes do segundo retiro, ele não é cobrado
    expect(retiros({ ...d, hoje: '2026-06-01' })).toMatchObject({ nomes: ['Kerigma'], futuros: ['Jovens Sarados'] });

    // só inscrito (planilha conectada) não conta como "fez"
    const alvo = r.itens.find((x) => x.chave === 'Nenhum')!.pessoas[0];
    const ret = (await repo.retiros()).find((x) => x.grupo === 'crisma' && x.ano === 2026)!;
    await repo.importar({ grupo: 'crisma', ano: 2026, arquivo: 'x', assinatura: 'x', mapeamento: {}, retiro: { eventoId: ret.id, tipo: 'participante' }, linhas: [{ linha: 2, dados: { nome: alvo.nome }, decisao: { tipo: 'atualizar', pessoaId: alvo.id } }] });
    expect((await repo.painel('crisma', 2026)).pessoas.find((p) => p.id === alvo.id)!.retiros).toEqual([]);

    const d25 = await repo.painel('crisma', 2025);
    expect(turma(d25)).toMatchObject({ sairam: 0 });
    expect(presencaPorEncontro(d25)).toEqual([]);
    expect(recente([])).toEqual({ agora: null, antes: null });

    // início e painel contam igual, também quando alguém é apagado
    const alguem = d.pessoas.find((p) => p.situacao === 'ativo')!;
    await repo.apagarPessoa(alguem.id);
    const depois = { ...(await repo.painel('crisma', 2026)), hoje: '2026-11-29' };
    const inicio = await repo.resumoGrupo('crisma', 2026);
    expect([turma(depois).atual, inicio.participantesAtivos]).toEqual([543, 543]);
    expect(recente(presencaPorEncontro(depois)).agora).toBeCloseTo(inicio.presencaMediaRecente!, 10);
    expect((await repo.resumoGrupo('perse', 2026)).participantesAtivos).toBe(0);
  }, 120_000);
});
