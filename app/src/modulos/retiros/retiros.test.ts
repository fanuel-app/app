import { describe, expect, it } from 'vitest';
import { periodo } from '../../core/datas';
import type { RetiroInfo } from '../../core/dados/tipos';
import { contatosWhatsapp, mensagemInscricao, saudeDe, separarRetiros } from './regras';

const retiro = (nome: string, data: string, dataFim: string | null = null): RetiroInfo =>
  ({ id: nome, chave: nome, grupo: 'crisma', serie: nome, nome, ano: 2027, data, dataFim, participantes: 0, servos: 0, intercessores: 0 });

describe('retiros', () => {
  it('escreve o período', () => {
    expect(periodo('2027-03-20', null)).toBe('20 de março');
    expect(periodo('2027-05-01', '2027-05-03')).toBe('1 a 3 de maio');
    expect(periodo('2027-04-30', '2027-05-02')).toBe('30 de abril a 2 de maio');
  });

  it('o retiro é o próximo até o último dia; depois vai para os que já aconteceram', () => {
    const todos = [retiro('C', '2027-09-17'), retiro('B', '2027-04-30', '2027-05-02'), retiro('A', '2027-02-10')];
    const em = (hoje: string) => { const s = separarRetiros(todos, hoje); return [s.proximo?.nome, s.depois.map((r) => r.nome), s.passados.map((r) => r.nome)]; };
    expect(em('2027-05-02')).toEqual(['B', ['C'], ['A']]);
    expect(em('2027-05-03')).toEqual(['C', [], ['B', 'A']]);
    expect(em('2027-12-01')).toEqual([undefined, [], ['C', 'B', 'A']]);
  });

  it('saúde: só a pergunta de saúde, e só quando a resposta diz alguma coisa', () => {
    const r = (pergunta: string, resposta: string) => ({ campo: null, pergunta, resposta });
    const pergunta = 'Alergia, restrição alimentar ou remédio de uso contínuo';
    expect(saudeDe({ respostas: [r(pergunta, 'Alergia a amendoim'), r('Já fez algum retiro?', 'Sim')] })).toBe('Alergia a amendoim');
    expect(saudeDe({ respostas: [r(pergunta, 'Não')] })).toBeNull();
    expect(saudeDe({ respostas: [r('Toma algum medicamento?', 'Insulina')] })).toBe('Insulina');
    expect(saudeDe({ respostas: [] })).toBeNull();
  });

  it('WhatsApp: responsável e participante, só quem tem celular, cada um com a sua mensagem', () => {
    const p = { nome: 'Ana Exemplo', telefone: '31900010001', responsaveis: [{ nome: 'Beto Exemplo', telefone: null }, { nome: 'Rita Exemplo', telefone: '31900010002' }] };
    const k = { grupo: 'crisma' as const, nome: 'Kerigma', data: '2027-04-30', dataFim: '2027-05-02' };
    const [responsavel, participante] = contatosWhatsapp(p);
    expect([responsavel.telefone, participante.telefone]).toEqual(['31900010002', '31900010001']);
    expect(mensagemInscricao(responsavel, p.nome, k)).toBe('Olá, Rita! Aqui é da Crisma do Fanuel. As inscrições para o retiro Kerigma (30 de abril a 2 de maio) estão abertas, e ainda não recebemos a de Ana. Posso mandar o link do formulário?');
    expect(mensagemInscricao(participante, p.nome, k)).toMatch(/^Olá, Ana!.*ainda não recebemos a sua\./);
    expect(contatosWhatsapp({ ...p, responsaveis: [] }).map((c) => c.quem)).toEqual(['participante']);
    expect(contatosWhatsapp({ ...p, telefone: null }).map((c) => c.quem)).toEqual(['responsavel']);
  });
});
