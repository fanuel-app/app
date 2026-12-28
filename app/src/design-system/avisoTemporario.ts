import { useEffect, useState } from 'react';

/** Quanto tempo um aviso do que acabou de ser feito fica na tela. */
const DURACAO = 12000;

/** O que acabou de ser feito. `falhou` liga quando o "Desfazer" não deu certo (ver `AvisoDesfazer`). */
export type Feito<T> = T & { falhou?: boolean };

/** O aviso que aparece depois de uma ação (quase sempre com "Desfazer"): some sozinho; o X do `Aviso` fecha antes. */
export function useAvisoTemporario<T>(inicial?: T | null) {
  const [aviso, setAviso] = useState<Feito<T> | null>((inicial ?? null) as Feito<T> | null);
  useEffect(() => {
    if (aviso === null) return;
    const t = setTimeout(() => setAviso(null), DURACAO);
    return () => clearTimeout(t);
  }, [aviso]);
  return [aviso, setAviso] as const;
}
