import { useEffect, useState } from 'react';
import type { Feito } from '../../design-system/avisoTemporario';
import { Aviso, AvisoDesfazer, Botao, CampoBusca, Carregando, ChaveVista, EstadoVazio, MaisOpcoes, Seletor } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import type { EscalasDoRetiro, RetiroComInscritos, ServoNoRetiro } from '../../core/dados/tipos';
import { textoDoErro } from '../../core/erros';
import { buscaCombina } from '../../core/importacao/texto';
import { plural } from '../../core/plural';
import { useBusca } from '../../core/useBusca';
import { candidatos, diaDoTurno, faltam, montarEscalas, problemas, problemasDaPessoa, quando, sobram, somaDePontos, tarefa, turnosLigados, turnosPorPessoa, type Candidato, type TurnoCompleto } from './escalas';
import '../equipe/equipe.css';

/** O que mudou nas escalas, para o aviso com "Desfazer". */
export interface MudancaNasEscalas { texto: string; desfazer: () => Promise<unknown> }
type Ordem = 'nome' | 'mais' | 'menos';
/** Quantas pessoas aparecem primeiro na hora de trocar. */
const SUGESTOES = 8;

/** As escalas do retiro, por escala ou por pessoa. Quem monta troca as pessoas aqui mesmo. */
export function EscalasRetiro({ retiro, editar, feito, setFeito, aoConfigurar }: {
  retiro: RetiroComInscritos; editar: boolean; feito: Feito<MudancaNasEscalas> | null; setFeito: (f: Feito<MudancaNasEscalas> | null) => void; aoConfigurar: () => void;
}) {
  const { dados, versao, atualizarEstado } = useApp();
  const [e, setE] = useState<EscalasDoRetiro | null | undefined>();
  const [vista, setVista] = useState<'escala' | 'pessoa'>('escala');
  const [aberta, setAberta] = useState<string | null>(null);
  const [turno, setTurno] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [ordem, setOrdem] = useState<Ordem>('nome');
  const [soConferir, setSoConferir] = useState(false);
  const [erro, setErro] = useState<string | null>(null);
  const { falhou, buscar } = useBusca();
  useEffect(() => buscar(dados.escalasDoRetiro(retiro.id), setE), [buscar, dados, versao, retiro.id]);
  if (falhou || e === undefined) return <Carregando falhou={falhou} oQue="as escalas" />;

  const { equipe } = retiro;
  const fazer = async (acao: () => Promise<MudancaNasEscalas | null>) => {
    setErro(null);
    try { const f = await acao(); await atualizarEstado(); if (f) setFeito(f); } catch (x) { setErro(textoDoErro(x)); }
  };
  const aviso = (
    <>
      {feito && <AvisoDesfazer feito={feito} mudar={setFeito} titulo={feito.texto} desfazer={async () => { await feito.desfazer(); await atualizarEstado(); }} />}
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
    </>
  );
  if (!e?.montada) {
    return <>{aviso}{equipe.length === 0
      ? <EstadoVazio icone="prancheta" titulo="Ainda não há ninguém na equipe">As escalas são montadas com quem está na Equipe do retiro.</EstadoVazio>
      : <EstadoVazio icone="prancheta" titulo="As escalas ainda não foram montadas" acao={editar ? <Botao onClick={aoConfigurar}>Montar escalas</Botao> : undefined} />}</>;
  }

  const nomes = new Map(equipe.map((p) => [p.id, p.nome]));
  const turnos = turnosLigados(e);
  const porPessoa = turnosPorPessoa(turnos);
  const p = problemas(e, equipe);
  const aConferir = p.foraDaRegra + p.repetem > 0;
  const trocar = (t: TurnoCompleto, sai: string | null, entra: string | null) => fazer(async () => {
    if (sai === entra) return null;
    await dados.trocarNaEscala(t.turno.id, sai, entra);
    const texto = !entra ? `${nomes.get(sai!)} saiu` : sai ? `${nomes.get(entra)} entrou no lugar de ${nomes.get(sai)}` : `${nomes.get(entra)} entrou`;
    return { texto, desfazer: () => dados.trocarNaEscala(t.turno.id, entra, sai) };
  });
  const preencher = () => fazer(async () => {
    const novas = montarEscalas(e, equipe, { soVazios: true });
    const entraram = p.vazios - problemas(novas, equipe).vazios;
    if (!entraram) { setErro('Ninguém da equipe pode ficar nesses lugares: todos estão em outra escala no mesmo momento, ou uma regra não deixa.'); return null; }
    const antes = await dados.guardarEscalas(retiro.id, novas);
    return { texto: plural(entraram, 'lugar preenchido', 'lugares preenchidos'), desfazer: () => dados.guardarEscalas(retiro.id, antes) };
  });
  const baixar = async (oQue: 'tudo' | 'pessoas' | string) => {
    setErro(null);
    try { const { baixarPdf } = await import('./pdfEscalas'); await baixarPdf(retiro, e, oQue); } catch (x) { console.error(x); setErro('Não consegui fazer o PDF. Confira a internet e tente de novo.'); }
  };
  const seletor = (t: TurnoCompleto, sai: string | null, rotulo: string) => <TrocarPessoa t={t} e={e} equipe={equipe} sai={sai} rotulo={rotulo} aoEscolher={(entra) => void trocar(t, sai, entra)} />;

  const linhaDoTurno = (t: TurnoCompleto) => {
    const vazios = faltam(t.turno);
    const mais = sobram(t.turno);
    const texto = (
      <span className="equipe__pessoa">
        <span className="fnl-chamada__nome">{[quando(t.turno), t.turno.lugar].filter(Boolean).join(' · ')}</span>
        <span className="fnl-chamada__apoio">{t.turno.quem.map((id) => nomes.get(id)).join(', ')}{vazios > 0 && <strong className="escalas__falta">{t.turno.quem.length ? ' · ' : ''}{vazios === 1 ? 'falta 1 pessoa' : `faltam ${vazios} pessoas`}</strong>}{mais > 0 && <strong className="escalas__falta"> · {plural(mais, 'pessoa a mais', 'pessoas a mais')}</strong>}</span>
      </span>
    );
    if (!editar) return <li key={t.turno.id} className="equipe__linha">{texto}</li>;
    const aqui = turno === t.turno.id;
    return (
      <li key={t.turno.id} className="equipe__linha retiros__servo">
        <button type="button" className="retiros__abrir" aria-expanded={aqui} onClick={() => setTurno(aqui ? null : t.turno.id)}>{texto}<Icone nome="seta" className={`lista-servos__seta${aqui ? ' lista-servos__seta--aberta' : ''}`} /></button>
        {aqui && (
          <div className="retiros__detalhe escalas__trocas">
            {t.turno.quem.map((id, i) => <div key={id}>{seletor(t, id, `Pessoa ${i + 1}`)}</div>)}
            {vazios > 0 && <div key="vazio">{seletor(t, null, 'Lugar vazio')}</div>}
          </div>
        )}
      </li>
    );
  };
  const secao = (id: string, nome: React.ReactNode, apoio: React.ReactNode, lado: string, conteudo: () => React.ReactNode) => {
    const estaAberta = aberta === id;
    return (
      <li key={id}>
        <button type="button" className="lista-servos__linha" aria-expanded={estaAberta} onClick={() => { setAberta(estaAberta ? null : id); setTurno(null); }}>
          <span className="lista-servos__pessoa"><span className="fnl-chamada__nome">{nome}</span>{apoio && <span className="fnl-chamada__apoio">{apoio}</span>}</span>
          <span className="apoio">{lado}</span>
          <Icone nome="seta" className={`lista-servos__seta${estaAberta ? ' lista-servos__seta--aberta' : ''}`} />
        </button>
        {estaAberta && <div className="lista-servos__detalhe">{conteudo()}</div>}
      </li>
    );
  };
  const escalas = e.escalas.filter((x) => x.ligada);
  const pessoas = equipe.map((pessoa) => ({ pessoa, dela: porPessoa.get(pessoa.id) ?? [] })).map((x) => ({ ...x, problema: problemasDaPessoa(x.pessoa, x.dela, e) }))
    .filter((x) => buscaCombina(busca, x.pessoa.nome) && (!soConferir || x.problema.foraDaRegra || x.problema.repete.length))
    // A equipe já vem em ordem alfabética, que desempata os pontos.
    .sort((a, b) => (ordem === 'nome' ? 0 : (somaDePontos(b.dela) - somaDePontos(a.dela)) * (ordem === 'mais' ? 1 : -1)));
  const pontos = [...porPessoa.values()].map(somaDePontos);

  return (
    <>
      {aviso}
      {(p.vazios + p.sobram > 0 || aConferir) && (
        <Aviso tipo="atencao" titulo={[
          p.vazios > 0 && plural(p.vazios, 'lugar vazio', 'lugares vazios'), p.sobram > 0 && plural(p.sobram, 'pessoa a mais', 'pessoas a mais'), p.foraDaRegra > 0 && plural(p.foraDaRegra, 'pessoa fora da regra', 'pessoas fora da regra'),
          p.repetem > 0 && plural(p.repetem, 'pessoa repete a mesma escala', 'pessoas repetem a mesma escala'),
        ].filter(Boolean).join(' · ')}>
          <span className="escalas__acoes">
            {editar && p.vazios > 0 && <button type="button" className="fnl-btn fnl-btn--discreto" onClick={preencher}>Preencher vazios</button>}
            {aConferir && <button type="button" className="fnl-btn fnl-btn--discreto" onClick={() => { setVista('pessoa'); setSoConferir(true); setBusca(''); }}>Ver quem</button>}
          </span>
        </Aviso>
      )}
      <div className="pessoas-contagem">
        <ChaveVista rotulo="Como ver" valor={vista} aoMudar={(v) => { setVista(v); setSoConferir(false); }} opcoes={[['escala', 'Por escala'], ['pessoa', 'Por pessoa']]} />
        <div className="escalas__acoes">
          <MaisOpcoes rotulo="Baixar PDF">
            <button type="button" onClick={() => baixar('tudo')}>Tudo junto</button>
            <button type="button" onClick={() => baixar('pessoas')}>Só por pessoa</button>
            {escalas.map((x) => <button key={x.id} type="button" onClick={() => baixar(x.id)}>{x.nome}</button>)}
          </MaisOpcoes>
          {editar && <button type="button" className="equipe__mais" aria-label="Mudar momentos, pontos e regras" title="Mudar momentos, pontos e regras" onClick={aoConfigurar}><Icone nome="editar" /></button>}
        </div>
      </div>
      {vista === 'escala' ? (
        <ul className="lista-servos">
          {escalas.map((x) => {
            const dela = x.turnos.map((t) => ({ escala: x, turno: t }));
            const vazios = x.turnos.reduce((s, t) => s + faltam(t), 0);
            const dias = [...new Set(dela.map((t) => diaDoTurno(retiro.data, t.turno)))];
            return secao(x.id, x.nome, vazios > 0 && <strong className="escalas__falta">{plural(vazios, 'lugar vazio', 'lugares vazios')}</strong>, plural(new Set(x.turnos.flatMap((t) => t.quem)).size, 'pessoa', 'pessoas'), () => dias.map((d) => (
              <section key={d} className="escalas__dia">
                <h3 className="titulo-3">{d}</h3>
                <ul className="equipe__lista">{dela.filter((t) => diaDoTurno(retiro.data, t.turno) === d).map(linhaDoTurno)}</ul>
              </section>
            )));
          })}
        </ul>
      ) : (
        <>
          <div className="escalas__busca">
            {soConferir
              ? <div><Botao variante="discreto" onClick={() => setSoConferir(false)}>Ver todas as pessoas</Botao></div>
              : <CampoBusca id="busca-escalas" valor={busca} aoMudar={setBusca} />}
            <Seletor id="ordem-escalas" rotulo="Ordem" valor={ordem} aoMudar={(v) => setOrdem(v as Ordem)} opcoes={[['nome', 'De A a Z'], ['mais', 'Mais pontos'], ['menos', 'Menos pontos']]} />
          </div>
          <p className="apoio" role="status">{plural(pessoas.length, 'pessoa', 'pessoas')}{pontos.length > 0 && !soConferir && ` · de ${Math.min(...pontos)} a ${Math.max(...pontos)} pontos para quem está em escala`}</p>
          <ul className="lista-servos">
            {pessoas.map(({ pessoa, dela, problema }) => {
              const notas = [problema.foraDaRegra, problema.repete.length > 0 && `Repete ${problema.repete.join(', ').toLowerCase()}`].filter(Boolean).join(' · ');
              return secao(pessoa.id, pessoa.nome, notas ? <strong className="escalas__falta">{notas}</strong> : pessoa.funcoes.map((f) => f.nome).join(', '), dela.length ? plural(somaDePontos(dela), 'ponto', 'pontos') : 'Sem escala', () => (
                dela.length === 0 ? <p className="apoio">Não está em nenhuma escala.</p> : (
                  <ul className="equipe__lista">
                    {dela.map((t) => {
                      const aqui = turno === t.turno.id;
                      const texto = <span className="equipe__pessoa"><span className="fnl-chamada__nome">{tarefa(t)}</span><span className="fnl-chamada__apoio">{diaDoTurno(retiro.data, t.turno)}, {quando(t.turno).toLowerCase()} · {plural(t.turno.pontos, 'ponto', 'pontos')}</span></span>;
                      if (!editar) return <li key={t.turno.id} className="equipe__linha">{texto}</li>;
                      return (
                        <li key={t.turno.id} className="equipe__linha retiros__servo">
                          <button type="button" className="retiros__abrir" aria-expanded={aqui} onClick={() => setTurno(aqui ? null : t.turno.id)}>{texto}<Icone nome="seta" className={`lista-servos__seta${aqui ? ' lista-servos__seta--aberta' : ''}`} /></button>
                          {aqui && <div className="retiros__detalhe">{seletor(t, pessoa.id, 'Quem fica')}</div>}
                        </li>
                      );
                    })}
                  </ul>
                )
              ));
            })}
          </ul>
        </>
      )}
    </>
  );
}

