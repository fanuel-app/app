import { useEffect, useState } from 'react';
import { Aviso, Botao, CampoBusca, Carregando, EstadoVazio } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { PAI_DE_FAMILIA, type FamiliasDoRetiro, type RetiroComInscritos } from '../../core/dados/tipos';
import { textoDoErro } from '../../core/erros';
import { normalizar } from '../../core/importacao/texto';
import { plural } from '../../core/plural';
import { useBusca } from '../../core/useBusca';
import '../equipe/equipe.css';
import type { MudancaNaEquipe } from './EquipeRetiro';

/** Marcar de uma vez quem da equipe é pai ou mãe de família. */
export function EscolherPais({ retiro, voltarPara, aoVoltar, aoSalvar }: {
  retiro: RetiroComInscritos; voltarPara: string; aoVoltar: () => void; aoSalvar: (feito: MudancaNaEquipe) => Promise<void>;
}) {
  const { dados, atualizarEstado } = useApp();
  const [servos, setServos] = useState<FamiliasDoRetiro['servos'] | null>(null);
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [texto, setTexto] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const { falhou, buscar } = useBusca();
  useEffect(() => buscar(dados.familiasDoRetiro(retiro.id), (f) => {
    setServos(f.servos);
    setMarcados(new Set(f.servos.filter((s) => s.pai).map((s) => s.id)));
  }), [buscar, dados, retiro.id]);

  const pais = servos?.filter((s) => marcados.has(s.id)) ?? [];
  const homens = pais.filter((p) => p.genero === 'masculino').length;
  const funcoesDe = new Map(retiro.equipe.map((p) => [p.id, p.funcoes]));
  const outras = (id: string) => (funcoesDe.get(id) ?? []).filter((f) => f.nome !== PAI_DE_FAMILIA);
  const lista = servos?.filter((s) => normalizar(s.nome).includes(normalizar(texto).trim())) ?? [];

  const salvar = async () => {
    setErro(null);
    setOcupado(true);
    try {
      const mudou = servos!.filter((s) => marcados.has(s.id) !== s.pai);
      const antes = await dados.mudarEquipeDoRetiro(retiro.id, mudou.map((s) => ({
        pessoaId: s.id, funcoes: [...outras(s.id), ...(marcados.has(s.id) ? [{ ministerioId: null, nome: PAI_DE_FAMILIA }] : [])],
      })));
      await atualizarEstado();
      await aoSalvar({ texto: plural(pais.length, 'pai de família na equipe', 'pais de família na equipe'), antes });
    } catch (e) { setErro(textoDoErro(e)); setOcupado(false); }
  };

  return (
    <div className="tela">
      <button type="button" className="voltar" onClick={aoVoltar}><Icone nome="voltar" />{voltarPara}</button>
      <h1 className="titulo-1" style={{ margin: 0 }}>Pais de família</h1>
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      {falhou || !servos ? <Carregando falhou={falhou} oQue="a equipe" /> : servos.length === 0
        ? <EstadoVazio icone="cruz" titulo="A equipe ainda não foi montada">Os pais de família são escolhidos entre quem está na equipe do retiro.</EstadoVazio> : (
          <>
            {servos.some((s) => s.celula != null) && <p className="apoio" style={{ margin: 0 }}>Os líderes de célula já vêm marcados. Desmarque quem não vai ser e marque quem vai completar.</p>}
            <CampoBusca id="retiro-pais" valor={texto} aoMudar={setTexto} exemplo="Ex.: Ana Souza" />
            <section className="cartao">
              {lista.length === 0 && <p className="apoio" style={{ margin: 0 }}>Ninguém da equipe com esse nome.</p>}
              <ul className="equipe__lista" aria-label="Equipe do retiro">
                {lista.map((s) => (
                  <li key={s.id} className="equipe__linha">
                    <label className="equipe__escolha">
                      <input type="checkbox" checked={marcados.has(s.id)}
                        onChange={() => setMarcados((m) => { const n = new Set(m); if (n.has(s.id)) n.delete(s.id); else n.add(s.id); return n; })} />
                      <span className="equipe__pessoa">
                        <span className="fnl-chamada__nome">{s.nome}</span>
                        <span className="fnl-chamada__apoio">{[s.celula != null && `Líder da célula ${s.celula}`, ...outras(s.id).filter((f) => s.celula == null || f.nome !== 'Células').map((f) => f.nome)].filter(Boolean).join(' · ') || 'Sem função ainda'}</span>
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            </section>
            <div className="chamada__rodape">
              <span className="apoio" role="status">{plural(pais.length, 'marcado', 'marcados')} · {plural(homens, 'homem', 'homens')}</span>
              <div><Botao disabled={ocupado} onClick={salvar}>Salvar</Botao></div>
            </div>
          </>
        )}
    </div>
  );
}
