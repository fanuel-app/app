import { useState, type FormEvent } from 'react';
import { Botao, CampoBusca } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import type { CrismandoSalinha, Grupinho, SalinhasDoAno, SlugGrupo } from '../../core/dados/tipos';
import { buscaCombina } from '../../core/importacao/texto';
import { foraDaRegra, idadeEEscola, lugaresDe, minimoDe } from './regrasGrupinhos';
import { Nome } from './Nome';
import type { Executar } from './Salinhas';

const REGRAS: [Grupinho['regra'], string, string][] = [
  ['juntos', 'Ficar juntos', 'Todos na mesma salinha.'],
  ['separar', 'Separar todos', 'Cada pessoa numa salinha diferente.'],
  ['duplas', 'Separar em duplas', 'Duas pessoas em cada salinha. Se sobrar uma, fica um trio.'],
];
const MAXIMO_ACHADOS = 6;

/** Quem precisa ficar junto, separado ou em duplas. Vale quando as salinhas são divididas e nas sugestões de troca. */
export function Grupinhos({ grupo, info, executar }: { grupo: SlugGrupo; info: SalinhasDoAno; executar: Executar }) {
  const { dados, ano } = useApp();
  const [editando, setEditando] = useState<string | null>(null);
  const salvar = async (g: Omit<Grupinho, 'id'>, antes?: Grupinho) => {
    const ok = await executar(antes ? 'Grupinho mudado' : 'Grupinho criado', async () => {
      const id = await dados.salvarGrupinho(grupo, ano, { ...g, id: antes?.id });
      return () => (antes ? dados.salvarGrupinho(grupo, ano, antes) : dados.apagarGrupinho(id));
    });
    if (ok) setEditando(null);
  };
  const apagar = async (id: string) => {
    if (await executar('Grupinho apagado', async () => { await dados.apagarGrupinho(id); return () => dados.restaurarGrupinho(id); })) setEditando(null);
  };
  const formulario = (g?: Grupinho) => (
    <Formulario key={g?.id ?? 'novo'} info={info} grupinho={g} salvar={(x) => salvar(x, g)} apagar={g && (() => apagar(g.id))} cancelar={() => setEditando(null)} />
  );
  return (
    <div className="salinhas__passo">
      <span className="sobretitulo">Grupinhos</span>
      {info.grupinhos.length === 0 && editando === null && <p className="apoio">Amigos ou casos especiais que precisam ficar juntos ou separados.</p>}
      {info.grupinhos.length > 0 && (
        <ul className="salinhas__grupinhos">
          {info.grupinhos.map((g) => <li key={g.id}>{editando === g.id ? formulario(g) : <Resumo info={info} grupinho={g} editar={() => setEditando(g.id)} />}</li>)}
        </ul>
      )}
      {editando === 'novo' ? formulario() : <div className="linha-botoes"><Botao variante="secundario" icone="mais" onClick={() => setEditando('novo')}>Novo grupinho</Botao></div>}
    </div>
  );
}

function Resumo({ info, grupinho, editar }: { info: SalinhasDoAno; grupinho: Grupinho; editar: () => void }) {
  const pessoas = pessoasDe(info, grupinho.pessoas);
  const fora = foraDaRegra(grupinho, lugaresDe(info.crismandos));
  const onde = info.salinhas.map((s) => ({ nome: s.nome, n: pessoas.filter((p) => p.salinhaId === s.id).length })).filter((x) => x.n);
  return (
    <div className="salinhas__grupinho">
      <div>
        <strong>{REGRAS.find(([r]) => r === grupinho.regra)![1]}</strong>
        <ul className="salinhas__nomes">{pessoas.map((p) => <li key={p.id}><Nome marcar={false} pessoaId={p.id} nome={p.nome} /></li>)}</ul>
        {fora && <p className="apoio salinhas__alerta">Fora da regra agora: {onde.map((x) => `${x.n} em ${x.nome}`).join(', ')}.</p>}
      </div>
      <button type="button" className="equipe__mais" aria-label={`Editar o grupinho de ${pessoas.map((p) => p.nome).join(', ')}`} title="Editar grupinho" onClick={editar}><Icone nome="editar" /></button>
    </div>
  );
}

