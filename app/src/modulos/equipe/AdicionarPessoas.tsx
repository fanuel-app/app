import { useEffect, useState } from 'react';
import { Botao, Seletor } from '../../design-system/componentes';
import { useApp } from '../../core/contexto';
import { NOME_PAPEL, type EquipeDoGrupo, type PapelEquipe, type PessoaParaEquipe, type SlugGrupo } from '../../core/dados/tipos';
import { plural } from '../../core/plural';
import { PAPEIS_ESCOLHA, type Executar } from './regras';

/** Procura pessoas pelo nome e põe na equipe, já com ministério e papel. */
export function AdicionarPessoas({ grupo, ano, equipe, executar, aoTerminar }: { grupo: SlugGrupo; ano: number; equipe: EquipeDoGrupo; executar: Executar; aoTerminar: () => void }) {
  const { dados } = useApp();
  const [texto, setTexto] = useState('');
  const [achadas, setAchadas] = useState<PessoaParaEquipe[] | null>(null);
  const [escolhidas, setEscolhidas] = useState<Map<string, PessoaParaEquipe>>(new Map());
  const [ministerio, setMinisterio] = useState('sem');
  const [papel, setPapel] = useState<PapelEquipe>('servo');
  useEffect(() => {
    if (texto.trim().length < 2) { setAchadas(null); return; }
    const t = setTimeout(() => { dados.buscarParaEquipe(grupo, ano, texto).then(setAchadas); }, 200);
    return () => clearTimeout(t);
  }, [dados, grupo, ano, texto]);

  const alternar = (p: PessoaParaEquipe) => setEscolhidas((m) => { const n = new Map(m); if (n.has(p.id)) n.delete(p.id); else n.set(p.id, p); return n; });
  const adicionar = async () => {
    const destino = ministerio === 'sem' ? null : ministerio;
    const lista = [...escolhidas.values()];
    const ok = await executar(() => dados.adicionarNaEquipe(grupo, ano, lista.map((p) => ({ pessoaId: p.id, ministerioId: destino, papel }))),
      `${plural(lista.length, 'pessoa entrou', 'pessoas entraram')} na equipe de ${ano}`);
    if (ok) aoTerminar();
  };

  return (
    <>
      <div>
        <h1 className="titulo-1" style={{ margin: 0 }}>Adicionar pessoas à equipe de {ano}</h1>
        <p className="apoio">Procure pelo nome. Aparecem pessoas de todos os grupos que ainda não estão na equipe. Quem não tem ficha ainda: crie a ficha em Pessoas.</p>
      </div>
      <section className="cartao">
        <label className="fnl-campo" htmlFor="equipe-busca">
          <span className="fnl-campo__rotulo">Buscar pelo nome</span>
          <input id="equipe-busca" className="fnl-campo__entrada" type="search" value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Ex.: Ana" autoComplete="off" />
        </label>
        {achadas && achadas.length === 0 && <p className="apoio">Ninguém encontrado com esse nome, ou a pessoa já está na equipe.</p>}
        {achadas && achadas.length > 0 && (
          <ul className="equipe__lista" aria-label="Pessoas encontradas">
            {achadas.map((p) => (
              <li key={p.id} className="equipe__linha">
                <label className="equipe__escolha">
                  <input type="checkbox" checked={escolhidas.has(p.id)} onChange={() => alternar(p)} />
                  <span className="equipe__pessoa"><span className="fnl-chamada__nome">{p.nome}</span><span className="fnl-chamada__apoio">{p.idade != null ? `${p.idade} anos` : 'Idade não informada'}</span></span>
                </label>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="cartao">
        <h2 className="titulo-3" style={{ margin: 0 }}>{escolhidas.size === 0 ? 'Nenhuma pessoa escolhida' : plural(escolhidas.size, 'pessoa escolhida', 'pessoas escolhidas')}</h2>
        {escolhidas.size > 0 && <p className="apoio">{[...escolhidas.values()].map((p) => p.nome).join(', ')}</p>}
        <div className="equipe__barra-campos">
          <Seletor id="equipe-ministerio" rotulo="Ministério" valor={ministerio} aoMudar={setMinisterio}
            opcoes={[['sem', 'Sem ministério (distribuo depois)'], ...equipe.ministerios.filter((m) => !m.encerrado).map((m) => [m.id, m.nome] as [string, string])]} />
          <Seletor id="equipe-papel" rotulo="Papel" valor={papel} aoMudar={(v) => setPapel(v as PapelEquipe)} opcoes={PAPEIS_ESCOLHA.map((p) => [p, NOME_PAPEL[p]] as [string, string])} />
        </div>
        <Botao disabled={escolhidas.size === 0} onClick={adicionar}>Adicionar à equipe</Botao>
      </section>
    </>
  );
}
