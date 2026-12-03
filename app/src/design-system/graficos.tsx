// Gráficos de uma série só, na cor do grupo. Sem biblioteca. Todo gráfico tem título, frase e tabela.
import { useId, useRef, useState, type ReactNode } from 'react';

export interface PontoGrafico { chave: string; rotulo: string; valor: number; /** Texto da dica e da tabela. */ texto: string; titulo?: string; /** Só alguns rótulos aparecem no eixo. */ eixo?: string; destaque?: boolean; cor?: string | null }

export function CartaoGrafico({ titulo, frase, vazio, pontos, coluna, children }: { titulo: string; frase: string; vazio?: string | null; pontos: PontoGrafico[]; coluna: [string, string]; children: ReactNode }) {
  const id = useId();
  return (
    <section className="cartao grafico" aria-labelledby={id}>
      <div><h2 id={id} className="titulo-3" style={{ margin: 0 }}>{titulo}</h2><p className="apoio">{frase}</p></div>
      {vazio ? <p className="apoio grafico__vazio">{vazio}</p> : (
        <>
          {children}
          <details className="grafico__tabela"><summary>Ver em tabela</summary>
            <table><thead><tr><th scope="col">{coluna[0]}</th><th scope="col">{coluna[1]}</th></tr></thead>
              <tbody>{pontos.map((p) => <tr key={p.chave}><th scope="row">{p.titulo ?? p.rotulo}</th><td>{p.texto}</td></tr>)}</tbody></table>
          </details>
        </>
      )}
    </section>
  );
}

/** Colunas no tempo ou em ordem. Passe o dedo, o mouse ou as setas do teclado para ver cada valor. */
export function Colunas({ pontos, max, marcas, formato, nome, altura = 180, rotularTodos }: {
  pontos: PontoGrafico[]; max: number; marcas: number[]; formato: (v: number) => string; nome: string; altura?: number; rotularTodos?: boolean;
}) {
  const [i, setI] = useState<number | null>(null);
  const area = useRef<HTMLDivElement>(null);
  const achar = (x: number) => {
    const r = area.current!.getBoundingClientRect();
    setI(Math.max(0, Math.min(pontos.length - 1, Math.floor(((x - r.left) / r.width) * pontos.length))));
  };
  const p = i != null ? pontos[i] : null;
  const ult = pontos.length - 1;
  return (
    <div className="colunas-g">
      <div className="colunas-g__plot" style={{ height: altura }}>
        {marcas.map((m) => <div key={m} className="colunas-g__grade" style={{ bottom: `${(m / max) * 100}%` }}><span>{formato(m)}</span></div>)}
        <div ref={area} className="colunas-g__area" tabIndex={0} role="group" aria-label={`${nome}. Use as setas para ver cada valor.`}
          onPointerMove={(e) => achar(e.clientX)} onPointerDown={(e) => achar(e.clientX)} onPointerLeave={(e) => { if (e.pointerType === 'mouse') setI(null); }}
          onBlur={() => setI(null)} onFocus={() => setI((x) => x ?? ult)}
          onKeyDown={(e) => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); setI((x) => Math.max(0, Math.min(ult, (x ?? ult) + d))); } else if (e.key === 'Escape') setI(null); }}>
          {pontos.map((x, k) => (
            <div key={x.chave} className={`colunas-g__col${k === i ? ' colunas-g__col--ativa' : ''}${x.destaque ? ' colunas-g__col--destaque' : ''}`}>
              {(rotularTodos || (k === ult && i == null)) && <span className="colunas-g__valor" style={{ bottom: `${(x.valor / max) * 100}%` }}>{formato(x.valor)}</span>}
              <div className="colunas-g__barra" style={{ height: `${(x.valor / max) * 100}%` }} />
            </div>
          ))}
        </div>
        {p && <div className="colunas-g__dica" role="status" style={{ left: `clamp(80px, ${((i! + 0.5) / pontos.length) * 100}%, calc(100% - 80px))` }}><strong>{p.texto}</strong><span>{p.titulo ?? p.rotulo}</span></div>}
      </div>
      <div className="colunas-g__eixo" aria-hidden="true">{pontos.map((x, k) => <span key={x.chave}>{(x.eixo ?? x.rotulo) && <b style={k > pontos.length * 0.9 && pontos.length > 15 ? { transform: 'translateX(-60%)' } : undefined}>{x.eixo ?? x.rotulo}</b>}</span>)}</div>
    </div>
  );
}

/** Barras deitadas, com o valor escrito em todas. */
export function BarrasDeitadas({ pontos, max }: { pontos: PontoGrafico[]; max: number }) {
  return (
    <ul className="barras-g">
      {pontos.map((p) => (
        <li key={p.chave} title={`${p.rotulo}: ${p.texto}`}>
          <span className="barras-g__rotulo">{p.cor && <span className="fnl-casa__cor" style={{ background: `var(--${p.cor})` }} aria-hidden="true" />}{p.rotulo}</span>
          <span className="barras-g__valor">{p.texto}</span>
          <span className="barras-g__trilho" aria-hidden="true"><span style={{ width: `${max ? (p.valor / max) * 100 : 0}%` }} /></span>
        </li>
      ))}
    </ul>
  );
}
