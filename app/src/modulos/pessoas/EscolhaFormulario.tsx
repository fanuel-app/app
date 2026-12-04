import { useApp } from '../../core/contexto';
import { anosDeDestino } from '../../core/anos';
import { NOME_PARTICIPANTE, doGrupo, type RetiroInfo, type SlugGrupo, type TipoFormulario } from '../../core/dados/tipos';
import { MODELO_RETIRO } from './modelo-retiro';
import type { Destino } from './destino';

/** Primeiro passo da importação: que formulário é este e para onde vão as respostas. */
export function EscolhaFormulario({ grupo, destino, aoMudar, retiros }: { grupo: SlugGrupo; destino: Destino; aoMudar: (d: Destino) => void; retiros: RetiroInfo[] }) {
  const { ano, anos } = useApp();
  const d = destino;
  const mudar = (x: Partial<Destino>) => aoMudar({ ...d, ...x });
  const tipos: [TipoFormulario, string, string][] = [
    ['turma', `Inscrição ${doGrupo(grupo)}`, `Cada resposta vira uma ficha e entra como ${NOME_PARTICIPANTE[grupo].um.toLowerCase()} no ano escolhido.`],
    ['retiro', 'Inscrição num retiro', 'Cada resposta vira uma ficha (ou completa a que já existe) e entra no retiro.'],
    ['servos', 'Inscrição de servos', 'Cada resposta entra na equipe do ano, como servo. O ministério fica para definir depois.'],
  ];
  return (
    <section className="cartao">
      <fieldset className="repetida__opcoes">
        <legend className="titulo-3" style={{ marginBottom: 'var(--space-2)' }}>Que formulário é este?</legend>
        {tipos.map(([t, titulo, ajuda]) => (
          <label key={t} className={`opcoes__item${d.tipo === t ? ' opcoes__item--marcado' : ''}`}>
            <input type="radio" name="tipo-formulario" checked={d.tipo === t} onChange={() => mudar({ tipo: t })} />
            <span><strong>{titulo}</strong><br /><span className="apoio">{ajuda}</span></span>
          </label>
        ))}
      </fieldset>

      <label className="fnl-campo" htmlFor="ano-destino">
        <span className="fnl-campo__rotulo">Ano</span>
        <select id="ano-destino" className="fnl-campo__entrada" value={d.ano} onChange={(e) => mudar({ ano: Number(e.target.value), retiroId: '' })}>
          {[...new Set([d.ano, ...anosDeDestino(anos, ano)])].sort((a, b) => b - a).map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        {d.tipo === 'turma' && <span className="fnl-campo__ajuda">Nas inscrições, escolha o ano da turma nova.</span>}
      </label>

      {d.tipo === 'retiro' && (
        <>
          <label className="fnl-campo" htmlFor="retiro-destino">
            <span className="fnl-campo__rotulo">Qual retiro</span>
            <select id="retiro-destino" className="fnl-campo__entrada" value={d.retiroId} onChange={(e) => mudar({ retiroId: e.target.value })}>
              <option value="" disabled>Escolha o retiro</option>
              {retiros.map((r) => <option key={r.id} value={r.id}>{r.nome} ({new Date(r.data + 'T12:00').toLocaleDateString('pt-BR')})</option>)}
              <option value="novo">Outro retiro (ainda não está no app)</option>
            </select>
          </label>
          {d.retiroId === 'novo' && (
            <div className="linha-campos">
              <label className="fnl-campo" htmlFor="retiro-nome">
                <span className="fnl-campo__rotulo">Nome do retiro</span>
                <input id="retiro-nome" className="fnl-campo__entrada" value={d.retiroNome} onChange={(e) => mudar({ retiroNome: e.target.value })} autoComplete="off" />
              </label>
              <label className="fnl-campo" htmlFor="retiro-data">
                <span className="fnl-campo__rotulo">Primeiro dia do retiro</span>
                <input id="retiro-data" type="date" className="fnl-campo__entrada" value={d.retiroData} onChange={(e) => mudar({ retiroData: e.target.value })} />
              </label>
            </div>
          )}
          <label className="fnl-campo" htmlFor="retiro-como">
            <span className="fnl-campo__rotulo">Quem respondeu</span>
            <select id="retiro-como" className="fnl-campo__entrada" value={d.como} onChange={(e) => mudar({ como: e.target.value as Destino['como'] })}>
              <option value="participante">Quem vai fazer o retiro</option>
              <option value="servo">Quem vai servir no retiro</option>
            </select>
          </label>
          <ModeloRetiro />
        </>
      )}
    </section>
  );
}

/** O modelo de formulário de retiro, para quem vai criar o Form. */
export function ModeloRetiro() {
  return (
    <details className="modelo-form">
      <summary>Ver o modelo de formulário para retiros</summary>
      <p className="apoio">Use estas perguntas, com estes títulos, no formulário de qualquer retiro: o app reconhece cada uma sozinho. Pode acrescentar perguntas próprias do retiro no fim; elas ficam guardadas como resposta da inscrição.</p>
      <ol className="lista-passos">
        {MODELO_RETIRO.map((p) => (
          <li key={p.pergunta}>
            <strong>{p.pergunta}</strong> <span className="apoio">· {p.tipo}{p.obrigatoria ? ' · obrigatória' : ''}{p.opcoes ? ` · ${p.opcoes.join(' / ')}` : ''}</span>
            {p.ajuda && <><br /><span className="apoio">{p.ajuda}</span></>}
          </li>
        ))}
      </ol>
    </details>
  );
}
