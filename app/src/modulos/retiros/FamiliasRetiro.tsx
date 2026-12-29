import { useEffect, useState } from 'react';
import type { Feito } from '../../design-system/avisoTemporario';
import { Aviso, AvisoDesfazer, Botao, Carregando, EstadoVazio, MaisOpcoes } from '../../design-system/componentes';
import { Icone } from '../../design-system/icones';
import { baixarArquivo } from '../../core/arquivos';
import { useApp } from '../../core/contexto';
import { familiasPelasCelulas, paisLongeDaCelula } from '../../core/dados/base';
import type { FamiliasDoRetiro, PessoaDaFamilia, RetiroComInscritos } from '../../core/dados/tipos';
import { textoDoErro } from '../../core/erros';
import { gerarCsv } from '../../core/importacao/planilha';
import { plural } from '../../core/plural';
import { useBusca } from '../../core/useBusca';
import { primeiroNome } from '../inscricoes/regras';
import { formatarIdade } from '../pessoas/formato';
import type { MudancaNasFamilias } from './MontarFamilias';
import { daMesmaCelula, dividirPais, lugaresParaQuemFalta, resumoDaFamilia, temHomem } from './sorteioFamilias';
import '../equipe/equipe.css';

const SEM = 'sem';
type Mudanca = { pessoaId: string; familiaId: string | null };

