import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAvisoTemporario } from '../../design-system/avisoTemporario';
import { Aviso, Botao, EstadoVazio } from '../../design-system/componentes';
import { Icone, type NomeIcone } from '../../design-system/icones';
import { useApp } from '../../core/contexto';
import { dataEscrita, hojeIso } from '../../core/datas';
import { buscaCombina } from '../../core/importacao/texto';
import { NOME_STATUS, type Chamada, type Marca, type PessoaChamada, type SlugGrupo, type StatusPresenca } from '../../core/dados/tipos';
import { AO_SALVAR, alertaFaltas, aoTocar, divisoes, juntar, resumir } from './regras';

const ICONE: Record<StatusPresenca, NomeIcone> = { presente: 'check', atraso: 'relogio', falta: 'x', justificada: 'info' };
const STATUS: StatusPresenca[] = ['falta', 'atraso', 'justificada', 'presente'];
const NOME_POR = { casa: 'Casa', salinha: 'Salinha', celula: '', turma: '' };
const faltas = (n: number) => (n === 0 ? 'nenhuma falta' : `${n} ${n === 1 ? 'falta' : 'faltas'}`);

/** Chamada de um encontro: marca-se quem faltou. Cada toque é gravado na hora; "Salvar chamada" põe presença em quem ficou sem marca. */
export function FazerChamada({ grupo, eventoId }: { grupo: SlugGrupo; eventoId: string }) {
  const { dados, atualizarEstado } = useApp();
  const [c, setC] = useState<Chamada | null | undefined>(undefined);
  const [divisao, setDivisao] = useState<string | null>(null);
  const [busca, setBusca] = useState('');
  const [soMarcados, setSoMarcados] = useState(false);
  const [aberta, setAberta] = useState<string | null>(null);
  const [feito, setFeito] = useAvisoTemporario<{ texto: string; antes: Marca[] }>();
  const [erro, setErro] = useState(false);
  const [gravando, setGravando] = useState(false);
  const fila = useRef<Marca[]>([]);
  const emCurso = useRef(false);
  const mudou = useRef(false);

  useEffect(() => {
    let vivo = true;
    dados.chamada(eventoId).then((x) => { if (vivo) { setC(x); setDivisao((d) => d ?? (x ? divisoes(x.pessoas)[0]?.nome ?? null : null)); } }, () => { if (vivo) setC(null); });
    return () => { vivo = false; };
  }, [dados, eventoId]);

  /** Grava o que está na fila. Toques rápidos vão juntos; se falhar, a fila fica para tentar de novo. */
  const gravar = useCallback(async () => {
    if (emCurso.current) return;
    emCurso.current = true;
    setGravando(true);
    while (fila.current.length) {
      const lote = fila.current;
      fila.current = [];
      try {
        await dados.marcarPresencas(eventoId, lote);
        mudou.current = true;
        setErro(false);
      } catch {
        fila.current = juntar(lote, fila.current);
        setErro(true);
        break;
      }
    }
    emCurso.current = false;
    setGravando(false);
  }, [dados, eventoId]);

  // Ao sair da tela, atualiza os números das outras telas.
  const atualizar = useRef(atualizarEstado);
  atualizar.current = atualizarEstado;
  useEffect(() => () => { if (mudou.current) void atualizar.current(); }, []);
  // Fechar a aba com algo ainda não gravado: o navegador pergunta.
  useEffect(() => {
    const aviso = (e: BeforeUnloadEvent) => { if (emCurso.current || fila.current.length) e.preventDefault(); };
    window.addEventListener('beforeunload', aviso);
    return () => window.removeEventListener('beforeunload', aviso);
  }, []);

  const marcar = useCallback((marcas: Marca[]) => {
    const m = new Map(marcas.map((x) => [x.pessoaId, x]));
    setC((x) => x && { ...x, pessoas: x.pessoas.map((p) => (m.has(p.id) ? { ...p, status: m.get(p.id)!.status, motivo: m.get(p.id)!.motivo ?? null } : p)) });
    fila.current = juntar(fila.current, marcas);
    void gravar();
  }, [gravar]);

  const abrir = useCallback((id: string) => setAberta((x) => (x === id ? null : id)), []);
  const marcarUma = useCallback((m: Marca) => { setFeito(null); marcar([m]); }, [marcar, setFeito]);

  const grupos = useMemo(() => (c ? divisoes(c.pessoas) : []), [c]);
  const daDivisao = useMemo(() => (c ? c.pessoas.filter((p) => p.divisao === divisao) : []), [c, divisao]);
  const visiveis = useMemo(() => daDivisao.filter((p) => (!soMarcados || (p.status !== null && p.status !== 'presente') || p.id === aberta) && buscaCombina(busca, p.nomeBusca)), [daDivisao, soMarcados, busca, aberta]);

  const voltar = <Link to=".." relative="path" className="voltar"><Icone nome="voltar" />Chamada</Link>;
  if (c === undefined) return <p className="carregando">Carregando…</p>;
  if (c === null || c.grupo !== grupo) return <div className="tela">{voltar}<EstadoVazio icone="calendario" titulo="Encontro não encontrado">Ele pode ter sido apagado.</EstadoVazio></div>;
  if (c.data > hojeIso()) return <div className="tela">{voltar}<EstadoVazio icone="calendario" titulo="A chamada abre no dia do encontro">{dataEscrita(c.data, 'longo')}</EstadoVazio></div>;
  if (c.pessoas.length === 0) return <div className="tela">{voltar}<EstadoVazio icone="pessoas" titulo="Ninguém na turma ainda" acao={<Link to={`/g/${grupo}/pessoas`} className="fnl-btn fnl-btn--secundario">Ir para Pessoas</Link>}>Cadastre ou importe a turma de {c.ano} para fazer a chamada.</EstadoVazio></div>;

  const r = resumir(daDivisao);
  const total = resumir(c.pessoas);
  const pct = r.total ? Math.round((r.presentes / r.total) * 100) : 0;
  const nomeDivisao = [NOME_POR[c.por] && !divisao?.startsWith('Sem ') ? NOME_POR[c.por] : '', divisao].filter(Boolean).join(' ');
  const semMarcar = daDivisao.filter((p) => p.status === null);

  const atrasos = daDivisao.filter((p) => p.status === 'atraso').length;

  const salvas = grupos.filter((g) => c.pessoas.every((p) => p.divisao !== g.nome || p.status !== null)).length;

  const salvar = () => {
    const antes = semMarcar.map((p): Marca => ({ pessoaId: p.id, status: null }));
    marcar(semMarcar.map((p) => ({ pessoaId: p.id, status: AO_SALVAR })));
    setAberta(null);
    const n = r.presentes + semMarcar.length;
    setFeito({ texto: `Chamada salva: ${n} ${n === 1 ? 'presente' : 'presentes'}, ${faltas(r.faltas)}`, antes });
  };

  return (
    <div className="tela chamada">
      {voltar}
      <div>
        <h1 className="titulo-2" style={{ margin: 0 }}>{dataEscrita(c.data, 'longo')}</h1>
        <p className="apoio">{c.conteudo || c.nome} · {total.semMarcar ? (grupos.length > 1 ? `${salvas} de ${grupos.length} listas salvas` : 'ainda não salva') : `${total.presentes} presentes no total`}</p>
      </div>

      {grupos.length > 1 && (
        <div className="chamada__divisoes" role="group" aria-label="Escolha a lista">
          {grupos.map((g) => {
            const falta = c.pessoas.filter((p) => p.divisao === g.nome && p.status === null).length;
            return (
              <button key={g.nome} type="button" className={`chamada__divisao${g.nome === divisao ? ' chamada__divisao--ativa' : ''}`} aria-pressed={g.nome === divisao}
                onClick={() => { setDivisao(g.nome); setAberta(null); setBusca(''); setFeito(null); }}>
                {g.cor && <span className="fnl-casa__cor" style={{ background: `var(--${g.cor})` }} aria-hidden="true" />}
                <span>{g.nome}<small>{falta ? (falta === c.pessoas.filter((p) => p.divisao === g.nome).length ? 'a fazer' : 'falta salvar') : 'salva'}</small></span>
              </button>
            );
          })}
        </div>
      )}

      <div className="chamada__progresso">
        {semMarcar.length > 0 ? (
          <>
            <div className="chamada__numeros"><strong>{nomeDivisao} · {faltas(r.faltas)} em {r.total}</strong></div>
            <p className="apoio">{[atrasos && `${atrasos} ${atrasos === 1 ? 'atraso' : 'atrasos'}`, r.justificadas && `${r.justificadas} ${r.justificadas === 1 ? 'justificada' : 'justificadas'}`, 'ainda não salva'].filter(Boolean).join(' · ')}</p>
          </>
        ) : (
          <>
            <div className="chamada__numeros"><strong>{nomeDivisao} · {r.presentes} de {r.total} presentes</strong><span>{pct}%</span></div>
            <div className="chamada__trilho" role="progressbar" aria-label="Presentes" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}><span style={{ width: `${pct}%` }} /></div>
            <p className="apoio">{[faltas(r.faltas), atrasos && `${atrasos} ${atrasos === 1 ? 'atraso' : 'atrasos'}`, r.justificadas && `${r.justificadas} ${r.justificadas === 1 ? 'justificada' : 'justificadas'}`].filter(Boolean).join(' · ')}</p>
          </>
        )}
      </div>

      <label className="fnl-campo chamada__busca" htmlFor="busca-chamada">
        <span className="sr-only">Buscar pelo nome</span>
        <input id="busca-chamada" type="search" className="fnl-campo__entrada" value={busca} onChange={(e) => setBusca(e.target.value)} placeholder={`Buscar em ${nomeDivisao}`} autoComplete="off" />
      </label>
      <div className="linha-botoes">
        <button type="button" className={`opcoes__item${soMarcados ? ' opcoes__item--marcado' : ''}`} aria-pressed={soMarcados} onClick={() => setSoMarcados(!soMarcados)}>Só quem faltou ou atrasou</button>
      </div>

      <p className="apoio">Marque só <strong>quem faltou</strong>. Para atraso ou justificada, toque em <strong>⋮</strong>. Quem ficar sem marca está presente.</p>

      {visiveis.length === 0 ? (
        <EstadoVazio icone={busca.trim() ? 'busca' : 'check'} titulo={busca.trim() ? 'Ninguém com esse nome aqui' : 'Nenhuma falta ou atraso'}>
          {busca.trim() ? 'Confira o nome ou procure em outra lista.' : 'Ninguém desta lista foi marcado.'}
        </EstadoVazio>
      ) : (
        <ul className="fnl-chamada chamada__lista" aria-label={nomeDivisao}>
          {visiveis.map((p) => (
            <Item key={p.id} p={p} grupo={grupo} salva={semMarcar.length === 0} limite={c.limiteFaltas} seguidas={c.alertaSeguidas} aberta={aberta === p.id} aoAbrir={abrir} aoMarcar={marcarUma} />
          ))}
        </ul>
      )}

      <div className="chamada__rodape">
        {erro && <Aviso tipo="erro" titulo="Algumas marcas ainda não foram gravadas" acao={<Botao variante="secundario" onClick={() => void gravar()}>Tentar de novo</Botao>}>Não feche esta tela.</Aviso>}
        {feito && !erro && <Aviso tipo="sucesso" titulo={feito.texto} acao={<Botao variante="secundario" onClick={() => { marcar(feito.antes); setFeito(null); }}>Desfazer</Botao>} aoFechar={() => setFeito(null)} />}
        {semMarcar.length > 0 ? (
          <>
            <Botao largo onClick={salvar}>Salvar chamada</Botao>
            <p className="apoio" role="status">{gravando ? 'Gravando…' : `Ao salvar, ${semMarcar.length === 1 ? '1 pessoa sem marca fica' : `${semMarcar.length} pessoas sem marca ficam`} com presença.`}</p>
          </>
        ) : !feito && <p className="apoio" role="status">{gravando ? 'Gravando…' : 'Lista salva. Ainda dá para corrigir.'}</p>}
      </div>
    </div>
  );
}

