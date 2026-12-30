import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Aviso, Botao, EstadoVazio } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { textoDoErro } from '../../core/erros';
import { temInscricoes } from '../../core/dados/base';
import { tituloDoRetiro, type PlanilhaConectada, type ResumoImportacao, type SlugGrupo } from '../../core/dados/tipos';
import { esquecerChave, guardarChave, lerChave, prepararChave, type ChaveGoogle } from '../../core/google/chave';
import { esquecerToken, lerPlanilhaGoogle } from '../../core/google/planilhas';
import { lerLinkPlanilha } from '../../core/importacao/linkGoogle';
import type { Planilha } from '../../core/importacao/planilha';
import { plural } from '../../core/plural';
import { CabecalhoPagina } from '../../core/layout/CabecalhoPagina';
import type { EsperaConectada } from '../../core/dados/tipos-espera';
import { pessoasDaAba } from '../inscricoes/atualizarEspera';
import { PlanilhaEspera } from '../inscricoes/PlanilhaEspera';
import { MOTIVO } from './analise';
import { assinatura, mapearColunas, rotuloCampo, TEXTO_COLUNAS, type CampoFicha } from './campos';
import { ColunasPlanilha } from './ColunasPlanilha';
import { destinoInicial, destinoPronto, esperaDeRetiro, useRetiros, type Destino } from './destino';
import { EscolhaFormulario } from './EscolhaFormulario';
import { ImportacoesFeitas } from './ImportacoesFeitas';
import { CampoLinkPlanilha, CopiarEmail } from './LinkPlanilha';
import { sincronizarAgora, useEstadosSync } from './estadoSync';
import { formatarData, formatarTelefone } from './formato';
import type { Diferenca } from './comparar';
import { resolverPendentes, type Escolha, type Pendente } from './sincronizar';

const msg = (e: unknown) => textoDoErro(e, 'Não deu certo. Tente de novo.');

