import { beforeAll, describe, expect, it } from 'vitest';
import { RepositorioPGliteLocal } from '../../core/dados/pglite-local';
import { gerarDatasetFicticio } from '../../core/dados/seed-ficticio';
import type { PessoaEspera } from '../../core/dados/tipos-espera';
import { montar } from '../../core/importacao/planilha';
import { filaDoRetiro, lerEspera, mensagemVaga } from '../inscricoes/espera';
import { comparavelDoRetiro, contaDasVagas, contarVagasDoRetiro, filasPorGenero, jaComecou, quemChamar, vagasEscritas } from './vagas';

const p = (nome: string, linha: number, genero: PessoaEspera['genero'], chamadaEm: string | null = null): PessoaEspera =>
  ({ id: `e${linha}`, linha, nome, genero, chamadaEm, dataNascimento: null, nascimentoEscrito: null, telefone: `3190000000${linha}`, responsavelNome: null, responsavelTelefone: null });
const ESPERA = [p('Ana Inventada Prado', 2, 'feminino'), p('Beto Inventado Nunes', 3, 'masculino'), p('Duda Inventada Reis', 4, 'feminino'), p('Edu Inventado Lopes', 5, 'masculino')];
const inscritos = (meninas: number, meninos: number, sem = 0) => [
  ...Array.from({ length: meninas }, () => ({ genero: 'feminino' as const })), ...Array.from({ length: meninos }, () => ({ genero: 'masculino' as const })), ...Array.from({ length: sem }, () => ({ genero: null })),
];

describe('vagas do retiro', () => {
  const fila = filaDoRetiro(ESPERA, []);

  it('a vaga livre é do quarto de quem saiu', () => {
    const v = contarVagasDoRetiro({ vagas: 10, vagasFemininas: 5 }, inscritos(4, 5), fila)!;
    expect(quemChamar(v)).toBe('Pode chamar 1 menina');
    expect(contaDasVagas(10, 9, v)).toBe('10 vagas, 9 inscritos (meninas 4 de 5, meninos 5 de 5).');
    expect(vagasEscritas(v)).toBe('1 vaga livre');
  });

  it('quem já foi chamado guarda a vaga', () => {
    const chamada = filaDoRetiro(ESPERA.map((x) => (x.linha === 2 ? { ...x, chamadaEm: '2026-09-01' } : x)), []);
    expect(quemChamar(contarVagasDoRetiro({ vagas: 10, vagasFemininas: 5 }, inscritos(4, 5), chamada)!)).toBe('Ninguém para chamar agora');
    expect(quemChamar(contarVagasDoRetiro({ vagas: 10, vagasFemininas: 5 }, inscritos(3, 4), chamada)!)).toBe('Pode chamar 1 menina e 1 menino');
  });

  it('sem dividir as vagas, só o total; sem total, não há limite', () => {
    expect(quemChamar(contarVagasDoRetiro({ vagas: 10, vagasFemininas: null }, inscritos(4, 4), fila)!)).toBe('Pode chamar 2 pessoas');
    expect(contarVagasDoRetiro({ vagas: null, vagasFemininas: null }, inscritos(4, 4), fila)).toBeNull();
    expect(vagasEscritas(contarVagasDoRetiro({ vagas: 5, vagasFemininas: null }, inscritos(4, 4), fila)!)).toBe('3 além das vagas');
    expect(vagasEscritas(contarVagasDoRetiro({ vagas: 8, vagasFemininas: null }, inscritos(4, 4), fila)!)).toBe('vagas esgotadas');
  });

  it('avisa quando há inscrito sem gênero e nunca chama além do total', () => {
    const v = contarVagasDoRetiro({ vagas: 10, vagasFemininas: 5 }, inscritos(4, 4, 2), fila)!;
    expect(quemChamar(v)).toBe('Ninguém para chamar agora');
    expect(contaDasVagas(10, 10, v)).toContain('2 inscritos estão sem gênero na ficha');
  });

  it('cada fila tem a sua ordem; sem a pergunta do gênero, uma só', () => {
    expect(filasPorGenero(fila).map((s) => [s.titulo, s.itens.map((x) => x.posicao)])).toEqual([['Meninas', [1, 2]], ['Meninos', [1, 2]]]);
    expect(filasPorGenero(filaDoRetiro(ESPERA.map((x) => ({ ...x, genero: null })), []))).toHaveLength(1);
  });

  it('do primeiro dia em diante, cancelar não abre vaga', () => {
    expect([jaComecou({ data: '2026-10-09' }, '2026-10-08'), jaComecou({ data: '2026-10-09' }, '2026-10-09')]).toEqual([false, true]);
  });

  it('lê o formulário curto da espera, com o gênero', () => {
    const aba = montar([['Carimbo de data/hora', 'Nome completo', 'Celular', 'Gênero'], ['1', 'Ana Inventada Prado', '31911110001', 'Feminino']]);
    expect(lerEspera(aba)).toBeNull();
    expect(lerEspera(aba, true)).toMatchObject([{ nome: 'Ana Inventada Prado', telefone: '31911110001', genero: 'feminino', dataNascimento: null }]);
  });

  it('a mensagem fala do retiro, com a preposição do grupo', () => {
    expect(mensagemVaga({ nome: 'Ana Inventada', responsavel: 'Rita Inventada' }, 'do Goff', 2026, 'https://f.x', { responsavel: null, participante: null }, 'Raízes'))
      .toBe('Olá, Rita! Aqui é do Goff do Fanuel. Abriu uma vaga para Ana no retiro Raízes. Para garantir, é só preencher este formulário: https://f.x');
  });
});

