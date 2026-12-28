import { useState } from 'react';
import { Botao } from '../../design-system/componentes';
import type { ResumoImportacao } from '../../core/dados/tipos';
import { plural } from '../../core/plural';
import { descreverImportacao } from './destino';

/** O que já entrou por planilha, com o "Desfazer". */
export function ImportacoesFeitas({ feitas, aoDesfazer }: { feitas: ResumoImportacao[]; aoDesfazer: (id: string) => void }) {
  const [confirmar, setConfirmar] = useState<string | null>(null);
  if (feitas.length === 0) return null;
  return (
    <section className="cartao">
      <h2 className="titulo-3" style={{ margin: 0 }}>Importações feitas</h2>
      <ul className="importacoes">
        {feitas.slice(0, 10).map((i) => (
          <li key={i.id}>
            <div>
              <span className="importacoes__arquivo">{i.arquivo}</span>
              <span className="apoio">
                {new Date(i.feitaEm + 'Z').toLocaleDateString('pt-BR')} · {descreverImportacao(i)} · {plural(i.criadas, 'nova', 'novas')}, {plural(i.atualizadas, 'atualizada', 'atualizadas')}{i.esperando ? `, ${i.esperando} para conferir` : ''}
                {i.desfeitaEm ? ' · desfeita' : ''}
              </span>
            </div>
            {!i.desfeitaEm && (confirmar === i.id ? (
              <span className="importacoes__confirmar">
                <span className="apoio">As fichas voltam a como eram antes desta importação. O que foi editado nelas depois também se perde.</span>
                <span className="linha-botoes">
                  <Botao variante="perigo" onClick={() => { setConfirmar(null); aoDesfazer(i.id); }}>Sim, desfazer</Botao>
                  <Botao variante="discreto" onClick={() => setConfirmar(null)}>Cancelar</Botao>
                </span>
              </span>
            ) : <Botao variante="discreto" onClick={() => setConfirmar(i.id)}>Desfazer</Botao>)}
          </li>
        ))}
      </ul>
    </section>
  );
}
