import { useApp } from '../../core/contexto';
import { anosDeDestino } from '../../core/anos';
import { retiroComVagas, temInscricoes } from '../../core/dados/base';
import { NOME_PARTICIPANTE, doGrupo, type RetiroInfo, type SlugGrupo } from '../../core/dados/tipos';
import { Seletor } from '../../design-system/componentes';
import { MODELO_RETIRO } from './modelo-retiro';
import { esperaDeRetiro, type Destino } from './destino';

/** Ao conectar uma planilha: que formulário é este e para onde vão as respostas. */
export function EscolhaFormulario({ grupo, destino, aoMudar, retiros }: { grupo: SlugGrupo; destino: Destino; aoMudar: (d: Destino) => void; retiros: RetiroInfo[] }) {
  const { ano, anos } = useApp();
  const d = destino;
  const mudar = (x: Partial<Destino>) => aoMudar({ ...d, ...x });
  const tipos: [Destino['tipo'], string, string][] = [
    ['turma', `Inscrição ${doGrupo(grupo)}`, `Cada resposta vira uma ficha e entra como ${NOME_PARTICIPANTE[grupo].um.toLowerCase()} no ano escolhido.`],
    ...(temInscricoes(grupo) ? [['espera', 'Lista de espera', 'Quem aguarda vaga na turma. Ninguém entra na turma nem ganha ficha.'] as [Destino['tipo'], string, string]] : []),
    ['retiro', 'Inscrição num retiro', 'Cada resposta vira uma ficha (ou completa a que já existe) e entra no retiro.'],
    ...(retiroComVagas(grupo) ? [['espera', 'Lista de espera de um retiro', 'Quem aguarda vaga. Ninguém entra no retiro nem ganha ficha.'] as [Destino['tipo'], string, string]] : []),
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

      <Seletor id="ano-destino" rotulo="Ano" valor={String(d.ano)} aoMudar={(v) => mudar({ ano: Number(v), retiroId: '' })}
        opcoes={[...new Set([d.ano, ...anosDeDestino(anos, ano)])].sort((a, b) => b - a).map((a) => [String(a), String(a)])}
        ajuda={d.tipo === 'turma' ? 'Nas inscrições, escolha o ano da turma nova.' : undefined} />

      {(d.tipo === 'retiro' || esperaDeRetiro(grupo, d)) && (
        <>
          <label className="fnl-campo" htmlFor="retiro-destino">
            <span className="fnl-campo__rotulo">Qual retiro</span>
            <select id="retiro-destino" className="fnl-campo__entrada" value={d.retiroId} onChange={(e) => mudar({ retiroId: e.target.value })}>
              <option value="" disabled>Escolha o retiro</option>
              {retiros.map((r) => <option key={r.id} value={r.id}>{r.nome} ({new Date(r.data + 'T12:00').toLocaleDateString('pt-BR')})</option>)}
              {d.tipo === 'retiro' && <option value="novo">Outro retiro (ainda não está no app)</option>}
            </select>
          </label>
          {d.tipo === 'espera' && <p className="apoio">O formulário da espera precisa perguntar o <strong>nome</strong>, o <strong>celular</strong> e o <strong>gênero</strong>. A data de nascimento ajuda a reconhecer quem já se inscreveu.</p>}
          {d.tipo === 'retiro' && d.retiroId === 'novo' && (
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
          {d.tipo === 'retiro' && (
            <>
              <Seletor id="retiro-como" rotulo="Quem respondeu" valor={d.como} aoMudar={(v) => mudar({ como: v as Destino['como'] })}
                opcoes={[['participante', 'Quem vai fazer o retiro'], ['servo', 'Quem vai servir no retiro']]} />
              <ModeloRetiro />
            </>
          )}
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