/** As famílias do retiro. Tocar numa pessoa muda a família dela. */
export function FamiliasRetiro({ retiro, editar, feito, setFeito, aoMontar }: {
  retiro: RetiroComInscritos; editar: boolean; feito: Feito<MudancaNasFamilias> | null; setFeito: (f: Feito<MudancaNasFamilias> | null) => void; aoMontar: () => void;
}) {
  const { dados, versao, atualizarEstado } = useApp();
  const [f, setF] = useState<FamiliasDoRetiro | null>(null);
  const [aberta, setAberta] = useState<string | null>(null);
  const [pessoa, setPessoa] = useState<string | null>(null);
  const [erro, setErro] = useState<string | null>(null);
  const { falhou, buscar } = useBusca();
  useEffect(() => buscar(dados.familiasDoRetiro(retiro.id), setF), [buscar, dados, versao, retiro.id]);
  if (falhou || !f) return <Carregando falhou={falhou} oQue="as famílias" />;

  const { familias, participantes } = f;
  const servos = f.servos.filter((s) => s.pai);
  const pelasCelulas = familiasPelasCelulas(retiro.grupo, retiro.serie);
  const longeDaCelula = paisLongeDaCelula(retiro.grupo, retiro.serie);
  const fazer = async (acao: () => Promise<void>) => {
    setErro(null);
    try { await acao(); await atualizarEstado(); } catch (e) { setErro(textoDoErro(e)); }
  };
  const mudar = (itens: Mudanca[], texto: string) => fazer(async () => {
    const todos = [...participantes, ...servos];
    const antes = familias.map((x) => ({ ...x, pessoas: todos.filter((p) => p.familiaId === x.id).map((p) => p.id) }));
    await dados.mudarDeFamilia(retiro.id, itens);
    setPessoa(null);
    setFeito({ texto, antes });
  });
  const nomeDe = (id: string) => { const i = familias.findIndex((x) => x.id === id); return `${i + 1} · ${familias[i]?.nome}`; };
  const aviso = (
    <>
      {feito && <AvisoDesfazer feito={feito} mudar={setFeito} titulo={feito.texto} desfazer={async () => { await dados.guardarFamilias(retiro.id, feito.antes); await atualizarEstado(); }} />}
      {erro && <Aviso tipo="erro" titulo="Não deu certo">{erro}</Aviso>}
    </>
  );
  if (familias.length === 0) {
    return <>{aviso}{participantes.length === 0
      ? <EstadoVazio icone="pessoas" titulo="Ainda não há inscritos">As famílias são montadas com quem se inscreveu.</EstadoVazio>
      : <EstadoVazio icone="pessoas" titulo="As famílias ainda não foram montadas" acao={editar ? <Botao onClick={aoMontar}>Montar famílias</Botao> : undefined} />}</>;
  }

  const semFamilia = participantes.filter((p) => !p.familiaId);
  const paisSemFamilia = servos.filter((p) => !p.familiaId);
  const encaixam = lugaresParaQuemFalta(participantes, familias, pelasCelulas);
  const distribuir = () => {
    const ids = familias.map((x) => x.id);
    const lugares: Mudanca[] = [...encaixam];
    const de = new Map([...participantes.map((p) => [p.id, p.familiaId] as const), ...lugares.map((l) => [l.pessoaId, l.familiaId] as const)]);
    const pais = dividirPais(paisSemFamilia, ids.map((id) => ({ filhos: participantes.filter((p) => de.get(p.id) === id), pais: servos.filter((p) => p.familiaId === id) })), { pelasCelulas, longeDaCelula });
    const novos = new Set(paisSemFamilia.map((p) => p.id));
    pais.forEach((f, i) => f.forEach((pessoaId) => { if (novos.has(pessoaId)) lugares.push({ pessoaId, familiaId: ids[i] }); }));
    return mudar(lugares, plural(lugares.length, 'pessoa ganhou família', 'pessoas ganharam família'));
  };
  const baixar = () => baixarArquivo(`retiro-${retiro.grupo}-${retiro.data}-familias.csv`, gerarCsv(['Número', 'Família', 'Nome', 'Idade', 'Pai de família'],
    familias.flatMap((x, i) => [...servos.map((p) => [p, 'Sim'] as const), ...participantes.map((p) => [p, ''] as const)]
      .filter(([p]) => p.familiaId === x.id).map(([p, pai]) => [i + 1, x.nome, p.nome, p.idade, pai]))), 'text/csv;charset=utf-8');

  const paiOuMae = (p: PessoaDaFamilia) => {
    const juntos = longeDaCelula && p.familiaId ? daMesmaCelula(p, [...participantes, ...servos].filter((x) => x.familiaId === p.familiaId)) : 0;
    return `${p.genero === 'feminino' ? 'Mãe' : 'Pai'} de família${juntos ? ` · ${juntos} da mesma célula aqui` : ''}`;
  };
  const linha = (p: PessoaDaFamilia, pai = false) => {
    const texto = <span className="equipe__pessoa"><span className="fnl-chamada__nome">{p.nome}</span><span className="fnl-chamada__apoio">{pai ? paiOuMae(p) : p.idade == null ? 'Sem idade' : formatarIdade(p.idade)}</span></span>;
    if (!editar) return <li key={p.id} className="equipe__linha">{texto}</li>;
    const aqui = pessoa === p.id;
    return (
      <li key={p.id} className="equipe__linha retiros__servo">
        <button type="button" className="retiros__abrir" aria-expanded={aqui} onClick={() => setPessoa(aqui ? null : p.id)}>{texto}<Icone nome="seta" className={`lista-servos__seta${aqui ? ' lista-servos__seta--aberta' : ''}`} /></button>
        {aqui && (
          <label className="fnl-campo retiros__detalhe">
            <span className="fnl-campo__rotulo">Família</span>
            <select className="fnl-campo__entrada" value={p.familiaId ?? ''} onChange={(e) => { const id = e.target.value || null; void mudar([{ pessoaId: p.id, familiaId: id }], id ? `${p.nome} foi para ${nomeDe(id)}` : `${p.nome} ficou sem família`); }}>
              <option value="">Sem família</option>
              {familias.map((x) => <option key={x.id} value={x.id}>{nomeDe(x.id)}</option>)}
            </select>
          </label>
        )}
      </li>
    );
  };
  const secao = (id: string, nome: string, apoio: string, quantos: number, conteudo: React.ReactNode) => {
    const estaAberta = aberta === id;
    return (
      <li key={id}>
        <button type="button" className="lista-servos__linha" aria-expanded={estaAberta} onClick={() => { setAberta(estaAberta ? null : id); setPessoa(null); }}>
          <span className="lista-servos__pessoa"><span className="fnl-chamada__nome">{nome}</span>{apoio && <span className="fnl-chamada__apoio">{apoio}</span>}</span>
          <span className="apoio">{quantos}</span>
          <Icone nome="seta" className={`lista-servos__seta${estaAberta ? ' lista-servos__seta--aberta' : ''}`} />
        </button>
        {estaAberta && <div className="lista-servos__detalhe">{conteudo}</div>}
      </li>
    );
  };

  return (
    <>
      {aviso}
      <div className="pessoas-contagem">
        <p className="apoio" role="status"><strong>{participantes.length - semFamilia.length}</strong> de {participantes.length} com família</p>
        <MaisOpcoes>
          {editar && <button type="button" onClick={aoMontar}><Icone nome="trocar" />Montar de novo</button>}
          <button type="button" onClick={baixar}><Icone nome="baixar" />Baixar planilha</button>
        </MaisOpcoes>
      </div>
      <ul className="lista-servos">
        {semFamilia.length + paisSemFamilia.length > 0 && secao(SEM, 'Sem família', '', semFamilia.length + paisSemFamilia.length, (
          <>
            {editar && encaixam.length + paisSemFamilia.length > 0 && <div><Botao variante="secundario" onClick={distribuir}>Distribuir nas famílias</Botao></div>}
            {encaixam.length < semFamilia.length && <p className="apoio" style={{ margin: 0 }}>{plural(semFamilia.length - encaixam.length, 'pessoa está', 'pessoas estão')} fora dos intervalos de idade.</p>}
            <ul className="equipe__lista">{paisSemFamilia.map((p) => linha(p, true))}{semFamilia.map((p) => linha(p))}</ul>
          </>
        ))}
        {familias.map((x) => {
          const pais = servos.filter((p) => p.familiaId === x.id);
          const filhos = participantes.filter((p) => p.familiaId === x.id);
          const faixa = x.idadeDe == null ? '' : `${x.idadeDe === x.idadeAte ? x.idadeDe : `${x.idadeDe} a ${x.idadeAte}`} anos · `;
          return secao(x.id, nomeDe(x.id), faixa + (pais.length ? pais.map((p) => primeiroNome(p.nome)).join(', ') + (temHomem(pais) ? '' : ' · falta um homem') : 'Falta escolher os pais'), filhos.length, (
            <>
              <p className="apoio" style={{ margin: 0 }}>{resumoDaFamilia(filhos)}</p>
              <ul className="equipe__lista">{pais.map((p) => linha(p, true))}{filhos.map((p) => linha(p))}</ul>
              {editar && <AjustarFamilia nome={x.nome} livres={paisSemFamilia}
                aoRenomear={(nome) => fazer(() => dados.renomearFamilia(x.id, nome))}
                aoAdicionarPai={(id) => mudar([{ pessoaId: id, familiaId: x.id }], `${servos.find((p) => p.id === id)!.nome} entrou em ${nomeDe(x.id)}`)} />}
            </>
          ));
        })}
      </ul>
    </>
  );
}

