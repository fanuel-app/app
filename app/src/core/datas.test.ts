import { describe, expect, it } from 'vitest';
import { idadeEm } from './datas';

describe('idade', () => {
  it('conta anos completos: muda no dia do aniversário', () => {
    expect(idadeEm('2010-12-08', '2026-12-07')).toBe(15);
    expect(idadeEm('2010-12-07', '2026-12-07')).toBe(16);
    expect(idadeEm('2008-02-29', '2027-02-28')).toBe(18);
    expect(idadeEm('2008-02-29', '2027-03-01')).toBe(19);
  });

  it('sem data, data pela metade ou no futuro não tem idade', () => {
    expect(idadeEm('', '2026-12-07')).toBeNull();
    expect(idadeEm(null, '2026-12-07')).toBeNull();
    expect(idadeEm('2027-01-01', '2026-12-07')).toBeNull();
  });
});
