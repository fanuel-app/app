import { describe, expect, it } from 'vitest';
import { RepositorioPGliteLocal } from '../../core/dados/pglite-local';
import { gerarDatasetFicticio } from '../../core/dados/seed-ficticio';
import { montar } from '../../core/importacao/planilha';
import type { LinhaHistorico, ModeloHistorico } from '../../core/dados/tipos';
import { acharPessoa, acharPessoas, candidatos, chaveParecido, lerEncontro, lerHistorico, lerPresenca, lerSituacao, modelosDoGrupo, montarLinhas, reconhecerColuna } from './regras';

const lista = candidatos([
  { id: 'a', nome: 'Ana Inventada Souza', dataNascimento: '2010-01-01', telefone: null, cpf: null, responsaveis: [], naTurma: true },
  { id: 'b', nome: 'Bruno Inventado', dataNascimento: '2010-02-02', telefone: null, cpf: null, responsaveis: [], naTurma: true },
  { id: 'c', nome: 'Bruno Inventado', dataNascimento: '2011-03-03', telefone: null, cpf: null, responsaveis: [], naTurma: false },
], false);

describe('histórico: regras', () => {
  it('modelos por grupo: a Crisma tem casas e presenças; o Goff não', () => {
    expect(modelosDoGrupo('crisma').map((m) => m.modelo)).toEqual(['divisoes', 'situacao', 'presencas', 'retiros']);
    expect(modelosDoGrupo('goff').map((m) => m.modelo)).toEqual(['situacao', 'retiros']);
  });

  it('reconhece as colunas e os valores', () => {
    expect(reconhecerColuna('Nome do retiro', 'retiros')).toBe('retiro');
    expect(reconhecerColuna('Data do retiro', 'retiros')).toBe('dataRetiro');
    expect(reconhecerColuna('Data de nascimento', 'retiros')).toBe('nascimento');
    expect(reconhecerColuna('Data', 'situacao')).toBe('data');
    expect([lerSituacao('Crismado'), lerSituacao('desistente'), lerSituacao('Intercâmbio'), lerSituacao('?')]).toEqual(['crismado', 'saiu', 'intercambio', null]);
    expect(['P', 'f', 'J', 'a', '', 'talvez'].map(lerPresenca)).toEqual(['presente', 'falta', 'justificada', 'atraso', null, 'invalido']);
    expect(['0', '1', '✓', '❌', '-', 'Jogou'].map(lerPresenca)).toEqual(['presente', 'falta', 'invalido', 'invalido', null, 'invalido']);
  });

  it('acha a pessoa: nome igual, nascimento desempata, nome parecido, ninguém', () => {
    expect(acharPessoa('ANA INVENTADA SOUZA', null, lista)).toMatchObject({ tipo: 'certo', pessoaId: 'a' });
    expect(acharPessoa('Bruno Inventado', null, lista)).toMatchObject({ tipo: 'varias' });
    expect(acharPessoa('Bruno Inventado', '2011-03-03', lista)).toMatchObject({ tipo: 'certo', pessoaId: 'c' });
    expect(acharPessoa('Ana Inventada Sousa', null, lista)).toMatchObject({ tipo: 'parecido', pessoaId: 'a' });
    expect(acharPessoa('Ana Inventada Souza', '2012-12-12', lista)).toMatchObject({ tipo: 'nenhuma' });
    expect(acharPessoa('Carla Ninguém', null, lista)).toMatchObject({ tipo: 'nenhuma' });
  });

  it('presenças: cada coluna com data é um encontro; o resto do título vira o tema', () => {
    const p = montar([['Nome completo', '02/03/2025 - Pregação: Quem é Jesus', '09/03/2025'], ['Ana Inventada Souza', 'P', 'talvez'], ['Sem Marca Nenhuma', '', '']]);
    const l = lerHistorico(p, 'presencas', 'crisma', 2025);
    expect(l.erro).toBeNull();
    expect(l.linhas[0].conteudo).toEqual({ modelo: 'presencas', marcas: [{ data: '2025-03-02', tema: 'Pregação: Quem é Jesus', status: 'presente' }] });
    expect(l.linhas[0].avisos).toHaveLength(1);
    expect(l.linhas[1].conteudo).toBeNull();
  });

  it('planilha lida pelo link: as datas vêm como número, também nos títulos', () => {
    const l = lerHistorico(montar([['Nome completo', 'Data de nascimento', '45718'], ['Ana Inventada Souza', '40179', 'P']]), 'presencas', 'crisma', 2025);
    expect(l.linhas[0].nascimento).toBe('2010-01-01');
    expect(l.linhas[0].conteudo).toEqual({ modelo: 'presencas', marcas: [{ data: '2025-03-02', tema: null, status: 'presente' }] });
  });

  it('encontro sem ano entra no ano escolhido; data escrita de outro ano fica de fora', () => {
    expect(lerEncontro('02/03', 2025)).toEqual({ data: '2025-03-02', tema: null });
    expect(lerEncontro('09/03 - Louvor', 2025)).toEqual({ data: '2025-03-09', tema: 'Louvor' });
    expect(lerEncontro('45718', 2026)).toEqual({ data: '2026-03-02', tema: null });
    expect(lerEncontro('02/03/2026', 2025)).toBe('outro_ano');
    expect(lerEncontro('Nome completo', 2025)).toBeNull();
    const retiro = lerHistorico(montar([['Nome completo', 'Retiro', 'Data do retiro'], ['Ana Inventada', 'Kerigma', '01/05/2026']]), 'retiros', 'goff', 2025);
    expect(retiro.linhas[0].conteudo).toBeNull();
    expect(retiro.linhas[0].avisos).toEqual(['A data do retiro (01/05/2026) não é de 2025.']);
  });

  it('a mesma pessoa nova em vários retiros ganha uma ficha só, com o que mais se repete', () => {
    const l = lerHistorico(montar([['Nome completo', 'Celular', 'Retiro', 'Data do retiro'],
      ['Zuleica Inventada Teste', '31900000001', 'A', '01/03/2025'],
      ['Zuleica Inventada Teste', '31900000002', 'B', '01/05/2025'],
      ['ZULEICA INVENTADA TESTE', '31900000002', 'C', '01/09/2025']]), 'retiros', 'goff', 2025);
    const prontas = montarLinhas(l.linhas, acharPessoas(l.linhas, lista, true), new Set(), 'retiros', 'goff');
    expect(new Set(prontas.map((x) => ('chave' in x.pessoa ? x.pessoa.chave : x.pessoa.pessoaId)))).toEqual(new Set(['nova:2']));
    expect(prontas[0].pessoa).toMatchObject({ nova: { nome: 'Zuleica Inventada Teste', telefone: '31900000002' } });
  });

  it('nome parecido recusado: na Crisma fica de fora; nos outros grupos ganha ficha', () => {
    const l = lerHistorico(montar([['Nome completo', 'Retiro', 'Data do retiro'], ['Ana Inventada Sousa', 'A', '01/03/2025']]), 'retiros', 'goff', 2025);
    const achados = acharPessoas(l.linhas, lista, true);
    const recusados = new Set([chaveParecido(l.linhas[0], 'a')]);
    expect(montarLinhas(l.linhas, achados, new Set(), 'retiros', 'goff')[0].pessoa).toEqual({ pessoaId: 'a' });
    expect(montarLinhas(l.linhas, achados, recusados, 'retiros', 'goff')[0].pessoa).toMatchObject({ nova: { nome: 'Ana Inventada Sousa' } });
    expect(montarLinhas(l.linhas, achados, recusados, 'retiros', 'crisma')).toEqual([]);
  });

  it('acha os títulos mesmo com um cabeçalho em cima e aceita "Crismando" como nome', () => {
    const p = montar([[], ['INFORMAÇÕES BASE'], ['LEGENDA', 'Crismando', 'Casa', 'Salinha', 'Célula'], ['', 'Ana Inventada Souza', 'Cruz', 'Anjos', 'Célula 3']]);
    expect(p.linhaTitulos).toBe(3);
    const l = lerHistorico(p, 'divisoes', 'crisma', 2025);
    expect(l.linhas[0]).toMatchObject({ linha: 4, nome: 'Ana Inventada Souza', conteudo: { modelo: 'divisoes', salinha: 'Anjos', celula: 3 } });
  });

  it('formulário com os títulos na primeira linha continua igual', () => {
    expect(montar([['Qual o seu nome?', 'Você é'], ['Ana Inventada', 'Crismando']]).linhaTitulos).toBe(1);
  });

  it('lista sem "Situação": a pessoa diz se é de quem saiu ou de quem crismou', () => {
    const p = montar([['DESISTÊNCIAS'], ['Nome do Crismando', 'Data', 'Observação ', '', 'Ordem Alfabética'],
      ['Ana Inventada Souza', '10/06/2025', 'Foi de intercâmbio', '', ''], ['Bruno Inventado', '', '', '', ''], ['', '', '', '', 'Bruno Inventado']]);
    expect(lerHistorico(p, 'situacao', 'crisma', 2025)).toMatchObject({ erro: null, pedeLista: true });
    const sairam = lerHistorico(p, 'situacao', 'crisma', 2025, 'saiu').linhas.map((l) => l.conteudo && 'situacao' in l.conteudo && l.conteudo.situacao);
    expect(sairam).toEqual(['intercambio', 'saiu', null]);
    expect(lerHistorico(p, 'situacao', 'crisma', 2025, 'crismado').linhas[0].conteudo).toMatchObject({ situacao: 'crismado' });
  });

  it('planilha de chamada do grupo: datas numa linha, tema embaixo, nome antes de "Faltas"', () => {
    const p = montar([
      ['', '', '', '', '1', '2', '3'],
      ['LEGENDA', 'Subcasa', '', '', '08/02', '22/02', '03/05'],
      ['SAIU', '', '', '', 'Salinha', 'Pregação', 'Kerigma'],
      ['INTERCÂMBIO', '', '', 'Faltas', '457', '529', '0'],
      ['x', 'y', 'Ana Inventada Souza', '1', 'P', 'F', ''],
    ]);
    const l = lerHistorico(p, 'presencas', 'crisma', 2026);
    expect(l.encontros).toEqual([{ data: '2026-02-08', tema: 'Salinha' }, { data: '2026-02-22', tema: 'Pregação' }, { data: '2026-05-03', tema: 'Kerigma' }]);
    expect(l.linhas.filter((x) => x.conteudo)).toMatchObject([{ linha: 5, nome: 'Ana Inventada Souza', conteudo: { marcas: [{ status: 'presente' }, { status: 'falta' }] } }]);
    expect(l.linhas.flatMap((x) => x.avisos)).toEqual([]);
  });

  it('falta coluna obrigatória: não importa', () => {
    expect(lerHistorico(montar([['Nome completo', 'Data do retiro'], ['x', '01/01/2025']]), 'retiros', 'goff', 2025).erro).toBe('Falta a coluna "Retiro".');
  });
});

