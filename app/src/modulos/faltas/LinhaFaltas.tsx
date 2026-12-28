import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Aviso, Botao } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { CHAVE_MEU_NOME } from '../../core/nomesNoAparelho';
import { textoDoErro } from '../../core/erros';
import { hojeIso } from '../../core/datas';
import type { Contato, FaltasPessoa, Ficha, PainelFaltas, ResultadoContato, ServoSecretaria, SlugGrupo } from '../../core/dados/tipos';
import { formatarData, formatarTelefone, linkWhatsapp } from '../pessoas/formato';
import { semelhantes } from '../pessoas/semelhantes';
import { NOME_ACOMPANHAMENTO, NOME_RESULTADO, type Acompanhamento, type Faixa } from './regras';

const CLASSE: Record<Acompanhamento, string> = { contatar: 'falta', de_novo: 'falta', tentar: 'atraso', contatado: 'presente', dispensado: 'pendente' };
const n = (q: number, um: string, varios: string) => `${q} ${q === 1 ? um : varios}`;
type AoFazer = (f: { texto: string; desfazer: () => Promise<void> }) => void;

/** Uma pessoa com as faltas, quem acompanha e os contatos. Usada em Faltas e em Meus crismandos. */
export function LinhaFaltas({ p, faixa, a, grupo, painel, servos, aberta, aoAbrir, aoFazer }: {
  p: FaltasPessoa; faixa: Faixa | null; a: Acompanhamento; grupo: SlugGrupo; painel: PainelFaltas; servos: ServoSecretaria[]; aberta: boolean; aoAbrir: () => void; aoFazer: AoFazer;
}) {
  return (
    <li>
      <button type="button" className="lista-servos__linha faltas__linha" aria-expanded={aberta} onClick={aoAbrir}>
        <span className="lista-servos__pessoa">
          <span className="fnl-chamada__nome">{p.nome}</span>
          <span className="fnl-chamada__apoio">
            <span className={faixa ? (faixa.nivel === 'grave' ? 'chamada__grave' : 'fnl-chamada__alerta') : undefined}>{p.faltas ? n(p.faltas, 'falta', 'faltas') : 'sem faltas'}{painel.seguidas && p.seguidas >= painel.seguidas ? ` (${p.seguidas} seguidas)` : ''}</span>
            {painel.por !== 'turma' && <span className="lista-pessoas__casa">{' · '}{p.cor && <span className="fnl-casa__cor" style={{ background: `var(--${p.cor})` }} aria-hidden="true" />}{p.divisao}</span>}
            {p.apoio.length > 0 && ` · ${p.apoio.join(' · ')}`}
          </span>
          {(faixa || p.ultimoContato) && <span className={`fnl-status fnl-status--${faixa ? CLASSE[a] : 'pendente'} faltas__status`}>{faixa ? NOME_ACOMPANHAMENTO[a] : 'Contato'}{p.ultimoContato ? ` · ${formatarData(p.ultimoContato.data).slice(0, 5)}` : ''}</span>}
        </span>
        <Icone nome="seta" className={`lista-servos__seta${aberta ? ' lista-servos__seta--aberta' : ''}`} />
      </button>
      {aberta && <Detalhe p={p} grupo={grupo} servos={servos} justificadaConta={painel.justificadaConta} aoFazer={aoFazer} />}
    </li>
  );
}

const meuNome = () => { try { return localStorage.getItem(CHAVE_MEU_NOME) ?? ''; } catch { return ''; } };

