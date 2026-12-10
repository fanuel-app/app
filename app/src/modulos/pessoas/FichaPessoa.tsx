import { useEffect, useState, type ReactNode } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Botao, CartaoNumero, EstadoVazio, EtiquetaGrupo } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { NOME_PARTICIPANTE, nomeDoGrupo, type Ficha, type PessoaComparavel, type SlugGrupo } from '../../core/dados/tipos';
import { podeEditarPessoas, podeVerContatos } from '../../core/permissoes/perfis';
import { formatarData, formatarIdade, formatarTelefone, linkWhatsapp, mascararCpf } from './formato';
import { SaidaTurma } from './SaidaTurma';
import { semelhantes } from './semelhantes';
import { EtiquetaCasa } from './EtiquetaCasa';
import { AdicionarIrmao } from './AdicionarIrmao';
import { FotoDrive } from '../carometro/FotoDrive';

type Aba = 'dados' | 'familia' | 'historico';

/** Ficha da pessoa: dados, família (responsáveis) e o histórico em todos os grupos. */
export function FichaPessoa({ grupo, pessoaId }: { grupo: SlugGrupo; pessoaId: string }) {
  const { dados, versao, ano, perfil, atualizarEstado } = useApp();
  const navegar = useNavigate();
  // Quem abriu a ficha de fora de Pessoas (ex.: Servos do Núcleo) diz para onde o "voltar" leva.
  const voltar = (useLocation().state as { voltar?: { para: string; rotulo: string } } | null)?.voltar;
  const [ficha, setFicha] = useState<Ficha | null | undefined>(undefined);
  const [aba, setAba] = useState<Aba>('dados');
  const [verCpf, setVerCpf] = useState(false);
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
  useEffect(() => { let vivo = true; dados.ficha(pessoaId, ano, grupo).then((f) => { if (vivo) setFicha(f); }); return () => { vivo = false; }; }, [dados, versao, pessoaId, ano, grupo]);

  if (!perfil) return null;
  if (ficha === undefined) return <p className="carregando">Carregando…</p>;
  if (ficha === null) {
    return (
      <EstadoVazio icone="pessoas" titulo="Ficha não encontrada" acao={<Link to=".." relative="path" className="fnl-btn fnl-btn--secundario">Voltar para Pessoas</Link>}>
        Ela pode ter sido apagada.
      </EstadoVazio>
    );
  }
  const editar = podeEditarPessoas(perfil, grupo);
  const contatos = podeVerContatos(perfil);
  const historico = ficha.historico;
  const iniciais = ficha.nome.split(' ').filter(Boolean).map((p) => p[0]).filter((_, i, a) => i === 0 || i === a.length - 1).join('').toUpperCase();
  const situacaoNoGrupo = ficha.historico.find((h) => h.ano === ano && h.grupo === grupo && h.tipo === 'turma')?.descricao;
  const consentimento = (t: 'dados' | 'imagem') => {
    const c = [...ficha.consentimentos].reverse().find((x) => x.tipo === t);
    return c ? (c.concedido ? `Sim${c.data ? ` (${formatarData(c.data)})` : ''}` : 'Não') : 'Não informado';
  };

  const apagar = async () => {
    await dados.apagarPessoa(ficha.id);
    await atualizarEstado();
    navegar('..', { relative: 'path', state: { apagada: { id: ficha.id, nome: ficha.nome } } });
  };

  return (
    <div className="tela">
      {voltar
        ? <Link to={voltar.para} className="voltar"><Icone nome="voltar" />{voltar.rotulo}</Link>
        : <Link to=".." relative="path" className="voltar"><Icone nome="voltar" />Pessoas</Link>}

      <section className="fnl-ficha ficha-topo" style={{ ['--grupo' as string]: `var(--grupo-${grupo})` }}>
        <FotoDrive key={ficha.fotoDriveId} driveId={ficha.fotoDriveId} className="ficha-foto" reserva={<div className="fnl-ficha__inicial" aria-hidden="true">{iniciais}</div>} />
        <div className="fnl-ficha__corpo">
          <h1 className="fnl-ficha__nome">{ficha.nome}</h1>
          <p className="apoio">
            {[ficha.apelido && `“${ficha.apelido}”`, ficha.idade != null && formatarIdade(ficha.idade)].filter(Boolean).join(' · ') || ' '}
          </p>
          <div className="fnl-ficha__etiquetas">
            {situacaoNoGrupo && <EtiquetaGrupo grupo={grupo}>{nomeDoGrupo(grupo)} {ano} · {situacaoNoGrupo === 'Participante' ? NOME_PARTICIPANTE[grupo].um : situacaoNoGrupo}</EtiquetaGrupo>}
            {ficha.casa && <EtiquetaCasa casa={ficha.casa} />}
          </div>
        </div>
      </section>

      {editar && (
        <div className="linha-botoes">
          <Link to="editar" className="fnl-btn fnl-btn--secundario"><Icone nome="editar" />Editar ficha</Link>
        </div>
      )}
      {editar && <SaidaTurma ficha={ficha} grupo={grupo} aoMudar={atualizarEstado} />}

      <div className="abas" role="tablist" aria-label="Partes da ficha">
        {([['dados', 'Dados'], ['familia', 'Família'], ['historico', 'Histórico']] as [Aba, string][]).map(([k, t]) => (
          <button key={k} type="button" role="tab" id={`aba-${k}`} aria-selected={aba === k} aria-controls={`painel-${k}`} className="abas__aba" onClick={() => setAba(k)}>{t}</button>
        ))}
      </div>

      {aba === 'dados' && (
        <div role="tabpanel" id="painel-dados" aria-labelledby="aba-dados" className="tela">
          <section className="cartao">
            <dl className="ficha-dados">
              <Dado rotulo="Nascimento">{ficha.dataNascimento ? `${formatarData(ficha.dataNascimento)}${ficha.idade != null ? ` (${formatarIdade(ficha.idade)})` : ''}` : null}</Dado>
              {contatos && (
                <Dado rotulo="Celular">{ficha.telefone && <Telefone t={ficha.telefone} />}</Dado>
              )}
              {contatos && (
                <Dado rotulo="CPF">
                  {ficha.cpf && <>{verCpf ? `${ficha.cpf.slice(0, 3)}.${ficha.cpf.slice(3, 6)}.${ficha.cpf.slice(6, 9)}-${ficha.cpf.slice(9)}` : mascararCpf(ficha.cpf)}
                    <button type="button" className="fnl-ficha__mostrar" onClick={() => setVerCpf((v) => !v)}>{verCpf ? 'esconder' : 'mostrar'}</button></>}
                </Dado>
              )}
              <Dado rotulo="Gênero">{ficha.genero === 'feminino' ? 'Feminino' : ficha.genero === 'masculino' ? 'Masculino' : null}</Dado>
              <Dado rotulo="Escola">{ficha.escola}</Dado>
              <Dado rotulo="Bairro">{ficha.bairro}</Dado>
              {contatos && <Dado rotulo="Rua e número">{ficha.rua}</Dado>}
              <Dado rotulo="Paróquia">{ficha.paroquia}</Dado>
              {(ficha.salinha || ficha.celula) && <Dado rotulo="Salinha">{ficha.salinha}</Dado>}
              {(ficha.salinha || ficha.celula) && <Dado rotulo="Célula">{ficha.celula}</Dado>}
              {contatos && <Dado rotulo="Observações">{ficha.observacoes}</Dado>}
              <Dado rotulo="Foto">{ficha.fotoDriveId ? 'Tem (no Drive)' : 'Não tem'}</Dado>
            </dl>
            {!contatos && <p className="apoio">Celular, endereço, CPF, sacramentos, observações e respostas da inscrição aparecem só para a coordenação e a secretaria.</p>}
          </section>

          {contatos && (
            <section className="cartao">
              <h2 className="titulo-3" style={{ margin: 0 }}>Sacramentos</h2>
              <dl className="ficha-dados">
                <Dado rotulo="Batismo">{sacramento(ficha.batizado, ficha.batismoParoquia)}</Dado>
                <Dado rotulo="Primeira Comunhão">{sacramento(ficha.primeiraComunhao, ficha.comunhaoParoquia)}</Dado>
              </dl>
            </section>
          )}

          {contatos && ficha.inscricoes.map((i) => (
            <section key={i.titulo} className="cartao">
              <h2 className="titulo-3" style={{ margin: 0 }}>{i.titulo}</h2>
              <dl className="ficha-dados ficha-dados--empilhado">
                {i.respostas.map((r) => <Dado key={r.pergunta} rotulo={r.campo === 'ano_escolar' ? 'Ano escolar' : r.pergunta}>{r.resposta}</Dado>)}
              </dl>
            </section>
          ))}

          {ficha.presenca && (
            <section aria-label={`Presença em ${ano}`}>
              <h2 className="titulo-3">Presença nos encontros de {ano}</h2>
              <div className="grade-numeros">
                <CartaoNumero rotulo="Presenças" valor={String(ficha.presenca.presentes)} />
                <CartaoNumero rotulo="Atrasos" valor={String(ficha.presenca.atrasos)} />
                <CartaoNumero rotulo={ficha.presenca.justificadaConta ? 'Faltas (com justificadas)' : 'Faltas'} valor={String(ficha.presenca.faltas)} />
                <CartaoNumero rotulo="Justificadas" valor={String(ficha.presenca.justificadas)} />
              </div>
            </section>
          )}

          <section className="cartao">
            <h2 className="titulo-3" style={{ margin: 0 }}>Autorizações</h2>
            <dl className="ficha-dados">
              <Dado rotulo="Uso dos dados">{consentimento('dados')}</Dado>
              <Dado rotulo="Uso de imagem">{consentimento('imagem')}</Dado>
            </dl>
          </section>

          {editar && (
            <section className="ficha-perigo">
              <Botao variante="perigo" icone="lixeira" onClick={apagar}>Apagar ficha</Botao>
              <p className="apoio">A ficha sai das listas. Logo depois aparece a opção de desfazer.</p>
            </section>
          )}
        </div>
      )}

      {aba === 'familia' && (
        <div role="tabpanel" id="painel-familia" aria-labelledby="aba-familia" className="tela">
          {contatos && irmaos.pessoas.length > 0 && (
            <section className="cartao">
              <h2 className="titulo-3" style={{ margin: 0 }}>Irmãos</h2>
              {irmaos.pessoas.map((p) => <Link key={p.id} to={`../${p.id}`} relative="path" className="link">{p.nome}</Link>)}
              <p className="apoio">{irmaos.confirmados ? 'Irmãos confirmados.' : 'Encontrados pelo app e ainda não confirmados. Para confirmar, use Repetidas e irmãos na lista de pessoas.'}</p>
            </section>
          )}
          {contatos && editar && <AdicionarIrmao pessoaId={ficha.id} nome={ficha.nome} pessoas={irmaos.todas} irmaos={irmaos.pessoas.map((p) => p.id)} />}
          {ficha.responsaveis.length === 0 ? (
            <EstadoVazio icone="pessoas" titulo="Nenhum responsável cadastrado">
              {editar ? 'Toque em Editar ficha para incluir.' : 'Quem é maior de idade não precisa de responsável.'}
            </EstadoVazio>
          ) : ficha.responsaveis.map((r) => (
            <section key={r.ordem} className="cartao">
              <p className="sobretitulo">Responsável {r.ordem}{r.parentesco ? ` · ${r.parentesco}` : ''}</p>
              <p className="titulo-3" style={{ margin: 0 }}>{r.nome}</p>
              {contatos ? (
                <dl className="ficha-dados">
                  <Dado rotulo="Celular">{r.telefone && <Telefone t={r.telefone} />}</Dado>
                </dl>
              ) : <p className="apoio">Os contatos aparecem só para a coordenação e a secretaria.</p>}
            </section>
          ))}
        </div>
      )}

      {aba === 'historico' && (
        <div role="tabpanel" id="painel-historico" aria-labelledby="aba-historico" className="tela">
          {historico.length === 0 ? (
            <EstadoVazio icone="calendario" titulo="Sem histórico ainda">Turma, equipe e retiros aparecem aqui conforme forem registrados.</EstadoVazio>
          ) : (
            <ol className="historico">
              {[...new Set(historico.map((h) => h.ano))].map((a) => (
                <li key={a}>
                  <span className="historico__ano">{a}</span>
                  <ul>
                    {historico.filter((h) => h.ano === a).map((h, i) => (
                      <li key={i}><EtiquetaGrupo grupo={h.grupo}>{nomeDoGrupo(h.grupo)}</EtiquetaGrupo> {h.descricao}</li>
                    ))}
                  </ul>
                </li>
              ))}
            </ol>
          )}
        </div>
      )}
    </div>
  );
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
