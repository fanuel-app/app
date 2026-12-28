import { expect, it } from 'vitest';
import { plural } from './plural';

it('só 1 fica no singular', () => {
  expect([0, 1, 2].map((n) => plural(n, 'pessoa entrou', 'pessoas entraram'))).toEqual(['0 pessoas entraram', '1 pessoa entrou', '2 pessoas entraram']);
});
