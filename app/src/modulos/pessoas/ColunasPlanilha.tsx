import { Aviso } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import type { Planilha } from '../../core/importacao/planilha';
import { camposDoTipo, lerData, ROTULO_RESPOSTA, rotuloCampo, type CampoFicha } from './campos';
import { formatarData } from './formato';
import type { TipoFormulario } from '../../core/dados/tipos';

/** Para onde vai cada coluna da planilha. */
export function ColunasPlanilha({ planilha, mapa, aoMudar, tipo = 'turma' }: { planilha: Planilha; mapa: Record<string, CampoFicha>; aoMudar: (m: Record<string, CampoFicha>) => void; tipo?: TipoFormulario }) {
  const campos = camposDoTipo(tipo);
  return (
    <>
      <ul className="colunas">
        {planilha.cabecalhos.map((c, i) => {
          const bruto = planilha.linhas.find((l) => l[i])?.[i] ?? '';
          const exemplo = mapa[c] === 'dataNascimento' ? formatarData(lerData(bruto)) || bruto : bruto;
          const usado = new Set(Object.entries(mapa).filter(([k, v]) => k !== c && v !== 'resposta').map(([, v]) => v));
          return (
            <li key={c} className={`colunas__item${mapa[c] === 'ignorar' ? ' colunas__item--fora' : ''}`}>
              <div className="colunas__origem">
                <span className="colunas__nome">{c}</span>
                <span className="apoio">{exemplo ? `Ex.: ${exemplo.length > 40 ? exemplo.slice(0, 40) + '…' : exemplo}` : 'Sem respostas'}</span>
              </div>
              <Icone nome="seta" className="colunas__seta" />
              <label className="fnl-campo colunas__destino">
                <span className="sr-only">Campo da ficha para “{c}”</span>
                <select className="fnl-campo__entrada" value={mapa[c]} onChange={(e) => aoMudar({ ...mapa, [c]: e.target.value as CampoFicha })}>
                  <option value="resposta">{ROTULO_RESPOSTA}</option>
                  <option value="ignorar">Não importar</option>
                  {[...new Set(campos.map((x) => x.parte))].map((parte) => (
                    <optgroup key={parte} label={parte}>
                      {campos.filter((x) => x.parte === parte).map((x) => (
                        <option key={x.chave} value={x.chave} disabled={usado.has(x.chave)}>{rotuloCampo(x.chave)}</option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </label>
            </li>
          );
        })}
      </ul>
      {!Object.values(mapa).includes('nome') && <Aviso tipo="atencao" titulo="Falta a coluna do nome">Escolha qual coluna tem o nome completo. Sem ela não dá para importar.</Aviso>}
    </>
  );
}