function Detalhe({ p, grupo, servos, justificadaConta, aoFazer }: { p: FaltasPessoa; grupo: SlugGrupo; aoFazer: AoFazer; servos: ServoSecretaria[]; justificadaConta: boolean }) {
  const { dados, ano } = useApp();
  const [ficha, setFicha] = useState<Ficha | null>(null);
  const [lista, setLista] = useState<Contato[]>([]);
  const [registrar, setRegistrar] = useState(false);
  const [irmaos, setIrmaos] = useState<string[]>([]);
  const [erro, setErro] = useState<string | null>(null);
  useEffect(() => {
    let vivo = true;
    // Só irmãos que alguém confirmou: assim a avaliação de "é o mesmo responsável" já foi feita por uma pessoa.
    void dados.comparacao(grupo, ano).then((c) => {
      const f = semelhantes(c).familias.find((x) => x.pendentes.length === 0 && x.pessoas.some((q) => q.id === p.id));
      if (vivo) setIrmaos(f?.pessoas.filter((q) => q.id !== p.id).map((q) => q.nome) ?? []);
    }).catch(console.error);
    return () => { vivo = false; };
  }, [dados, p.id, ano, grupo]);
  useEffect(() => {
    Promise.all([dados.ficha(p.id, ano, grupo).then(setFicha), dados.contatos(p.id, grupo, ano).then(setLista)])
      .catch((e: unknown) => setErro(textoDoErro(e, 'Não consegui abrir os telefones e contatos. Recarregue a página.')));
  }, [dados, p.id, ano, grupo]);
  const aoSalvar = (id: string) => aoFazer({ texto: `Contato de ${p.nome} salvo`, desfazer: () => dados.apagarContato(id) });
  const mudarServo = async (servoId: string | null) => {
    setErro(null);
    try { await dados.atribuir(grupo, ano, [{ pessoaId: p.id, servoId }]); } catch (e) { setErro(textoDoErro(e)); return; }
    aoFazer({
      texto: servoId ? `${servos.find((s) => s.id === servoId)?.nome} acompanha ${p.nome}` : `Ninguém acompanha ${p.nome}`,
      desfazer: () => dados.atribuir(grupo, ano, [{ pessoaId: p.id, servoId: p.servoId }]),
    });
  };
  const quem = (q: Contato['quem']) => (q === 'crismando' ? p.nome.split(' ')[0] : ficha?.responsaveis.find((r) => `responsavel_${r.ordem}` === q)?.nome ?? 'responsável');

  return (
    <div className="lista-servos__detalhe">
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      {servos.length > 0 && (
        <label className="fnl-campo" htmlFor={`servo-${p.id}`}><span className="fnl-campo__rotulo">Quem acompanha</span>
          <select id={`servo-${p.id}`} className="fnl-campo__entrada" value={p.servoId ?? ''} onChange={(e) => void mudarServo(e.target.value || null)}>
            <option value="">Ninguém</option>{servos.map((s) => <option key={s.id} value={s.id}>{s.nome}</option>)}
          </select></label>
      )}
      <p className="apoio">{[n(p.atrasos, 'atraso', 'atrasos'), n(p.justificadas, 'justificada', 'justificadas')].join(' · ')}{justificadaConta && p.justificadas > 0 ? ' (já contadas nas faltas)' : ''}</p>
      <ul className="faltas__telefones">
        {ficha && [{ nome: p.nome, parentesco: null as string | null | undefined, telefone: ficha.telefone as string | null | undefined }, ...ficha.responsaveis].map((x, i) => (
          <li key={i}>
            <span>{x.nome}{x.parentesco ? ` (${x.parentesco})` : ''}</span>
            {x.telefone ? (
              <span className="ficha-telefone"><a href={`tel:${x.telefone}`}>{formatarTelefone(x.telefone)}</a>{x.telefone.length === 11 && <a href={linkWhatsapp(x.telefone)} target="_blank" rel="noreferrer">WhatsApp</a>}</span>
            ) : <span className="ficha-dados__vazio">sem celular</span>}
          </li>
        ))}
      </ul>
      {irmaos.length > 0 && <p className="apoio">{irmaos.length === 1 ? 'Irmão(ã)' : 'Irmãos'}: {irmaos.join(', ')}. Dá para falar com a família numa ligação só.</p>}
      {lista.length > 0 && (
        <div>
          <p className="sobretitulo">Contatos</p>
          <ul className="avisos-linhas">
            {lista.map((c) => (
              <li key={c.id}><strong>{formatarData(c.data)}</strong>, com {c.faltasNaEpoca} {c.faltasNaEpoca === 1 ? 'falta' : 'faltas'}: {NOME_RESULTADO[c.resultado]}{c.quem ? ` (${quem(c.quem)})` : ''}{c.observacao ? `. ${c.observacao}` : ''}{c.feitoPor ? ` — ${c.feitoPor}` : ''}</li>
            ))}
          </ul>
        </div>
      )}
      {registrar ? <FormContato p={p} grupo={grupo} ficha={ficha} aoCancelar={() => setRegistrar(false)} aoSalvar={aoSalvar} /> : (
        <div className="linha-botoes">
          <Botao icone="check" onClick={() => setRegistrar(true)}>Registrar contato</Botao>
          <Link to={`/g/${grupo}/pessoas/${p.id}`} className="fnl-btn fnl-btn--discreto">Ver ficha</Link>
        </div>
      )}
    </div>
  );
}

