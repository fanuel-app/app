import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { SEM_MARCA, type PessoaNoCredenciamento } from '../../core/dados/tipos';
import { normalizar } from '../../core/importacao/texto';
import { avisosDe, configInicial, iniciosPorLetra, mesasDe, nomeDaFamilia, remedioDe, situacao, textoDireto } from './credenciamento';
import { gerarPlanilha } from './planilhaCredenciamento';

const pessoa = (nome: string, x: Partial<PessoaNoCredenciamento> = {}): PessoaNoCredenciamento =>
  ({ ...SEM_MARCA, id: nome, nome, nomeBusca: normalizar(nome), idade: 14, dataNascimento: null, genero: null, telefone: null, responsaveis: [], observacoes: null, respostas: [], cancelou: false, familia: null, casa: null, ...x });
const letras = (texto: string) => [...texto].map((l, i) => pessoa(`${l}${i}`));
const saude = (resposta: string, pergunta = 'Alergia, restrição alimentar ou remédio de uso contínuo') => ({ respostas: [{ campo: null, pergunta, resposta }] });

describe('credenciamento', () => {
  it('divide as letras com a mesa mais cheia no menor tamanho possível', () => {
    const p = letras('AAAABBCCCDDJJLMMMMZ');
    const inicios = iniciosPorLetra(p, 3);
    expect(inicios).toEqual(['A', 'C', 'L']);
    expect(mesasDe({ por: 'letra', inicios, avisaRemedio: false }, p).map((m) => [m.nome, m.pessoas.length])).toEqual([['Mesa 1: A a B', 6], ['Mesa 2: C a K', 7], ['Mesa 3: L a Z', 6]]);
  });

  it('todo mundo cai em uma mesa só: acento, número no nome, letra sem ninguém e poucas letras', () => {
    const p = [pessoa('Ágata'), pessoa('Érica'), pessoa('1ª pessoa'), pessoa('Ygor')];
    for (const n of [1, 2, 6]) {
      const inicios = iniciosPorLetra(p, n);
      expect(inicios[0]).toBe('A');
      expect(inicios.length).toBeLessThanOrEqual(3);
      expect(mesasDe({ por: 'letra', inicios, avisaRemedio: false }, p).flatMap((m) => m.pessoas)).toHaveLength(4);
    }
    expect(iniciosPorLetra([], 6)).toEqual(['A']);
  });

  it('na Crisma, uma mesa por casa; quem não tem casa e quem cancelou não se perdem', () => {
    const p = [pessoa('Ana', { casa: 'Cruz' }), pessoa('Bia', { casa: 'Eucaristia' }), pessoa('Caio'), pessoa('Davi', { casa: 'Cruz', cancelou: true })];
    expect(configInicial('crisma', p)).toMatchObject({ por: 'casa', avisaRemedio: false });
    expect(mesasDe(configInicial('crisma', p), p).map((m) => [m.nome, m.pessoas.map((x) => x.nome)])).toEqual([['Cruz', ['Ana']], ['Eucaristia', ['Bia']], ['Sem casa', ['Caio']]]);
    expect(configInicial('perse', p)).toMatchObject({ por: 'letra', avisaRemedio: true });
  });

  it('a situação: quem foi direto e chegou conta como chegou; cancelar vale mais que tudo', () => {
    expect([pessoa('A'), pessoa('B', { vaiDireto: true }), pessoa('C', { vaiDireto: true, chegou: true }), pessoa('D', { chegou: true, cancelou: true })].map(situacao)).toEqual(['falta', 'direto', 'chegou', 'cancelou']);
    expect(textoDireto(pessoa('B', { vaiDireto: true, chegaDia: 1 }), '2027-04-30')).toBe('Vai direto, sábado');
    expect(textoDireto(pessoa('B', { vaiDireto: true }), '2027-04-30')).toBe('Vai direto');
  });

  it('remédio: diz que tem, pede para conferir na dúvida e ignora o que é só alergia', () => {
    expect(remedioDe(saude('Remédio para asma'))).toBe('tem');
    expect(remedioDe(saude('Insulina', 'Toma algum medicamento?'))).toBe('tem');
    expect(remedioDe(saude('Epilepsia'))).toBe('conferir');
    expect(remedioDe(saude('Alergia a amendoim'))).toBeNull();
    expect(remedioDe(saude('Não'))).toBeNull();
    expect(remedioDe(saude('Camarão', 'Tem alergia?'))).toBeNull();
  });

  it('família: o número sempre aparece, sem repetir quando já está no nome', () => {
    expect(['Família 3', 'Sabedoria', 'Células 2 e 5'].map((nome) => nomeDaFamilia({ numero: 3, nome }))).toEqual(['Família 3', 'Família 3 · Sabedoria', 'Células 2 e 5']);
  });

  it('planilha: uma aba por mesa, sem telefone, sem quem cancelou e sem virar fórmula', () => {
    const c = { por: 'letra' as const, inicios: ['A', 'C'], avisaRemedio: false };
    const p = [pessoa('Ana', { telefone: '31900010001', familia: { numero: 2, nome: 'Família 2' }, pagamentoPendente: true }), pessoa('Beto', { cancelou: true }), pessoa('Caio', { vaiDireto: true, chegaDia: 1, recado: '=1 & <2>' })];
    const cor = '#123456';
    const zip = unzipSync(gerarPlanilha(mesasDe(c, p), c, '2027-04-30', { '--fanuel-marinho': cor, '--on-color': cor, '--success': cor, '--success-tint': cor, '--info': cor, '--info-tint': cor, '--danger': cor, '--danger-tint': cor }));
    const ler = (n: string) => strFromU8(zip[`xl/${n}.xml`]);
    const textos = (n: number) => [...ler(`worksheets/sheet${n}`).matchAll(/<t xml:space="preserve">([^<]*)</g)].map((m) => m[1]);
    expect([...ler('workbook').matchAll(/sheet name="([^"]*)"/g)].map((m) => m[1])).toEqual(['Resumo', 'Mesa 1 - A a B', 'Mesa 2 - C a Z']);
    expect(textos(2)).toEqual(['Nome', 'Situação', 'Família', 'Avisos', 'Ana', 'Família 2', 'Falar com a secretaria']);
    expect(textos(3).slice(4)).toEqual(['Caio', 'Vai direto', 'Chega sábado · =1 &amp; &lt;2&gt;']);
    expect(Object.values(zip).map((f) => strFromU8(f)).join('')).not.toContain('31900010001');
  });

  it('avisos: a mesa não vê o motivo do pagamento nem qual é o remédio', () => {
    const p = pessoa('Ana', { pagamentoPendente: true, faltaAutorizacao: true, recado: 'Sai domingo às 12h', ...saude('Remédio para asma') });
    const c = { por: 'letra' as const, inicios: ['A'], avisaRemedio: true };
    expect(avisosDe(p, c, true)).toEqual(['Falar com a secretaria', 'Falta a autorização', 'Tem remédio', 'Sai domingo às 12h']);
    expect(avisosDe(p, { ...c, avisaRemedio: false })).toEqual(['Pagamento pendente', 'Falta a autorização', 'Sai domingo às 12h']);
  });
});
