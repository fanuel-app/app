// O que o navegador guarda fora do banco e pode ter nome de gente. O resto (perfil, ano, visões salvas) é só preferência.

/** Nome de quem registra os contatos com as famílias (Faltas). */
export const CHAVE_MEU_NOME = 'fanuel.meuNome';
/** "Quem é você?" da antiga tela Meus crismandos: não se grava mais, mas ainda pode estar no aparelho. */
const PREFIXO_QUEM_SOU = 'fanuel.secre.';
/** Filtro aberto na tela Filtros, com a busca por nome (sessionStorage). */
export const CHAVE_FILTRO_ATUAL = 'fanuel.filtros.atual';

/** "Apagar tudo": tira do navegador os nomes que ficam fora do banco. */
export function esquecerNomes(): void {
  try {
    for (const chave of Object.keys(localStorage)) {
      if (chave === CHAVE_MEU_NOME || chave.startsWith(PREFIXO_QUEM_SOU)) localStorage.removeItem(chave);
    }
    sessionStorage.removeItem(CHAVE_FILTRO_ATUAL);
  } catch { /* sem armazenamento: não há o que apagar */ }
}
