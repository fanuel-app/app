import { useState } from 'react';
import { Link } from 'react-router-dom';
import { Aviso, Botao } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { nomeDoGrupo, type MotivoRecusa, type PessoaEntrada, type SlugGrupo } from '../../core/dados/tipos';
import { mesclar } from '../pessoas/mesclar';
import { formatarData, formatarIdade, linkWhatsapp } from '../pessoas/formato';
import type { Conferencia } from './carregar';
import { CorrigirDados } from './CorrigirDados';
import type { Fazer } from './Inscricoes';
import {
  NOME_MOTIVO, contatoDe, duvidaDeIdentidade, ladoALado, mensagemConferir, motivoSugerido, textoProblema, valorEscrito,
  type ItemInscricao, type Problema,
} from './regras';

type Parecida = Extract<Problema, { tipo: 'parecida' }>;

/** Uma inscrição: fechada, o nome e o porquê; aberta, a conferência e o que dá para fazer. */
export function LinhaInscricao({ item, grupo, conferencia, aberta, aoAbrir, fazer, aoApagar }: {
  item: ItemInscricao; grupo: SlugGrupo; conferencia: Conferencia; aberta: boolean; aoAbrir: () => void; fazer: Fazer; aoApagar: (id: string) => Promise<void>;
}) {
  const { inscricao: i, problemas, lista } = item;
  const resumo = lista === 'nao_aceitas'
    ? `${NOME_MOTIVO[i.motivo ?? 'outro']}${i.decididaEm ? ` · ${formatarData(i.decididaEm)}` : ''}`
    : lista === 'conferir'
      ? (problemas.length ? textoProblema(problemas[0]) + (problemas.length > 1 ? ` (+${problemas.length - 1})` : '') : 'Já pode entrar na turma.')
      : [item.idade != null && formatarIdade(item.idade), i.decisao === 'aceita' && 'aceita como exceção', !i.ativa && 'saiu'].filter(Boolean).join(' · ');
  return (
    <li>
      <button type="button" className="lista-servos__linha" aria-expanded={aberta} onClick={aoAbrir}>
        <span className="lista-servos__pessoa">
          <span className="fnl-chamada__nome">{i.dados.nome}</span>
          <span className="fnl-chamada__apoio">{resumo}</span>
        </span>
        {lista === 'conferir' && i.naTurma && <span className="fnl-status fnl-status--pendente">já na turma</span>}
        <Icone nome="seta" className={`lista-servos__seta${aberta ? ' lista-servos__seta--aberta' : ''}`} />
      </button>
      {aberta && <Detalhe item={item} grupo={grupo} conferencia={conferencia} fazer={fazer} aoApagar={aoApagar} />}
    </li>
  );
}

