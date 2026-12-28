import { describe, expect, it } from 'vitest';
import type { Inscricao, PessoaEntrada, RegraInscricao } from '../../core/dados/tipos';
import {
  acharRepetidas, avaliar, contatoDe, efeitoDaRegra, erroDaRegra, idadeNaRegra, ladoALado, mensagemConvite, motivoSugerido, prontasParaEntrar, quemConvidar, sugerirRegra, textoProblema,
  type Contexto,
} from './regras';

const REGRA: RegraInscricao = { idadeMinima: 14, idadeMaxima: 17, idadeCompletaAte: '2027-06-30' };
const PESSOA: PessoaEntrada = { nome: 'Lia Inventada Couto', dataNascimento: '2012-01-10', telefone: '31911112222' };
let n = 0;
const inscricao = (dados: Partial<PessoaEntrada>, extra: Partial<Inscricao> = {}): Inscricao => ({
  id: `i${++n}`, pessoaId: null, naTurma: false, ativa: false, linha: n, impressao: `h${n}`, dados: { ...PESSOA, ...dados }, lidos: [], anteriores: [], diferentesDe: [], original: null,
  decisao: null, motivo: null, motivoTexto: null, decididaEm: null, ...extra,
});
const naTurma = (dados: Partial<PessoaEntrada>, extra: Partial<Inscricao> = {}) => inscricao(dados, { id: null, pessoaId: `p${++n}`, naTurma: true, ativa: true, ...extra });
/** Contexto só com as próprias inscrições (quem está na turma tem ficha). */
const contexto = (lista: Inscricao[], extra: Partial<Contexto> = {}): Contexto => ({
  parecidas: new Map(), fichas: new Map(), confereTurma: true,
  repetidas: acharRepetidas(lista, {
    conferidos: [],
    pessoas: lista.filter((i) => i.pessoaId).map((i) => ({
      id: i.pessoaId!, nome: i.dados.nome, dataNascimento: i.dados.dataNascimento ?? null, telefone: i.dados.telefone ?? null, cpf: i.dados.cpf ?? null, responsaveis: [], naTurma: i.naTurma,
    })),
  }), ...extra,
});
const tipos = (lista: Inscricao[], regra: RegraInscricao | null = REGRA, extra?: Partial<Contexto>) => avaliar(lista, regra, contexto(lista, extra)).map((x) => x.problemas.map((p) => p.tipo));

describe('regra de idade', () => {
  it('conta a idade no dia da regra, e não hoje; quem faz aniversário no próprio dia já completou', () => {
    expect(idadeNaRegra('2013-06-30', REGRA)).toBe(14);
    expect(tipos([inscricao({ dataNascimento: '2013-06-30' })])).toEqual([[]]);
    expect(tipos([inscricao({ dataNascimento: '2013-07-01' })])).toEqual([['novo_demais']]);
    expect(tipos([inscricao({ dataNascimento: '2009-07-01' })])).toEqual([[]]);
    expect(tipos([inscricao({ dataNascimento: '2009-06-30' })])).toEqual([['passou_da_idade']]);
    const [x] = avaliar([inscricao({ dataNascimento: '2013-07-01' })], REGRA, contexto([]));
    expect(textoProblema(x.problemas[0])).toBe('Novo demais: em 30/06/2027 a idade é 13 anos, e a mínima é 14.');
  });

  it('regra em branco não confere; só a mínima ou só a máxima também vale', () => {
    const bebe = inscricao({ dataNascimento: '2025-01-01' });
    expect(tipos([bebe], null)).toEqual([[]]);
    expect(tipos([bebe], { idadeMinima: null, idadeMaxima: null, idadeCompletaAte: null })).toEqual([[]]);
    expect(tipos([bebe], { ...REGRA, idadeMinima: null })).toEqual([[]]);
    expect(tipos([inscricao({ dataNascimento: '1980-01-01' })], { ...REGRA, idadeMaxima: null })).toEqual([[]]);
  });

  it('avisa a regra que não fecha', () => {
    expect(erroDaRegra(REGRA)).toBeNull();
    expect(erroDaRegra({ idadeMinima: null, idadeMaxima: null, idadeCompletaAte: null })).toBeNull();
    expect(erroDaRegra({ ...REGRA, idadeMinima: 18 })).toMatch(/mínima/);
    expect(erroDaRegra({ ...REGRA, idadeCompletaAte: null })).toMatch(/dia/);
    expect(erroDaRegra({ ...REGRA, idadeMinima: NaN })).toMatch(/números/);
  });

  it('sugere a regra do ano anterior com o dia no ano novo', () => {
    expect(sugerirRegra({ ano: 2027, regra: REGRA }, 2028)).toEqual({ ...REGRA, idadeCompletaAte: '2028-06-30' });
    expect(sugerirRegra({ ano: 2026, regra: { ...REGRA, idadeCompletaAte: '2027-02-01' } }, 2028).idadeCompletaAte).toBe('2029-02-01');
    expect(sugerirRegra({ ano: 2028, regra: { ...REGRA, idadeCompletaAte: '2028-02-29' } }, 2029).idadeCompletaAte).toBe('2029-02-28');
  });

  it('mostra o efeito antes de salvar, sem mexer em quem alguém decidiu', () => {
    const lista = [
      naTurma({ nome: 'Aba Inventada', dataNascimento: '2012-12-01' }),
      naTurma({ nome: 'Beto Inventado', dataNascimento: '2012-12-01' }, { decisao: 'aceita' }),
      inscricao({ nome: 'Caio Inventado', dataNascimento: '2009-01-01' }),
      inscricao({ nome: 'Duda Inventada', dataNascimento: '2009-01-01' }, { decisao: 'nao_aceita', motivo: 'passou_da_idade' }),
      inscricao({ nome: 'Edu Inventado', dataNascimento: '2009-01-01' }, { lidos: [{ campo: 'cpf', valor: '1' }] }),
    ];
    expect(efeitoDaRegra(lista, REGRA, { ...REGRA, idadeMinima: 15, idadeMaxima: 18 }, contexto(lista))).toEqual({ paraConferir: 1, confirmam: 1 });
  });
});

