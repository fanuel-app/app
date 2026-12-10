import { useEffect, useState } from 'react';
import { Seletor } from '../../design-system/componentes';
import { useApp } from '../../core/contexto';
import { Icone } from '../../design-system/icones';
import { GRUPOS, type Condicao, type RetiroInfo, type SlugGrupo } from '../../core/dados/tipos';
import { TIPOS } from './condicoes';

/** Uma condição do montador de filtro: tipo, grupo, retiro ou ministério, e ano. */
export function LinhaCondicao({ indice, c, anos, retiros, aoMudar, aoRemover }: {
  indice: number; c: Condicao; anos: number[]; retiros: RetiroInfo[]; aoMudar: (c: Condicao) => void; aoRemover: () => void;
}) {
  const id = (s: string) => `cond-${indice}-${s}`;
  const grupoAtual: SlugGrupo | null = 'grupo' in c && c.grupo !== 'todos' ? c.grupo : null;
  const mudarTipo = (tipo: Condicao['tipo']) => {
    if (tipo === 'crismou' || tipo === 'conduziu_celula') aoMudar({ tipo, ano: c.ano });
    else if (tipo === 'na_equipe') aoMudar({ tipo, grupo: grupoAtual ?? 'crisma', ano: c.ano });
    else if (tipo === 'no_ministerio') aoMudar({ tipo, grupo: 'todos', ministerio: '', ano: c.ano });
    else aoMudar({ tipo, grupo: grupoAtual ?? 'goff', serie: 'serie' in c ? c.serie : 'qualquer', ano: c.ano });
  };
  const { dados } = useApp();
  // Nomes dos ministérios do grupo escolhido, ou de todos os grupos sem repetir.
  const [ministerios, setMinisterios] = useState<string[]>([]);
  const grupoDoMinisterio = c.tipo === 'no_ministerio' ? c.grupo : null;
  useEffect(() => {
    if (!grupoDoMinisterio) return;
    const grupos = grupoDoMinisterio === 'todos' ? GRUPOS.map((g) => g.slug) : [grupoDoMinisterio];
    Promise.all(grupos.map((g) => dados.equipeDoGrupo(g, c.ano))).then((eqs) => {
      const nomes = new Map<string, string>();
      for (const m of eqs.flatMap((e) => e.ministerios)) if (!nomes.has(m.nome.toLowerCase())) nomes.set(m.nome.toLowerCase(), m.nome);
      setMinisterios([...nomes.values()]);
    });
  }, [dados, grupoDoMinisterio, c.ano]);
  // Sem ministério escolhido (ou um que não existe no grupo novo), vem o primeiro da lista.
  useEffect(() => {
    if (c.tipo === 'no_ministerio' && ministerios.length && !ministerios.some((m) => m.toLowerCase() === c.ministerio.toLowerCase())) aoMudar({ ...c, ministerio: ministerios[0] });
  }, [c, ministerios, aoMudar]);
  const gruposComRetiro = GRUPOS.filter((g) => retiros.some((r) => r.grupo === g.slug));
  return (
    <div className="montador__linha">
      <span className="montador__e">{indice === 0 ? 'Quem' : 'e'}</span>
      <Seletor id={id('tipo')} rotulo="Condição" valor={c.tipo} aoMudar={(v) => mudarTipo(v as Condicao['tipo'])} opcoes={TIPOS.map((t) => [t.valor, t.texto])} />
      {c.tipo === 'no_ministerio' && (
        <Seletor id={id('grupo')} rotulo="Grupo" valor={c.grupo} aoMudar={(v) => aoMudar({ ...c, grupo: v as SlugGrupo | 'todos' })}
          opcoes={[['todos', 'Todos'], ...GRUPOS.map((g) => [g.slug, g.nome] as [string, string])]} />
      )}
      {'grupo' in c && c.tipo !== 'no_ministerio' && (
        <Seletor id={id('grupo')} rotulo="Grupo" valor={c.grupo}
          aoMudar={(v) => aoMudar(c.tipo === 'na_equipe' ? { ...c, grupo: v as SlugGrupo } : { ...c, grupo: v as SlugGrupo, serie: 'qualquer' } as Condicao)}
          opcoes={(c.tipo === 'na_equipe' ? GRUPOS : gruposComRetiro).map((g) => [g.slug, g.nome])} />
      )}
      {'serie' in c && (
        <Seletor id={id('retiro')} rotulo="Retiro" valor={c.serie} aoMudar={(v) => aoMudar({ ...c, serie: v })}
          opcoes={[['qualquer', 'Qualquer retiro'], ...[...new Map(retiros.filter((r) => r.grupo === c.grupo).map((r) => [r.serie, r.nome])).entries()]]} />
      )}
      {c.tipo === 'no_ministerio' && (
        <Seletor id={id('ministerio')} rotulo="Ministério" valor={c.ministerio}
          aoMudar={(v) => aoMudar({ ...c, ministerio: v })} opcoes={ministerios.map((m) => [m, m])} />
      )}
      <Seletor id={id('ano')} rotulo="Ano" valor={String(c.ano)} aoMudar={(v) => aoMudar({ ...c, ano: Number(v) } as Condicao)} opcoes={anos.map((a) => [String(a), String(a)])} />
      <button type="button" className="fnl-topo__icone montador__remover" aria-label="Remover condição" onClick={aoRemover}><Icone nome="x" /></button>
    </div>
  );
}

