import { describe, expect, it } from 'vitest';
import { hojeIso } from '../../core/datas';
import { RepositorioPGliteLocal } from '../../core/dados/pglite-local';
import { gerarDatasetFicticio } from '../../core/dados/seed-ficticio';
import type { PessoaChamada } from '../../core/dados/tipos';
import { alertaFaltas, aoTocar, divisoes, juntar, resumir } from './regras';

describe('regras da chamada', () => {
  it('um toque, alertas e junção das marcas', () => {
    expect([null, 'falta', 'presente', 'atraso', 'justificada'].map((s) => [aoTocar(s as never, false), aoTocar(s as never, true)])).toEqual([['falta', 'falta'], [null, 'presente'], ['falta', 'falta'], [null, 'presente'], [null, 'presente']]);
    const a = (faltas: number, seguidas: number) => alertaFaltas({ faltas, seguidas }, 5, 3);
    expect(a(0, 0)).toBeNull();
    expect(a(2, 2)).toEqual({ texto: '2 faltas', nivel: 'nada' });
    expect(a(3, 3)).toEqual({ texto: '3 faltas (3 seguidas)', nivel: 'atencao' });
    expect(a(5, 0)?.nivel).toBe('atencao');
    expect(a(6, 0)?.nivel).toBe('grave');
    expect(juntar([{ pessoaId: 'a', status: 'presente' }], [{ pessoaId: 'a', status: null }, { pessoaId: 'b', status: 'falta' }])).toHaveLength(2);
    expect(divisoes([{ divisao: 'Sem casa' }, { divisao: 'Célula 10' }, { divisao: 'Célula 2' }] as PessoaChamada[]).map((d) => d.nome)).toEqual(['Célula 2', 'Célula 10', 'Sem casa']);
    expect(hojeIso(new Date(2026, 10, 29, 22, 30))).toBe('2026-11-29');
  });
});

describe('chamada no repositório', () => {
  it('lista por casa, marca, desmarca, conta faltas e protege o encontro com chamada', async () => {
    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
    const lista = await repo.encontros('crisma', 2026);
    expect(lista.filter((e) => e.tipo === 'retiro').map((e) => e.nome).sort()).toEqual(['Jovens Sarados', 'Kerigma']);
    const dia29 = lista.find((e) => e.data === '2026-11-29')!;
    expect(dia29).toMatchObject({ marcados: 0, semMarcar: 544 });

    const c = (await repo.chamada(dia29.id))!;
    expect(c).toMatchObject({ por: 'casa', limiteFaltas: 5, alertaSeguidas: 3 });
    expect(c.pessoas).toHaveLength(544);
    expect(divisoes(c.pessoas).map((d) => d.nome)).toEqual(['Cruz', 'Eucaristia', 'Juventude', 'Virgem Maria']);
    expect(c.pessoas.every((p) => p.cor && !p.cor.includes('escuro'))).toBe(true);

    const [a, b, d] = c.pessoas;
    const t0 = Date.now();
    await repo.marcarPresencas(dia29.id, c.pessoas.map((p) => ({ pessoaId: p.id, status: 'falta' })));
    expect(Date.now() - t0).toBeLessThan(5000);
    await repo.marcarPresencas(dia29.id, [{ pessoaId: a.id, status: 'atraso' }, { pessoaId: b.id, status: 'justificada', motivo: 'Consulta' }, { pessoaId: d.id, status: null }]);
    const c2 = (await repo.chamada(dia29.id))!;
    const de = (id: string) => c2.pessoas.find((p) => p.id === id)!;
    expect([de(a.id).status, de(b.id).status, de(b.id).motivo, de(d.id).status]).toEqual(['atraso', 'justificada', 'Consulta', null]);
    expect(resumir(c2.pessoas)).toEqual({ total: 544, presentes: 1, faltas: 541, justificadas: 1, semMarcar: 1 });
    expect((await repo.encontros('crisma', 2026)).find((e) => e.id === dia29.id)).toMatchObject({ presentes: 1, marcados: 543, semMarcar: 1 });
    // chamada começada e não salva (só faltas) não derruba a presença recente
    const antesMedia = (await repo.resumoGrupo('crisma', 2026)).presencaMediaRecente;
    expect(antesMedia).toBeGreaterThan(0.8);
    // desmarcar e marcar de novo aproveita a mesma linha
    await repo.marcarPresencas(dia29.id, [{ pessoaId: d.id, status: 'presente' }]);
    expect((await repo.chamada(dia29.id))!.pessoas.find((p) => p.id === d.id)!.status).toBe('presente');
    await expect(repo.apagarData(dia29.id)).rejects.toThrow(/já tem chamada/);

    // encontro novo: a falta do dia 29 entra na conta, e as seguidas zeram com presença
    const novo = { tipo: 'encontro' as const, grupo: 'crisma' as const, ano: 2026, data: '2026-12-30', nome: 'Encontro de domingo', formato: 'pregacao' as const };
    const id = await repo.salvarData({ ...novo, conteudo: 'Pregação: Teste', pregador: 'Pregador Fictício' });
    const c3 = (await repo.chamada(id))!;
    expect(c3.pregador).toBe('Pregador Fictício');
    const e = c.pessoas[10];
    const depois = c3.pessoas.find((p) => p.id === e.id)!;
    expect(depois.faltas).toBe(e.faltas + 1);
    expect(depois.seguidas).toBe(e.seguidas + 1);
    expect(c3.pessoas.find((p) => p.id === d.id)!.seguidas).toBe(0);
    await expect(repo.salvarData(novo)).rejects.toThrow(/Já existe/);
    await repo.apagarData(id);
    expect(await repo.chamada(id)).toBeNull();
    await repo.restaurarData(id);
    expect(await repo.chamada(id)).not.toBeNull();

    // encontro antigo mostra também quem saiu depois
    const antigo = (await repo.chamada(lista[lista.length - 1].id))!;
    expect(antigo.pessoas.some((p) => p.saiu && p.status)).toBe(true);
  }, 120_000);
});
