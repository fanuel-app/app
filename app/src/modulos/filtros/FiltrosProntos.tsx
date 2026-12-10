import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Aviso, Botao, EstadoVazio, EtiquetaGrupo } from '../../design-system/componentes';
import { useApp } from '../../core/contexto';
import { CabecalhoPagina } from '../../core/layout/CabecalhoPagina';
import type { ListaEscolhida } from '../carometro/regras';
import { nomeDoGrupo, type Condicao, type PessoaFiltrada, type RetiroInfo } from '../../core/dados/tipos';
import { descreverCondicao, gravarSalvos, lerSalvos, type FiltroSalvo } from './condicoes';
import { LinhaCondicao } from './LinhaCondicao';

// ---------- Filtros prontos (o "caminho do servo") ----------

function prontos(ano: number): FiltroSalvo[] {
  return [
    {
      id: 'servir-perse', nome: 'Prontos para servir na Persê',
      descricao: `Crismaram em ${ano - 1}, foram a um retiro do Goff em ${ano} e ainda não serviram na Persê.`,
      condicoes: [{ tipo: 'crismou', ano: ano - 1 }, { tipo: 'participou', grupo: 'goff', serie: 'qualquer', ano }, { tipo: 'nao_serviu', grupo: 'perse', serie: 'qualquer', ano }],
    },
    {
      id: 'celula-crisma', nome: 'Podem dar célula de Crisma no próximo ano',
      descricao: `Serviram em pelo menos um retiro da Persê em ${ano}.`,
      condicoes: [{ tipo: 'serviu', grupo: 'perse', serie: 'qualquer', ano }],
    },
    {
      id: 'dois-perse', nome: 'Serviram nos dois retiros da Persê',
      descricao: `Serviram no Mandamentos e no Milagres de ${ano}.`,
      condicoes: [{ tipo: 'serviu', grupo: 'perse', serie: 'mandamentos', ano }, { tipo: 'serviu', grupo: 'perse', serie: 'milagres', ano }],
    },
    {
      id: 'crismou-ano-passado', nome: `Crismaram em ${ano - 1}`,
      descricao: `Toda a turma que recebeu o Crisma em ${ano - 1}.`,
      condicoes: [{ tipo: 'crismou', ano: ano - 1 }],
    },
    {
      id: 'dois-retiros-crisma', nome: 'Fizeram os dois retiros da Crisma',
      descricao: `Participaram do Kerigma e do Jovens Sarados de ${ano}.`,
      condicoes: [{ tipo: 'participou', grupo: 'crisma', serie: 'kerigma', ano }, { tipo: 'participou', grupo: 'crisma', serie: 'jovens_sarados', ano }],
    },
  ];
}