function Detalhe({ item, grupo, conferencia, fazer, aoApagar }: { item: ItemInscricao; grupo: SlugGrupo; conferencia: Conferencia; fazer: Fazer; aoApagar: (id: string) => Promise<void> }) {
  const { dados, ano } = useApp();
  const { inscricao: i, problemas, lista } = item;
  const [painel, setPainel] = useState<'corrigir' | 'recusar' | 'apagar' | null>(null);
  const alvo = { id: i.id, pessoaId: i.pessoaId ?? item.fichaId };
  const nome = i.dados.nome;
  const contato = contatoDe(i.dados);
  const duvida = duvidaDeIdentidade(problemas);

  return (
    <div className="lista-servos__detalhe">
      {lista === 'conferir' && problemas.length > 1 && (
        <ul className="inscricoes__problemas">{problemas.map((p, n) => <li key={n}>{textoProblema(p)}</li>)}</ul>
      )}
      {lista === 'nao_aceitas' && i.motivoTexto && <p className="apoio">{i.motivoTexto}</p>}
      <dl className="lista-servos__avaliacao">
        {(['dataNascimento', 'telefone', 'responsaveis'] as const).map((campo) => valorEscrito(i.dados, campo) && (
          <div key={campo} className="inscricoes__dado">
            <dt>{campo === 'dataNascimento' ? 'Nascimento' : campo === 'telefone' ? 'Celular' : 'Responsáveis'}</dt>
            <dd>{valorEscrito(i.dados, campo)}{campo === 'dataNascimento' && item.idade != null ? ` (${formatarIdade(item.idade)}${conferencia.regra?.idadeCompletaAte ? ` em ${formatarData(conferencia.regra.idadeCompletaAte)}` : ''})` : ''}</dd>
          </div>
        ))}
      </dl>

      {lista === 'conferir' && problemas.map((p) => p.tipo === 'parecida' && (
        <Comparar key={p.outra.alvo.id ?? p.outra.alvo.pessoaId} nome={nome} dados={i.dados} parecida={p}
          aoJuntar={(finais) => fazer(`${nome}: juntei como uma pessoa só.`, () => dados.decidirInscricao(grupo, ano, alvo, { tipo: 'mesma_pessoa', com: p.outra.alvo, dados: finais }))}
          aoSeparar={() => fazer(`${nome}: são pessoas diferentes.`, () => dados.decidirInscricao(grupo, ano, alvo, { tipo: 'outra_pessoa', com: p.outra.alvo }))} />
      ))}
      {lista === 'conferir' && problemas.some((p) => p.tipo === 'respondeu_de_novo') && i.anteriores.map((antes, n) => (
        <section key={n} className="inscricoes__comparar" aria-label="Respostas diferentes">
          <Tabela a={i.dados} b={antes} tituloA="Resposta mais nova" tituloB="Resposta anterior" />
          <div className="linha-botoes">
            <Botao variante="secundario" onClick={() => fazer(`${nome}: fica a resposta mais nova.`, () => dados.decidirInscricao(grupo, ano, alvo, { tipo: 'corrigir', dados: mesclar(antes, i.dados) }))}>Usar a mais nova</Botao>
            <Botao variante="secundario" onClick={() => fazer(`${nome}: fica a resposta anterior.`, () => dados.decidirInscricao(grupo, ano, alvo, { tipo: 'corrigir', dados: mesclar(i.dados, antes) }))}>Usar a anterior</Botao>
          </div>
        </section>
      ))}

      {painel === 'corrigir' && (
        <CorrigirDados dados={i.dados} aoCancelar={() => setPainel(null)}
          aoSalvar={(novos) => fazer(`${nome}: dados corrigidos.`, () => dados.decidirInscricao(grupo, ano, alvo, { tipo: 'corrigir', dados: novos }))} />
      )}
      {painel === 'recusar' && (
        <NaoAceitar sugerido={motivoSugerido(problemas)} naTurma={i.naTurma} aoCancelar={() => setPainel(null)}
          aoConfirmar={(motivo, texto) => fazer(`${nome}: não aceita.`, () => dados.decidirInscricao(grupo, ano, alvo, { tipo: 'nao_aceitar', motivo, texto }))} />
      )}
      {painel === 'apagar' && (
        <div className="faltas__form">
          <Aviso tipo="atencao" titulo={`Apagar de vez os dados de ${nome}?`}>Não dá para desfazer. A resposta continua na planilha do Google, mas não volta para o app.</Aviso>
          <div className="linha-botoes">
            <Botao variante="perigo" onClick={() => aoApagar(i.id!)}>Sim, apagar de vez</Botao>
            <Botao variante="discreto" onClick={() => setPainel(null)}>Cancelar</Botao>
          </div>
        </div>
      )}

      {!painel && (
        <>
          {lista === 'conferir' && duvida && <p className="apoio">Para aceitar, diga antes se é a mesma pessoa.</p>}
          <div className="linha-botoes">
            {lista === 'conferir' && problemas.length === 0 && (
              <Botao onClick={() => fazer(`${nome}:`, () => dados.entrarNaTurma(grupo, ano, [{ id: i.id!, fichaId: item.fichaId }]))}>Pôr na turma</Botao>
            )}
            {lista === 'conferir' && problemas.length > 0 && !duvida && (
              <Botao onClick={() => fazer(`${nome}: aceita como exceção.`, () => dados.decidirInscricao(grupo, ano, alvo, { tipo: 'aceitar' }))}>Aceitar como exceção</Botao>
            )}
            {lista === 'conferir' && contato && contato.telefone.length === 11 && (
              <a className="fnl-btn fnl-btn--secundario" target="_blank" rel="noreferrer"
                href={`${linkWhatsapp(contato.telefone)}?text=${encodeURIComponent(mensagemConferir(i.dados, nomeDoGrupo(grupo), ano))}`}
                aria-label={`WhatsApp de ${contato.nome}${contato.responsavel ? ', responsável' : ''}`}>
                WhatsApp
              </a>
            )}
            {lista === 'conferir' && <Botao variante="secundario" onClick={() => setPainel('corrigir')}>Corrigir dados</Botao>}
            {lista === 'confirmadas' && i.ativa && <Botao variante="discreto" onClick={() => fazer(`${nome}: desistiu, a vaga abriu.`, () => dados.decidirInscricao(grupo, ano, alvo, { tipo: 'nao_aceitar', motivo: 'desistiu', texto: null }))}>Desistiu</Botao>}
            {lista !== 'nao_aceitas' && <Botao variante="discreto" onClick={() => setPainel('recusar')}>Não aceitar</Botao>}
            {lista === 'nao_aceitas' && (
              <>
                <Botao variante="secundario" icone="voltar" onClick={() => fazer(`${nome}: voltei atrás.`, () => dados.decidirInscricao(grupo, ano, alvo, { tipo: 'voltar' }))}>Voltar atrás</Botao>
                <Botao variante="discreto" icone="lixeira" onClick={() => setPainel('apagar')}>Apagar de vez</Botao>
              </>
            )}
            {i.naTurma && <Link to={`/g/${grupo}/pessoas/${i.pessoaId}`} className="fnl-btn fnl-btn--discreto">Ver ficha</Link>}
          </div>
        </>
      )}
    </div>
  );
}

