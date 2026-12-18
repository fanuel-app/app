import { useEffect, useState } from 'react';

/** Quanto tempo um aviso do que acabou de ser feito fica na tela. */
const DURACAO = 12000;

/** O aviso que aparece depois de uma ação (quase sempre com "Desfazer"): some sozinho; o X do `Aviso` fecha antes. */
export function useAvisoTemporario<T>(inicial?: T | null) {
  const [aviso, setAviso] = useState<T | null>(inicial ?? null);
  useEffect(() => {
    if (aviso === null) return;
    const t = setTimeout(() => setAviso(null), DURACAO);
    return () => clearTimeout(t);
  }, [aviso]);
  return [aviso, setAviso] as const;
}
