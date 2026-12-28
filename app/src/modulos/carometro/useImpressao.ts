import { useState } from 'react';

/** As fotos só carregam quando aparecem na tela: antes de imprimir, busca todas (e não espera para sempre). */
export function useImpressao() {
  const [preparando, setPreparando] = useState(false);
  const imprimir = async () => {
    setPreparando(true);
    const fotos = [...document.querySelectorAll<HTMLImageElement>('.carometro__secao img')];
    const carregadas = Promise.allSettled(fotos.map((f) => { f.loading = 'eager'; return f.decode(); }));
    await Promise.race([carregadas, new Promise((pronto) => setTimeout(pronto, 30_000))]);
    setPreparando(false);
    window.print();
  };
  return { preparando, imprimir };
}