function Tabela({ a, b, tituloA, tituloB }: { a: PessoaEntrada; b: PessoaEntrada; tituloA: string; tituloB: string }) {
  return (
    <table className="inscricoes__tabela">
      <thead><tr><td /><th scope="col">{tituloA}</th><th scope="col">{tituloB}</th></tr></thead>
      <tbody>
        {ladoALado(a, b).map((l) => (
          <tr key={l.campo} className={l.diferente ? 'inscricoes__diferente' : undefined}>
            <th scope="row">{l.rotulo}</th><td>{l.a || '—'}</td><td>{l.b || '—'}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

const TITULO_OUTRA = { turma: 'Já na turma', fanuel: 'Ficha no Fanuel', espera: 'Outra inscrição', nao_aceita: 'Não aceita' };

/** As duas lado a lado. Sendo a mesma pessoa, escolhe-se de qual ficam os dados; o que faltar vem da outra. */
function Comparar({ nome, dados, parecida, aoJuntar, aoSeparar }: { nome: string; dados: PessoaEntrada; parecida: Parecida; aoJuntar: (finais: PessoaEntrada) => void; aoSeparar: () => void }) {
  const { outra } = parecida;
  const diferente = ladoALado(dados, outra.dados).some((l) => l.diferente && l.a && l.b);
  const [ficam, setFicam] = useState<'esta' | 'outra'>('esta');
  return (
    <section className="inscricoes__comparar" aria-label={`Comparar ${nome} com ${outra.dados.nome}`}>
      <Tabela a={dados} b={outra.dados} tituloA="Esta inscrição" tituloB={TITULO_OUTRA[outra.onde]} />
      {diferente && (
        <fieldset className="repetida__opcoes">
          <legend className="fnl-campo__rotulo">Sendo a mesma pessoa, quais dados ficam?</legend>
          {(['esta', 'outra'] as const).map((v) => (
            <label key={v} className={`opcoes__item${ficam === v ? ' opcoes__item--marcado' : ''}`}>
              <input type="radio" name={`ficam-${outra.alvo.id ?? outra.alvo.pessoaId}`} checked={ficam === v} onChange={() => setFicam(v)} />
              {v === 'esta' ? 'Os desta inscrição' : `Os de "${TITULO_OUTRA[outra.onde]}"`}
            </label>
          ))}
        </fieldset>
      )}
      <div className="linha-botoes">
        <Botao variante="secundario" onClick={() => aoJuntar(ficam === 'esta' ? mesclar(outra.dados, dados) : mesclar(dados, outra.dados))}>
          {outra.onde === 'nao_aceita' ? 'É a mesma pessoa: aceitar agora' : 'É a mesma pessoa'}
        </Botao>
        <Botao variante="secundario" onClick={aoSeparar}>São pessoas diferentes</Botao>
      </div>
    </section>
  );
}

function NaoAceitar({ sugerido, naTurma, aoConfirmar, aoCancelar }: { sugerido: MotivoRecusa; naTurma: boolean; aoConfirmar: (m: MotivoRecusa, texto: string | null) => void; aoCancelar: () => void }) {
  const [motivo, setMotivo] = useState<MotivoRecusa>(sugerido);
  const [texto, setTexto] = useState('');
  return (
    <form className="faltas__form" onSubmit={(e) => { e.preventDefault(); aoConfirmar(motivo, texto || null); }}>
      <label className="fnl-campo" htmlFor="motivo-recusa"><span className="fnl-campo__rotulo">Por que não aceitar?</span>
        <select id="motivo-recusa" className="fnl-campo__entrada" value={motivo} onChange={(e) => setMotivo(e.target.value as MotivoRecusa)}>
          {Object.entries(NOME_MOTIVO).filter(([v]) => v !== 'desistiu').map(([v, t]) => <option key={v} value={v}>{t}</option>)}
        </select></label>
      <label className="fnl-campo" htmlFor="texto-recusa"><span className="fnl-campo__rotulo">Anotação (opcional)</span>
        <input id="texto-recusa" className="fnl-campo__entrada" value={texto} onChange={(e) => setTexto(e.target.value)} maxLength={200} autoComplete="off" /></label>
      <p className="apoio">{naTurma ? 'A pessoa sai da turma, da chamada e das faltas. ' : ''}Nada é apagado e dá para voltar atrás.</p>
      <div className="linha-botoes">
        <Botao type="submit">Não aceitar</Botao>
        <Botao variante="discreto" onClick={aoCancelar}>Cancelar</Botao>
      </div>
    </form>
  );
}