/** Filtros por histórico: quem crismou, participou ou serviu em quais retiros. */
export function FiltrosProntos() {
  const { dados, versao, ano: anoSelecionado } = useApp();
  const navegar = useNavigate();
  const [retiros, setRetiros] = useState<RetiroInfo[]>([]);
  const [anos, setAnos] = useState<number[]>([]);
  const [condicoes, setCondicoes] = useState<Condicao[]>([]);
  const [selecionado, setSelecionado] = useState<string | null>(null);
  const [resultado, setResultado] = useState<PessoaFiltrada[] | null>(null);
  const [salvos, setSalvos] = useState<FiltroSalvo[]>(() => lerSalvos());
  const [nomeNovo, setNomeNovo] = useState('');
  const [montando, setMontando] = useState(false);

  useEffect(() => { Promise.all([dados.retiros(), dados.anos()]).then(([r, a]) => { setRetiros(r); setAnos(a); }); }, [dados, versao]);
  const anoAtual = anoSelecionado;
  const lista = useMemo(() => [...prontos(anoAtual), ...salvos.map((s) => ({ ...s, meu: true }))], [anoAtual, salvos]);
  // Ao trocar o ano, um filtro pronto selecionado é recalculado para o novo ano.
  useEffect(() => {
    const f = prontos(anoAtual).find((x) => x.id === selecionado);
    if (f) setCondicoes(f.condicoes);
  }, [anoAtual]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (condicoes.length === 0) { setResultado(null); return; }
    let vivo = true;
    dados.buscarPorCondicoes(condicoes).then((r) => { if (vivo) setResultado(r); });
    return () => { vivo = false; };
  }, [dados, condicoes, versao]);

  const aplicar = (f: FiltroSalvo) => { setSelecionado(f.id); setCondicoes(f.condicoes); setMontando(false); };
  const novaCondicao = (): Condicao => ({ tipo: 'participou', grupo: 'goff', serie: 'qualquer', ano: anoAtual });
  const mudar = (i: number, c: Condicao) => { setSelecionado(null); setCondicoes((l) => l.map((x, k) => (k === i ? c : x))); };
  const remover = (i: number) => { setSelecionado(null); setCondicoes((l) => l.filter((_, k) => k !== i)); };
  const salvar = () => {
    const novo: FiltroSalvo = { id: crypto.randomUUID(), nome: nomeNovo.trim(), descricao: condicoes.map((c) => descreverCondicao(c, retiros)).join(' · '), condicoes };
    const l = [...salvos, novo];
    setSalvos(l); gravarSalvos(l); setNomeNovo(''); setSelecionado(novo.id);
  };
  const apagarSalvo = (id: string) => { const l = salvos.filter((s) => s.id !== id); setSalvos(l); gravarSalvos(l); };

  return (
    <div className="tela">
      <CabecalhoPagina titulo="Filtros prontos">Encontre pessoas pelo histórico: quem crismou, participou ou serviu em quais retiros. Os filtros prontos usam o ano escolhido.</CabecalhoPagina>

      <ul className="filtros-prontos">
        {lista.map((f) => (
          <li key={f.id}>
            <button type="button" className={`filtros-prontos__item${selecionado === f.id ? ' filtros-prontos__item--ativo' : ''}`} onClick={() => aplicar(f)}>
              <span className="titulo-3">{f.nome}{f.meu && <span className="filtros-prontos__meu">meu</span>}</span>
              <span className="apoio">{f.descricao}</span>
            </button>
            {f.meu && <button type="button" className="fnl-btn fnl-btn--discreto filtros-prontos__apagar" onClick={() => apagarSalvo(f.id)} aria-label={`Apagar o filtro ${f.nome}`}>Apagar</button>}
          </li>
        ))}
      </ul>

      <section className="cartao">
        <div className="montador__cab">
          <h2 className="titulo-3" style={{ margin: 0 }}>{condicoes.length ? 'Condições' : 'Montar meu filtro'}</h2>
          {!montando && <Botao variante="secundario" icone="busca" onClick={() => { setMontando(true); if (!condicoes.length) setCondicoes([novaCondicao()]); }}>{condicoes.length ? 'Ajustar condições' : 'Montar filtro'}</Botao>}
        </div>
        {!montando && condicoes.length > 0 && (
          <ul className="montador__frases">{condicoes.map((c, i) => <li key={i}>{i > 0 && <strong>e </strong>}{descreverCondicao(c, retiros)}</li>)}</ul>
        )}
        {montando && (
          <>
            <p className="apoio">A pessoa precisa atender <strong>todas</strong> as condições.</p>
            {condicoes.map((c, i) => <LinhaCondicao key={i} indice={i} c={c} anos={anos} retiros={retiros} aoMudar={(x) => mudar(i, x)} aoRemover={() => remover(i)} />)}
            <div className="linha-botoes">
              <Botao variante="secundario" onClick={() => { setSelecionado(null); setCondicoes((l) => [...l, novaCondicao()]); }}>Adicionar condição</Botao>
              <Botao variante="discreto" onClick={() => setMontando(false)}>Pronto</Botao>
            </div>
            {condicoes.length > 0 && (
              <div className="montador__salvar">
                <label className="fnl-campo" htmlFor="nome-filtro" style={{ flex: 1 }}>
                  <span className="fnl-campo__rotulo">Salvar como filtro pronto</span>
                  <input id="nome-filtro" className="fnl-campo__entrada" value={nomeNovo} onChange={(e) => setNomeNovo(e.target.value)} placeholder="Ex.: Convidar para o Master" />
                </label>
                <Botao disabled={!nomeNovo.trim()} onClick={salvar}>Salvar filtro</Botao>
              </div>
            )}
          </>
        )}
      </section>

      {resultado && (
        resultado.length === 0 ? (
          <EstadoVazio icone="busca" titulo="Ninguém atende a essas condições">Tente tirar ou mudar alguma condição.</EstadoVazio>
        ) : (
          <section aria-label="Resultado">
            <div className="resultado-topo">
              <p className="titulo-3" style={{ margin: 0 }}>{resultado.length} {resultado.length === 1 ? 'pessoa' : 'pessoas'}</p>
              <Botao variante="discreto" icone="equipe" onClick={() => navegar('/nucleo/carometro', { state: { ids: resultado.map((p) => p.pessoaId), origem: 'Filtros' } satisfies ListaEscolhida })}>Ver no carômetro</Botao>
            </div>
            {resultado.length > 200 && <Aviso tipo="info" titulo={`Mostrando as primeiras 200 de ${resultado.length}`}>Adicione uma condição para refinar.</Aviso>}
            <ul className="lista-servos">
              {resultado.slice(0, 200).map((p) => (
                <li key={p.pessoaId}>
                  <div className="lista-servos__linha" style={{ cursor: 'default' }}>
                    <span className="lista-servos__pessoa">
                      <span className="fnl-chamada__nome">{p.nome}</span>
                      <span className="fnl-chamada__apoio">{p.idade != null ? `${p.idade} anos` : ''}{p.anoCrisma ? ` · crismou em ${p.anoCrisma}` : ''}</span>
                    </span>
                    <span className="lista-servos__etiquetas">
                      {p.gruposNoAno.map((g) => <EtiquetaGrupo key={g} grupo={g}>{nomeDoGrupo(g)}</EtiquetaGrupo>)}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )
      )}
    </div>
  );
}
