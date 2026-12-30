import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RepositorioPGliteLocal } from '../../core/dados/pglite-local';
import type { DataDoCronograma, NovaData } from '../../core/dados/tipos';
import { apoioDaData, apoioDoPeriodo, conteudoDoEncontro, emDestaque, nomeDoSemestre, porMes, separar, temaDoEncontro, tituloDaData } from './regras';

const data = (d: Partial<DataDoCronograma>): DataDoCronograma => ({ id: d.data ?? 'x', tipo: 'encontro', data: '2026-03-01', dataFim: null, formato: null, nome: 'Encontro de domingo', conteudo: null, pregador: null, local: null, comentario: null, emUso: false, ...d });

describe('regras do cronograma', () => {
  it('título e apoio dizem o que é, sem repetir', () => {
    expect(tituloDaData(data({}))).toBe('Encontro de domingo');
    expect(tituloDaData(data({ pregador: 'João Exemplo' }))).toBe('Pregação');
    expect(tituloDaData(data({ conteudo: 'Pregação: Igreja' }))).toBe('Pregação: Igreja');
    expect([tituloDaData(data({ tipo: 'sem_encontro', nome: 'Férias' })), apoioDaData(data({ tipo: 'sem_encontro', nome: 'Férias', dataFim: '2026-01-31' })), apoioDaData(data({ tipo: 'sem_encontro', nome: 'Sem encontro' }))]).toEqual(['Férias', 'até 31 de janeiro', '']);
    expect([tituloDaData(data({ tipo: 'sem_encontro', nome: 'Recesso' })), apoioDaData(data({ tipo: 'sem_encontro', nome: 'Recesso' }))]).toEqual(['Sem encontro', 'Recesso']);
    expect(tituloDaData(data({ tipo: 'retiro', nome: 'Kerigma' }))).toBe('Retiro Kerigma');
    expect(tituloDaData(data({ tipo: 'retiro', nome: 'Retiro 1º semestre' }))).toBe('Retiro 1º semestre');
    expect(['2026-06-30', '2026-07-01', ''].map(nomeDoSemestre)).toEqual(['Retiro 1º semestre', 'Retiro 2º semestre', '']);
    expect(apoioDaData(data({ tipo: 'retiro', nome: 'Kerigma', dataFim: '2026-05-03', local: 'Sítio' }))).toBe('até 3 de maio · Sítio');
    expect(apoioDoPeriodo(data({ tipo: 'retiro', nome: 'Kerigma', data: '2026-05-01', dataFim: '2026-05-03', local: 'Sítio' }))).toBe('1 a 3 de maio');
    expect(['Férias', 'Recesso'].map((nome) => apoioDoPeriodo(data({ tipo: 'sem_encontro', nome, data: '2026-01-01', dataFim: '2026-02-11' })))).toEqual(['1 de janeiro a 11 de fevereiro', 'Recesso · 1 de janeiro a 11 de fevereiro']);
    expect(apoioDaData(data({ tipo: 'reuniao', nome: 'Reunião equipe' }))).toBe('');
    expect(apoioDaData(data({ tipo: 'reuniao', nome: 'Avaliar o retiro' }))).toBe('Reunião equipe');
    expect(apoioDaData(data({ tipo: 'celebracao', nome: 'Missa de envio' }))).toBe('Celebração');
  });

  it('separa o que falta do que passou: o retiro em andamento ainda não passou', () => {
    const datas = [data({ data: '2026-02-08' }), data({ data: '2026-05-01', dataFim: '2026-05-03' }), data({ data: '2026-05-10' }), data({ data: '2026-06-07' })];
    const s = separar([data({ data: '2026-01-04' }), ...datas], '2026-05-02');
    expect(s.proximas.map((d) => d.data)).toEqual(['2026-05-01', '2026-05-10', '2026-06-07']);
    expect(s.passadas.map((d) => d.data)).toEqual(['2026-02-08', '2026-01-04']);
    expect(porMes(s.proximas).map((m) => [m.mes, m.datas.length])).toEqual([['2026-05', 2], ['2026-06', 1]]);
  });

  it('o destaque é o próximo encontro ou retiro, não a reunião nem o feriado', () => {
    const datas = [data({ tipo: 'sem_encontro', data: '2026-05-03' }), data({ tipo: 'reuniao', data: '2026-05-05' }), data({ data: '2026-05-10' })];
    expect(emDestaque(datas)?.data).toBe('2026-05-10');
    expect(emDestaque(datas.slice(0, 2))).toBeUndefined();
  });

  it('o tema vai e volta do jeito que é guardado', () => {
    expect([conteudoDoEncontro('pregacao', ' Igreja '), conteudoDoEncontro('salinhas', ''), conteudoDoEncontro('salinhas', 'Fé'), conteudoDoEncontro('pregacao', ''), conteudoDoEncontro(null, 'Amizade')]).toEqual(['Pregação: Igreja', 'Salinha', 'Salinha: Fé', null, 'Amizade']);
    expect(['Pregação: Igreja', 'Salinha', 'Salinha: Fé', null, 'Amizade'].map(temaDoEncontro)).toEqual(['Igreja', '', 'Fé', '', 'Amizade']);
  });
});

