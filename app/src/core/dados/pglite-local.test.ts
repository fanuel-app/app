import { ehParticipante } from './tipos';
import { describe, expect, it } from 'vitest';
import { RepositorioPGliteLocal } from './pglite-local';
import { cpfFicticio, gerarDatasetFicticio } from './seed-ficticio';

describe('dados fictícios', () => {
  it('são determinísticos e não têm CPF inválido', () => {
    const a = gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') });
    const b = gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') });
    expect(a.pessoas[0].nome).toBe(b.pessoas[0].nome);
    // Turma de 2026 (as demais matrículas são de quem crismou em anos anteriores)
    expect(a.crisma_matriculas.filter((m) => m.status !== 'crismado')).toHaveLength(653);
    for (const d of a.pessoas_documentos.slice(0, 50)) expect(String(d.cpf)).toMatch(/^\d{11}$/);
  });

  it('gera CPF com dígitos verificadores válidos', () => {
    const cpf = cpfFicticio().split('').map(Number);
    const dv = (n: number) => {
      const s = cpf.slice(0, n).reduce((acc, d, i) => acc + d * (n + 1 - i), 0);
      return ((s * 10) % 11) % 10;
    };
    expect(cpf[9]).toBe(dv(9));
    expect(cpf[10]).toBe(dv(10));
  });
});

describe('repositório local (PGlite)', () => {
  it('aplica as migrations, carrega os fictícios e resume a Crisma', async () => {
    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    expect((await repo.estado()).vazio).toBe(true);
    await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
    const estado = await repo.estado();
    expect(estado.pessoas).toBeGreaterThan(800);
    const r = await repo.resumoGrupo('crisma');
    expect(r.participantesAtivos).toBe(544);
    expect(r.sairam).toBe(109);
    expect(r.servos).toBeGreaterThan(50);
    const servos = await repo.servosDoAno();
    expect(servos.length).toBeGreaterThan(150);
    expect(servos.some((s) => s.servicos.length > 1)).toBe(true);
    expect(servos.some((s) => s.servicos.some((x) => x.avaliacao))).toBe(true);
    // Os dados do app começam em 2025
    expect(await repo.anos()).toEqual([2026, 2025]);
    // Filtros por histórico
    const retiros = await repo.retiros();
    expect(retiros.some((x) => x.chave === 'goff:ecclesiae:2026')).toBe(true);
    const crismou2025 = await repo.buscarPorCondicoes([{ tipo: 'crismou', ano: 2025 }]);
    expect(crismou2025.length).toBeGreaterThanOrEqual(300);
    const goff = await repo.buscarPorCondicoes([{ tipo: 'crismou', ano: 2025 }, { tipo: 'participou', grupo: 'goff', serie: 'qualquer', ano: 2026 }]);
    expect(goff.length).toBeGreaterThan(0);
    expect(goff.length).toBeLessThan(crismou2025.length);
    const prontos = await repo.buscarPorCondicoes([
      { tipo: 'crismou', ano: 2025 }, { tipo: 'participou', grupo: 'goff', serie: 'qualquer', ano: 2026 }, { tipo: 'nao_serviu', grupo: 'perse', serie: 'qualquer', ano: 2026 },
    ]);
    expect(prontos.length).toBeLessThan(goff.length);
    const doisRetiros = await repo.buscarPorCondicoes([
      { tipo: 'participou', grupo: 'crisma', serie: 'kerigma', ano: 2026 }, { tipo: 'participou', grupo: 'crisma', serie: 'jovens_sarados', ano: 2026 },
    ]);
    expect(doisRetiros.length).toBeGreaterThan(100);
    // Uma condição só, e a pessoa foi a vários retiros: aparece uma vez.
    const qualquerRetiro = await repo.buscarPorCondicoes([{ tipo: 'participou', grupo: 'crisma', serie: 'qualquer', ano: 2026 }]);
    expect(new Set(qualquerRetiro.map((x) => x.pessoaId)).size).toBe(qualquerRetiro.length);

    await repo.apagarTudo();
    expect((await repo.estado()).vazio).toBe(true);
  }, 60_000);
});

