// Confere o arquivo do "Importar tudo" antes de tocar nos dados do aparelho.
import { z } from 'zod';
import type { Copia } from './repositorio';
import { ErroAmigavel } from './tipos';

const COPIA = z.object({
  app: z.literal('fanuel'),
  versao: z.literal(1),
  exportadaEm: z.string(),
  tabelas: z.record(z.string(), z.array(z.record(z.string(), z.unknown()))),
});

/** Devolve a cópia conferida. Recusa o que não é cópia do app e a cópia sem ninguém, que só apagaria o que está no aparelho. */
export function lerCopia(conteudo: unknown): Copia {
  const r = COPIA.safeParse(conteudo);
  if (!r.success) throw new ErroAmigavel('Este arquivo não é uma cópia do app do Fanuel. Nada foi alterado.');
  if (!r.data.tabelas.pessoas?.some((p) => !p.deleted_at)) throw new ErroAmigavel('Esta cópia não tem nenhuma pessoa, então não foi importada. Nada foi alterado.');
  return r.data;
}