describe('histórico: importar e desfazer', () => {
  it('salinhas, células, saídas, presenças e retiros do ano; desfazer volta tudo', async () => {
    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
    const turma = (await repo.pessoasDoGrupo('crisma', 2026)).filter((p) => p.vinculos.includes('turma') && p.situacao === 'ativo');
    const [x, y] = turma;
    const fichaX = async () => (await repo.ficha(x.id, 2026, 'crisma'))!;
    const antesX = await fichaX();

    const importar = (modelo: ModeloHistorico, linhas: LinhaHistorico[]) =>
      repo.importarHistorico({ grupo: 'crisma', ano: 2026, modelo, arquivo: `${modelo}.csv`, linhas, ignoradas: 0 });

    const divisoes = await importar('divisoes', [{ modelo: 'divisoes', linha: 2, pessoa: { pessoaId: x.id }, salinha: 'Salinha Inventada', celula: 42 }]);
    expect(divisoes).toMatchObject({ tipo: 'historico_divisoes', atualizadas: 1 });
    expect(await fichaX()).toMatchObject({ salinha: 'Salinha Inventada', celula: expect.stringContaining('42'), casa: antesX.casa });

    const saida = await importar('situacao', [{ modelo: 'situacao', linha: 2, pessoa: { pessoaId: y.id }, situacao: 'saiu', data: '2026-06-10', motivo: 'Mudou de cidade' }]);
    expect((await repo.ficha(y.id, 2026, 'crisma'))!.turma).toMatchObject({ situacao: 'saiu', motivo: 'Mudou de cidade' });

    const encontros = (await repo.encontros('crisma', 2026)).length;
    const pres = await repo.importarHistorico({
      grupo: 'crisma', ano: 2026, modelo: 'presencas', arquivo: 'chamada.csv', ignoradas: 0, retiros: { '2026-01-11': 'Retiro da Chamada' },
      linhas: [{ modelo: 'presencas', linha: 2, pessoa: { pessoaId: x.id }, marcas: [{ data: '2026-01-04', tema: 'Encontro inventado', status: 'presente' }, { data: '2026-01-11', tema: null, status: 'presente' }] }],
    });
    expect((await repo.encontros('crisma', 2026)).length).toBe(encontros + 2);
    expect((await repo.retiros()).find((r) => r.nome === 'Retiro da Chamada')).toMatchObject({ participantes: 1 });

    const ret = await importar('retiros', [
      { modelo: 'retiros', linha: 2, pessoa: { pessoaId: x.id }, retiro: 'Retiro Inventado', data: '2026-02-01', como: 'servo', funcao: 'Música' },
      { modelo: 'retiros', linha: 3, pessoa: { chave: 'nova:3', nova: { nome: 'Pessoa Nova Inventada', dataNascimento: null, telefone: null } }, retiro: 'Retiro Inventado', data: '2026-02-01', como: 'participante', funcao: null },
      { modelo: 'retiros', linha: 4, pessoa: { chave: 'nova:3', nova: { nome: 'Pessoa Nova Inventada', dataNascimento: null, telefone: null } }, retiro: 'Outro Retiro Inventado', data: '2026-03-01', como: 'participante', funcao: null },
    ]);
    expect(ret).toMatchObject({ criadas: 1, atualizadas: 2 });
    expect((await repo.comparacao('crisma', 2026)).pessoas.filter((p) => p.nome === 'Pessoa Nova Inventada')).toHaveLength(1);
    expect((await repo.retiros()).find((r) => r.nome === 'Retiro Inventado')).toMatchObject({ participantes: 1, servos: 1 });

    for (const r of [ret, pres, saida, divisoes]) await repo.desfazerImportacao(r.id);
    expect((await fichaX()).celula).toEqual(antesX.celula);
    expect((await fichaX()).salinha).toEqual(antesX.salinha);
    // Importar de novo depois de desfazer: a célula do mesmo número volta.
    await importar('divisoes', [{ modelo: 'divisoes', linha: 2, pessoa: { pessoaId: x.id }, salinha: null, celula: 42 }]);
    expect((await fichaX()).celula).toContain('42');
    expect((await repo.ficha(y.id, 2026, 'crisma'))!.turma).toMatchObject({ situacao: 'ativo' });
    expect((await repo.encontros('crisma', 2026)).length).toBe(encontros);
    expect((await repo.retiros()).find((r) => r.nome === 'Retiro Inventado')).toBeUndefined();
    expect((await repo.comparacao('crisma', 2026)).pessoas.some((p) => p.nome === 'Pessoa Nova Inventada')).toBe(false);
  }, 120_000);
});
