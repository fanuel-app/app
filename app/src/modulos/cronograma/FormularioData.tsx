import { useState, type FormEvent } from 'react';
import { Botao, Seletor } from '../../design-system/componentes';
import { useApp } from '../../core/contexto';
import { dataEscrita, hojeIso } from '../../core/datas';
import { feriadosPerto, temSalinhas } from '../../core/dados/base';
import { avisosDeFeriado } from '../../core/feriados';
import { diaDoEncontro, type DataDoCronograma, type SlugGrupo, type TipoData } from '../../core/dados/tipos';
import { textoDoErro } from '../../core/erros';
import { NOME_TIPO, conteudoDoEncontro, nomeDoSemestre, semTema, temaDoEncontro } from './regras';
import './cronograma.css';

const TIPOS = Object.entries(NOME_TIPO) as [TipoData, string][];

/** Criar ou editar uma data. Os campos mudam com o tipo, para mostrar só o que faz sentido. Com `soTipo`, a data nova já nasce desse tipo. */
export function FormularioData({ grupo, atual, soTipo, aoSalvar, aoFechar, aoApagar }: {
  grupo: SlugGrupo; atual?: DataDoCronograma; soTipo?: TipoData; aoSalvar: () => Promise<void>; aoFechar: () => void; aoApagar?: () => Promise<void>;
}) {
  const { dados, ano } = useApp();
  const hoje = hojeIso();
  // Só a Crisma alterna pregação e salinhas.
  const comFormato = temSalinhas(grupo);
  const [tipo, setTipo] = useState<TipoData>(atual?.tipo ?? soTipo ?? 'encontro');
  const [data, setData] = useState(atual?.data ?? (!soTipo && hoje.startsWith(`${ano}-`) ? hoje : ''));
  const [dataFim, setDataFim] = useState(atual?.dataFim ?? '');
  const [formato, setFormato] = useState<DataDoCronograma['formato']>(atual && !(semTema(atual) && !atual.formato) ? atual.formato : comFormato ? 'pregacao' : null);
  const [tema, setTema] = useState(temaDoEncontro(atual?.conteudo ?? null));
  const [pregador, setPregador] = useState(atual?.pregador ?? '');
  const [nome, setNome] = useState(atual && atual.tipo !== 'encontro' && atual.nome !== 'Sem encontro' && !(atual.tipo === 'retiro' && atual.nome === nomeDoSemestre(atual.data)) ? atual.nome : '');
  const [local, setLocal] = useState(atual?.local ?? '');
  const [erro, setErro] = useState<string | null>(null);
  const [ocupado, setOcupado] = useState(false);

  const encontro = tipo === 'encontro';
  const semEncontro = tipo === 'sem_encontro';
  // Enquanto o nome não é escolhido, o retiro leva o do semestre.
  const nomeProvisorio = tipo === 'retiro' ? nomeDoSemestre(data) : null;
  // Marcar que não vai ter guarda uma data nova por cima: o encontro volta, com o tema, se mudarem de ideia.
  const editando = atual && atual.tipo === tipo ? atual : undefined;
  // No dia do grupo, o encontro não se apaga: marca-se que não vai ter.
  const noDiaDoGrupo = atual?.tipo === 'encontro' && dataEscrita(atual.data, 'semana').startsWith(diaDoEncontro(grupo) ?? '-');
  const tentar = async (acao: () => Promise<unknown>, falha: string) => {
    setErro(null);
    setOcupado(true);
    try { await acao(); } catch (e) { setErro(textoDoErro(e, falha)); setOcupado(false); }
  };
  const salvar = (ev: FormEvent) => {
    ev.preventDefault();
    if (!encontro && !semEncontro && !nome.trim() && !nomeProvisorio) { setErro('Escreva o nome.'); return; }
    if (dataFim && dataFim < data) { setErro('O último dia precisa ser depois do primeiro.'); return; }
    void tentar(async () => {
      await dados.salvarData({
        grupo, ano, tipo, data, local: local.trim(),
        nome: encontro ? `Encontro de ${dataEscrita(data, 'semana').replace('-feira', '')}` : nome.trim() || nomeProvisorio || 'Sem encontro',
        ...(encontro
          ? { formato, conteudo: conteudoDoEncontro(formato, tema), pregador: formato === 'salinhas' ? null : pregador.trim() }
          : { dataFim: dataFim || null, conteudo: editando?.conteudo, pregador: editando?.pregador }),
      }, editando?.id);
      await aoSalvar();
    }, 'Não consegui salvar a data. Tente de novo.');
  };
  const dia = (id: string, rotulo: string, valor: string, mudar: (v: string) => void, obrigatorio?: boolean) => (
    <label className="fnl-campo" htmlFor={id}>
      <span className="fnl-campo__rotulo">{rotulo}</span>
      <input id={id} type="date" className="fnl-campo__entrada" required={obrigatorio} min={`${ano}-01-01`} max={`${ano}-12-31`} value={valor} onChange={(e) => mudar(e.target.value)} />
    </label>
  );
  const texto = (id: string, rotulo: string, valor: string, mudar: (v: string) => void, obrigatorio?: boolean, exemplo?: string) => (
    <label className="fnl-campo" htmlFor={id}>
      <span className="fnl-campo__rotulo">{rotulo}</span>
      <input id={id} className="fnl-campo__entrada" required={obrigatorio} placeholder={exemplo} value={valor} onChange={(e) => mudar(e.target.value)} autoComplete="off" />
    </label>
  );

  return (
    <form className="cronograma__form" onSubmit={salvar}>
      <h2 className="titulo-3">{semEncontro && atual ? NOME_TIPO[tipo] : atual ? `Editar ${NOME_TIPO[tipo].toLowerCase()}` : soTipo ? `Adicionar ${NOME_TIPO[tipo].toLowerCase()}` : 'Adicionar ao cronograma'}</h2>
      <div className="linha-campos">
        {!atual && !soTipo && <Seletor id="data-tipo" rotulo="O que é" valor={tipo} aoMudar={(v) => setTipo(v as TipoData)} opcoes={TIPOS} />}
        {dia('data-dia', 'Dia', data, setData, true)}
        {(tipo === 'retiro' || semEncontro) && dia('data-fim', 'Último dia (opcional)', dataFim, setDataFim)}
        {encontro && comFormato && (
          <Seletor id="data-formato" rotulo="Como vai ser" valor={formato ?? ''} aoMudar={(v) => setFormato((v || null) as DataDoCronograma['formato'])}
            opcoes={[...(formato === null ? [['', 'Não definido'] as [string, string]] : []), ['pregacao', 'Pregação'], ['salinhas', 'Salinhas'], ['reposicao', 'Intensivão']]} />
        )}
        {encontro ? texto('data-tema', 'Tema (opcional)', tema, setTema) : semEncontro ? texto('data-nome', 'Motivo (opcional)', nome, setNome) : texto('data-nome', nomeProvisorio === null ? 'Nome' : 'Nome (opcional)', nome, setNome, nomeProvisorio === null, nomeProvisorio || undefined)}
        {encontro && formato !== 'salinhas' && texto('data-pregador', 'Quem vai conduzir (opcional)', pregador, setPregador)}
        {!encontro && !semEncontro && texto('data-local', 'Onde (opcional)', local, setLocal)}
      </div>
      {erro && <p className="cronograma__erro" role="alert">{erro}</p>}
      <div className="formulario__acoes">
        <Botao type="submit" disabled={ocupado}>{atual ? 'Salvar data' : 'Adicionar'}</Botao>
        <Botao variante="discreto" onClick={aoFechar}>Cancelar</Botao>
        {encontro && atual && !atual.emUso && <Botao variante="discreto" onClick={() => { setTipo('sem_encontro'); setNome(avisosDeFeriado(data, feriadosPerto(grupo))[0]?.nome ?? ''); }}>Não vai ter encontro</Botao>}
        {editando && aoApagar && !editando.emUso && !noDiaDoGrupo && (
          <Botao variante="discreto" icone={semEncontro ? undefined : 'lixeira'} disabled={ocupado} onClick={() => void tentar(async () => { await dados.apagarData(editando.id); await aoApagar(); }, 'Não consegui apagar a data. Tente de novo.')}>{semEncontro ? 'Vai ter encontro' : 'Apagar'}</Botao>
        )}
      </div>
      {atual?.emUso && <p className="apoio">Já tem chamada ou inscrições, por isso não dá para apagar.</p>}
    </form>
  );
}
