import { useEffect, useState } from 'react';
import { Botao, Carregando, EstadoVazio } from '../../design-system/componentes';
import { useApp } from '../../core/contexto';
import { useBusca } from '../../core/useBusca';
import { NOME_PAPEL, NOME_RECOMENDACAO, type CandidatoEquipe, type EquipeDoGrupo, type SlugGrupo } from '../../core/dados/tipos';
import { plural } from '../../core/plural';
import { CabecalhoPagina } from '../../core/layout/CabecalhoPagina';
import { vemMarcado, type Executar } from './regras';

/** Traz para a equipe do ano quem serviu no ano anterior, com o mesmo ministério e papel. A coordenação desmarca quem não continua. */
export function TrazerEquipe({ grupo, ano, equipe, executar, aoTerminar }: { grupo: SlugGrupo; ano: number; equipe: EquipeDoGrupo; executar: Executar; aoTerminar: () => void }) {
  const { dados } = useApp();
  const [lista, setLista] = useState<CandidatoEquipe[] | null>(null);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const { falhou, buscar } = useBusca();
  useEffect(
    () => buscar(dados.equipeDoAnoAnterior(grupo, ano), (c) => { setLista(c); setMarcados(new Set(c.filter(vemMarcado).map((x) => x.pessoaId))); }),
    [buscar, dados, grupo, ano]);
  if (falhou || !lista) return <Carregando falhou={falhou} oQue="a equipe do ano anterior" />;
  const nomeMin = (id: string | null) => equipe.ministerios.find((m) => m.id === id)?.nome ?? 'Sem ministério';
  const alternar = (id: string) => setMarcados((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const trazer = async () => {
    const escolhidos = lista.filter((c) => marcados.has(c.pessoaId));
    const ok = await executar(() => dados.adicionarNaEquipe(grupo, ano, escolhidos.flatMap((c) => c.linhas.map((l) => ({ pessoaId: c.pessoaId, ...l })))),
      `${plural(escolhidos.length, 'pessoa veio', 'pessoas vieram')} da equipe de ${ano - 1}`);
    if (ok) aoTerminar();
  };

  if (lista.length === 0) {
    return (
      <EstadoVazio icone="cracha" titulo={`Ninguém para trazer de ${ano - 1}`}>
        Ou a equipe de {ano - 1} não foi cadastrada, ou todo mundo dela já está na equipe de {ano}.
      </EstadoVazio>
    );
  }
  return (
    <>
      <CabecalhoPagina titulo={`Trazer a equipe de ${ano - 1}`}>
        Desmarque quem não continua em {ano}. Quem vem fica no mesmo ministério e com o mesmo papel; depois você muda o que precisar. Quem a coordenação recomendou pausar ou trocar de grupo vem desmarcado.
      </CabecalhoPagina>
      <section className="cartao">
        <div className="linha-botoes">
          <Botao variante="secundario" onClick={() => setMarcados(new Set(lista.map((c) => c.pessoaId)))}>Marcar todos</Botao>
          <Botao variante="secundario" onClick={() => setMarcados(new Set())}>Desmarcar todos</Botao>
        </div>
        <ul className="equipe__lista" aria-label={`Equipe de ${ano - 1}`}>
          {lista.map((c) => (
            <li key={c.pessoaId} className="equipe__linha">
              <label className="equipe__escolha">
                <input type="checkbox" checked={marcados.has(c.pessoaId)} onChange={() => alternar(c.pessoaId)} />
                <span className="equipe__pessoa">
                  <span className="fnl-chamada__nome">{c.nome}</span>
                  <span className="fnl-chamada__apoio">{c.linhas.map((l) => `${nomeMin(l.ministerioId)}${l.papel !== 'servo' ? ` (${NOME_PAPEL[l.papel]})` : ''}`).join(' · ')}</span>
                  {c.recomendacao && c.recomendacao !== 'continuar' && <span className="fnl-chamada__apoio equipe__recomendacao">Recomendação da coordenação: {NOME_RECOMENDACAO[c.recomendacao]}</span>}
                </span>
              </label>
            </li>
          ))}
        </ul>
      </section>
      <div className="linha-botoes">
        <Botao disabled={marcados.size === 0} onClick={trazer}>Trazer {plural(marcados.size, 'pessoa', 'pessoas')} para {ano}</Botao>
      </div>
    </>
  );
}
