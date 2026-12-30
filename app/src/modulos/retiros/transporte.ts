// Regras dos ônibus e dos carros do retiro, sem tela: quantos vão e voltam, e quem vai com quem.
import type { PessoaNoCredenciamento, ServoNoRetiro } from '../../core/dados/tipos';
import { DE_ONIBUS, type Sentido, type Transporte, type Trecho } from '../../core/dados/tipos-transporte';
import { plural } from '../../core/plural';
import { diaDaSemana } from './escalas';

/** Para o primeiro ônibus. Os seguintes repetem o último. Cada um pode ser mudado. */
export const LUGARES_DO_ONIBUS = 46;

/** Quem não respondeu vai de ônibus, e a volta sem resposta é igual à ida (sem o dia e a hora, que são outros). */
export function trechoDe(t: Transporte, pessoaId: string, sentido: Sentido): Trecho {
  const de = (s: Sentido) => t.trechos.find((x) => x.pessoaId === pessoaId && x.sentido === s);
  const proprio = de(sentido);
  if (proprio) return proprio;
  const ida = sentido === 'volta' ? de('ida') : undefined;
  return ida ? { ...ida, dia: null, hora: null, lugar: null } : DE_ONIBUS;
}

type Servo = Pick<ServoNoRetiro, 'id' | 'nome'>;
export interface NoCarro<S extends Servo = Servo> { servo: S; trecho: Trecho }
export interface Carro<S extends Servo = Servo> extends NoCarro<S> { nome: string; passageiros: NoCarro<S>[]; /** Lugares que sobram; negativo = gente a mais. Null = não se sabe quantos lugares tem. */ livres: number | null }
/** Os carros de um sentido, em ordem de saída, e quem quer carona e ainda não tem (ou perdeu) o carro. */
export function carrosDe<S extends Servo>(equipe: S[], t: Transporte, sentido: Sentido): { carros: Carro<S>[]; semCarro: NoCarro<S>[]; deOnibus: number } {
  const todos = equipe.map((servo) => ({ servo, trecho: trechoDe(t, servo.id, sentido) }));
  const dirigem = todos.filter((x) => x.trecho.como === 'dirige');
  const primeiro = (nome: string) => nome.split(' ')[0];
  const carros = dirigem.map((x) => {
    const passageiros = todos.filter((y) => y.trecho.como === 'carona' && y.trecho.carroDe === x.servo.id);
    const repetido = dirigem.some((y) => y !== x && primeiro(y.servo.nome) === primeiro(x.servo.nome));
    return { ...x, nome: `Carro de ${repetido ? x.servo.nome : primeiro(x.servo.nome)}`, passageiros, livres: x.trecho.lugares == null ? null : x.trecho.lugares - passageiros.length };
  });
  const saida = ({ trecho }: NoCarro) => `${(trecho.dia ?? 99) + 10}`.padStart(3, '0') + (trecho.hora ?? '99');
  carros.sort((a, b) => saida(a).localeCompare(saida(b)));
  const comCarro = new Set(carros.flatMap((c) => c.passageiros.map((p) => p.servo.id)));
  return { carros, semCarro: todos.filter((x) => x.trecho.como === 'carona' && !comCarro.has(x.servo.id)), deOnibus: todos.filter((x) => x.trecho.como === 'onibus').length };
}

/** Quantos vão e quantos voltam de ônibus: os participantes e os servos. */
export function contaDosOnibus(pessoas: Pick<PessoaNoCredenciamento, 'cancelou' | 'vaiDireto' | 'naoVoltaDeOnibus'>[], equipe: Servo[], t: Transporte): Record<Sentido, { participantes: number; servos: number; total: number }> {
  const conta = (sentido: Sentido) => {
    const participantes = pessoas.filter((p) => !p.cancelou && !(sentido === 'ida' ? p.vaiDireto : p.naoVoltaDeOnibus)).length;
    const servos = equipe.filter((s) => trechoDe(t, s.id, sentido).como === 'onibus').length;
    return { participantes, servos, total: participantes + servos };
  };
  return { ida: conta('ida'), volta: conta('volta') };
}

/** "19:00" vira "19h"; "19:10", "19h10". */
export const horaEscrita = (h: string) => { const [a, b] = h.split(':'); return `${Number(a)}h${b === '00' ? '' : b}`; };
/** "quinta, 19h · Buritis". */
export const quandoSai = (t: Trecho, data: string) => [[t.dia == null ? null : diaDaSemana(data, t.dia), t.hora && horaEscrita(t.hora)].filter(Boolean).join(', '), t.lugar].filter(Boolean).join(' · ');

/** Por que esta carona não combina com o carro, ou null. */
export function naoCombina(carona: Trecho, carro: Trecho, data: string): string | null {
  if (carona.dia != null && carro.dia != null && carona.dia !== carro.dia) return `Só pode ${diaDaSemana(data, carona.dia)}`;
  return carona.hora && carro.hora && carona.hora > carro.hora ? `Só pode às ${horaEscrita(carona.hora)}` : null;
}

export const textoLivres = (livres: number | null) => (livres == null ? 'Falta dizer quantos lugares' : livres < 0 ? `${-livres} a mais` : livres === 0 ? 'Cheio' : plural(livres, 'lugar livre', 'lugares livres'));

/** "Vai de ônibus · volta no carro de Ester". */
export function resumoDoTransporte(servo: Servo, t: Transporte, carros: Record<Sentido, Carro[]>): string {
  const texto = (s: Sentido) => {
    const x = trechoDe(t, servo.id, s);
    if (x.como === 'onibus') return 'de ônibus';
    if (x.como === 'dirige') return 'dirigindo';
    const carro = carros[s].find((c) => c.servo.id === x.carroDe);
    return carro ? `no ${carro.nome.replace('Carro', 'carro')}` : 'de carona, sem carro ainda';
  };
  const lidera = t.onibus.find((o) => o.lideres.includes(servo.id));
  const [ida, volta] = [texto('ida'), texto('volta')];
  return [ida === volta ? `Vai e volta ${ida}` : `Vai ${ida} · volta ${volta}`, lidera && `líder do ônibus ${lidera.numero}`].filter(Boolean).join(' · ');
}
