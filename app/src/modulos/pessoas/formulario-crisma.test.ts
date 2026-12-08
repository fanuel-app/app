import { describe, expect, it } from 'vitest';
import { RepositorioPGliteLocal } from '../../core/dados/pglite-local';
import { converterLinha, mapearColunas } from './campos';

// Títulos das perguntas do formulário de inscrição da Crisma (sem nenhuma resposta real).
const H = [
  'Carimbo de data/hora', 'Endereço de e-mail',
  'O crismando já recebeu o Sacramento do Batismo e já realizou sua Primeira Eucaristia?',
  'Somente para os crismandos que não foram batizados, anexe abaixo a Certidão de Nascimento:', 'Certidão de Recebimento dos Sacramentos',
  'O crismando foi batizado em qual paróquia?', 'O crismando já recebeu sua Primeira Comunhão?', 'Se sim, recebeu a Primeira Comunhão em qual paróquia?',
  'Confirmação da veracidade das informações', 'Nome completo do crismando', 'Bairro', 'Rua e número', 'E-mail do responsável 1',
  'Estou ciente de que sou responsável por providenciar as certidões de Batimo e Primeira Eucaristia (para os crismandos que já fizeram).',
];

describe('formulário da Crisma', () => {
  it('liga cada pergunta ao campo certo', () => {
    const m = mapearColunas(H, { 'Endereço de e-mail': 'email' });
    expect(H.map((h) => m[h])).toEqual([
      'ignorar', 'ignorar', 'sacramentos', 'ignorar', 'ignorar', 'batismoParoquia', 'primeiraComunhao', 'comunhaoParoquia',
      'ignorar', 'nome', 'bairro', 'rua', 'ignorar', 'ignorar',
    ]);
  });

  it('não importa o e-mail do responsável, nem como resposta, mesmo lembrado de antes', () => {
    const cab = ['Nome completo', 'Nome do responsável 1', 'E-mail do responsável 1'];
    const m = mapearColunas(cab, { 'E-mail do responsável 1': 'resp1Email' });
    const l = converterLinha(['Pessoa Inventada', 'Mãe Inventada', 'mae@exemplo.com'], cab, m, 2);
    expect(m['E-mail do responsável 1']).toBe('ignorar');
    expect(l.respostas).toEqual([]);
    expect(l.dados.responsaveis).toEqual([{ nome: 'Mãe Inventada', parentesco: null, telefone: null }]);
  });

  it('guarda sacramentos e endereço, usa a paróquia da Crisma e desfaz', async () => {
    const m = mapearColunas(H);
    const linha = (sacr: string, comunhao: string) => converterLinha(
      ['x', 'quem@exemplo.com', sacr, '', '', 'Paróquia Inventada', comunhao, '', '', 'Pessoa Inventada', 'Centro', 'Rua Teste, 1', '', ''], H, m, 2);
    expect(linha('Recebeu apenas o Batismo', '').dados).toMatchObject({ batizado: true, primeiraComunhao: false });
    expect(linha('Não recebeu o Batismo e não fez a Primeira Eucaristia', '').dados).toMatchObject({ batizado: false, primeiraComunhao: false });
    const dados = linha('Sim, já recebeu ambos', '').dados;

    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    const base = { grupo: 'crisma' as const, ano: 2027, arquivo: 'x', assinatura: 'x', mapeamento: {} };
    await repo.importar({ ...base, linhas: [{ linha: 2, dados, decisao: { tipo: 'nova' } }] });
    const id = (await repo.pessoasDoGrupo('crisma', 2027))[0].id;
    const f = (await repo.ficha(id, 2027, 'crisma'))!;
    expect(f).toMatchObject({
      rua: 'Rua Teste, 1', batizado: true, primeiraComunhao: true, batismoParoquia: 'Paróquia Inventada',
      paroquia: 'Paróquia Bom Jesus do Vale', paroquiaFixa: true,
    });

    const segunda = await repo.importar({ ...base, linhas: [{ linha: 2, dados: { nome: 'Pessoa Inventada', rua: 'Rua Nova, 2' }, decisao: { tipo: 'atualizar', pessoaId: id } }] });
    expect((await repo.ficha(id, 2027, 'crisma'))!).toMatchObject({ rua: 'Rua Nova, 2', batizado: true });
    await repo.desfazerImportacao(segunda.id);
    expect((await repo.ficha(id, 2027, 'crisma'))!).toMatchObject({ rua: 'Rua Teste, 1', batizado: true });
  }, 120_000);
});
