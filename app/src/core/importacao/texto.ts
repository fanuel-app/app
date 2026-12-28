// Comparação de textos tolerante a acento, maiúsculas e pequenos erros de digitação.
// Usada na busca de pessoas e para achar "a mesma pessoa" na importação.

/** "  José  da SILVA " → "jose da silva" */
export function normalizar(s: string): string {
  return s.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9@. ]+/g, ' ').replace(/\s+/g, ' ').trim();
}

/** Distância de edição (Levenshtein), com limite para parar cedo. */
export function distancia(a: string, b: string, limite = Infinity): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > limite) return limite + 1;
  let ant = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const atual = [i];
    let menor = i;
    for (let j = 1; j <= b.length; j++) {
      atual[j] = Math.min(ant[j] + 1, atual[j - 1] + 1, ant[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      menor = Math.min(menor, atual[j]);
    }
    if (menor > limite) return limite + 1;
    ant = atual;
  }
  return ant[b.length];
}

/** Quantos erros de digitação aceitar numa palavra desse tamanho. */
const tolerancia = (n: number) => (n >= 7 ? 2 : n >= 4 ? 1 : 0);

/** Palavras de ligação que não ajudam a distinguir nomes. */
const LIGACAO = new Set(['da', 'de', 'do', 'das', 'dos', 'e']);

/**
 * A busca combina com o nome? Cada palavra digitada precisa bater com alguma palavra do nome:
 * pelo começo ("gab" → "Gabriela") ou com até 1–2 letras erradas ("Gabriella" → "Gabriela").
 * `nomeNormalizado` já deve vir de normalizar().
 */
export function buscaCombina(busca: string, nomeNormalizado: string): boolean {
  const termos = normalizar(busca).split(' ').filter(Boolean);
  if (termos.length === 0) return true;
  const palavras = nomeNormalizado.split(' ');
  return termos.every((t) => {
    const tol = tolerancia(t.length);
    return palavras.some((p) => p.startsWith(t) || (tol > 0 && (distancia(t, p, tol) <= tol || (p.length > t.length && distancia(t, p.slice(0, t.length), tol) <= tol))));
  });
}

/** Semelhança entre dois nomes completos, de 0 a 1 (1 = iguais), ignorando "da", "de", "dos"... */
export function semelhancaNomes(a: string, b: string): number {
  const pa = normalizar(a).split(' ').filter((p) => p && !LIGACAO.has(p));
  const pb = normalizar(b).split(' ').filter((p) => p && !LIGACAO.has(p));
  if (!pa.length || !pb.length) return 0;
  const x = pa.join(' ');
  const y = pb.join(' ');
  return 1 - distancia(x, y) / Math.max(x.length, y.length);
}

/** Só os dígitos de um texto. */
export const digitos = (s: string) => s.replace(/\D+/g, '');

/** Respostas como "não", "não tem nenhuma observação" ou "." */
const SEM_OBSERVACAO = /^(n|nn|na|n a|x|nada|negativo|nao se aplica|nao que eu saiba|(nada|nao) a (declarar|informar)|(nao )?(nao|sem|nenhuma?|nao (tem|tenho|possui|possuo|ha)( (nada|nenhuma?))?)( (observacao|observacoes|restricao|restricoes|necessidade|necessidades)( especial| especiais)?)?)$/;

/**
 * A observação, ou null quando a resposta não diz nada. Vale só a resposta inteira:
 * "Não posso comer glúten" continua valendo.
 */
export function observacaoRelevante(s: string | null | undefined): string | null {
  const limpo = normalizar(s ?? '').replace(/[.@]/g, ' ').replace(/\s+/g, ' ').trim();
  return limpo && !SEM_OBSERVACAO.test(limpo) ? s!.trim() : null;
}
