// Feriados nacionais e de Belo Horizonte, calculados para qualquer ano. São só um aviso: quem decide se tem encontro é o grupo.
// Carnaval, Quarta-feira de Cinzas e Páscoa entram pelo nome, porque não são feriados oficiais.
import { dataEscrita, hojeIso } from './datas';

/** Domingo de Páscoa (algoritmo de Meeus, calendário gregoriano). */
export function pascoa(ano: number): Date {
  const a = ano % 19, b = Math.floor(ano / 100), c = ano % 100;
  const h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
  const l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return new Date(ano, Math.floor(n / 31) - 1, (n % 31) + 1, 12);
}

const FIXOS: [string, string][] = [
  ['01-01', 'Ano Novo'], ['04-21', 'Tiradentes'], ['05-01', 'Dia do Trabalho'], ['09-07', 'Independência'], ['10-12', 'Nossa Senhora Aparecida'],
  ['11-02', 'Finados'], ['11-15', 'Proclamação da República'], ['11-20', 'Consciência Negra'], ['12-25', 'Natal'],
  // Belo Horizonte (Lei 1.327/1967), com a Sexta-feira da Paixão e Corpus Christi
  ['08-15', 'Assunção de Nossa Senhora'], ['12-08', 'Imaculada Conceição'],
];

export interface Feriado { data: string; nome: string; oficial: boolean }

export function feriados(ano: number): Feriado[] {
  const daPascoa = (dias: number) => { const d = pascoa(ano); d.setDate(d.getDate() + dias); return hojeIso(d); };
  return [
    ...FIXOS.map(([dia, nome]) => ({ data: `${ano}-${dia}`, nome, oficial: true })),
    { data: daPascoa(-48), nome: 'Carnaval', oficial: false },
    { data: daPascoa(-47), nome: 'Carnaval', oficial: false },
    { data: daPascoa(-46), nome: 'Quarta-feira de Cinzas', oficial: false },
    { data: daPascoa(-2), nome: 'Sexta-feira da Paixão', oficial: true },
    { data: daPascoa(0), nome: 'Páscoa', oficial: false },
    { data: daPascoa(60), nome: 'Corpus Christi', oficial: true },
  ].sort((a, b) => a.data.localeCompare(b.data));
}

/** Feriados no dia (primeiro) e nos dias em volta (`perto`, em dias), já escritos para a tela: "Feriado na segunda: Independência". */
export function avisosDeFeriado(data: string, perto: number[] = []): { nome: string; texto: string }[] {
  return [0, ...perto].flatMap((dias) => {
    const d = new Date(`${data}T12:00:00`);
    d.setDate(d.getDate() + dias);
    const dia = hojeIso(d);
    const quando = dias === 0 ? '' : ` na ${dataEscrita(dia, 'semana').replace('-feira', '')}`;
    return feriados(d.getFullYear()).filter((f) => f.data === dia).map((f) => ({ nome: f.nome, texto: f.oficial ? `Feriado${quando}: ${f.nome}` : `${f.nome}${quando}` }));
  });
}
