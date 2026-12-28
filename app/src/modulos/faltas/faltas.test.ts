import { describe, expect, it } from 'vitest';
import { RepositorioPGliteLocal } from '../../core/dados/pglite-local';
import { statusDeFalta } from '../../core/dados/base';
import { gerarDatasetFicticio } from '../../core/dados/seed-ficticio';
import { podeVerPresenca } from '../../core/permissoes/perfis';
import { acompanhamento, faixaDe, faixasDe } from './regras';

describe('faixas e acompanhamento', () => {
  const faixas = faixasDe([5, 10], 3);
  it('cada pessoa fica só na faixa mais grave', () => {
    expect(faixas.map((f) => f.nome)).toEqual(['Mais de 10', 'Mais de 5', '5 faltas', '3 seguidas']);
    const de = (faltas: number, seguidas = 0) => faixaDe({ faltas, seguidas }, faixas)?.nome ?? null;
    expect([de(2), de(3, 3), de(4, 3), de(5, 5), de(6), de(10), de(11, 4)]).toEqual([null, '3 seguidas', '3 seguidas', '5 faltas', 'Mais de 5', 'Mais de 5', 'Mais de 10']);
    expect(faixasDe([], null)).toEqual([]);
  });
  it('quem falta depois do contato volta para a lista', () => {
    const a = (faltas: number, resultado?: 'feito' | 'sem_resposta' | 'retornar' | 'dispensado', faltasNaEpoca = 5) =>
      acompanhamento({ faltas, ultimoContato: resultado ? { data: '2026-11-01', resultado, faltasNaEpoca, feitoPor: null } : null });
    expect([a(5), a(5, 'feito'), a(6, 'feito'), a(5, 'sem_resposta'), a(5, 'retornar'), a(9, 'dispensado')]).toEqual(['contatar', 'contatado', 'de_novo', 'tentar', 'tentar', 'dispensado']);
  });
  it('o painel e o aviso de saída: só secretaria e coordenações gerais', () => {
    expect(podeVerPresenca({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'secretaria' }, 'crisma')).toBe(true);
    expect(podeVerPresenca({ tipo: 'coord_geral', grupo: 'crisma' }, 'crisma')).toBe(true);
    expect(podeVerPresenca({ tipo: 'coord_geral', grupo: 'perse' }, 'crisma')).toBe(false);
    expect(podeVerPresenca({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'acolhida' }, 'crisma')).toBe(false);
    expect(podeVerPresenca({ tipo: 'coord_geral', grupo: 'perse' }, 'perse')).toBe(false);
  });
});

