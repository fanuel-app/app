// Planilha de EXEMPLO para testar a importação, no formato de um Google Form de inscrição.
// Todos os dados são inventados (faker). Algumas linhas repetem pessoas que já estão no app
// (com CPF, com nome e nascimento, e com um erro de digitação) para mostrar o passo "mesma pessoa".
import { fakerPT_BR as faker } from '@faker-js/faker';
import { gerarCsv } from '../../core/importacao/planilha';
import { cpfFicticio } from '../../core/dados/seed-ficticio';
import type { Ficha } from '../../core/dados/tipos';

const CABECALHOS = [
  'Carimbo de data/hora', 'Nome completo', 'Data de nascimento', 'Celular (com DDD)', 'CPF', 'Bairro', 'Escola',
  'Nome do responsável 1', 'Parentesco do responsável 1', 'Celular do responsável 1',
  'Autorizo o uso dos meus dados pelo Fanuel', 'Autorizo o uso da minha imagem',
];

const br = (iso: string) => iso.split('-').reverse().join('/');
const celular = () => `(31) 9${faker.string.numeric(4)}-${faker.string.numeric(4)}`;

export function gerarPlanilhaExemplo(existentes: Ficha[]): string {
  faker.seed(Date.now() % 100000);
  const carimbo = () => `${br(faker.date.recent({ days: 30 }).toISOString().slice(0, 10))} 10:${faker.string.numeric(2)}:00`;
  const linhas: string[][] = [];
  for (let i = 0; i < 25; i++) {
    const sexo = faker.helpers.arrayElement(['female', 'male'] as const);
    const nome = `${faker.person.firstName(sexo)} ${faker.person.lastName()} ${faker.person.lastName()}`;
    const nasc = faker.date.birthdate({ min: 15, max: 18, mode: 'age' }).toISOString().slice(0, 10);
    linhas.push([
      carimbo(), i % 7 === 3 ? nome.toUpperCase() : nome, br(nasc), celular(), cpfFicticio(), faker.location.street().split(' ').slice(-1)[0],
      `Escola ${faker.person.lastName()}`, faker.person.fullName({ sex: 'female' }), 'Mãe', celular(),
      'Sim, autorizo', faker.helpers.arrayElement(['Sim, autorizo', 'Não autorizo']),
    ]);
  }
  // Pessoas que já estão no app: pelo CPF, pelo nome e nascimento, e com o nome digitado errado.
  existentes.forEach((f, i) => {
    const nome = i === 2 ? f.nome.replace(/([aeiou])/, '$1$1') : f.nome;
    linhas.push([
      carimbo(), nome, f.dataNascimento ? br(f.dataNascimento) : '', celular(), i === 0 && f.cpf ? f.cpf : '', '', '', '', '', '',
      'Sim', 'Sim',
    ]);
  });
  // Problemas comuns: CPF que não existe, linha sem nome e resposta repetida.
  linhas.push([carimbo(), 'Pessoa Com Cpf Errado', '10/10/2009', celular(), '123.456.789-00', '', '', '', '', '', 'Sim', 'Sim']);
  linhas.push([carimbo(), '', '', '', '', '', '', '', '', '', '', '']);
  linhas.push([...linhas[0].slice(0, 1), ...linhas[0].slice(1)]);
  return gerarCsv(CABECALHOS, faker.helpers.shuffle(linhas));
}
