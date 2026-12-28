import { describe, expect, it } from 'vitest';
import { hojeIso } from './datas';
import { avisosDeFeriado, feriados, pascoa } from './feriados';

describe('feriados', () => {
  it('Páscoa em anos conhecidos', () => {
    expect([2024, 2025, 2026, 2027, 2038].map((a) => hojeIso(pascoa(a)))).toEqual(['2024-03-31', '2025-04-20', '2026-04-05', '2027-03-28', '2038-04-25']);
  });
  it('nacionais e de BH em 2027', () => {
    expect(feriados(2027).filter((f) => f.oficial).map((f) => f.data.slice(5))).toEqual(['01-01', '03-26', '04-21', '05-01', '05-27', '08-15', '09-07', '10-12', '11-02', '11-15', '11-20', '12-08', '12-25']);
  });
  it('avisa no dia e, se pedirem, em volta dele', () => {
    const textos = (data: string, perto?: number[]) => avisosDeFeriado(data, perto).map((a) => a.texto);
    expect(textos('2027-09-07')).toEqual(['Feriado: Independência']);
    expect(textos('2027-02-09')).toEqual(['Carnaval']);
    expect(textos('2027-11-14')).toEqual([]);
    expect(textos('2027-11-14', [-2, 1])).toEqual(['Feriado na segunda: Proclamação da República']);
    expect(textos('2027-02-07', [-2, 1])).toEqual(['Carnaval na segunda']);
    expect(textos('2027-03-28', [-2, 1])).toEqual(['Páscoa', 'Feriado na sexta: Sexta-feira da Paixão']);
    expect(textos('2028-12-31', [-2, 1])).toEqual(['Feriado na segunda: Ano Novo']);
  });
});
