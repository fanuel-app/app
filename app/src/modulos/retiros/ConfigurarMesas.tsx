import { useEffect, useState } from 'react';
import { Aviso, Botao, Carregando, Seletor } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import type { ConfigCredenciamento, Credenciamento, RetiroComInscritos } from '../../core/dados/tipos';
import { textoDoErro } from '../../core/erros';
import { plural } from '../../core/plural';
import { useBusca } from '../../core/useBusca';
import type { MudancaNoCredenciamento } from './CredenciamentoRetiro';
import { configInicial, iniciosPorLetra, LETRAS, MAXIMO_DE_MESAS, mesasDe } from './credenciamento';

/** Como os inscritos se dividem entre as mesas do credenciamento. */
export function ConfigurarMesas({ retiro, aoVoltar, aoSalvar }: { retiro: RetiroComInscritos; aoVoltar: () => void; aoSalvar: (f: MudancaNoCredenciamento) => void }) {
  const { dados, atualizarEstado } = useApp();
  const [c, setC] = useState<Credenciamento | undefined>();
  const [nova, setNova] = useState<ConfigCredenciamento | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const { falhou, buscar } = useBusca();
  useEffect(() => buscar(dados.credenciamento(retiro.id), setC), [buscar, dados, retiro.id]);
  if (falhou || !c) return <Carregando falhou={falhou} oQue="as mesas" />;

  const config = nova ?? c.config ?? configInicial(retiro.grupo, c.pessoas);
  const mudar = (x: Partial<ConfigCredenciamento>) => setNova({ ...config, ...x });
  const mesas = mesasDe(config, c.pessoas);
  const temCasa = c.pessoas.some((p) => p.casa);
  const { inicios } = config;
  const salvar = async () => {
    setErro(null);
    try {
      const antes = await dados.configurarCredenciamento(retiro.id, config);
      await atualizarEstado();
      aoSalvar({ texto: 'Mesas salvas', desfazer: () => dados.configurarCredenciamento(retiro.id, antes) });
    } catch (x) { setErro(textoDoErro(x)); }
  };
  return (
    <div className="tela">
      <button type="button" className="voltar" onClick={aoVoltar}><Icone nome="voltar" />Credenciamento</button>
      <h1 className="titulo-1" style={{ margin: 0 }}>Mesas do credenciamento</h1>
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      <div className="retiros__escolha">
        {temCasa && <Seletor id="mesas-por" rotulo="Dividir por" valor={config.por} aoMudar={(v) => mudar({ por: v as ConfigCredenciamento['por'] })} opcoes={[['casa', 'Casa'], ['letra', 'Letra do nome']]} />}
        {config.por === 'letra' && (
          <Seletor id="mesas-quantas" rotulo="Quantas mesas" valor={String(inicios.length)} aoMudar={(v) => mudar({ inicios: iniciosPorLetra(c.pessoas.filter((p) => !p.cancelou), Number(v)) })}
            opcoes={Array.from({ length: Math.max(MAXIMO_DE_MESAS, inicios.length) }, (_, i): [string, string] => [String(i + 1), String(i + 1)])} />
        )}
      </div>
      <ul className="lista-servos">
        {mesas.map((m, i) => (
          <li key={m.nome} className="cred__mesa">
            <span className="lista-servos__pessoa"><span className="fnl-chamada__nome">{m.nome}</span><span className="fnl-chamada__apoio">{plural(m.pessoas.length, 'pessoa', 'pessoas')}</span></span>
            {config.por === 'letra' && i > 0 && (
              <label className="cred__letra"><span className="apoio">Começa no</span>
                <select className="fnl-campo__entrada" value={inicios[i]} aria-label={`Mesa ${i + 1}: letra em que começa`} onChange={(e) => mudar({ inicios: inicios.map((l, j) => (j === i ? e.target.value : l)) })}>
                  {LETRAS.filter((l) => l > inicios[i - 1] && (!inicios[i + 1] || l < inicios[i + 1])).map((l) => <option key={l}>{l}</option>)}
                </select>
              </label>
            )}
          </li>
        ))}
      </ul>
      <label className="filtros__marcar"><input type="checkbox" checked={config.avisaRemedio} onChange={(e) => mudar({ avisaRemedio: e.target.checked })} />Avisar a mesa quando a pessoa tem remédio</label>
      <div><Botao onClick={() => void salvar()}>Salvar mesas</Botao></div>
    </div>
  );
}
