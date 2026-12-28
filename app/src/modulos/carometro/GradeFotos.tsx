import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { Icone } from '../../design-system/icones';
import type { PessoaCarometro, SlugGrupo } from '../../core/dados/tipos';
import { AjustarFoto } from './AjustarFoto';
import { CapaImpressao } from './CapaImpressao';
import { FotoDrive } from './FotoDrive';
import type { Secao } from './regras';

const Conteudo = ({ p }: { p: PessoaCarometro }) => (
  <>
    <div className="carometro__foto">
      <FotoDrive key={p.fotoDriveId} driveId={p.fotoDriveId} ajuste={p.fotoAjuste} reserva={<span className="carometro__inicial" aria-hidden="true">{p.nome.trim()[0]?.toUpperCase()}</span>} />
    </div>
    <span className="carometro__nome">{p.nome}</span>
    {p.apelido && <span className="carometro__apelido">{p.apelido}</span>}
  </>
);

/** Os itens de foto em Mais opções. */
export function OpcoesDeFoto({ v, podeAjustar }: { v: { preparando: boolean; pessoas: PessoaCarometro[] | null; imprimir: () => void; setAjustando: (sim: boolean) => void }; podeAjustar: boolean }) {
  return (
    <>
      <button type="button" disabled={v.preparando || !v.pessoas} onClick={v.imprimir}><Icone nome="equipe" />Imprimir carômetro</button>
      {podeAjustar && <button type="button" onClick={() => v.setAjustando(true)}><Icone nome="editar" />Ajustar fotos</button>}
    </>
  );
}

/**
 * As fotos em seções, com os atalhos no alto e a capa da impressão. Usada em Participantes, em Servos e no carômetro do Núcleo.
 * Fica direto dentro de um elemento com a classe `carometro`: a impressão esconde os outros filhos dele.
 */
export function GradeFotos({ grupo, ano, lista, recorte, ajustando, acoes, voltar }: {
  grupo: SlugGrupo | null; ano: number; lista: Secao[]; recorte: string; ajustando: boolean; acoes?: ReactNode;
  /** Para onde a ficha volta (sem ele, para Participantes). */
  voltar?: { para: string; rotulo: string };
}) {
  const [ajustar, setAjustar] = useState<PessoaCarometro | null>(null);
  return (
    <>
      <nav className="carometro__indice nao-imprimir" aria-label="Seções do carômetro">
        {lista.map((s) => (
          <a key={s.chave} href={`#${s.chave}`} className="carometro__atalho" onClick={(e) => { e.preventDefault(); document.getElementById(s.chave)?.scrollIntoView({ behavior: 'smooth' }); }}>
            {s.titulo} <span>{s.pessoas.length}</span>
          </a>
        ))}
        {acoes && <span className="carometro__acoes">{acoes}</span>}
      </nav>
      {ajustando && <p className="apoio nao-imprimir" role="status">Toque em quem tem foto para ajustar.</p>}
      <CapaImpressao grupo={grupo} ano={ano} recorte={recorte} />
      {lista.map((s) => (
        <section key={s.chave} id={s.chave} className="carometro__secao">
          <h2 className="carometro__titulo">{s.titulo} <span>{s.pessoas.length}</span></h2>
          <ul className="carometro__grade">
            {s.pessoas.map((p) => (
              <li key={p.id}>
                {ajustando && p.fotoDriveId ? (
                  <button type="button" className="carometro__cartao carometro__cartao--ajustar" aria-label={`Ajustar foto de ${p.nome}`} onClick={() => setAjustar(p)}><Conteudo p={p} /></button>
                ) : grupo ? (
                  <Link to={`/g/${grupo}/pessoas/${p.id}`} state={voltar && { voltar }} className="carometro__cartao"><Conteudo p={p} /></Link>
                ) : (
                  <div className="carometro__cartao"><Conteudo p={p} /></div>
                )}
              </li>
            ))}
          </ul>
        </section>
      ))}
      {ajustar?.fotoDriveId && <AjustarFoto pessoa={{ ...ajustar, fotoDriveId: ajustar.fotoDriveId }} aoFechar={() => setAjustar(null)} />}
    </>
  );
}
