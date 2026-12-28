import { describe, expect, it } from 'vitest';
import { observacaoRelevante } from './texto';

describe('observacaoRelevante', () => {
  it('descarta respostas que não dizem nada', () => {
    for (const s of ['', '.', '-', 'Não', 'NÃO!', 'não tem.', 'Não possuo', 'Não, não tem', 'Nada', 'Nenhuma', 'N/A', 'x', 'Sem observações', 'Não possui nenhuma necessidade especial', 'Não que eu saiba 🙂']) {
      expect(observacaoRelevante(s), s).toBeNull();
    }
  });

  it('mantém qualquer resposta com conteúdo', () => {
    for (const s of ['Não posso comer glúten', 'Não, só asma', 'Sim', 'Nada de amendoim', 'Sem lactose', 'Não tem um dos rins']) {
      expect(observacaoRelevante(` ${s} `)).toBe(s);
    }
  });
});