describe('pessoas e importação (P1)', () => {
  it('lista, ficha, cria, importa com "mesma pessoa", desfaz e copia tudo', async () => {
    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));

    // Lista da Crisma em 2026: a turma inteira (inclusive quem saiu) + equipe
    const lista = await repo.pessoasDoGrupo('crisma', 2026);
    expect(lista.filter((p) => p.vinculos.includes('turma'))).toHaveLength(653);
    expect(lista.filter((p) => p.situacao === 'saiu')).toHaveLength(109);
    expect(lista.some((p) => p.vinculos.includes('equipe') && p.ministerios.length > 0)).toBe(true);

    // Ficha com responsáveis, histórico e presença
    const crismando = lista.find((p) => p.situacao === 'ativo')!;
    const f = (await repo.ficha(crismando.id, 2026, 'crisma'))!;
    expect(f.nome).toBe(crismando.nome);
    expect(f.responsaveis.length).toBeGreaterThan(0);
    expect(f.historico.some((h) => h.ano === 2026 && h.descricao === 'Crismando')).toBe(true);
    expect(f.presenca).not.toBeNull();

    // Criar, editar, apagar e restaurar
    const id = await repo.criarPessoa({ nome: 'Pessoa Teste Fictícia', telefone: '31999990000', cpf: '52998224725' }, 'perse', 2026);
    expect((await repo.pessoasDoGrupo('perse', 2026)).some((p) => p.id === id && p.vinculos.includes('turma'))).toBe(true);
    await repo.atualizarPessoa(id, { nome: 'Pessoa Teste Fictícia', apelido: 'Teste', responsaveis: [{ nome: 'Responsável Fictício' }] });
    const f2 = (await repo.ficha(id, 2026, 'perse'))!;
    expect(f2.apelido).toBe('Teste');
    expect(f2.cpf).toBeNull();
    expect(f2.responsaveis.map((r) => r.nome)).toEqual(['Responsável Fictício']);
    // Servo novo: entra na equipe, sem ministério, e não vira participante
    const servo = await repo.criarPessoa({ nome: 'Servo Teste Fictício' }, 'perse', 2026, 'servo');
    const doServo = (await repo.pessoasDoGrupo('perse', 2026)).find((p) => p.id === servo)!;
    expect([doServo.vinculos, ehParticipante(doServo, 'perse')]).toEqual([['equipe'], false]);
    await repo.apagarPessoa(servo);
    await repo.apagarPessoa(id);
    expect(await repo.ficha(id, 2026, 'perse')).toBeNull();
    await repo.restaurarPessoa(id);
    expect(await repo.ficha(id, 2026, 'perse')).not.toBeNull();

    // "Parece ser a mesma pessoa?": nome com erro de digitação + mesmo nascimento
    const alvo = (await repo.ficha(crismando.id, 2026, 'crisma'))!;
    const nomeComErro = alvo.nome.replace(/a/, 'aa');
    const [parecidas, nenhuma] = await repo.pessoasParecidas([
      { nome: nomeComErro, dataNascimento: alvo.dataNascimento },
      { nome: 'Nome Que Não Existe Ninguém', dataNascimento: '2010-01-01' },
    ]);
    expect(parecidas[0]?.pessoaId).toBe(crismando.id);
    expect(nenhuma).toEqual([]);

    // Importar: 1 nova, 1 atualiza a existente, 1 ignorada
    const antesTotal = (await repo.estado()).pessoas;
    const resumo = await repo.importar({
      grupo: 'goff', ano: 2027, arquivo: 'inscricoes.csv', assinatura: 'nome|celular', mapeamento: { Nome: 'nome', Celular: 'telefone' },
      linhas: [
        { linha: 2, dados: { nome: 'Nova Pessoa Fictícia', telefone: '31911112222' }, decisao: { tipo: 'nova' } },
        { linha: 3, dados: { nome: alvo.nome, telefone: '31933334444', responsaveis: [{ nome: 'Outro Responsável' }] }, decisao: { tipo: 'atualizar', pessoaId: crismando.id } },
        { linha: 4, dados: { nome: 'Repetida' }, decisao: { tipo: 'ignorar' } },
      ],
    });
    expect(resumo).toMatchObject({ criadas: 1, atualizadas: 1, ignoradas: 1, ano: 2027, desfeitaEm: null });
    expect((await repo.estado()).pessoas).toBe(antesTotal + 1);
    expect((await repo.ficha(crismando.id, 2026, 'crisma'))!.telefone).toBe('31933334444');
    expect(await repo.anos()).toContain(2027);
    expect((await repo.pessoasDoGrupo('goff', 2027)).map((p) => p.nome).sort()).toEqual([alvo.nome, 'Nova Pessoa Fictícia'].sort());
    expect(await repo.mapeamentoLembrado('nome|celular')).toEqual({ Nome: 'nome', Celular: 'telefone' });

    // Desfazer: a nova some, a atualizada volta como estava
    await repo.desfazerImportacao(resumo.id);
    expect((await repo.estado()).pessoas).toBe(antesTotal);
    const voltou = (await repo.ficha(crismando.id, 2026, 'crisma'))!;
    expect(voltou.telefone).toBe(alvo.telefone);
    expect(voltou.responsaveis.map((r) => r.nome)).toEqual(alvo.responsaveis.map((r) => r.nome));
    expect(await repo.pessoasDoGrupo('goff', 2027)).toEqual([]);
    expect((await repo.importacoes('goff'))[0].desfeitaEm).not.toBeNull();

    // Exportar tudo e importar de volta num aparelho vazio
    const copia = await repo.exportarTudo();
    const outro = new RepositorioPGliteLocal();
    await outro.iniciar();
    await outro.importarTudo(JSON.parse(JSON.stringify(copia)));
    expect(await outro.estado()).toEqual(await repo.estado());
    expect((await outro.ficha(crismando.id, 2026, 'crisma'))!.nome).toBe(alvo.nome);
    await expect(outro.importarTudo({ app: 'outro' } as never)).rejects.toThrow(/não é uma cópia/);
  }, 120_000);
});
