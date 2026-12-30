/** A data de hoje neste aparelho (AAAA-MM-DD). Não usa UTC: depois das 21h em Brasília, o UTC já é o dia seguinte. */
export function hojeIso(d = new Date()): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** Idade em anos completos, pelo relógio do aparelho. Sem data, ou com data no futuro: null. */
export function idadeEm(nascimento: string | null | undefined, hoje = hojeIso()): number | null {
  if (!nascimento || !/^\d{4}-\d{2}-\d{2}$/.test(nascimento) || nascimento > hoje) return null;
  return Number(hoje.slice(0, 4)) - Number(nascimento.slice(0, 4)) - (hoje.slice(5) < nascimento.slice(5) ? 1 : 0);
}

const FORMATOS = {
  /** "sábado, 8 de fevereiro" */
  longo: { weekday: 'long', day: 'numeric', month: 'long' },
  /** "8 de fevereiro" */
  diaMes: { day: 'numeric', month: 'long' },
  mesCurto: { month: 'short' },
  /** "sáb., 08/02" */
  curto: { weekday: 'short', day: '2-digit', month: '2-digit' },
  /** "08/02" */
  numerico: { day: '2-digit', month: '2-digit' },
  /** "sábado" */
  semana: { weekday: 'long' },
  /** "sáb." */
  semanaCurta: { weekday: 'short' },
  /** "fevereiro" */
  mes: { month: 'long' },
} satisfies Record<string, Intl.DateTimeFormatOptions>;

/** Data AAAA-MM-DD escrita em português. Meio-dia evita cair no dia anterior por causa do fuso. */
export function dataEscrita(iso: string, formato: keyof typeof FORMATOS): string {
  return new Date(`${iso}T12:00:00`).toLocaleDateString('pt-BR', FORMATOS[formato]);
}

/** "20 de março", "1 a 3 de maio" ou "30 de abril a 2 de maio". */
export function periodo(inicio: string, fim: string | null): string {
  if (!fim || fim <= inicio) return dataEscrita(inicio, 'diaMes');
  const comeco = inicio.slice(0, 7) === fim.slice(0, 7) ? String(Number(inicio.slice(8))) : dataEscrita(inicio, 'diaMes');
  return `${comeco} a ${dataEscrita(fim, 'diaMes')}`;
}

/** 0,482 → "48%"; sem valor → "—". */
export const porcentagem = (x: number | null) => (x == null ? '—' : `${Math.round(x * 100)}%`);
