// Junta dois conjuntos de dados da mesma pessoa. Usada na gravação da ficha e nas inscrições.
import type { PessoaEntrada } from '../../core/dados/tipos';
import { vazio } from './comparar';

/** O que a segunda traz preenchido vale; o que vem em branco não apaga nada. */
export function mesclar(atual: PessoaEntrada, nova: PessoaEntrada): PessoaEntrada {
  const r: PessoaEntrada = { ...atual };
  for (const [k, v] of Object.entries(nova) as [keyof PessoaEntrada, unknown][]) {
    if (k === 'responsaveis') continue;
    if (!vazio(v)) (r as unknown as Record<string, unknown>)[k] = v;
  }
  if (nova.responsaveis?.some((x) => !vazio(x.nome))) r.responsaveis = nova.responsaveis;
  return r;
}