/** Escolhe quem fica num lugar: primeiro as sugestões; depois os outros, em ordem alfabética; e quem não pode, com o motivo. */
function TrocarPessoa({ t, e, equipe, sai, rotulo, aoEscolher }: { t: TurnoCompleto; e: EscalasDoRetiro; equipe: ServoNoRetiro[]; sai: string | null; rotulo: string; aoEscolher: (entra: string | null) => void }) {
  const { podem, naoPodem } = candidatos(t, e, equipe);
  const texto = (c: Candidato) => [c.pessoa.nome, plural(c.pontos, 'ponto', 'pontos'), c.repete && 'vai repetir esta escala'].filter(Boolean).join(' · ');
  const opcao = (c: Candidato) => <option key={c.pessoa.id} value={c.pessoa.id}>{texto(c)}</option>;
  const outras = podem.slice(SUGESTOES).sort((a, b) => a.pessoa.nome.localeCompare(b.pessoa.nome, 'pt-BR'));
  return (
    <label className="fnl-campo">
      <span className="fnl-campo__rotulo">{rotulo}</span>
      <select className="fnl-campo__entrada" value={sai ?? ''} onChange={(x) => aoEscolher(x.target.value || null)}>
        {sai && <option value={sai}>{equipe.find((p) => p.id === sai)?.nome}</option>}
        <option value="">{sai ? 'Deixar vazio' : 'Escolha…'}</option>
        {podem.length > 0 && <optgroup label="Sugestões">{podem.slice(0, SUGESTOES).map(opcao)}</optgroup>}
        {outras.length > 0 && <optgroup label="Outras pessoas">{outras.map(opcao)}</optgroup>}
        {naoPodem.length > 0 && <optgroup label="Não podem agora">{naoPodem.map(({ pessoa, motivo }) => <option key={pessoa.id} disabled>{pessoa.nome} · {motivo}</option>)}</optgroup>}
      </select>
    </label>
  );
}