/** Adicionar um pai ou uma mãe e mudar o nome da família. */
function AjustarFamilia({ nome, livres, aoRenomear, aoAdicionarPai }: { nome: string; livres: PessoaDaFamilia[]; aoRenomear: (nome: string) => Promise<void>; aoAdicionarPai: (pessoaId: string) => void }) {
  const [fazendo, setFazendo] = useState<'pai' | 'nome' | null>(null);
  const [novo, setNovo] = useState(nome);
  if (fazendo === 'pai') {
    return (
      <label className="fnl-campo">
        <span className="fnl-campo__rotulo">Pais de família sem família</span>
        <select className="fnl-campo__entrada" value="" onChange={(e) => { setFazendo(null); aoAdicionarPai(e.target.value); }} autoFocus>
          <option value="">Escolha…</option>
          {livres.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
        </select>
      </label>
    );
  }
  if (fazendo === 'nome') {
    return (
      <form className="retiros__escolha" onSubmit={(e) => { e.preventDefault(); if (novo.trim()) void aoRenomear(novo).then(() => setFazendo(null)); }}>
        <label className="fnl-campo"><span className="fnl-campo__rotulo">Nome da família</span><input className="fnl-campo__entrada" value={novo} onChange={(e) => setNovo(e.target.value)} autoFocus /></label>
        <div className="linha-botoes"><Botao type="submit" disabled={!novo.trim()}>Salvar</Botao><Botao variante="discreto" onClick={() => { setNovo(nome); setFazendo(null); }}>Cancelar</Botao></div>
      </form>
    );
  }
  return (
    <div className="linha-botoes">
      {livres.length > 0 && <Botao variante="discreto" onClick={() => setFazendo('pai')}>Adicionar pai ou mãe</Botao>}
      <Botao variante="discreto" onClick={() => setFazendo('nome')}>Mudar nome</Botao>
    </div>
  );
}
