import { montar } from '../../core/importacao/planilha';
import { describe, expect, it } from 'vitest';
import type { PessoaComparavel } from '../../core/dados/tipos';
import { RepositorioPGliteLocal } from '../../core/dados/pglite-local';
import { semelhantes } from './semelhantes';
import { respondeuMaisDeUmaVez } from './sincronizar';

let n = 0;
const p = (nome: string, x: Partial<PessoaComparavel> & { resp?: string; mae?: string } = {}): PessoaComparavel => ({
  id: `p${String(++n).padStart(3, '0')}`, nome, dataNascimento: null, telefone: null, cpf: null, naTurma: true,
  responsaveis: x.resp || x.mae ? [{ nome: x.mae ?? 'Responsável Inventado', telefone: x.resp ?? null, email: null }] : [], ...x,
});
const nomes = (l: PessoaComparavel[]) => l.map((x) => x.nome);
const rodar = (pessoas: PessoaComparavel[]) => semelhantes({ pessoas, conferidos: [] });

describe('repetidas', () => {
  it('aponta inscrição igual ou muito parecida', () => {
    const r = rodar([
      p('Gabriela Souza Lima', { dataNascimento: '2011-02-03' }), p('Gabriella Souza Lima', { dataNascimento: '2011-02-03' }),
      p('Pedro Alves Rocha', { cpf: '1' }), p('Pedro A. Rocha', { cpf: '1' }),
      p('Marina Costa Dias', { resp: '31900000001' }), p('Marina Costa Diaz', { resp: '31900000001' }),
    ]);
    expect(r.repetidas.map((x) => x.motivo).sort()).toEqual(['mesmo CPF', 'nome parecido e mesmo nascimento', 'nome parecido e mesmo responsável']);
    expect(r.familias).toEqual([]);
  });

  it('homônimos com CPF e nascimento diferentes não são repetidos', () => {
    expect(rodar([p('Isabel Costa Lima', { cpf: '2', dataNascimento: '2010-01-01' }), p('Isabel Costa Lima', { cpf: '3', dataNascimento: '2011-02-02' })]).repetidas).toEqual([]);
    expect(rodar([p('Isabel Costa Lima'), p('Isabel Costa Lima', { cpf: '3' })]).repetidas).toHaveLength(1);
  });

  it('gêmeos são irmãos, não repetidos', () => {
    const base = { dataNascimento: '2011-05-05', resp: '31900000002' };
    const r = rodar([p('Júlia Prado Nunes', base), p('Júlio Prado Nunes', base), p('Rafael Teles Vaz', base), p('Rafaela Teles Vaz', base)]);
    expect(r.repetidas).toEqual([]);
    expect(nomes(r.familias[0].pessoas)).toHaveLength(4);
  });

  it('avisa quando o mesmo CPF está em nomes diferentes', () => {
    const r = rodar([p('Ana Reis Mota', { cpf: '9' }), p('Bruno Reis Mota', { cpf: '9' })]);
    expect(r.repetidas[0].motivo).toMatch(/nomes diferentes/);
  });
});

