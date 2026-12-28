import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Botao, Carregando, CartaoNumero, EstadoVazio, EtiquetaGrupo } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { useBusca } from '../../core/useBusca';
import { NOME_PARTICIPANTE, nomeDoGrupo, type Ficha, type PessoaComparavel, type SlugGrupo } from '../../core/dados/tipos';
import { podeEditarPessoas, podeVerContatos, podeVerObservacoes } from '../../core/permissoes/perfis';
import { formatarData, formatarIdade, formatarTelefone, linkWhatsapp, mascararCpf } from './formato';
import { SaidaTurma } from './SaidaTurma';
import { semelhantes } from './semelhantes';
import { AdicionarIrmao } from './AdicionarIrmao';
import { AjustarFoto } from '../carometro/AjustarFoto';
import { FotoDrive } from '../carometro/FotoDrive';
import { HISTORICO_DESDE } from '../../core/dados/base';
import { papelNoAno, porAno, resumoCaminhada } from './caminhada';

/** Ficha da pessoa: o histórico em todos os grupos (Caminhada no Fanuel) em destaque; grupo do ano, família, dados pessoais e inscrições em partes que abrem com um toque. */
export function FichaPessoa({ grupo, pessoaId }: { grupo: SlugGrupo; pessoaId: string }) {
  const { dados, versao, ano, perfil, atualizarEstado } = useApp();
  const navegar = useNavigate();
  // Quem abriu a ficha de fora de Pessoas (ex.: Servos do Núcleo) diz para onde o "voltar" leva.
  const voltar = (useLocation().state as { voltar?: { para: string; rotulo: string } } | null)?.voltar;
  const [ficha, setFicha] = useState<Ficha | null | undefined>(undefined);
  const [verCpf, setVerCpf] = useState(false);
  const [ajustando, setAjustando] = useState(false);
  const [irmaos, setIrmaos] = useState<{ pessoas: PessoaComparavel[]; confirmados: boolean; todas: PessoaComparavel[] }>({ pessoas: [], confirmados: false, todas: [] });
  useEffect(() => {
    let vivo = true;
    dados.comparacao(grupo, ano).then((c) => {
      // Marca esta pessoa como "da turma" só para os irmãos dela aparecerem em qualquer ano.
      const todos = { ...c, pessoas: c.pessoas.map((p) => (p.id === pessoaId ? { ...p, naTurma: true } : p)) };
      const f = semelhantes(todos).familias.find((x) => x.pessoas.some((p) => p.id === pessoaId));
      if (vivo) setIrmaos({ pessoas: f?.pessoas.filter((p) => p.id !== pessoaId) ?? [], confirmados: !!f && f.pendentes.length === 0, todas: c.pessoas });
    });
    return () => { vivo = false; };
  }, [dados, versao, pessoaId, ano, grupo]);
  const { falhou, buscar } = useBusca();
  useEffect(() => buscar(dados.ficha(pessoaId, ano, grupo), setFicha), [buscar, dados, versao, pessoaId, ano, grupo]);

  if (!perfil) return null;
  if (falhou || ficha === undefined) return <Carregando falhou={falhou} oQue="a ficha" />;
  if (ficha === null) {
    return (
      <EstadoVazio icone="pessoas" titulo="Ficha não encontrada" acao={<Link to=".." relative="path" className="fnl-btn fnl-btn--secundario">Voltar para Participantes</Link>}>
        Ela pode ter sido apagada.
      </EstadoVazio>
    );
  }
  const editar = podeEditarPessoas(perfil, grupo);
  const contatos = podeVerContatos(perfil);
  const historico = ficha.historico;
  const resumo = resumoCaminhada(historico);
  const iniciais = ficha.nome.split(' ').filter(Boolean).map((p) => p[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('').toUpperCase();
  const papel = papelNoAno(historico, grupo, ano);
  // A Acolhida lê as observações só de quem participa ou serve no grupo neste ano.
  const observacoes = podeVerObservacoes(perfil, grupo) && (contatos || !!papel);
  const nomePapel = papel && (papel.tipo === 'turma' && papel.descricao === 'Participante' ? NOME_PARTICIPANTE[grupo].um : papel.descricao);
  // Parte do grupo no ano (hoje, só a Crisma tem): saída da turma, salinha, célula, presença e sacramentos.
  const doGrupo = !!(ficha.turma || ficha.casa || ficha.salinha || ficha.celula || ficha.presenca);
  const saida = ficha.turma?.situacao === 'saiu' ? `${ficha.turma.intercambio ? 'Saiu para intercâmbio' : 'Saiu da turma'}${ficha.turma.data ? ` em ${formatarData(ficha.turma.data)}` : ''}` : null;
  const telefone = contatos ? ficha.telefone : null;
  const nResp = ficha.responsaveis.length;

  const apagar = async () => {
    await dados.apagarPessoa(ficha.id);
    await atualizarEstado();
    navegar('..', { relative: 'path', state: { apagada: { id: ficha.id, nome: ficha.nome } } });
  };

  return (
    <div className="tela">
      {voltar
        ? <Link to={voltar.para} className="voltar"><Icone nome="voltar" />{voltar.rotulo}</Link>
        : <Link to=".." relative="path" className="voltar"><Icone nome="voltar" />Participantes</Link>}

      <section className="fnl-ficha ficha-topo" style={{ ['--grupo' as string]: `var(--grupo-${grupo})` }}>
        <FotoDrive key={ficha.fotoDriveId} driveId={ficha.fotoDriveId} ajuste={ficha.fotoAjuste} className="ficha-foto" reserva={<div className="fnl-ficha__inicial" aria-hidden="true">{iniciais}</div>} />
        <div className="fnl-ficha__corpo">
          <h1 className="fnl-ficha__nome">{ficha.nome}</h1>
          <p className="ficha-topo__idade">
            {[ficha.apelido && `“${ficha.apelido}”`, ficha.idade != null && formatarIdade(ficha.idade)].filter(Boolean).join(' · ') || ' '}
          </p>
          <div className="fnl-ficha__etiquetas">
            {nomePapel && <EtiquetaGrupo grupo={grupo}>{nomeDoGrupo(grupo)} {ano} · {nomePapel}</EtiquetaGrupo>}
          </div>
        </div>
        {(telefone || editar) && (
          <div className="ficha-topo__acoes">
            {telefone && telefone.length === 11 && <a href={linkWhatsapp(telefone)} target="_blank" rel="noreferrer" className="fnl-btn fnl-btn--secundario">WhatsApp</a>}
            {telefone && <a href={`tel:${telefone}`} className="fnl-btn fnl-btn--secundario">Ligar</a>}
            {editar && ficha.fotoDriveId && <Botao variante="secundario" onClick={() => setAjustando(true)}>Ajustar foto</Botao>}
            {editar && <Link to="editar" className="fnl-btn fnl-btn--secundario"><Icone nome="editar" />Editar ficha</Link>}
          </div>
        )}
      </section>
      {ajustando && ficha.fotoDriveId && <AjustarFoto pessoa={{ ...ficha, fotoDriveId: ficha.fotoDriveId }} aoFechar={() => setAjustando(false)} />}

      <div className="ficha-colunas">
        <section className="cartao ficha-caminhada" aria-labelledby="titulo-caminhada">
          <h2 id="titulo-caminhada" className="titulo-3">Caminhada no Fanuel <span className="ficha-caminhada__desde">(a partir de {HISTORICO_DESDE})</span></h2>
          {historico.length === 0 ? (
            <p className="apoio">Ainda não há nada registrado. Turma, equipe e retiros aparecem aqui conforme forem registrados.</p>
          ) : (
            <>
              <div className="ficha-caminhada__resumo">
                <Numero valor={resumo.anos} um="ano no Fanuel" varios="anos no Fanuel" />
                <Numero valor={resumo.retiros} um="retiro" varios="retiros" />
                <Numero valor={resumo.anosServindo} um="ano servindo" varios="anos servindo" />
              </div>
              <ol className="historico">
                {porAno(historico).map(([a, itens]) => (
                  <li key={a}>
                    <span className="historico__ano">{a}</span>
                    <ul>{itens.map((h, i) => <li key={i}><EtiquetaGrupo grupo={h.grupo}>{nomeDoGrupo(h.grupo)}</EtiquetaGrupo> {h.descricao}</li>)}</ul>
                  </li>
                ))}
              </ol>
            </>
          )}
        </section>

        <div className="ficha-secoes">
          <p className="sobretitulo">Mais informações</p>
          <Secao id="dados" titulo="Dados pessoais"
            resumo={[observacoes && ficha.observacoes && 'Tem observação', contatos ? 'Nascimento, celular, CPF' : 'Nascimento'].filter(Boolean).join(' · ')}>
            <dl className="ficha-dados">
              <Dado rotulo="Nascimento">{ficha.dataNascimento ? `${formatarData(ficha.dataNascimento)}${ficha.idade != null ? ` (${formatarIdade(ficha.idade)})` : ''}` : null}</Dado>
              {contatos && <Dado rotulo="Celular">{ficha.telefone && <Telefone t={ficha.telefone} />}</Dado>}
              {contatos && (
                <Dado rotulo="CPF">
                  {ficha.cpf && <>{verCpf ? `${ficha.cpf.slice(0, 3)}.${ficha.cpf.slice(3, 6)}.${ficha.cpf.slice(6, 9)}-${ficha.cpf.slice(9)}` : mascararCpf(ficha.cpf)}
                    <button type="button" className="fnl-ficha__mostrar" onClick={() => setVerCpf((v) => !v)}>{verCpf ? 'esconder' : 'mostrar'}</button></>}
                </Dado>
              )}
              {!doGrupo && ficha.paroquia && <Dado rotulo="Paróquia">{ficha.paroquia}</Dado>}
              {observacoes && <Dado rotulo="Observações">{ficha.observacoes}</Dado>}
            </dl>
            {!contatos && <p className="apoio">Celular, CPF, sacramentos{observacoes ? '' : ', observações'} e respostas da inscrição aparecem só para as coordenações gerais e a secretaria.</p>}
          </Secao>

          <Secao id="familia" titulo="Família"
            resumo={[nResp ? `${nResp} ${nResp === 1 ? 'responsável' : 'responsáveis'}` : 'Nenhum responsável', contatos && irmaos.pessoas.length > 0 && `${irmaos.pessoas.length} ${irmaos.pessoas.length === 1 ? 'irmão' : 'irmãos'}`].filter(Boolean).join(' · ')}>
            {ficha.responsaveis.length === 0 ? (
              <p className="apoio">{editar ? 'Nenhum responsável cadastrado. Toque em Editar ficha para incluir.' : 'Nenhum responsável cadastrado. Quem é maior de idade não precisa.'}</p>
            ) : ficha.responsaveis.map((r) => (
              <div key={r.ordem}>
                <p className="sobretitulo">Responsável {r.ordem}{r.parentesco ? ` · ${r.parentesco}` : ''}</p>
                <p className="ficha-secao__nome">{r.nome}</p>
                {contatos && r.telefone && <Telefone t={r.telefone} />}
              </div>
            ))}
            {!contatos && nResp > 0 && <p className="apoio">Os contatos aparecem só para as coordenações gerais e a secretaria.</p>}
            {contatos && irmaos.pessoas.length > 0 && (
              <div>
                <p className="sobretitulo">Irmãos</p>
                <div className="ficha-secao__links">{irmaos.pessoas.map((p) => <Link key={p.id} to={`../${p.id}`} relative="path" className="link">{p.nome}</Link>)}</div>
                <p className="apoio">{irmaos.confirmados ? 'Irmãos confirmados.' : 'Encontrados pelo app e ainda não confirmados. Para confirmar, use Repetidas e irmãos na lista de pessoas.'}</p>
              </div>
            )}
            {contatos && editar && <AdicionarIrmao pessoaId={ficha.id} nome={ficha.nome} pessoas={irmaos.todas} irmaos={irmaos.pessoas.map((p) => p.id)} />}
          </Secao>

          {doGrupo && (
            <Secao id="grupo" titulo={`${nomeDoGrupo(grupo)} ${ano}`}
              resumo={[saida, ficha.presenca && `${ficha.presenca.presentes} presenças · ${ficha.presenca.faltas} faltas`].filter(Boolean).join(' · ') || 'Salinha, célula e presença'}>
              <SaidaTurma ficha={ficha} grupo={grupo} aoMudar={atualizarEstado} />
              <dl className="ficha-dados">
                {(ficha.salinha || ficha.celula) && <Dado rotulo="Salinha">{ficha.salinha}</Dado>}
                {(ficha.salinha || ficha.celula) && <Dado rotulo="Célula">{ficha.celula}</Dado>}
                <Dado rotulo="Paróquia">{ficha.paroquia}</Dado>
              </dl>
              {ficha.presenca && (
                <div aria-label={`Presença em ${ano}`}>
                  <h3 className="ficha-secao__subtitulo">Presença nos encontros de {ano}</h3>
                  <div className="grade-numeros">
                    <CartaoNumero rotulo="Presenças" valor={String(ficha.presenca.presentes)} />
                    <CartaoNumero rotulo="Atrasos" valor={String(ficha.presenca.atrasos)} />
                    <CartaoNumero rotulo={ficha.presenca.justificadaConta ? 'Faltas (com justificadas)' : 'Faltas'} valor={String(ficha.presenca.faltas)} />
                    <CartaoNumero rotulo="Justificadas" valor={String(ficha.presenca.justificadas)} />
                  </div>
                </div>
              )}
              {contatos && (
                <div>
                  <h3 className="ficha-secao__subtitulo">Sacramentos</h3>
                  <dl className="ficha-dados">
                    <Dado rotulo="Batismo">{sacramento(ficha.batizado, ficha.batismoParoquia)}</Dado>
                    <Dado rotulo="Primeira Comunhão">{sacramento(ficha.primeiraComunhao, ficha.comunhaoParoquia)}</Dado>
                  </dl>
                </div>
              )}
            </Secao>
          )}

          {contatos && ficha.inscricoes.length > 0 && (
            <Secao id="inscricoes" titulo="Respostas das inscrições" resumo={`${ficha.inscricoes.length} ${ficha.inscricoes.length === 1 ? 'formulário respondido' : 'formulários respondidos'}`}>
              {ficha.inscricoes.map((i) => (
                <div key={i.titulo}>
                  <h3 className="ficha-secao__subtitulo">{i.titulo}</h3>
                  <dl className="ficha-dados ficha-dados--empilhado">
                    {i.respostas.map((r) => <Dado key={r.pergunta} rotulo={r.campo === 'ano_escolar' ? 'Ano escolar' : r.pergunta}>{r.resposta}</Dado>)}
                  </dl>
                </div>
              ))}
            </Secao>
          )}
        </div>
      </div>

      {editar && (
        <section className="ficha-perigo">
          <Botao variante="perigo" icone="lixeira" onClick={apagar}>Apagar ficha</Botao>
          <p className="apoio">A ficha sai das listas. Logo depois aparece a opção de desfazer.</p>
        </section>
      )}
    </div>
  );
}

const CHAVE_ABERTAS = 'fanuel.ficha.abertas';
function lerAbertas(): string[] {
  try { return JSON.parse(localStorage.getItem(CHAVE_ABERTAS) ?? '[]') as string[]; } catch { return []; }
}

/** Parte da ficha que abre e fecha com um toque. O app lembra, neste aparelho, quais ficaram abertas. */
function Secao({ id, titulo, resumo, children }: { id: string; titulo: string; resumo: string; children: ReactNode }) {
  const [aberta, setAberta] = useState(() => lerAbertas().includes(id));
  const mudar = (e: React.SyntheticEvent<HTMLDetailsElement>) => {
    const agora = e.currentTarget.open;
    setAberta(agora);
    try {
      const outras = lerAbertas().filter((x) => x !== id);
      localStorage.setItem(CHAVE_ABERTAS, JSON.stringify(agora ? [...outras, id] : outras));
    } catch { /* sem armazenamento: só não lembra */ }
  };
  return (
    <details className="cartao ficha-secao" open={aberta} onToggle={mudar}>
      <summary>
        <span className="ficha-secao__cabeca"><span className="ficha-secao__titulo">{titulo}</span><span className="apoio">{resumo}</span></span>
        <span className="ficha-secao__seta" aria-hidden="true" />
      </summary>
      <div className="ficha-secao__corpo">{children}</div>
    </details>
  );
}

function Numero({ valor, um, varios }: { valor: number; um: string; varios: string }) {
  return <div className="ficha-caminhada__numero"><strong>{valor}</strong><span>{valor === 1 ? um : varios}</span></div>;
}

/** "Sim · Paróquia X", "Não", só a paróquia, ou nada (aparece "Não informado"). */
function sacramento(recebeu: boolean | null, paroquia: string | null): string {
  return [recebeu == null ? null : recebeu ? 'Sim' : 'Não', paroquia].filter(Boolean).join(' · ');
}

function Dado({ rotulo, children }: { rotulo: string; children: ReactNode }) {
  return <><dt>{rotulo}</dt><dd>{children || <span className="ficha-dados__vazio">Não informado</span>}</dd></>;
}

function Telefone({ t }: { t: string }) {
  return (
    <span className="ficha-telefone">
      <a href={`tel:${t}`}>{formatarTelefone(t)}</a>
      {t.length === 11 && <a href={linkWhatsapp(t)} target="_blank" rel="noreferrer" className="ficha-telefone__whats">WhatsApp</a>}
    </span>
  );
}