describe('cronograma no repositório', () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-05-02T12:00:00') }); });
  afterEach(() => { vi.useRealTimers(); });

  it('cria, edita e apaga datas de todos os tipos, e protege as que têm chamada ou inscrições', async () => {
    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    const salvar = (n: Partial<NovaData> & Pick<NovaData, 'tipo' | 'data' | 'nome'>, id?: string) => repo.salvarData({ grupo: 'goff', ano: 2026, ...n }, id);
    const encontro = await salvar({ tipo: 'encontro', data: '2026-06-05', nome: 'Encontro de sexta', conteudo: 'Amizade', pregador: 'Ana Exemplo' });
    const retiro = await salvar({ tipo: 'retiro', data: '2026-05-01', dataFim: '2026-05-03', nome: 'Retiro Goff 1', local: 'Sítio' });
    await salvar({ tipo: 'reuniao', data: '2026-05-02', nome: 'Reunião de servos' });
    await salvar({ tipo: 'celebracao', data: '2026-08-15', nome: 'Missa' });
    await salvar({ tipo: 'acao', data: '2026-07-11', nome: 'Visita ao asilo' });
    expect((await repo.cronograma('goff', 2026)).filter((d) => d.tipo !== 'encontro').map((d) => d.tipo)).toEqual(['retiro', 'reuniao', 'acao', 'celebracao']);
    // o Início mostra o retiro que está acontecendo, não a reunião
    expect((await repo.resumoGrupo('goff', 2026)).proximaData).toMatchObject({ id: retiro, tipo: 'retiro', dataFim: '2026-05-03' });
    // o retiro criado aqui aparece na aba Retiros
    expect((await repo.retiros()).map((r) => r.nome)).toEqual(['Retiro Goff 1']);

    await expect(salvar({ tipo: 'encontro', data: '2026-06-05', nome: 'Outro' })).rejects.toThrow(/Já existe um encontro/);
    expect((await repo.retiros()).find((r) => r.id === retiro)).toMatchObject({ nome: 'Retiro Goff 1', data: '2026-05-01', participantes: 0 });
    await expect(salvar({ tipo: 'retiro', data: '2026-09-04', nome: 'retiro goff 1' })).rejects.toThrow(/Já existe um retiro/);

    await salvar({ tipo: 'encontro', data: '2026-06-05', nome: 'Encontro de sexta', conteudo: 'Perdão', pregador: '', comentario: 'Trazer a Bíblia' }, encontro);
    expect((await repo.cronograma('goff', 2026)).find((d) => d.id === encontro)).toMatchObject({ conteudo: 'Perdão', pregador: null, comentario: 'Trazer a Bíblia', emUso: false });
    await repo.apagarData(encontro);
    expect((await repo.cronograma('goff', 2026)).some((d) => d.id === encontro)).toBe(false);
    await repo.restaurarData(encontro);
    expect((await repo.cronograma('goff', 2026)).some((d) => d.id === encontro)).toBe(true);

    const pessoa = await repo.criarPessoa({ nome: 'Pessoa Inventada' }, 'crisma', 2026);
    const domingo = { grupo: 'crisma', tipo: 'encontro', nome: 'Encontro de domingo' } as const;
    const comChamada = await salvar({ ...domingo, data: '2026-04-26' });
    await repo.marcarPresencas(comChamada, [{ pessoaId: pessoa, status: 'presente' }]);
    expect((await repo.cronograma('crisma', 2026))[0].emUso).toBe(true);
    await expect(repo.apagarData(comChamada)).rejects.toThrow(/já tem chamada/);
    await expect(salvar({ ...domingo, data: '2026-05-09' }, comChamada)).rejects.toThrow(/já tem chamada/);
    await salvar({ ...domingo, data: '2026-04-19', conteudo: 'Pregação: Igreja' }, comChamada);
    expect((await repo.encontros('crisma', 2026)).find((e) => e.id === comChamada)).toMatchObject({ data: '2026-04-19', conteudo: 'Pregação: Igreja', presentes: 1 });
  }, 120_000);

  it('o ano já nasce com os encontros no dia de cada grupo; dá para marcar que não vai ter', async () => {
    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    await repo.comecarAno(2026);
    await repo.comecarAno(2027);
    await repo.comecarAno(2025);
    const dias = async (g: 'perse' | 'crisma' | 'goff' | 'master' | 'inter' | 'acorda', ano: number) => (await repo.cronograma(g, ano)).filter((d) => d.tipo === 'encontro').map((d) => d.data);
    const primeiros = await Promise.all((['perse', 'master', 'goff', 'crisma'] as const).map(async (g) => (await dias(g, 2027))[0]));
    expect(primeiros).toEqual(['2027-01-05', '2027-01-06', '2027-01-07', '2027-01-03']);
    expect(await dias('crisma', 2027)).toHaveLength(52); // nos feriados também: quem decide é o grupo
    expect((await dias('crisma', 2026))[0]).toBe('2026-05-03'); // o que já passou não é inventado
    expect([await dias('crisma', 2025), await dias('inter', 2027), await dias('acorda', 2027)]).toEqual([[], [], []]);

    // completar um encontro e entrar em férias: some do cronograma, da chamada e do Início, e volta com o tema
    const primeiro = (await repo.cronograma('crisma', 2027))[0];
    const base = { grupo: 'crisma', ano: 2027 } as const;
    await repo.salvarData({ ...base, tipo: 'encontro', data: primeiro.data, nome: primeiro.nome, conteudo: 'Pregação: Igreja' }, primeiro.id);
    const ferias = await repo.salvarData({ ...base, tipo: 'sem_encontro', data: '2027-01-03', dataFim: '2027-01-31', nome: 'Férias' });
    expect((await dias('crisma', 2027))[0]).toBe('2027-02-07');
    expect((await repo.encontros('crisma', 2027)).reverse()[0].data).toBe('2027-02-07');
    expect((await repo.resumoGrupo('crisma', 2027)).proximaData?.data).toBe('2027-02-07');
    await expect(repo.salvarData({ ...base, tipo: 'encontro', data: '2027-01-10', nome: 'x' })).rejects.toThrow(/sem encontro/);
    await expect(repo.salvarData({ ...base, tipo: 'sem_encontro', data: '2027-01-10', nome: 'Feriado' })).rejects.toThrow(/Já tem férias/);
    // férias não se cruzam: nem por dentro, nem por fora, nem só na ponta. Encostar pode, e salvar sem mudar os dias também.
    const outras = (data: string, dataFim: string, id?: string) => repo.salvarData({ ...base, tipo: 'sem_encontro', data, dataFim, nome: 'Férias' }, id);
    for (const [de, ate] of [['2027-01-10', '2027-01-12'], ['2027-01-01', '2027-02-11'], ['2027-01-31', '2027-02-05']]) {
      await expect(outras(de, ate)).rejects.toThrow('Já tem férias marcadas: 3 a 31 de janeiro.');
    }
    await repo.apagarData(await outras('2027-02-01', '2027-02-02'));
    await outras('2027-01-03', '2027-01-31', ferias);
    await repo.apagarData(ferias);
    expect((await repo.cronograma('crisma', 2027))[0]).toMatchObject({ id: primeiro.id, conteudo: 'Pregação: Igreja' });

    // no retiro não tem encontro
    await repo.salvarData({ ...base, tipo: 'retiro', data: '2027-04-30', dataFim: '2027-05-02', nome: 'Retiro 1º semestre' });
    const doKerigma = async () => (await repo.retiros()).find((r) => r.grupo === 'crisma' && r.ano === 2027)!;
    const mudar = async (nome: string) => repo.salvarData({ ...base, tipo: 'retiro', data: '2027-04-30', dataFim: '2027-05-02', nome }, (await doKerigma()).id);
    // Sem nome no começo: ao ganhar um, vira aquele retiro, com as regras dele. Depois, mudar o nome não muda mais isso.
    expect((await doKerigma()).serie).toMatch(/semestre/);
    await mudar('Retiro Kerigma');
    // "Retiro" na frente não muda qual retiro é.
    expect((await repo.retiros()).find((r) => r.grupo === 'crisma' && r.ano === 2027)!.serie).toBe('kerigma');
    await mudar('Kerigma 2027');
    expect(await doKerigma()).toMatchObject({ nome: 'Kerigma 2027', serie: 'kerigma' });
    await mudar('Kerigma');
    expect(await dias('crisma', 2027)).not.toContain('2027-05-02');

    // mudar de dia não faz o app criar outro no lugar, nem ao abrir de novo
    await repo.salvarData({ ...base, tipo: 'encontro', data: '2027-01-02', nome: 'Encontro de sábado' }, primeiro.id);
    await repo.comecarAno(2028);
    expect((await dias('crisma', 2027)).slice(0, 2)).toEqual(['2027-01-02', '2027-01-10']);
  }, 120_000);
});
