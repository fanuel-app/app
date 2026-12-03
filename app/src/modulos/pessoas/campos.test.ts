import { describe, expect, it } from 'vitest';
import { arrumarNome, assinatura, converterLinha, lerCpf, lerData, lerSimNao, lerTelefone, mapearColunas, reconhecer } from './campos';
import { cpfValido } from './schemas';

// Cabeçalhos no estilo dos Google Forms do Fanuel (sem nenhum dado real).
const CAB = [
  'Carimbo de data/hora', 'Nome completo do crismando', 'Data de nascimento', 'Celular do crismando (com DDD)', 'CPF do crismando',
  'Nome do responsável 1', 'Parentesco do responsável 1', 'Celular do responsável 1', 'Nome do responsável 2', 'Celular do responsável 2',
  'Autorizo o uso dos meus dados (LGPD)', 'Autorizo o uso de imagem', 'Comprovante de pagamento', 'Paróquia do batismo',
];

describe('reconhecer colunas', () => {
  it('liga as colunas mais comuns aos campos da ficha', () => {
    expect(CAB.map(reconhecer)).toEqual([
      'ignorar', 'nome', 'dataNascimento', 'telefone', 'cpf',
      'resp1Nome', 'resp1Parentesco', 'resp1Telefone', 'resp2Nome', 'resp2Telefone',
      'consentimentoDados', 'consentimentoImagem', 'ignorar', 'batismoParoquia',
    ]);
  });

  it('não confunde compromissos do formulário com autorização de dados', () => {
    expect(reconhecer('Concordo com o limite de 5 faltas')).toBe('ignorar');
    expect(reconhecer('Autorização do responsável para o retiro')).toBe('ignorar');
    expect(reconhecer('Estou ciente da data da celebração')).toBe('ignorar');
  });

  it('usa o mapeamento lembrado e não repete campo', () => {
    const m = mapearColunas(['Nome', 'Nome do aluno', 'Fone'], { Fone: 'telefone' });
    expect(m).toEqual({ Nome: 'nome', 'Nome do aluno': 'ignorar', Fone: 'telefone' });
    expect(assinatura([' Nome ', 'CELULAR'])).toBe(assinatura(['nome', 'Celular']));
  });
});

describe('ler valores', () => {
  it('datas em vários formatos e a data do Excel', () => {
    expect(lerData('05/03/2009')).toBe('2009-03-05');
    expect(lerData('5/3/09')).toBe('2009-03-05');
    expect(lerData('2009-03-05')).toBe('2009-03-05');
    expect(lerData('39877')).toBe('2009-03-05');
    expect(lerData('31/02/2009')).toBeNull();
    expect(lerData('ontem')).toBeNull();
  });

  it('telefone, CPF, sim/não e nome', () => {
    expect(lerTelefone('+55 (31) 99999-8888')).toBe('31999998888');
    expect(lerTelefone('(031) 3333-4444')).toBe('3133334444');
    expect(lerCpf('529.982.247-25')).toBe('52998224725');
    expect(lerCpf('8.123.456-31')?.length).toBe(11);
    expect(cpfValido('52998224725')).toBe(true);
    expect(cpfValido('11111111111')).toBe(false);
    expect(lerSimNao('Sim, autorizo')).toBe(true);
    expect(lerSimNao('Não autorizo')).toBe(false);
    expect(arrumarNome('  MARIA  DA SILVA ')).toBe('Maria da Silva');
    expect(arrumarNome('Ana McDonald')).toBe('Ana McDonald');
  });
});

describe('converter linha', () => {
  const mapa = mapearColunas(CAB);
  it('converte uma resposta completa', () => {
    const r = converterLinha(
      ['01/02/2026 10:00', 'JOÃO PEDRO SOUZA', '10/04/2010', '31 98888-7777', '529.982.247-25', 'Ana Souza', 'Mãe', '31977776666', '', '', 'Sim', 'Não', 'link', 'Paróquia X'],
      CAB, mapa, 2);
    expect(r.erro).toBeNull();
    expect(r.avisos).toEqual([]);
    expect(r.dados).toEqual({
      nome: 'João Pedro Souza', dataNascimento: '2010-04-10', telefone: '31988887777', cpf: '52998224725',
      responsaveis: [{ nome: 'Ana Souza', parentesco: 'Mãe', telefone: '31977776666', email: null }],
      consentimentoDados: true, consentimentoImagem: false, batismoParoquia: 'Paróquia X',
    });
  });

  it('avisa o que não deu para ler e recusa linha sem nome', () => {
    const r = converterLinha(['', 'Bia Lima', '31/13/2010', '9999', '123', '', '', '', '', '', '', '', '', ''], CAB, mapa, 3);
    expect(r.erro).toBeNull();
    expect(r.dados.cpf).toBeUndefined();
    expect(r.dados.telefone).toBeNull();
    expect(r.avisos.length).toBe(3);
    expect(converterLinha(['', '', '', '', '', '', '', '', '', '', '', '', '', ''], CAB, mapa, 4).erro).toBe('Linha sem nome.');
    expect(converterLinha(['', 'Bia', '', '', '', '', '', '', '', '', '', '', '', ''], CAB, mapa, 5).erro).toMatch(/incompleto/);
  });
});
