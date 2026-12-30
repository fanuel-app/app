// Ônibus e carros de um retiro.

export type Sentido = 'ida' | 'volta';
export type ComoVai = 'onibus' | 'dirige' | 'carona';
/** Como um servo vai (ou volta). */
export interface Trecho {
  como: ComoVai;
  /** De carona: quem dirige. Null = ainda sem carro. */
  carroDe: string | null;
  /** Conta do primeiro dia do retiro (0); -1 = um dia antes. */
  dia: number | null;
  /** "19:00". */
  hora: string | null;
  /** Na ida, de onde sai; na volta, para onde vai. */
  lugar: string | null;
  /** Quem dirige: quantas pessoas leva, sem contar quem dirige. */
  lugares: number | null;
}
export const DE_ONIBUS: Trecho = { como: 'onibus', carroDe: null, dia: null, hora: null, lugar: null, lugares: null };
export interface OnibusDoRetiro {
  id: string; numero: number; lugares: number;
  /** Quantas pessoas já entraram, pela soma dos toques. */
  entraram: Record<Sentido, number>;
  /** Quando saiu, ou null. */
  saiu: Record<Sentido, string | null>;
  /** Pessoas da equipe que lideram o ônibus. */
  lideres: string[];
}
export interface Transporte { onibus: OnibusDoRetiro[]; trechos: (Trecho & { pessoaId: string; sentido: Sentido })[] }