describe('saída e faltas no repositório', () => {
  it('na Crisma, de 2026 em diante, justificada conta como falta', async () => {
    expect(statusDeFalta('crisma', 2025)).toEqual(['falta']);
    expect(statusDeFalta('crisma', 2027)).toEqual(['falta', 'justificada']);
    expect(statusDeFalta('goff', 2026)).toEqual(['falta']);
    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
    const z = (await repo.faltas('crisma', 2026)).pessoas.find((q) => q.faltas === 0 && q.justificadas === 0)!;
    const [ultimo] = (await repo.encontros('crisma', 2026)).filter((e) => e.data < '2026-11-29');
    await repo.marcarPresencas(ultimo.id, [{ pessoaId: z.id, status: 'justificada' }]);
    expect((await repo.faltas('crisma', 2026)).pessoas.find((q) => q.id === z.id)).toMatchObject({ faltas: 1, seguidas: 1, justificadas: 1 });
    expect((await repo.ficha(z.id, 2026, 'crisma'))!.presenca).toMatchObject({ faltas: 1, justificadas: 1, justificadaConta: true });

    // Intercâmbio guarda as faltas até o dia da saída, com a mesma regra (justificada conta); as de depois ficam de fora.
    const w = (await repo.faltas('crisma', 2026)).pessoas.find((q) => q.id !== z.id && q.faltas === 0 && q.justificadas === 0)!;
    const [depois, dia, antes] = (await repo.encontros('crisma', 2026)).filter((e) => e.data < '2026-11-29');
    await repo.marcarPresencas(antes.id, [{ pessoaId: w.id, status: 'falta' }]);
    await repo.marcarPresencas(dia.id, [{ pessoaId: w.id, status: 'justificada' }]);
    await repo.marcarPresencas(depois.id, [{ pessoaId: w.id, status: 'falta' }]);
    await repo.marcarSaida(w.id, 'crisma', 2026, { intercambio: true, data: dia.data, motivo: null });
    expect((await repo.ficha(w.id, 2026, 'crisma'))!.turma).toEqual({ situacao: 'saiu', intercambio: true, data: dia.data, motivo: null, faltas: 2 });
    // Quem só saiu (sem intercâmbio) não tem faltas guardadas.
    await repo.marcarSaida(w.id, 'crisma', 2026, { intercambio: false, data: dia.data, motivo: 'Mudou de cidade' });
    expect((await repo.ficha(w.id, 2026, 'crisma'))!.turma).toMatchObject({ motivo: 'Mudou de cidade', faltas: null });
  }, 120_000);

  it('bate com "em risco", tira quem saiu, volta, e registra contatos', async () => {
    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
    const faixas = faixasDe([5, 10], 3);
    const p = await repo.faltas('crisma', 2026);
    expect(p).toMatchObject({ por: 'casa', seguidas: 3, faixas: [5, 10] });
    const acima = p.pessoas.filter((x) => x.faltas > 5).length;
    expect(acima).toBe((await repo.resumoGrupo('crisma', 2026)).emRisco);
    // três faltas nos três últimos encontros, para quem tinha uma só
    const z = p.pessoas.find((q) => q.faltas === 1 && q.seguidas === 0)!;
    const tres = (await repo.encontros('crisma', 2026)).filter((e) => e.data < '2026-11-29').slice(0, 3);
    for (const e of tres) await repo.marcarPresencas(e.id, [{ pessoaId: z.id, status: 'falta' }]);
    const z2 = (await repo.faltas('crisma', 2026)).pessoas.find((q) => q.id === z.id)!;
    expect([z2.seguidas >= 3, faixaDe(z2, faixas)?.chave]).toEqual([true, 'seguidas']);

    const x = p.pessoas[0];
    expect((await repo.ficha(x.id, 2026, 'crisma'))!.turma).toEqual({ situacao: 'ativo', intercambio: false, data: null, motivo: null, faltas: null });
    const antes = await repo.resumoGrupo('crisma', 2026);
    // Intercâmbio: o motivo é o próprio intercâmbio (o informado é ignorado).
    await repo.marcarSaida(x.id, 'crisma', 2026, { intercambio: true, data: '2026-11-20', motivo: 'Outro motivo' });
    expect((await repo.ficha(x.id, 2026, 'crisma'))!.turma).toMatchObject({ situacao: 'saiu', intercambio: true, data: '2026-11-20', motivo: null });
    expect((await repo.faltas('crisma', 2026)).pessoas.some((y) => y.id === x.id)).toBe(false);
    const depois = await repo.resumoGrupo('crisma', 2026);
    expect([depois.participantesAtivos, depois.sairam, depois.emRisco]).toEqual([antes.participantesAtivos - 1, antes.sairam + 1, antes.emRisco - 1]);
    const e29 = (await repo.encontros('crisma', 2026)).find((e) => e.data === '2026-11-29')!;
    expect((await repo.chamada(e29.id))!.pessoas.some((y) => y.id === x.id)).toBe(false);
    const linha = (await repo.pessoasDoGrupo('crisma', 2026)).find((y) => y.id === x.id)!;
    expect(linha).toMatchObject({ situacao: 'saiu', saida: { data: '2026-11-20', motivo: null } });
    await repo.voltarParaTurma(x.id, 'crisma', 2026);
    expect((await repo.ficha(x.id, 2026, 'crisma'))!.turma).toMatchObject({ situacao: 'ativo', faltas: null });
    expect((await repo.resumoGrupo('crisma', 2026)).participantesAtivos).toBe(antes.participantesAtivos);

    // outros grupos, e quem não é da turma ou já crismou
    const id = await repo.criarPessoa({ nome: 'Pessoa Inventada' }, 'goff', 2026);
    await repo.marcarSaida(id, 'goff', 2026, { intercambio: false, data: '2026-10-01', motivo: null });
    expect((await repo.ficha(id, 2026, 'goff'))!.turma?.situacao).toBe('saiu');
    await expect(repo.marcarSaida(id, 'crisma', 2026, { intercambio: false, data: '2026-10-01', motivo: null })).rejects.toThrow(/não está na turma/);
    const crismado = (await repo.buscarPorCondicoes([{ tipo: 'crismou', ano: 2025 }]))[0];
    await expect(repo.marcarSaida(crismado.pessoaId, 'crisma', 2025, { intercambio: false, data: '2025-10-01', motivo: null })).rejects.toThrow();

    const c = await repo.registrarContato({ pessoaId: x.id, grupo: 'crisma', ano: 2026, data: '2026-11-29', resultado: 'feito', quem: 'responsavel_1', meio: 'whatsapp', observacao: ' ok ', feitoPor: 'Servo Inventado', faltasNaEpoca: x.faltas });
    const y = (await repo.faltas('crisma', 2026)).pessoas.find((z) => z.id === x.id)!;
    expect(acompanhamento(y)).toBe('contatado');
    expect(await repo.contatos(x.id, 'crisma', 2026)).toMatchObject([{ quem: 'responsavel_1', observacao: 'ok', feitoPor: 'Servo Inventado' }]);
    await repo.marcarPresencas(e29.id, [{ pessoaId: x.id, status: 'falta' }]);
    expect((await repo.contatos(x.id, 'crisma', 2026))[0].faltasNaEpoca).toBe(x.faltas);
    await repo.apagarContato(c);
    expect(await repo.contatos(x.id, 'crisma', 2026)).toEqual([]);
    const copia = await repo.exportarTudo();
    expect(copia.tabelas.contatos_familia).toHaveLength(1);
  }, 120_000);
});
