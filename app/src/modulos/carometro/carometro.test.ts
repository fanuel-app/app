import { describe, expect, it } from 'vitest';
import { RepositorioPGliteLocal } from '../../core/dados/pglite-local';
import { gerarDatasetFicticio } from '../../core/dados/seed-ficticio';
import type { PessoaCarometro } from '../../core/dados/tipos';
import { arrastar, comZoom, enderecoFoto, larguraMiniatura, quemAparece, SEM_AJUSTE, secoes, separacoesPossiveis } from './regras';

const pessoa = (nome: string, extra: Partial<PessoaCarometro> = {}): PessoaCarometro => ({
  id: nome, nome, nomeBusca: nome.toLowerCase(), apelido: null, fotoDriveId: null, fotoAjuste: null, vinculos: ['turma'], situacao: 'ativo',
  casa: null, salinha: null, celula: null, ministerios: [], ...extra,
});

describe('regras do carômetro', () => {
  it('enquadramento: zoom entre 1 e 4, e arrastar não passa das bordas da foto', () => {
    expect([comZoom(SEM_AJUSTE, 0.2).zoom, comZoom(SEM_AJUSTE, 9).zoom]).toEqual([1, 4]);
    const moldura = { l: 200, a: 250 };
    const deitada = { l: 800, a: 500 }; // sobra para os lados, não em cima e embaixo
    expect(arrastar(SEM_AJUSTE, 50, 50, moldura, deitada)).toEqual({ zoom: 1, x: 25, y: 50 });
    expect(arrastar(SEM_AJUSTE, -999, 0, moldura, deitada).x).toBe(100);
    expect(arrastar(comZoom(SEM_AJUSTE, 2), 0, -25, moldura, deitada).y).toBe(60);
    expect([1, 1.5, 3].map(larguraMiniatura)).toEqual([320, 640, 1280]);
  });

  it('turma sem quem saiu, equipe, ou os dois; quem só foi ao retiro não entra', () => {
    const ps = [pessoa('Ana'), pessoa('Bia', { situacao: 'saiu' }), pessoa('Caio', { vinculos: ['equipe'], situacao: null }), pessoa('Duda', { vinculos: ['retiro'], situacao: null })];
    expect(quemAparece(ps, 'turma').map((p) => p.nome)).toEqual(['Ana']);
    expect(quemAparece(ps, 'equipe').map((p) => p.nome)).toEqual(['Caio']);
    expect(quemAparece(ps, 'todos').map((p) => p.nome)).toEqual(['Ana', 'Caio']);
  });

  it('separa por casa em ordem, com "Sem casa" no fim e nomes em ordem alfabética', () => {
    const ps = [
      pessoa('Zeca', { casa: { nome: 'Casa Verde', cor: 'casa-verde' } }), pessoa('Lia'),
      pessoa('Ana', { casa: { nome: 'Casa Verde', cor: 'casa-verde' } }), pessoa('Rui', { casa: { nome: 'Casa Amarela', cor: 'casa-amarelo' } }),
    ];
    const s = secoes(ps, 'casa');
    expect(s.map((x) => x.titulo)).toEqual(['Casa Amarela', 'Casa Verde', 'Sem casa']);
    expect(s[1].pessoas.map((p) => p.nome)).toEqual(['Ana', 'Zeca']);
    expect(s[1].cor).toBe('casa-verde');
    expect(separacoesPossiveis(ps)).toEqual(['casa', 'alfabetica']);
    expect(secoes(ps, 'alfabetica').map((x) => x.titulo)).toEqual(['A', 'L', 'R', 'Z']);
  });

  it('por ministério, quem serve em dois aparece nos dois', () => {
    const ps = [pessoa('Ana', { ministerios: ['Música', 'Acolhida'] }), pessoa('Bia', { ministerios: ['Música'] }), pessoa('Caio')];
    const s = secoes(ps, 'ministerio');
    expect(s.map((x) => [x.titulo, x.pessoas.map((p) => p.nome)])).toEqual([['Acolhida', ['Ana']], ['Música', ['Ana', 'Bia']], ['Sem ministério', ['Caio']]]);
    expect(new Set(s.map((x) => x.chave)).size).toBe(3);
  });

  it('células em ordem numérica', () => {
    const ps = [pessoa('A', { celula: 'Célula 10' }), pessoa('B', { celula: 'Célula 2' })];
    expect(secoes(ps, 'celula').map((x) => x.titulo)).toEqual(['Célula 2', 'Célula 10']);
  });

  it('miniatura do Drive pelo código do arquivo', () => {
    expect(enderecoFoto('abc123_-XYZ', 400)).toBe('https://drive.google.com/thumbnail?id=abc123_-XYZ&sz=w400');
  });
});

describe('carômetro no repositório local', () => {
  it('traz a turma e a equipe com casa, salinha, célula, apelido e foto', async () => {
    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
    const c = await repo.carometro('crisma', 2026);
    expect(c.por).toBe('casa');
    expect(c.pessoas).toHaveLength((await repo.pessoasDoGrupo('crisma', 2026)).length);
    const ativo = c.pessoas.find((p) => p.situacao === 'ativo')!;
    expect(ativo.casa?.cor).toMatch(/^casa-/);
    expect(ativo.salinha).not.toBeNull();
    expect(ativo.celula).toMatch(/^Célula \d+/);

    await repo.atualizarPessoa(ativo.id, { nome: ativo.nome, apelido: 'Apelido Fictício', fotoDriveId: 'codigoFicticioDoDrive123' });
    const depois = (await repo.carometro('crisma', 2026)).pessoas.find((p) => p.id === ativo.id)!;
    expect(depois.apelido).toBe('Apelido Fictício');
    expect(depois.fotoDriveId).toBe('codigoFicticioDoDrive123');

    // Enquadramento: fica salvo, continua se a ficha mudar e some se a foto for trocada
    const ajuste = { zoom: 1.5, x: 40, y: 20 };
    await repo.ajustarFoto(ativo.id, ajuste);
    await repo.atualizarPessoa(ativo.id, { nome: ativo.nome, apelido: 'Outro', fotoDriveId: 'codigoFicticioDoDrive123' });
    expect((await repo.ficha(ativo.id, 2026, 'crisma'))!.fotoAjuste).toEqual(ajuste);
    expect((await repo.carometroDePessoas([ativo.id], 2026))[0].fotoAjuste).toEqual(ajuste);
    await repo.atualizarPessoa(ativo.id, { nome: ativo.nome, fotoDriveId: 'outroCodigoFicticio456' });
    expect((await repo.ficha(ativo.id, 2026, 'crisma'))!.fotoAjuste).toBeNull();

    expect(await repo.carometro('goff', 2031)).toEqual({ por: 'turma', pessoas: [] });

    // Servos com ministério; e carômetro de uma lista escolhida, em qualquer grupo
    const servo = c.pessoas.find((p) => p.vinculos.includes('equipe') && p.ministerios.length)!;
    expect(servo).toBeDefined();
    const lista = await repo.carometroDePessoas([servo.id, ativo.id], 2026);
    expect(lista.map((p) => p.id).sort()).toEqual([servo.id, ativo.id].sort());
    expect(lista.find((p) => p.id === ativo.id)!.casa?.cor).toMatch(/^casa-/);
    expect(lista.find((p) => p.id === servo.id)!.ministerios.length).toBeGreaterThan(0);
  }, 60_000);
});
