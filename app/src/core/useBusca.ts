import { useCallback, useState } from 'react';

/**
 * Busca os dados de uma tela sem deixá-la em "Carregando…" para sempre: `falhou` liga se a busca der errado (ver `Carregando`).
 * Uso: `useEffect(() => buscar(dados.retiros(), setRetiros), [...])`. Ao trocar de ano ou sair da tela, a resposta antiga é ignorada.
 */
export function useBusca() {
  const [falhou, setFalhou] = useState(false);
  const buscar = useCallback(<T>(busca: Promise<T>, aoChegar: (valor: T) => void) => {
    let vivo = true;
    setFalhou(false);
    busca.then((v) => { if (vivo) aoChegar(v); }).catch((e: unknown) => {
      console.error(e);
      if (vivo) setFalhou(true);
    });
    return () => { vivo = false; };
  }, []);
  return { falhou, buscar };
}
