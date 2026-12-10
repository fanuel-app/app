import { useEffect, useState } from 'react';
import { Seletor } from '../../design-system/componentes';
import { useApp } from '../../core/contexto';
import { Icone } from '../../design-system/icones';
import { CONFIG } from '../../core/dados/base';
import { GRUPOS, GRUPOS_COM_RETIRO, type Condicao, type RetiroInfo, type SlugGrupo } from '../../core/dados/tipos';
import { TIPOS, opcoesQuantos, retirosNoAno } from './condicoes';

/** Grupos com células, pela configuração do grupo. */
const GRUPOS_COM_CELULA = GRUPOS.filter((g) => CONFIG[g.slug].modulos?.includes('celulas'));

/** Uma condição do montador de filtro: tipo, grupo, quantos retiros (caixinhas) ou ministério, e ano. */
export function LinhaCondicao({ indice, c, anos, retiros, ligacao = 'e', aoMudar, aoRemover }: {
  indice: number; c: Condicao; anos: number[]; retiros: RetiroInfo[]; ligacao?: 'e' | 'ou'; aoMudar: (c: Condicao) => void; aoRemover: () => void;
}) {
  const id = (s: string) => `cond-${indice}-${s}`;
  const grupoAtual: SlugGrupo | null = 'grupo' in c && c.grupo !== 'todos' ? c.grupo : null;
  const ano = c.ano ?? anos[0] ?? new Date().getFullYear();
  const mudarTipo = (tipo: Condicao['tipo']) => {
    if (tipo === 'crismou' || tipo === 'conduziu_celula' || tipo === 'sem_equipe') aoMudar({ tipo, ano } as Condicao);
    else if (tipo === 'na_equipe') aoMudar({ tipo, grupo: grupoAtual ?? 'crisma', ano });
    else if (tipo === 'na_celula') aoMudar({ tipo, grupo: GRUPOS_COM_CELULA.some((g) => g.slug === grupoAtual) ? grupoAtual! : 'goff', ano });
    else if (tipo === 'no_ministerio') aoMudar({ tipo, grupo: 'todos', ministerio: '', ano });
    else if (tipo === 'participou_retiros' || tipo === 'serviu_retiros') {
      aoMudar({ tipo, grupo: grupoAtual && GRUPOS_COM_RETIRO.includes(grupoAtual) ? grupoAtual : 'goff', quantos: 'quantos' in c ? c.quantos : [2], ano });
    }
  };
  const { dados } = useApp();
  // Nomes dos ministérios do grupo escolhido, ou de todos os grupos sem repetir.
  const [ministerios, setMinisterios] = useState<string[]>([]);
  const grupoDoMinisterio = c.tipo === 'no_ministerio' ? c.grupo : null;
  useEffect(() => {
    if (!grupoDoMinisterio) return;
    const grupos = grupoDoMinisterio === 'todos' ? GRUPOS.map((g) => g.slug) : [grupoDoMinisterio];
    Promise.all(grupos.map((g) => dados.equipeDoGrupo(g, ano))).then((eqs) => {
      const nomes = new Map<string, string>();
      for (const m of eqs.flatMap((e) => e.ministerios)) if (!nomes.has(m.nome.toLowerCase())) nomes.set(m.nome.toLowerCase(), m.nome);
      setMinisterios([...nomes.values()]);
    });
  }, [dados, grupoDoMinisterio, ano]);
  // Sem ministério escolhido (ou um que não existe no grupo novo), vem o primeiro da lista.
  useEffect(() => {
    if (c.tipo === 'no_ministerio' && ministerios.length && !ministerios.some((m) => m.toLowerCase() === c.ministerio.toLowerCase())) aoMudar({ ...c, ministerio: ministerios[0] });
  }, [c, ministerios, aoMudar]);

  const opcoesGrupo = (): [string, string][] => {
    if (c.tipo === 'participou_retiros' || c.tipo === 'serviu_retiros') return GRUPOS.filter((g) => GRUPOS_COM_RETIRO.includes(g.slug)).map((g) => [g.slug, g.nome]);
    if (c.tipo === 'na_celula') return GRUPOS_COM_CELULA.map((g) => [g.slug, g.nome]);
    return GRUPOS.map((g) => [g.slug, g.nome]);
  };
  const anosOpcoes: [string, string][] = [...(c.tipo === 'crismou' ? [['qualquer', 'Qualquer ano'] as [string, string]] : []), ...anos.map((a) => [String(a), String(a)] as [string, string])];
  const temQuantos = c.tipo === 'participou_retiros' || c.tipo === 'serviu_retiros';
  const alternarQuantos = (n: number) => {
    if (!temQuantos) return;
    const q = c.quantos.includes(n) ? c.quantos.filter((x) => x !== n) : [...c.quantos, n];
    aoMudar({ ...c, quantos: q.sort((a, b) => b - a) });
  };

  return (
    <div className="montador__linha">
      <span className="montador__e">{indice === 0 ? 'Quem' : ligacao}</span>
      <Seletor id={id('tipo')} rotulo="Condição" valor={c.tipo} aoMudar={(v) => mudarTipo(v as Condicao['tipo'])} opcoes={TIPOS.map((t) => [t.valor, t.texto])} />
      {c.tipo === 'no_ministerio' && (
        <Seletor id={id('grupo')} rotulo="Grupo" valor={c.grupo} aoMudar={(v) => aoMudar({ ...c, grupo: v as SlugGrupo | 'todos' })}
          opcoes={[['todos', 'Todos'], ...GRUPOS.map((g) => [g.slug, g.nome] as [string, string])]} />
      )}
      {'grupo' in c && c.tipo !== 'no_ministerio' && (
        <Seletor id={id('grupo')} rotulo="Grupo" valor={c.grupo} aoMudar={(v) => aoMudar({ ...c, grupo: v as SlugGrupo } as Condicao)} opcoes={opcoesGrupo()} />
      )}
      {c.tipo === 'no_ministerio' && (
        <Seletor id={id('ministerio')} rotulo="Ministério" valor={c.ministerio}
          aoMudar={(v) => aoMudar({ ...c, ministerio: v })} opcoes={ministerios.map((m) => [m, m])} />
      )}
      <Seletor id={id('ano')} rotulo="Ano" valor={c.ano == null ? 'qualquer' : String(c.ano)}
        aoMudar={(v) => aoMudar({ ...c, ano: v === 'qualquer' ? null : Number(v) } as Condicao)} opcoes={anosOpcoes} />
      {temQuantos && (
        <fieldset className="montador__quantos">
          <legend className="fnl-campo__rotulo">Em quantos</legend>
          <div className="opcoes">
            {opcoesQuantos(retirosNoAno(retiros, c.grupo, c.ano)).map(([n, texto]) => (
              <label key={n} className={`opcoes__item${c.quantos.includes(n) ? ' opcoes__item--marcado' : ''}`}>
                <input type="checkbox" checked={c.quantos.includes(n)} onChange={() => alternarQuantos(n)} />{texto}
              </label>
            ))}
          </div>
        </fieldset>
      )}
      <button type="button" className="fnl-topo__icone montador__remover" aria-label="Remover condição" onClick={aoRemover}><Icone nome="x" /></button>
    </div>
  );
}
