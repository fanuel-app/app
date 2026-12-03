/** Anos que dá para escolher como destino: os que já têm dados, o atual e o próximo (inscrições do ano que vem). */
export function anosDeDestino(anos: number[], ano: number): number[] {
  return [...new Set([...anos, ano, Math.max(...anos, ano) + 1])].sort((a, b) => b - a);
}
