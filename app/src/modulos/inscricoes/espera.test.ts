import type { PessoaEspera } from '../../core/dados/tipos-espera';
import { PGlite } from '@electric-sql/pglite';
import { beforeAll, describe, expect, it } from 'vitest';
import * as banco from '../../core/dados/pglite-espera';
import type { Inscricao } from '../../core/dados/tipos';
import { montar } from '../../core/importacao/planilha';
import { contarVagas, filaDeEspera, lerEspera, mensagemVaga } from './espera';

const MIGRATIONS = import.meta.glob('../../../../db/migrations/*.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const CAB = ['Carimbo de data/hora', 'Nome completo', 'Telefone', 'Nome do responsável', 'Telefone do responsável', 'Data de nascimento'];
const REGRA = { idadeMinima: 14, idadeMaxima: 17, idadeCompletaAte: '2027-06-30' };
const planilha = (...linhas: string[][]) => lerEspera(montar([CAB, ...linhas]))!;
const ANA = ['1', 'Ana Inventada Prado', '31911110001', 'Rita Inventada Prado', '31911110002', '10/01/2012'];
const BETO = ['2', 'Beto Inventado Nunes', '31911110003', 'Caio Inventado Nunes', '31911110004', '10/01/2016'];
const DUDA = ['3', 'Duda Inventada Reis', '31911110005', '', '', '31/02/2012'];
const EDU = ['4', 'Edu Inventado Lopes', '31911110006', 'Lia Inventada Lopes', '31911110007', '10/03/2011'];

const inscrita = (nome: string, dataNascimento: string, ativa = true): Inscricao => ({
  id: nome, pessoaId: null, naTurma: true, ativa, linha: null, impressao: null, dados: { nome, dataNascimento }, lidos: [], anteriores: [], diferentesDe: [], original: null,
  decisao: null, motivo: null, motivoTexto: null, decididaEm: null,
});

describe('lista de espera: regras', () => {
  const pessoas = planilha(ANA, BETO, DUDA, EDU).map((p) => ({ ...p, id: `espera:${p.linha}`, chamadaEm: null }));

  it('lê as colunas do formulário da espera', () => {
    expect(pessoas[0]).toMatchObject({ linha: 2, nome: 'Ana Inventada Prado', dataNascimento: '2012-01-10', telefone: '31911110001', responsavelNome: 'Rita Inventada Prado', responsavelTelefone: '31911110002' });
    expect(pessoas[2]).toMatchObject({ dataNascimento: null, nascimentoEscrito: '31/02/2012' });
    expect(lerEspera(montar([['Nome', 'Celular'], ['Ana Inventada', '31911110001']]))).toBeNull();
  });

  it('numera só quem pode ser chamado; os outros vão para o fim', () => {
    const fila = filaDeEspera(pessoas, REGRA, [inscrita('Ana Inventada Prado', '2012-01-10')]);
    expect(fila.map((x) => [x.pessoa.nome.split(' ')[0], x.situacao, x.posicao])).toEqual([
      ['Edu', 'fila', 1], ['Duda', 'sem_nascimento', null], ['Beto', 'fora_da_regra', null], ['Ana', 'inscrito', null],
    ]);
  });

  it('reconhece quem respondeu duas vezes com o nome um pouco diferente, sem juntar homônimos', () => {
    const p = (nome: string, linha: number, dataNascimento: string): PessoaEspera => ({
      id: `espera:${linha}`, linha, nome, dataNascimento, nascimentoEscrito: null, genero: null, telefone: null, responsavelNome: null, responsavelTelefone: null, chamadaEm: null,
    });
    const fila = filaDeEspera([
      p('Mariana Inventada Souza', 2, '2012-01-01'), p('Mariana Inventada Sousa', 3, '2012-01-01'),
      p('Joana Inventada Lima', 4, '2012-02-02'), p('Joana Inventada Lima', 5, '2011-03-03'),
    ], REGRA, []);
    expect(fila.map((x) => [x.pessoa.linha, x.posicao, x.situacao, x.homonimo])).toEqual([
      [2, 1, 'fila', false], [4, 2, 'fila', false], [5, 3, 'fila', true], [3, null, 'repetida', false],
    ]);
    expect(fila[3].repetidaDe).toBe('Mariana Inventada Souza');
  });

  it('diz quantas pessoas dá para chamar: vagas menos quem está na turma e quem já foi chamado', () => {
    const turma = [inscrita('Turma Um', '2012-01-01'), inscrita('Turma Dois', '2012-01-01', false)];
    const fila = filaDeEspera(pessoas.map((p) => (p.nome.startsWith('Edu') ? { ...p, chamadaEm: '2027-02-01' } : p)), REGRA, turma);
    // Na fila: Ana e Edu (já chamado). Quem saiu da turma não ocupa vaga.
    expect(contarVagas(3, turma, fila)).toEqual({ naTurma: 1, desistiram: 0, sairam: 1, abertas: 2, chamadas: 1, podeChamar: 1 });
    expect(contarVagas(10, turma, fila)?.podeChamar).toBe(1);
    expect(contarVagas(2, turma, fila)?.podeChamar).toBe(0);
    expect(contarVagas(null, turma, fila)).toBeNull();
  });

  it('a mensagem fala com quem vai receber e leva o link; o texto escrito por quem usa vale no lugar do padrão', () => {
    const semTexto = { responsavel: null, participante: null };
    const quem = { nome: 'Ana Inventada', responsavel: 'Rita Inventada' };
    const padrao = mensagemVaga(quem, 'da Crisma', 2027, 'https://forms.exemplo/x', semTexto);
    expect(padrao).toContain('Olá, Rita!');
    expect(padrao).toContain('uma vaga para Ana na turma de 2027');
    expect(padrao).toContain('https://forms.exemplo/x');
    expect(mensagemVaga({ ...quem, responsavel: null }, 'da Crisma', 2027, null, semTexto)).toMatch(/Olá, Ana!.*para você.*Posso mandar o link/);
    expect(mensagemVaga(quem, 'da Crisma', 2027, 'https://f.x', { responsavel: 'Oi {responsável}, {nome} tem vaga em {ano}: {link}', participante: null }))
      .toBe('Oi Rita, Ana tem vaga em 2027: https://f.x');
  });
});

describe('lista de espera: guardar no aparelho', () => {
  let db: PGlite;
  beforeAll(async () => {
    db = await PGlite.create();
    for (const caminho of Object.keys(MIGRATIONS).sort()) await db.exec(MIGRATIONS[caminho]);
    await db.query(`insert into grupos (id, slug, nome) values ($1, 'crisma', 'Crisma')`, [crypto.randomUUID()]);
  });

  it('ler de novo não duplica, não perde a chamada e não traz quem foi tirado', async () => {
    expect(await banco.guardarEspera(db, 'crisma', 2027, planilha(ANA, EDU), 'espera')).toBe(2);
    const [ana, edu] = (await banco.listaEspera(db, 'crisma', 2027)).pessoas;
    await banco.marcarChamada(db, ana.id, '2027-02-01');
    await banco.tirarDaEspera(db, edu.id, true);
    expect(await banco.guardarEspera(db, 'crisma', 2027, planilha(ANA, EDU, BETO), 'espera')).toBe(1);
    const depois = await banco.listaEspera(db, 'crisma', 2027);
    expect(depois.pessoas.map((p) => [p.nome.split(' ')[0], p.chamadaEm])).toEqual([['Ana', '2027-02-01'], ['Beto', null]]);
    await banco.tirarDaEspera(db, edu.id, false);
    expect((await banco.listaEspera(db, 'crisma', 2027)).pessoas).toHaveLength(3);
  });

  it('guarda as vagas e os links sem apagar o resto', async () => {
    await banco.salvarEspera(db, 'crisma', 2027, { vagas: 300, linkFormulario: 'https://forms.exemplo/x' });
    await banco.salvarEspera(db, 'crisma', 2027, { googleId: 'abc', gid: 7 });
    expect((await banco.listaEspera(db, 'crisma', 2027)).config).toMatchObject({ vagas: 300, linkFormulario: 'https://forms.exemplo/x', googleId: 'abc', gid: 7, nomePlanilha: 'espera' });
    expect((await banco.listaEspera(db, 'crisma', 2028)).config.vagas).toBeNull();
  });
});
