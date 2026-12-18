// Compara o que veio da planilha com a ficha. Usado pela sincronização e pelas inscrições.
import type { PessoaEntrada } from '../../core/dados/tipos';
import { normalizar } from '../../core/importacao/texto';

export interface Diferenca { campo: keyof PessoaEntrada; noApp: string; naPlanilha: string }

export const vazio = (v: unknown) => v == null || (typeof v === 'string' && v.trim() === '');

/**
 * O que a planilha diz de diferente da ficha (os dois preenchidos). Responsáveis: vale o que está no app.
 * `original`: o que a pessoa tinha respondido. Campo que repete a resposta original não conta: foi corrigido no app.
 */
export function diferencas(atual: PessoaEntrada, nova: PessoaEntrada, original?: PessoaEntrada | null): Diferenca[] {
  const r: Diferenca[] = [];
  for (const campo of Object.keys(nova) as (keyof PessoaEntrada)[]) {
    // Foto diferente não vira dúvida: fica a do app, e a da planilha só entra se a ficha não tiver.
    if (campo === 'nome' || campo === 'responsaveis' || campo === 'fotoDriveId') continue;
    const a = atual[campo];
    const n = nova[campo];
    if (vazio(a) || vazio(n) || normalizar(String(a)) === normalizar(String(n))) continue;
    if (original && normalizar(String(original[campo] ?? '')) === normalizar(String(n))) continue;
    r.push({ campo, noApp: String(a), naPlanilha: String(n) });
  }
  return r;
}

/** Só o que falta na ficha. Nada do que já está no app muda. */
export function soVazios(atual: PessoaEntrada, nova: PessoaEntrada): PessoaEntrada {
  const r: PessoaEntrada = { nome: atual.nome };
  for (const [k, v] of Object.entries(nova) as [keyof PessoaEntrada, unknown][]) {
    if (k === 'nome' || k === 'responsaveis' || vazio(v) || !vazio(atual[k])) continue;
    (r as unknown as Record<string, unknown>)[k] = v;
  }
  if (!atual.responsaveis?.length && nova.responsaveis?.length) r.responsaveis = nova.responsaveis;
  return r;
}
