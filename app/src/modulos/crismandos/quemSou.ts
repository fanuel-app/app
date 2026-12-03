import type { SlugGrupo } from '../../core/dados/tipos';
// Fase A: sem login, a pessoa diz quem é e o aparelho lembra. Na fase B, vem do login.
const chave = (g: SlugGrupo, ano: number) => `fanuel.secre.${g}.${ano}`;
export function lerQuemSou(g: SlugGrupo, ano: number): string | null { try { return localStorage.getItem(chave(g, ano)); } catch { return null; } }
export function salvarQuemSou(g: SlugGrupo, ano: number, id: string | null, nome: string | null) {
  try {
    if (id) { localStorage.setItem(chave(g, ano), id); if (nome) localStorage.setItem('fanuel.meuNome', nome); } else localStorage.removeItem(chave(g, ano));
  } catch { /* sem armazenamento: vale só nesta visita */ }
}
