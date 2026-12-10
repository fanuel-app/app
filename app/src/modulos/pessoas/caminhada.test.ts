import { describe, expect, it } from 'vitest';
import type { ItemHistorico } from '../../core/dados/tipos';
import { papelNoAno, porAno, resumoCaminhada } from './caminhada';

const h: ItemHistorico[] = [
  { ano: 2026, grupo: 'crisma', tipo: 'equipe', descricao: 'Servo · Secretaria' },
  { ano: 2026, grupo: 'crisma', tipo: 'retiro_servo', descricao: 'Serviu no Kerigma' },
  { ano: 2025, grupo: 'crisma', tipo: 'turma', descricao: 'Crismou' },
  { ano: 2025, grupo: 'crisma', tipo: 'retiro_participante', descricao: 'Fez o Kerigma' },
  { ano: 2025, grupo: 'perse', tipo: 'equipe', descricao: 'Servo · Música' },
];

describe('caminhada no Fanuel', () => {
  it('resume anos, retiros e anos servindo', () => {
    expect(resumoCaminhada(h)).toEqual({ anos: 2, retiros: 2, anosServindo: 2 });
    expect(resumoCaminhada([])).toEqual({ anos: 0, retiros: 0, anosServindo: 0 });
  });
  it('o papel no ano é a turma; sem turma, a equipe', () => {
    expect(papelNoAno(h, 'crisma', 2025)?.descricao).toBe('Crismou');
    expect(papelNoAno(h, 'crisma', 2026)?.descricao).toBe('Servo · Secretaria');
    expect(papelNoAno(h, 'goff', 2026)).toBeUndefined();
  });
  it('agrupa por ano, na ordem em que vieram', () => {
    expect(porAno(h).map(([a, i]) => [a, i.length])).toEqual([[2026, 2], [2025, 3]]);
  });
});
