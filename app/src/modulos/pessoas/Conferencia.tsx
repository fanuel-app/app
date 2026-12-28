import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Botao, Carregando, EstadoVazio } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { useBusca } from '../../core/useBusca';
import type { PessoaComparavel, SlugGrupo, TipoConferencia } from '../../core/dados/tipos';
import { formatarData, formatarTelefone } from './formato';
import { semelhantes, type Semelhantes } from './semelhantes';

/** Fichas que podem ser repetidas e quem é irmão. */
export function Conferencia({ grupo }: { grupo: SlugGrupo }) {
  const { dados, versao, ano, atualizarEstado } = useApp();
  const [r, setR] = useState<Semelhantes | null>(null);
  const { falhou, buscar } = useBusca();
  useEffect(() => buscar(dados.comparacao(grupo, ano), (c) => setR(semelhantes(c))), [buscar, dados, grupo, ano, versao]);

  const conferir = async (pares: [string, string][], tipo: TipoConferencia) => {
    for (const [a, b] of pares) await dados.conferirPar(a, b, tipo);
    await atualizarEstado();
  };

  return (
    <div className="tela">
      <Link to=".." relative="path" className="voltar"><Icone nome="voltar" />Pessoas</Link>
      <div>
        <h1 className="titulo-1" style={{ margin: 0 }}>Repetidas e irmãos</h1>
        <p className="apoio">O app compara as fichas e aponta o que merece uma olhada em {ano}. Nada muda sozinho.</p>
      </div>
      {falhou || !r ? <Carregando falhou={falhou} oQue="as fichas" /> : (
        <>
          <section className="tela" aria-label="Podem ser a mesma pessoa">
            <h2 className="titulo-3" style={{ margin: 0 }}>Podem ser a mesma pessoa ({r.repetidas.length})</h2>
            {r.repetidas.length === 0 ? <EstadoVazio icone="check" titulo="Nenhuma ficha repetida">Quando aparecer uma, ela fica aqui.</EstadoVazio> : (
              <>
                <p className="apoio">Se for a mesma pessoa, abra a ficha que está sobrando e toque em <strong>Apagar ficha</strong>.</p>
                <ul className="repetidas">
                  {r.repetidas.map((x) => (
                    <li key={x.a.id + x.b.id} className="repetida">
                      <p className="sobretitulo">{x.motivo}</p>
                      <Quem p={x.a} /><Quem p={x.b} />
                      <Botao variante="secundario" onClick={() => conferir([[x.a.id, x.b.id]], 'pessoas_diferentes')}>São pessoas diferentes</Botao>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
          <section className="tela" aria-label="Irmãos">
            <h2 className="titulo-3" style={{ margin: 0 }}>Irmãos ({r.familias.length} {r.familias.length === 1 ? 'família' : 'famílias'})</h2>
            {r.familias.length === 0 ? <p className="apoio">Nenhum irmão encontrado. O app procura pelo contato ou pelo nome dos responsáveis.</p> : (
              <>
                <p className="apoio">Ao confirmar, a ficha de cada um mostra os irmãos e dá para ligar para a família uma vez só.</p>
                <ul className="repetidas">
                  {r.familias.map((f) => {
                    const confirmada = f.pendentes.length === 0;
                    return (
                      <li key={f.pessoas.map((p) => p.id).join()} className="repetida">
                        <p className="sobretitulo">{confirmada ? 'Irmãos confirmados' : f.motivos.filter((m) => m !== 'irmãos confirmados').join(' · ')}</p>
                        {f.pessoas.map((p) => <Quem key={p.id} p={p} />)}
                        {!confirmada && <Botao variante="secundario" icone="check" onClick={() => conferir(f.pendentes, 'irmaos')}>Confirmar irmãos</Botao>}
                        <Botao variante="discreto" onClick={() => conferir(f.pares, 'nao_sao_irmaos')}>Não são irmãos</Botao>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>
        </>
      )}
    </div>
  );
}

function Quem({ p }: { p: PessoaComparavel }) {
  return (
    <p className="apoio">
      <Link to={`../${p.id}`} relative="path" className="repetida__nome">{p.nome}</Link><br />
      {[p.dataNascimento ? formatarData(p.dataNascimento) : 'sem nascimento', p.telefone && formatarTelefone(p.telefone), !p.naTurma && 'fora da turma deste ano'].filter(Boolean).join(' · ')}
    </p>
  );
}
