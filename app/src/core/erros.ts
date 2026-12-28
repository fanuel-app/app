import { ErroAmigavel } from './dados/tipos';

/** Texto de erro para a tela: as mensagens nossas já são simples; qualquer outra vira a frase `padrao`, e o detalhe técnico fica no console. */
export function textoDoErro(e: unknown, padrao = 'Não consegui salvar. Nada mudou; tente de novo.'): string {
  if (e instanceof ErroAmigavel) return e.message;
  console.error(e);
  return padrao;
}