describe('irmãos', () => {
  it('pelo contato, ou pelo nome do responsável com o mesmo sobrenome; número genérico não vale', () => {
    const r = rodar([
      p('Caio Ferraz Pinto', { mae: 'Lúcia Ferraz Pinto' }), p('Lia Ferraz Pinto', { mae: 'Lúcia Ferraz Pinto', naTurma: false }),
      p('Davi Moura Sales', { mae: 'Rosa Maria Lopes' }), p('Elen Braga Cunha', { mae: 'Rosa Maria Lopes' }),
      ...'ABCDEFG'.split('').map((l) => p(`${l}lguém Distinto ${l}${l}${l}`, { resp: '31999999999', mae: `Mãe ${l}` })),
    ]);
    expect(r.familias.map((f) => nomes(f.pessoas))).toEqual([['Caio Ferraz Pinto', 'Lia Ferraz Pinto']]);
  });

  it('só mostra família com alguém da turma, e respeita o que foi conferido', async () => {
    expect(rodar([p('Um Fora Aqui', { resp: '31900000003', naTurma: false }), p('Dois Fora Aqui', { resp: '31900000003', naTurma: false })]).familias).toEqual([]);

    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    const resp = [{ nome: 'Mãe Inventada Teste', telefone: '31900000004' }];
    const a = await repo.criarPessoa({ nome: 'Igor Inventado Teste', responsaveis: resp }, 'crisma', 2027);
    const b = await repo.criarPessoa({ nome: 'Joana Inventado Teste', responsaveis: resp }, 'crisma', 2027);
    expect(semelhantes(await repo.comparacao('crisma', 2027)).familias).toHaveLength(1);
    await repo.conferirPar(b, a, 'nao_sao_irmaos');
    await repo.conferirPar(a, b, 'nao_sao_irmaos');
    expect(semelhantes(await repo.comparacao('crisma', 2027)).familias).toEqual([]);

    // Confirmar irmãos anula o "não são irmãos" e vice-versa; a última resposta vale.
    await repo.conferirPar(a, b, 'irmaos');
    let f = semelhantes(await repo.comparacao('crisma', 2027)).familias;
    expect(f).toHaveLength(1);
    expect(f[0].pendentes).toEqual([]);
    await repo.conferirPar(b, a, 'nao_sao_irmaos');
    expect(semelhantes(await repo.comparacao('crisma', 2027)).familias).toEqual([]);
    await repo.conferirPar(a, b, 'irmaos');
    f = semelhantes(await repo.comparacao('crisma', 2027)).familias;
    expect(f).toHaveLength(1);

    // Ligação feita à mão (sem nenhum dado em comum) e o Desfazer dela.
    const c = await repo.criarPessoa({ nome: 'Kauã Diferente Teste' }, 'crisma', 2027);
    await repo.conferirPar(c, a, 'irmaos');
    expect(semelhantes(await repo.comparacao('crisma', 2027)).familias[0].pessoas).toHaveLength(3);
    await repo.desfazerConferencia(a, c, 'irmaos');
    expect(semelhantes(await repo.comparacao('crisma', 2027)).familias[0].pessoas).toHaveLength(2);
  }, 120_000);

  it('irmãos confirmados valem mesmo sem dado em comum, e gêmeos confirmados deixam de ser repetidos', () => {
    const a = p('Lauro Brito Sá'); const b = p('Mara Gomes Tito'); const c = p('Nina Gomes Tito', { mae: 'Mãe Inventada Teste', resp: '31900000007' }); const d = p('Nino Gomes Tito', { mae: 'Mãe Inventada Teste', resp: '31900000007', dataNascimento: '2011-01-01' });
    const conferidos = [{ a: a.id, b: b.id, tipo: 'irmaos' as const }];
    const r = semelhantes({ pessoas: [a, b, c, d], conferidos });
    expect(r.familias.map((f) => [nomes(f.pessoas), f.pendentes.length])).toContainEqual([['Lauro Brito Sá', 'Mara Gomes Tito'], 0]);
    const gemeos = [p('Rui Dias Lopes', { dataNascimento: '2011-03-03' }), p('Rui Dias Lopes', { dataNascimento: '2011-03-03' })];
    expect(rodar(gemeos).repetidas).toHaveLength(1);
    expect(semelhantes({ pessoas: gemeos, conferidos: [{ a: gemeos[0].id, b: gemeos[1].id, tipo: 'irmaos' }] }).repetidas).toEqual([]);
  });
});

describe('respostas repetidas na planilha', () => {
  it('conta quem respondeu mais de uma vez, mesmo com respostas idênticas', () => {
    const planilha = montar([['Nome', 'Data de nascimento'], ['Ana Inventada', '01/01/2011'], ['Beto Inventado', ''], ['ANA INVENTADA', '01/01/2011']]);
    expect(respondeuMaisDeUmaVez(planilha, { Nome: 'nome', 'Data de nascimento': 'dataNascimento' })).toEqual(['Ana Inventada (2 vezes)']);
  });
});