/** Planilhas do Google conectadas: liga a chave, conecta pelo link, atualiza e confere as dúvidas. */
export function Planilhas({ grupo }: { grupo: SlugGrupo }) {
  const { dados, versao, atualizarEstado } = useApp();
  const [esperas, setEsperas] = useState<EsperaConectada[]>([]);
  const [chave, setChave] = useState<ChaveGoogle | null | undefined>(undefined);
  const [lista, setLista] = useState<PlanilhaConectada[]>([]);
  const [conectando, setConectando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const estados = useEstadosSync();
  const [feitas, setFeitas] = useState<ResumoImportacao[]>([]);
  // O histórico tem a sua própria lista, em Trazer histórico.
  const recarregarFeitas = useCallback(() => dados.importacoes(grupo).then((f) => setFeitas(f.filter((i) => !i.tipo.startsWith('historico_')))).catch(console.error), [dados, grupo]);
  useEffect(() => { void recarregarFeitas(); }, [recarregarFeitas, versao, estados]);
  const desfazer = async (id: string) => {
    setErro(null);
    try { await dados.desfazerImportacao(id); await atualizarEstado(); } catch (e) { setErro(textoDoErro(e, 'Não consegui desfazer. Nada mudou; tente de novo.')); }
    await recarregarFeitas();
  };
  const recarregar = useCallback(() => dados.planilhasConectadas(grupo).then(setLista).catch((e: unknown) => setErro(textoDoErro(e, 'Não consegui abrir as planilhas. Recarregue a página.'))), [dados, grupo]);
  useEffect(() => { lerChave().then(setChave, () => setChave(null)); }, []);
  useEffect(() => { void recarregar(); }, [recarregar, versao, estados]);
  const recarregarEspera = useCallback(async () => {
    setEsperas(await dados.esperasConectadas(grupo));
  }, [dados, grupo]);
  useEffect(() => { recarregarEspera().catch((e: unknown) => setErro(textoDoErro(e, 'Não consegui abrir as planilhas. Recarregue a página.'))); }, [recarregarEspera, versao]);

  const atualizar = async (c: PlanilhaConectada) => { if (await sincronizarAgora(dados, c)) await atualizarEstado(); };

  const desconectar = async (c: PlanilhaConectada) => {
    setErro(null);
    try { await dados.desconectarPlanilha(c.id); } catch (e) { setErro(textoDoErro(e, 'Não consegui desconectar. Tente de novo.')); }
    await recarregar();
  };

  return (
    <div className="tela">
      <Link to={`/dados?grupo=${grupo}`} className="voltar"><Icone nome="voltar" />Dados</Link>
      <CabecalhoPagina titulo="Planilhas conectadas">
        O app lê as respostas novas ao abrir e a cada 5 minutos, enquanto estiver aberto. Ele nunca muda a planilha.
      </CabecalhoPagina>
      {erro && <div className="aviso-flutuante"><Aviso tipo="erro" titulo="Não deu certo" aoFechar={() => setErro(null)}>{erro}</Aviso></div>}
      {chave === undefined ? <p className="carregando">Carregando…</p> : chave === null ? <LigarGoogle aoLigar={setChave} /> : (
        <>
          <Chave chave={chave} aoEsquecer={() => setChave(null)} />
          {conectando
            ? <Conectar grupo={grupo} chave={chave} aoCancelar={() => setConectando(false)} aoConectar={async (c) => { setConectando(false); await recarregar(); await atualizar(c); }}
                aoConectarEspera={async () => { setConectando(false); await recarregarEspera(); await atualizarEstado(); }} />
            : <Botao icone="mais" onClick={() => setConectando(true)} className="importar__baixar">Conectar planilha</Botao>}
        </>
      )}
      {lista.length === 0 && esperas.length === 0 && chave && !conectando && <EstadoVazio icone="dados" titulo="Nenhuma planilha conectada">Conecte a planilha de respostas do formulário.</EstadoVazio>}
      {esperas.map((x) => <PlanilhaEspera key={x.retiro?.id ?? x.ano} grupo={grupo} espera={x} temChave={!!chave} aoMudar={recarregarEspera} />)}
      {lista.map((c) => {
        const e = estados[c.id];
        const r = e?.resultado;
        return (
          <section key={c.id} className="cartao">
            <div>
              <p className="sobretitulo">{c.retiro ? `${tituloDoRetiro(c.retiro.nome)} · ${c.retiro.tipo === 'servo' ? 'servos' : 'participantes'}` : c.tipo === 'servos' ? `Servos de ${c.ano}` : `Turma de ${c.ano}`}</p>
              <h2 className="titulo-3 planilha__nome">{c.nome}</h2>
              <p className="apoio" role="status">
                {e?.rodando ? 'Atualizando…' : c.sincronizadaEm ? `Atualizada em ${new Date(c.sincronizadaEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}` : 'Ainda não atualizada'}
                {!e?.rodando && r ? ` · ${r.novas} novas, ${r.atualizadas} completadas${r.esperando ? `, ${r.esperando} para conferir` : ''}` : ''}
              </p>
            </div>
            {e?.erro && <Aviso tipo="erro" titulo="Não consegui atualizar">{e.erro}</Aviso>}
            {r && r.semNome > 0 && <p className="apoio">{plural(r.semNome, 'resposta está sem nome completo e ficou', 'respostas estão sem nome completo e ficaram')} de fora.</p>}
            {r && r.avisos > 0 && <p className="apoio">{plural(r.avisos, 'resposta tinha', 'respostas tinham')} algum campo que não deu para ler (por exemplo, CPF errado).</p>}
            {r && r.repetidas.length > 0 && (
              <Aviso tipo="atencao" titulo={r.repetidas.length === 1 ? 'Uma pessoa respondeu mais de uma vez' : `${r.repetidas.length} pessoas responderam mais de uma vez`}>
                {r.repetidas.slice(0, 15).join(', ')}{r.repetidas.length > 15 ? ` e mais ${r.repetidas.length - 15}` : ''}. No app fica uma ficha só. Confira o pagamento e as vagas na planilha.
              </Aviso>
            )}
            {c.tipo === 'turma' && temInscricoes(grupo) && <Link to={`/g/${grupo}/inscricoes`} className="voltar"><Icone nome="seta" />Ver quem espera em Inscrições</Link>}
            {r && r.pendentes.length > 0 && <Conferir key={r.pendentes.map((p) => p.impressao).join()} conexao={c} pendentes={r.pendentes} aoSalvar={async () => { await atualizarEstado(); await atualizar(c); }} />}
            <div className="linha-botoes">
              <Botao variante="secundario" icone="trocar" disabled={!chave || e?.rodando} onClick={() => atualizar(c)}>Atualizar agora</Botao>
              <Botao variante="discreto" onClick={() => desconectar(c)}>Desconectar</Botao>
            </div>
            <p className="apoio">Desconectar não apaga ninguém: o app só para de acompanhar.</p>
          </section>
        );
      })}
      <ImportacoesFeitas feitas={feitas} aoDesfazer={desfazer} />
    </div>
  );
}

function LigarGoogle({ aoLigar }: { aoLigar: (c: ChaveGoogle) => void }) {
  const [erro, setErro] = useState<string | null>(null);
  const escolher = async (f: File | undefined) => {
    if (!f) return;
    setErro(null);
    try {
      const c = await prepararChave(await f.text());
      await guardarChave(c);
      aoLigar(c);
    } catch (e) { setErro(msg(e)); }
  };
  return (
    <section className="cartao">
      <h2 className="titulo-3" style={{ margin: 0 }}>Ligar o Google neste aparelho</h2>
      <p className="apoio">Escolha o arquivo da chave (.json). Quem mantém o app cria a chave e entrega nos aparelhos de confiança.</p>
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      <label className="arquivo">
        <input type="file" accept=".json,application/json" onChange={(e) => { void escolher(e.target.files?.[0]); e.target.value = ''; }} />
        <Icone nome="upload" />
        <span><strong>Escolher a chave</strong><br /><span className="apoio">Fica só neste aparelho</span></span>
      </label>
      <Aviso tipo="atencao" titulo="A chave abre todas as planilhas compartilhadas com ela">
        Use só em aparelho de confiança. Não mande por WhatsApp ou e-mail e nunca coloque no GitHub. Depois de ligar, apague o arquivo da pasta Downloads.
      </Aviso>
    </section>
  );
}

function Chave({ chave, aoEsquecer }: { chave: ChaveGoogle; aoEsquecer: () => void }) {
  const [falhou, setFalhou] = useState(false);
  const esquecer = async () => {
    try { await esquecerChave(); } catch (e) { console.error(e); setFalhou(true); return; }
    esquecerToken();
    aoEsquecer();
  };
  return (
    <section className="cartao">
      <p className="apoio">Compartilhe cada planilha com este e-mail, como <strong>Leitor</strong>:</p>
      <p className="planilha__email">{chave.email}</p>
      {falhou && <Aviso tipo="erro" titulo="Não consegui tirar a chave">Ela continua neste aparelho. Tente de novo.</Aviso>}
      <div className="linha-botoes">
        <CopiarEmail email={chave.email} />
        <Botao variante="discreto" onClick={esquecer}>Tirar a chave deste aparelho</Botao>
      </div>
    </section>
  );
}

function Conectar({ grupo, chave, aoConectar, aoConectarEspera, aoCancelar }: {
  grupo: SlugGrupo; chave: ChaveGoogle; aoConectar: (c: PlanilhaConectada) => void; aoConectarEspera: () => void; aoCancelar: () => void;
}) {
  const { dados, ano, estado } = useApp();
  const [destino, setDestino] = useState(() => destinoInicial(ano));
  const retiros = useRetiros(grupo, destino.ano);
  const [link, setLink] = useState('');
  const [lida, setLida] = useState<{ nome: string; planilha: Planilha } | null>(null);
  const [mapa, setMapa] = useState<Record<string, CampoFicha>>({});
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);
  const l = link.trim() ? lerLinkPlanilha(link) : null;
  // A lista de espera não vira ficha nem entra na turma: não há colunas para conferir.
  const daEspera = destino.tipo === 'espera';
  const noRetiroDaEspera = esperaDeRetiro(grupo, destino) ? destino.retiroId : undefined;
  const [naEspera, setNaEspera] = useState<number | null>(null);
  // Outro formulário ou outro ano: a planilha é lida de novo, porque as colunas mudam de sentido.
  const escolher = (d: Destino) => {
    if (d.tipo !== destino.tipo || d.ano !== destino.ano) { setLida(null); setErro(null); }
    setDestino(d);
  };

  const ler = async () => {
    if (!l?.ok) return;
    setOcupado(true); setErro(null);
    try {
      const p = await lerPlanilhaGoogle(chave, l.googleId, l.gid);
      if (destino.tipo === 'espera') setNaEspera(pessoasDaAba(p.planilha, esperaDeRetiro(grupo, destino)).length);
      else setMapa(mapearColunas(p.planilha.cabecalhos, await dados.mapeamentoLembrado(assinatura(p.planilha.cabecalhos)), destino.tipo));
      setLida(p);
    } catch (e) { setErro(msg(e)); } finally { setOcupado(false); }
  };
  const conectar = async () => {
    if (!l?.ok || !lida) return;
    setOcupado(true);
    try {
      if (destino.tipo === 'espera') {
        const pessoas = pessoasDaAba(lida.planilha, !!noRetiroDaEspera);
        await dados.salvarEspera(grupo, destino.ano, { googleId: l.googleId, gid: l.gid }, noRetiroDaEspera);
        await dados.guardarEspera(grupo, destino.ano, pessoas, lida.nome, noRetiroDaEspera);
        aoConectarEspera();
        return;
      }
      const noRetiro = destino.tipo === 'retiro';
      const novo = noRetiro && destino.retiroId === 'novo';
      const id = await dados.conectarPlanilha({
        grupo, ano: destino.ano, nome: lida.nome, googleId: l.googleId, gid: l.gid,
        mapeamento: Object.fromEntries(Object.entries(mapa).filter(([, c]) => c !== 'ignorar')),
        tipo: destino.tipo,
        retiro: noRetiro && !novo ? { eventoId: destino.retiroId, tipo: destino.como } : null,
        retiroNovo: novo ? { nome: destino.retiroNome.trim(), data: destino.retiroData, tipo: destino.como } : null,
      });
      aoConectar((await dados.planilhasConectadas(grupo)).find((c) => c.id === id)!);
    } catch (e) { setErro(msg(e)); setOcupado(false); }
  };

  return (
    <>
      {estado && !estado.vazio && (
        <Aviso tipo="atencao" titulo="Confira se este aparelho tem dados fictícios">
          Se tiver, apague antes em <Link to="/dados">Dados</Link>, para pessoas de verdade não se misturarem com as inventadas.
        </Aviso>
      )}
      <EscolhaFormulario grupo={grupo} destino={destino} aoMudar={escolher} retiros={retiros} />
      <section className="cartao">
        <h2 className="titulo-3" style={{ margin: 0 }}>Conectar planilha</h2>
        {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
        <CampoLinkPlanilha valor={link} aoMudar={setLink} desabilitado={!!lida} ajuda="Abra a aba com as respostas e copie o endereço lá do alto." />
        {lida && destino.tipo === 'espera' && <p className="apoio"><strong>{lida.nome}</strong> · {plural(naEspera ?? 0, 'pessoa', 'pessoas')} na lista de espera. Ninguém entra {esperaDeRetiro(grupo, destino) ? 'no retiro' : 'na turma'}.</p>}
        {lida && destino.tipo !== 'espera' && (
          <>
            <p className="apoio"><strong>{lida.nome}</strong> · {lida.planilha.linhas.length} respostas. Confira para onde vai cada coluna. {TEXTO_COLUNAS}</p>
            <ColunasPlanilha planilha={lida.planilha} mapa={mapa} aoMudar={setMapa} tipo={destino.tipo} />
          </>
        )}
        <div className="formulario__acoes">
          {lida ? <Botao disabled={ocupado || !destinoPronto(grupo, destino) || (!daEspera && !Object.values(mapa).includes('nome'))} onClick={conectar}>{ocupado ? 'Conectando…' : 'Conectar e trazer as respostas'}</Botao>
            : <Botao disabled={ocupado || !l?.ok} onClick={ler}>{ocupado ? 'Lendo…' : 'Ler planilha'}</Botao>}
          <Botao variante="discreto" onClick={aoCancelar}>Cancelar</Botao>
        </div>
      </section>
    </>
  );
}

const valorLegivel = (d: Diferenca, v: string) => (d.campo === 'dataNascimento' ? formatarData(v) : d.campo === 'telefone' ? formatarTelefone(v) : v === 'true' ? 'Sim' : v === 'false' ? 'Não' : v);

function Conferir({ conexao, pendentes, aoSalvar }: { conexao: PlanilhaConectada; pendentes: Pendente[]; aoSalvar: () => void }) {
  const { dados } = useApp();
  const [escolhas, setEscolhas] = useState<Record<string, Escolha>>({});
  const [salvando, setSalvando] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const prontas = pendentes.filter((p) => escolhas[p.impressao]);
  const salvar = async () => {
    setSalvando(true); setErro(null);
    try {
      await resolverPendentes(dados, conexao, prontas.map((p) => ({ pendente: p, escolha: escolhas[p.impressao] })));
      aoSalvar();
    } catch (e) { setErro(msg(e)); setSalvando(false); }
  };
  return (
    <>
      <Aviso tipo="atencao" titulo={`${plural(pendentes.length, 'resposta espera', 'respostas esperam')} você conferir`}>Elas ainda não entraram no app.</Aviso>
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
      <ul className="repetidas">
        {pendentes.slice(0, 30).map((p) => {
          const pessoa = p.parecidas[0];
          const opcoes: [string, Escolha][] = p.diferencas.length
            ? [['Vale a planilha', { tipo: 'planilha', pessoaId: pessoa.pessoaId }], ['Vale o que está no app', { tipo: 'app', pessoaId: pessoa.pessoaId }], ['É outra pessoa: criar ficha nova', { tipo: 'nova' }]]
            : [...p.parecidas.map((x): [string, Escolha] => [`É ${x.nome}${x.dataNascimento ? `, ${formatarData(x.dataNascimento)}` : ''} (${MOTIVO[x.motivo]}): completar a ficha`, { tipo: 'app', pessoaId: x.pessoaId }]), ['É outra pessoa: criar ficha nova', { tipo: 'nova' }]];
          opcoes.push(['Não importar esta resposta', { tipo: 'ignorar' }]);
          return (
            <li key={p.impressao} className="repetida">
              <p className="sobretitulo">Linha {p.linha} da planilha</p>
              <p className="repetida__nome">{p.dados.nome}{p.dados.dataNascimento ? ` · ${formatarData(p.dados.dataNascimento)}` : ''}</p>
              {p.diferencas.map((d) => (
                <p key={d.campo} className="apoio">{rotuloCampo(d.campo as CampoFicha)}: no app <strong>{valorLegivel(d, d.noApp)}</strong>, na planilha <strong>{valorLegivel(d, d.naPlanilha)}</strong></p>
              ))}
              <fieldset className="repetida__opcoes">
                <legend className="sr-only">O que fazer com {p.dados.nome}</legend>
                {opcoes.map(([t, e]) => {
                  const marcada = JSON.stringify(escolhas[p.impressao]) === JSON.stringify(e);
                  return (
                    <label key={t} className={`opcoes__item${marcada ? ' opcoes__item--marcado' : ''}`}>
                      <input type="radio" name={p.impressao} checked={marcada} onChange={() => setEscolhas({ ...escolhas, [p.impressao]: e })} />{t}
                    </label>
                  );
                })}
              </fieldset>
            </li>
          );
        })}
      </ul>
      {pendentes.length > 30 && <p className="apoio">Mostrando as 30 primeiras. As outras aparecem depois de salvar.</p>}
      <Botao disabled={!prontas.length || salvando} onClick={salvar} className="importar__baixar">{salvando ? 'Salvando…' : `Salvar ${plural(prontas.length, 'resposta conferida', 'respostas conferidas')}`}</Botao>
    </>
  );
}