const pessoasDe = (info: SalinhasDoAno, ids: string[]) => ids.flatMap((id) => info.crismandos.find((p) => p.id === id) ?? []);

function Formulario({ info, grupinho, salvar, apagar, cancelar }: {
  info: SalinhasDoAno; grupinho?: Grupinho; salvar: (g: Omit<Grupinho, 'id'>) => void; apagar?: () => void; cancelar: () => void;
}) {
  const [regra, setRegra] = useState<Grupinho['regra']>(grupinho?.regra ?? 'juntos');
  const [ids, setIds] = useState<string[]>(grupinho?.pessoas ?? []);
  const [busca, setBusca] = useState('');
  const achados = busca.trim() ? info.crismandos.filter((p) => !ids.includes(p.id) && buscaCombina(busca, p.nomeBusca)) : [];
  const minimo = minimoDe(regra);
  const incluir = (p: CrismandoSalinha) => { setIds([...ids, p.id]); setBusca(''); };
  /** Enter com um nome na busca inclui a pessoa, em vez de salvar pela metade. */
  const enviar = (e: FormEvent) => {
    e.preventDefault();
    if (busca.trim()) { if (achados.length === 1) incluir(achados[0]); } else if (ids.length >= minimo) salvar({ regra, pessoas: ids });
  };
  const recado = ids.length < minimo ? `Escolha pelo menos ${minimo} pessoas.`
    : regra === 'separar' && ids.length > info.salinhas.length ? `São ${ids.length} pessoas para ${info.salinhas.length} salinhas: algumas vão ficar juntas.`
      : REGRAS.find(([r]) => r === regra)![2];
  return (
    <form className="visoes__salvar salinhas__troca" aria-label={grupinho ? 'Editar grupinho' : 'Novo grupinho'} onSubmit={enviar}>
      <div className="opcoes" role="group" aria-label="O que fazer com o grupinho">
        {REGRAS.map(([r, nome]) => (
          <button key={r} type="button" className={`opcoes__item${regra === r ? ' opcoes__item--marcado' : ''}`} aria-pressed={regra === r} onClick={() => setRegra(r)}>
            {regra === r && <Icone nome="check" />}{nome}
          </button>
        ))}
      </div>
      {ids.length > 0 && (
        <ul className="salinhas__pares">
          {pessoasDe(info, ids).map((p) => (
            <li key={p.id}>
              <span className="fnl-chamada__nome">{p.nome}</span>
              <button type="button" className="equipe__mais" aria-label={`Tirar ${p.nome} do grupinho`} onClick={() => setIds(ids.filter((id) => id !== p.id))}><Icone nome="x" /></button>
            </li>
          ))}
        </ul>
      )}
      <CampoBusca id="busca-grupinho" rotulo="Quem faz parte" valor={busca} aoMudar={setBusca} exemplo="Escreva o nome" />
      {busca.trim() && (achados.length === 0 ? <p className="apoio">Ninguém encontrado. Confira o nome.</p> : (
        <ul className="salinhas__pares">
          {achados.slice(0, MAXIMO_ACHADOS).map((p) => (
            <li key={p.id}>
              <span className="equipe__pessoa"><span className="fnl-chamada__nome">{p.nome}</span><span className="fnl-chamada__apoio">{idadeEEscola(p)}</span></span>
              <Botao variante="secundario" icone="mais" aria-label={`Incluir ${p.nome}`} onClick={() => incluir(p)}>Incluir</Botao>
            </li>
          ))}
        </ul>
      ))}
      {achados.length > MAXIMO_ACHADOS && <p className="apoio">Há mais {achados.length - MAXIMO_ACHADOS}. Escreva mais do nome.</p>}
      <p className="apoio">{recado}</p>
      <div className="linha-botoes">
        <Botao type="submit" disabled={ids.length < minimo || !!busca.trim()}>Salvar grupinho</Botao>
        <Botao variante="discreto" onClick={cancelar}>Cancelar</Botao>
        {apagar && <Botao variante="discreto" onClick={apagar}>Apagar grupinho</Botao>}
      </div>
    </form>
  );
}