/** memo: um toque redesenha só a linha tocada, não a casa inteira. */
const Item = memo(function Item({ p, grupo, salva, limite, seguidas, aberta, aoAbrir, aoMarcar }: {
  p: PessoaChamada; grupo: SlugGrupo; salva: boolean; limite: number | null; seguidas: number | null; aberta: boolean; aoAbrir: (id: string) => void; aoMarcar: (m: Marca) => void;
}) {
  const [motivo, setMotivo] = useState(p.motivo ?? '');
  const a = alertaFaltas(p, limite, seguidas);
  const s = p.status;
  return (
    <li>
      <div className="fnl-chamada__item">
        <button type="button" className="chamada__pessoa" aria-expanded={aberta} onClick={() => aoAbrir(p.id)}>
          <span className="fnl-chamada__nome">{p.nome}</span>
          <span className="fnl-chamada__apoio">
            {p.saiu && 'Saiu · '}
            {a && <span className={a.nivel === 'nada' ? undefined : a.nivel === 'grave' ? 'chamada__grave' : 'fnl-chamada__alerta'}>{a.texto}</span>}
            {a && p.apoio.length > 0 && ' · '}{p.apoio.join(' · ')}
          </span>
        </button>
        <button type="button" className={`fnl-chamada__botao${s ? ` fnl-chamada__botao--${s}` : ''}`} aria-pressed={s !== null && s !== 'presente'}
          aria-label={`${p.nome}: ${s ? NOME_STATUS[s] : 'sem marcar'}`} onClick={() => aoMarcar({ pessoaId: p.id, status: aoTocar(s, salva) })}>
          {s ? <><Icone nome={ICONE[s]} />{NOME_STATUS[s]}</> : 'Marcar falta'}
        </button>
        <button type="button" className="chamada__mais" aria-expanded={aberta} aria-label={`Mais opções: ${p.nome}`} onClick={() => aoAbrir(p.id)}><Icone nome="pontos" /></button>
      </div>
      {aberta && (
        <div className="chamada__opcoes">
          <div className="opcoes" role="group" aria-label={`Situação de ${p.nome}`}>
            {STATUS.map((x) => (
              <button key={x} type="button" className={`opcoes__item${s === x ? ' opcoes__item--marcado' : ''}`} aria-pressed={s === x}
                onClick={() => aoMarcar({ pessoaId: p.id, status: x, motivo: x === 'justificada' ? motivo.trim() || null : null })}><Icone nome={ICONE[x]} />{NOME_STATUS[x]}</button>
            ))}
            {s && <button type="button" className="opcoes__item" onClick={() => aoMarcar({ pessoaId: p.id, status: null })}>Tirar marca</button>}
          </div>
          {s === 'justificada' && (
            <label className="fnl-campo" htmlFor={`motivo-${p.id}`}>
              <span className="fnl-campo__rotulo">Motivo (opcional)</span>
              <input id={`motivo-${p.id}`} className="fnl-campo__entrada" value={motivo} onChange={(e) => setMotivo(e.target.value)} autoComplete="off"
                onBlur={() => { if ((p.motivo ?? '') !== motivo.trim()) aoMarcar({ pessoaId: p.id, status: 'justificada', motivo: motivo.trim() || null }); }} />
              <span className="fnl-campo__ajuda">Evite detalhes de saúde: “consulta” já basta.</span>
            </label>
          )}
          <Link to={`/g/${grupo}/pessoas/${p.id}`} className="voltar">Ver ficha</Link>
        </div>
      )}
    </li>
  );
});
