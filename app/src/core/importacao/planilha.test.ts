import { describe, expect, it } from 'vitest';
import { lerCsv } from './csv.teste';
import { gerarCsv, montar } from './planilha';
import { buscaCombina, normalizar, semelhancaNomes } from './texto';

describe('planilha', () => {
  it('monta cabeçalhos únicos e ignora linhas vazias', () => {
    const p = montar([['Nome', 'Nome', ''], ['Ana', 'B', ''], ['', '', ''], ['Bia']]);
    expect(p.cabecalhos).toEqual(['Nome', 'Nome (2)', 'Coluna 3']);
    expect(p.linhas).toEqual([['Ana', 'B', ''], ['Bia', '', '']]);
  });

  it('gera CSV que volta igual', () => {
    const csv = gerarCsv(['Nome', 'Obs'], [['Ana; Bia', 'diz "oi"'], ['Caio', null]]);
    expect(lerCsv(csv)).toEqual([['Nome', 'Obs'], ['Ana; Bia', 'diz "oi"'], ['Caio', '']]);
  });
});

describe('busca tolerante', () => {
  it('ignora acento, aceita começo de palavra e erro pequeno de digitação', () => {
    const nome = normalizar('Gabriela Conceição de Araújo');
    expect(buscaCombina('gab', nome)).toBe(true);
    expect(buscaCombina('conceicao', nome)).toBe(true);
    expect(buscaCombina('Gabriella Araujo', nome)).toBe(true);
    expect(buscaCombina('Conseição', nome)).toBe(true);
    expect(buscaCombina('Mariana', nome)).toBe(false);
    expect(buscaCombina('ana', normalizar('Ana Luiza'))).toBe(true);
  });

  it('mede a semelhança de nomes ignorando "da", "de", "dos"', () => {
    expect(semelhancaNomes('Maria da Silva', 'MARIA SILVA')).toBe(1);
    expect(semelhancaNomes('João Pedro Souza', 'Joao Pedro Sousa')).toBeGreaterThan(0.9);
    expect(semelhancaNomes('João Pedro Souza', 'Ana Clara Lima')).toBeLessThan(0.5);
  });
});