describe('dados errados ou faltando', () => {
  it('segura o que não deu para ler e solta quando alguém corrige', () => {
    const errada = inscricao({ cpf: null }, { lidos: [{ campo: 'cpf', valor: '123' }] });
    expect(tipos([errada])).toEqual([['dado']]);
    expect(tipos([{ ...errada, dados: { ...errada.dados, cpf: '52998224725' } }])).toEqual([[]]);
    expect(tipos([inscricao({ dataNascimento: null }, { lidos: [{ campo: 'dataNascimento', valor: '31/02/2012' }] })])).toEqual([['dado']]);
  });
  it('sem CPF passa; sem nascimento ou sem nenhum celular espera', () => {
    expect(tipos([inscricao({ cpf: null })])).toEqual([[]]);
    expect(tipos([inscricao({ dataNascimento: null })])).toEqual([['falta']]);
    expect(tipos([inscricao({ telefone: null })])).toEqual([['falta']]);
    expect(tipos([inscricao({ telefone: null, responsaveis: [{ nome: 'Mãe Inventada', telefone: '31933334444' }] })])).toEqual([[]]);
  });
  it('turma antiga, quem saiu e quem foi aceito assim mesmo não são conferidos', () => {
    const sem = naTurma({ dataNascimento: null, telefone: null });
    expect(tipos([sem])).toEqual([['falta', 'falta']]);
    expect(tipos([sem], REGRA, { confereTurma: false })).toEqual([[]]);
    expect(tipos([{ ...sem, ativa: false }])).toEqual([[]]);
    expect(tipos([{ ...sem, decisao: 'aceita' }])).toEqual([[]]);
  });
});