describe('espera de um retiro no aparelho', () => {
  const repo = new RepositorioPGliteLocal();
  let id: string;
  beforeAll(async () => {
    await repo.iniciar();
    await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
    id = (await repo.retiros()).filter((r) => r.grupo === 'perse').sort((a, b) => b.data.localeCompare(a.data))[0].id;
  }, 60_000);

  it('é separada da espera da turma e de outro retiro, e guarda as próprias vagas', async () => {
    const [ano, outro] = [(await repo.retiro(id))!.ano, (await repo.retiros()).find((r) => r.grupo === 'goff')!];
    const antes = (await repo.listaEspera('perse', ano, id)).pessoas.length;
    const nova = lerEspera(montar([['Nome completo', 'Celular', 'Gênero'], ['Ana Inventada Prado', '31911110001', 'Feminino']]), true)!;
    expect(await repo.guardarEspera('perse', ano, nova, 'espera do retiro', id)).toBe(1);
    expect(await repo.guardarEspera('perse', ano, nova, 'espera do retiro', id)).toBe(0);
    await repo.salvarEspera('perse', ano, { vagas: 90, vagasFemininas: 50, googleId: 'abc', gid: 1 }, id);
    const e = await repo.listaEspera('perse', ano, id);
    expect(e.pessoas).toHaveLength(antes + 1);
    expect(e.config).toMatchObject({ vagas: 90, vagasFemininas: 50, nomePlanilha: 'espera do retiro' });
    expect((await repo.listaEspera('perse', ano)).pessoas).toHaveLength(0);
    expect((await repo.listaEspera('goff', outro.ano, outro.id)).config.vagas).toBeNull();
    expect((await repo.esperasConectadas('perse')).map((x) => [x.ano, x.retiro?.id])).toEqual([[ano, id]]);
    expect(await repo.esperasConectadas('goff')).toEqual([]);
  });

  it('quem se inscreveu sai da fila', async () => {
    const r = (await repo.retiro(id))!;
    const q = r.inscritos[0];
    const [item] = filaDoRetiro([{ ...ESPERA[0], nome: q.nome, dataNascimento: q.dataNascimento }], r.inscritos.map(comparavelDoRetiro));
    expect([item.situacao, item.posicao]).toEqual(['inscrito', null]);
  });

  it('quem cancelou e responde de novo não volta sozinho, mas a tela avisa até alguém decidir', async () => {
    const r = (await repo.retiro(id))!;
    const quem = r.inscritos[0];
    const responder = () => repo.importar({
      grupo: 'perse', ano: r.ano, arquivo: 'inscricoes.csv', assinatura: 'x', mapeamento: {}, tipo: 'retiro', retiro: { eventoId: id, tipo: 'participante' },
      linhas: [{ linha: 2, dados: { nome: quem.nome }, decisao: { tipo: 'atualizar', pessoaId: quem.id } }],
    });
    const avisa = async () => (await repo.retiro(id))!.voltaram.some((x) => x.id === quem.id);
    await responder();
    expect(await avisa()).toBe(false);
    await repo.mudarInscricaoNoRetiro(id, quem.id, 'cancelado');
    await responder();
    expect((await repo.retiro(id))!.inscritos.some((x) => x.id === quem.id)).toBe(false);
    expect(await avisa()).toBe(true);
    await repo.mudarInscricaoNoRetiro(id, quem.id, 'cancelado');
    expect(await avisa()).toBe(false);
    await responder();
    await repo.mudarInscricaoNoRetiro(id, quem.id, 'inscrito');
    expect([await avisa(), (await repo.retiro(id))!.inscritos.some((x) => x.id === quem.id)]).toEqual([false, true]);
  });
});
