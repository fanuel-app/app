// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { lerQuemSou, salvarQuemSou } from '../modulos/crismandos/quemSou';
import { CHAVE_FILTRO_ATUAL, CHAVE_MEU_NOME, esquecerNomes } from './nomesNoAparelho';

it('"Apagar tudo" esquece os nomes e mantém as preferências', () => {
  salvarQuemSou('crisma', 2026, 'id-inventado', 'Pessoa Inventada');
  salvarQuemSou('crisma', 2027, 'id-inventado', null);
  sessionStorage.setItem(CHAVE_FILTRO_ATUAL, '{"busca":"Pessoa Inventada"}');
  localStorage.setItem('fanuel.apagouDados', '1');
  localStorage.setItem('fanuel.perfil', '{"tipo":"coord_geral_fanuel"}');
  expect(localStorage.getItem(CHAVE_MEU_NOME)).toBe('Pessoa Inventada');

  esquecerNomes();
  expect(lerQuemSou('crisma', 2026)).toBeNull();
  expect(sessionStorage).toHaveLength(0);
  expect(Object.keys(localStorage).sort()).toEqual(['fanuel.apagouDados', 'fanuel.perfil']);
});
