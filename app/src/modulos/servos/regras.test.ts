import { expect, it } from 'vitest';
import type { ServicoNoGrupo, ServoResumo } from '../../core/dados/tipos';
import { filtrarServos, INICIAL, type FiltrosServos } from './regras';

const servico = (grupo: ServicoNoGrupo['grupo'], ministerio: string, papel: ServicoNoGrupo['papel'] = 'servo') =>
  ({ grupo, ministerios: [ministerio], papel, avaliacao: null }) as ServicoNoGrupo;
const servo = (nome: string, ...servicos: ServicoNoGrupo[]) => ({ pessoaId: nome, nome, servicos }) as ServoResumo;
const servos = [
  servo('Gabriela Conceição', servico('perse', 'Música'), servico('goff', 'Acolhida', 'coord_ministerio')),
  servo('Davi Souza', servico('goff', 'Música')),
];
const nomes = (f: Partial<FiltrosServos>) => filtrarServos(servos, { ...INICIAL, ...f }).map((s) => s.nome);

it('acha o servo sem acento, pelo sobrenome e com letra errada', () => {
  expect(nomes({ busca: 'conceicao' })).toEqual(['Gabriela Conceição']);
  expect(nomes({ busca: 'souza' })).toEqual(['Davi Souza']);
  expect(nomes({ busca: 'Gabriella' })).toEqual(['Gabriela Conceição']);
  expect(nomes({ busca: '  ' })).toHaveLength(2);
  expect(nomes({ busca: 'xavier' })).toEqual([]);
});

it('grupo, ministério e papel precisam bater no mesmo serviço', () => {
  expect(nomes({ grupo: 'goff', ministerio: 'Música' })).toEqual(['Davi Souza']);
  expect(nomes({ grupo: 'perse', papel: 'coord_ministerio' })).toEqual([]);
  expect(nomes({ variosGrupos: true })).toEqual(['Gabriela Conceição']);
});
