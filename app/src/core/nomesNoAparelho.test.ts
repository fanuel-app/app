// @vitest-environment jsdom
import { expect, it } from 'vitest';
import { CHAVE_FILTRO_ATUAL, CHAVE_MEU_NOME, esquecerNomes } from './nomesNoAparelho';

it('"Apagar tudo" esquece os nomes e mantém as preferências', () => {
  localStorage.setItem(CHAVE_MEU_NOME, 'Pessoa Inventada');
  localStorage.setItem('fanuel.secre.crisma.2026', 'id-inventado');
  sessionStorage.setItem(CHAVE_FILTRO_ATUAL, '{"busca":"Pessoa Inventada"}');
  localStorage.setItem('fanuel.apagouDados', '1');
  localStorage.setItem('fanuel.perfil', '{"tipo":"coord_geral_fanuel"}');

  esquecerNomes();
  expect(sessionStorage).toHaveLength(0);
  expect(Object.keys(localStorage).sort()).toEqual(['fanuel.apagouDados', 'fanuel.perfil']);
});
