import { describe, expect, it } from 'vitest';
import { DE_ONIBUS, type OnibusDoRetiro, type Sentido, type Transporte, type Trecho } from '../../core/dados/tipos-transporte';
import { carrosDe, contaDosOnibus, naoCombina, quandoSai, resumoDoTransporte, textoLivres, trechoDe } from './transporte';

const [ana, bia, caio, davi] = ['Ana Lima', 'Bia Melo', 'Caio Reis', 'Davi Luz'].map((nome) => ({ id: nome.split(' ')[0].toLowerCase(), nome }));
const equipe = [ana, bia, caio, davi];
const t = (...trechos: [string, Sentido, Partial<Trecho>][]): Transporte => ({ onibus: [], trechos: trechos.map(([pessoaId, sentido, x]) => ({ ...DE_ONIBUS, pessoaId, sentido, ...x })) });
const carros = (x: Transporte) => ({ ida: carrosDe(equipe, x, 'ida').carros, volta: carrosDe(equipe, x, 'volta').carros });

describe('transporte do retiro', () => {
  it('quem não respondeu vai de ônibus; a volta sem resposta é igual à ida, sem a hora dela', () => {
    const x = t(['ana', 'ida', { como: 'dirige', lugares: 3, dia: 0, hora: '14:00', lugar: 'Centro' }]);
    expect(trechoDe(x, 'bia', 'volta')).toEqual(DE_ONIBUS);
    expect(trechoDe(x, 'ana', 'volta')).toMatchObject({ como: 'dirige', lugares: 3, dia: null, hora: null, lugar: null });
  });

  it('conta quantos vão e quantos voltam: vai direto só não conta na ida; quem sai mais cedo, só na volta', () => {
    const p = (x = {}) => ({ cancelou: false, vaiDireto: false, naoVoltaDeOnibus: false, ...x });
    const x = t(['ana', 'ida', { como: 'dirige' }], ['bia', 'volta', { como: 'carona', carroDe: 'ana' }]);
    const c = contaDosOnibus([p(), p({ vaiDireto: true }), p({ naoVoltaDeOnibus: true }), p({ vaiDireto: true, naoVoltaDeOnibus: true }), p({ cancelou: true })], equipe, x);
    expect(c).toEqual({ ida: { participantes: 2, servos: 3, total: 5 }, volta: { participantes: 2, servos: 2, total: 4 } });
  });

  it('monta os carros em ordem de saída, com os lugares que sobram', () => {
    const x = t(['ana', 'ida', { como: 'dirige', lugares: 1, dia: 0, hora: '14:00' }], ['bia', 'ida', { como: 'dirige', dia: -1, hora: '20:00' }], ['caio', 'ida', { como: 'carona', carroDe: 'ana' }], ['davi', 'ida', { como: 'carona' }]);
    const r = carrosDe(equipe, x, 'ida');
    expect(r.carros.map((c) => [c.nome, c.passageiros.map((p) => p.servo.id), c.livres])).toEqual([['Carro de Bia', [], null], ['Carro de Ana', ['caio'], 0]]);
    expect(r.semCarro.map((p) => p.servo.id)).toEqual(['davi']);
    expect(r.deOnibus).toBe(0);
  });

  it('se quem dirige desiste ou só vai na ida, a carona fica sem carro, e não some', () => {
    const x = t(['ana', 'ida', { como: 'dirige', lugares: 3 }], ['ana', 'volta', {}], ['bia', 'ida', { como: 'carona', carroDe: 'ana' }]);
    expect(carrosDe(equipe, x, 'ida').carros[0].passageiros).toHaveLength(1);
    expect(carrosDe(equipe, x, 'volta')).toMatchObject({ carros: [], semCarro: [{ servo: bia }] });
    expect(resumoDoTransporte(bia, x, carros(x))).toBe('Vai no carro de Ana · volta de carona, sem carro ainda');
  });

  it('dois donos com o mesmo nome: o carro leva o nome inteiro', () => {
    const outra = { id: 'ana2', nome: 'Ana Paz' };
    const x = t(['ana', 'ida', { como: 'dirige' }], ['ana2', 'ida', { como: 'dirige' }]);
    expect(carrosDe([ana, outra], x, 'ida').carros.map((c) => c.nome).sort()).toEqual(['Carro de Ana Lima', 'Carro de Ana Paz']);
  });

  it('avisa quando o dia ou a hora não combinam', () => {
    const carro = { ...DE_ONIBUS, dia: 0, hora: '14:00' };
    expect(naoCombina({ ...DE_ONIBUS, dia: 1 }, carro, '2027-04-30')).toBe('Só pode sábado');
    expect(naoCombina({ ...DE_ONIBUS, dia: 0, hora: '20:00' }, carro, '2027-04-30')).toBe('Só pode às 20h');
    expect(naoCombina({ ...DE_ONIBUS, hora: '13:00' }, carro, '2027-04-30')).toBeNull();
    expect(naoCombina(DE_ONIBUS, carro, '2027-04-30')).toBeNull();
  });

  it('textos: dia, hora e lugar; lugares; líder', () => {
    expect(quandoSai({ ...DE_ONIBUS, dia: -1, hora: '19:10', lugar: 'Buritis' }, '2027-04-30')).toBe('quinta, 19h10 · Buritis');
    expect(quandoSai(DE_ONIBUS, '2027-04-30')).toBe('');
    expect([null, -1, 0, 1, 2].map(textoLivres)).toEqual(['Falta dizer quantos lugares', '1 a mais', 'Cheio', '1 lugar livre', '2 lugares livres']);
    const x = { ...t(), onibus: [{ numero: 2, lideres: ['caio'] } as OnibusDoRetiro] };
    expect(resumoDoTransporte(caio, x, carros(x))).toBe('Vai e volta de ônibus · líder do ônibus 2');
  });
});
