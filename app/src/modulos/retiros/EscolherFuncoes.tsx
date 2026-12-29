import { useState, type ReactNode } from 'react';
import { Botao } from '../../design-system/componentes';
import type { FuncaoNoRetiro, MinisterioEquipe } from '../../core/dados/tipos';
import { chaveDaFuncao, opcoesDeFuncao } from './regras';

/** Caixinhas do que a pessoa faz no retiro. Os ministérios que ela não tem ficam em "Mais funções". */
export function EscolherFuncoes({ titulo, ministerios, valor, aoMudar, children }: {
  titulo: string; ministerios: MinisterioEquipe[]; valor: FuncaoNoRetiro[]; aoMudar: (v: FuncaoNoRetiro[]) => void;
  /** Outros botões, ao lado de "Mais funções". */
  children?: ReactNode;
}) {
  // As opções ficam no lugar enquanto a pessoa marca e desmarca.
  const [inicial] = useState(valor);
  const [mais, setMais] = useState(false);
  const { primeiras, outras } = opcoesDeFuncao(ministerios, inicial);
  const marcadas = new Set(valor.map(chaveDaFuncao));
  const alternar = (f: FuncaoNoRetiro) => aoMudar(marcadas.has(chaveDaFuncao(f)) ? valor.filter((x) => chaveDaFuncao(x) !== chaveDaFuncao(f)) : [...valor, f]);
  return (
    <div role="group" aria-label={titulo}>
      <span className="fnl-campo__rotulo">{titulo}</span>
      <div className="retiros__funcoes">
        {[...primeiras, ...(mais ? outras : [])].map((f) => (
          <label key={chaveDaFuncao(f)} className="filtros__marcar"><input type="checkbox" checked={marcadas.has(chaveDaFuncao(f))} onChange={() => alternar(f)} />{f.nome}</label>
        ))}
      </div>
      <div className="linha-botoes">
        {!mais && outras.length > 0 && <Botao variante="discreto" onClick={() => setMais(true)}>Mais funções</Botao>}
        {children}
      </div>
    </div>
  );
}
