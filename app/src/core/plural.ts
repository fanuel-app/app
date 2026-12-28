/** Número com a palavra certa: `plural(1, 'pessoa', 'pessoas')` → "1 pessoa"; com 0 ou 3, "0 pessoas", "3 pessoas". */
export const plural = (n: number, um: string, varios: string) => `${n} ${n === 1 ? um : varios}`;