describe('repetidas', () => {
  it('a dúvida aparece uma vez: em quem espera, ou em quem chegou depois', () => {
    const a = naTurma({});
    const b = inscricao({ telefone: '31955556666' });
    expect(tipos([b, a])).toEqual([['parecida'], []]);
    const c = naTurma({});
    expect(tipos([a, c])).toEqual([[], ['parecida']]);
    expect(tipos([inscricao({}), inscricao({})])).toEqual([[], ['parecida']]);
    // Quem chegou depois já foi aceito: a dúvida passa para o outro.
    expect(tipos([a, { ...c, decisao: 'aceita' }])).toEqual([['parecida'], []]);
  });
  it('"são pessoas diferentes" vale para os dois lados', () => {
    const a = naTurma({});
    const b = inscricao({});
    expect(tipos([{ ...b, diferentesDe: [a.pessoaId!] }, a])).toEqual([[], []]);
    expect(tipos([b, { ...a, diferentesDe: [b.id!] }])).toEqual([[], []]);
  });
  it('a mesma pessoa, sem nada diferente, usa a ficha que já tem; com diferença, pergunta', () => {
    const fichas = new Map([['f1', { ...PESSOA }]]);
    const achou = (i: Inscricao) => ({ fichas, parecidas: new Map([[i.id!, [{ pessoaId: 'f1', nome: PESSOA.nome, dataNascimento: null, motivo: 'nome_nascimento' as const }]]]) });
    const igual = inscricao({ bairro: 'Centro' });
    const [x] = avaliar([igual], REGRA, contexto([igual], achou(igual)));
    expect(x).toMatchObject({ problemas: [], fichaId: 'f1' });
    expect(prontasParaEntrar([x])).toEqual([{ id: igual.id, fichaId: 'f1' }]);
    const outra = inscricao({ telefone: '31977778888' });
    expect(avaliar([outra], REGRA, contexto([outra], achou(outra)))[0].problemas).toMatchObject([{ tipo: 'parecida', certa: true, outra: { onde: 'fanuel' } }]);
  });
  it('quem já não foi aceito e responde de novo espera', () => {
    const recusada = inscricao({}, { decisao: 'nao_aceita', motivo: 'outro' });
    const nova = inscricao({ telefone: '31977778888' });
    expect(avaliar([recusada, nova], REGRA, contexto([recusada, nova]))[1].problemas).toMatchObject([{ tipo: 'parecida', outra: { onde: 'nao_aceita' } }]);
  });
  it('lado a lado: mostra quem é e o que é diferente', () => {
    const l = ladoALado({ ...PESSOA, escola: 'A', bairro: 'Centro' }, { ...PESSOA, escola: 'B', bairro: 'Centro' });
    expect(l.map((x) => [x.campo, x.diferente])).toEqual([['nome', false], ['dataNascimento', false], ['telefone', false], ['escola', true]]);
  });
  it('sugere o motivo de não aceitar', () => {
    expect(motivoSugerido([])).toBe('outro');
    expect(motivoSugerido([{ tipo: 'falta', campo: 'telefone' }])).toBe('outro');
    expect(motivoSugerido([{ tipo: 'respondeu_de_novo' }])).toBe('repetida');
  });
});

describe('para convidar', () => {
  const mae = { nome: 'Rute Inventada', telefone: '31900001111' };
  const antes = (id: string, dados: Partial<PessoaEntrada>) => ({ id, dados: { ...PESSOA, ...dados }, conviteEnviadoEm: null });
  it('só quem já cabe na regra nova; quem já se inscreveu vem marcado, no fim', () => {
    const lista = [
      antes('ja_veio', { nome: 'Dora Inventada Paz', dataNascimento: '2013-02-01' }),
      antes('cabe', { nome: 'Ari Inventado Dias', dataNascimento: '2013-03-01' }),
      antes('ainda_novo', { nome: 'Bia Inventada Reis', dataNascimento: '2014-03-01' }),
      antes('passou', { nome: 'Ciro Inventado Melo', dataNascimento: '2000-03-01' }),
    ];
    const inscritas = [inscricao({ nome: 'Dora Inventada Paz', dataNascimento: '2013-02-01' })];
    expect(quemConvidar(lista, REGRA, inscritas)!.map((c) => [c.id, c.idade])).toEqual([['cabe', 14], ['ja_veio', 14]]);
    expect(quemConvidar(lista, REGRA, inscritas)!.map((c) => c.inscrito)).toEqual([false, true]);
    expect(quemConvidar(lista, null, inscritas)).toBeNull();
  });
  it('a mensagem vai para o responsável, se houver', () => {
    const d = { ...PESSOA, responsaveis: [mae] };
    expect(contatoDe(d)).toMatchObject({ telefone: mae.telefone, responsavel: true });
    expect(mensagemConvite(d, 'Crisma', 2028)).toMatch(/^Olá, Rute!.*Lia se inscreveu.*2028/);
    expect(mensagemConvite(PESSOA, 'Crisma', 2028)).toMatch(/^Olá, Lia!/);
  });
});