function FormContato({ p, grupo, ficha, aoSalvar, aoCancelar }: { p: FaltasPessoa; grupo: SlugGrupo; ficha: Ficha | null; aoSalvar: (id: string) => void; aoCancelar: () => void }) {
  const { dados, ano } = useApp();
  const [resultado, setResultado] = useState<ResultadoContato | null>(null);
  const [quem, setQuem] = useState<Contato['quem']>('crismando');
  const [meio, setMeio] = useState<Contato['meio']>('whatsapp');
  const [observacao, setObservacao] = useState('');
  const [feitoPor, setFeitoPor] = useState(meuNome);
  const [estado, setEstado] = useState<'livre' | 'salvando' | 'erro'>('livre');
  const dispensa = resultado === 'dispensado';
  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resultado) return;
    setEstado('salvando');
    try {
      const id = await dados.registrarContato({
        pessoaId: p.id, grupo, ano, data: hojeIso(), resultado, quem: dispensa ? null : quem, meio: dispensa ? null : meio, observacao, feitoPor, faltasNaEpoca: p.faltas,
      });
      try { localStorage.setItem(CHAVE_MEU_NOME, feitoPor.trim()); } catch { /* sem armazenamento */ }
      aoSalvar(id);
    } catch { setEstado('erro'); }
  };
  return (
    <form className="faltas__form" onSubmit={salvar}>
      {estado === 'erro' && <Aviso tipo="erro" titulo="Não consegui salvar">Tente de novo.</Aviso>}
      <div className="fnl-campo" role="group" aria-label="Como foi">
        <span className="fnl-campo__rotulo">Como foi</span>
        <div className="opcoes">
          {(Object.keys(NOME_RESULTADO) as ResultadoContato[]).map((r) => (
            <button key={r} type="button" className={`opcoes__item${resultado === r ? ' opcoes__item--marcado' : ''}`} aria-pressed={resultado === r} onClick={() => setResultado(r)}>{NOME_RESULTADO[r]}</button>
          ))}
        </div>
      </div>
      {!dispensa && (
        <>
          <label className="fnl-campo" htmlFor={`quem-${p.id}`}><span className="fnl-campo__rotulo">Com quem</span>
            <select id={`quem-${p.id}`} className="fnl-campo__entrada" value={quem ?? ''} onChange={(e) => setQuem(e.target.value as Contato['quem'])}>
              <option value="crismando">{p.nome}</option>
              {ficha?.responsaveis.map((r) => <option key={r.ordem} value={`responsavel_${r.ordem}`}>{r.nome}{r.parentesco ? ` (${r.parentesco})` : ''}</option>)}
            </select></label>
          <label className="fnl-campo" htmlFor={`meio-${p.id}`}><span className="fnl-campo__rotulo">Por onde</span>
            <select id={`meio-${p.id}`} className="fnl-campo__entrada" value={meio ?? ''} onChange={(e) => setMeio(e.target.value as Contato['meio'])}>
              <option value="whatsapp">WhatsApp</option><option value="ligacao">Ligação</option><option value="pessoalmente">Pessoalmente</option>
            </select></label>
        </>
      )}
      <label className="fnl-campo" htmlFor={`obs-${p.id}`}><span className="fnl-campo__rotulo">Observação (opcional)</span>
        <textarea id={`obs-${p.id}`} className="fnl-campo__entrada formulario__texto" rows={2} value={observacao} onChange={(e) => setObservacao(e.target.value)} placeholder={dispensa ? 'Ex.: já é crismado' : ''} />
        <span className="fnl-campo__ajuda">Escreva só o necessário. Evite assuntos de saúde ou de família.</span></label>
      <label className="fnl-campo" htmlFor={`por-${p.id}`}><span className="fnl-campo__rotulo">Seu nome</span>
        <input id={`por-${p.id}`} className="fnl-campo__entrada" value={feitoPor} onChange={(e) => setFeitoPor(e.target.value)} /></label>
      <div className="formulario__acoes"><Botao type="submit" disabled={!resultado || estado === 'salvando'}>Salvar contato</Botao><Botao variante="discreto" onClick={aoCancelar}>Cancelar</Botao></div>
    </form>
  );
}
