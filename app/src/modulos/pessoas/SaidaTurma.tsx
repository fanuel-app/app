import { useState } from 'react';
import { Aviso, Botao } from '../../design-system/componentes';
import { useApp } from '../../core/contexto';
import { textoDoErro } from '../../core/erros';
import { hojeIso } from '../../core/datas';
import { TURMA_DO_GRUPO, type Ficha, type SlugGrupo } from '../../core/dados/tipos';
import { podeMarcarSaida, podeVerFaltas } from '../../core/permissoes/perfis';
import { plural } from '../../core/plural';
import { formatarData } from './formato';

const MOTIVOS = ['Horário ou treino', 'Mudou de cidade', 'Não quis continuar', 'Muitas faltas', 'Saúde ou família', 'Não informou'];

/** Marcar que saiu da turma (saiu ou intercâmbio), com data e motivo, e voltar. Sempre dá para desfazer.
 * No intercâmbio o motivo é o próprio intercâmbio, e o app guarda quantas faltas a pessoa tinha até o dia da saída.
 * Só existe onde a turma é matrícula da Crisma (crismando do ano escolhido). Marcar e voltar: só a secretaria do grupo;
 * o aviso de quem saiu aparece também para quem vê as faltas (coordenação geral do grupo e do Fanuel). */
export function SaidaTurma({ ficha, grupo, aoMudar }: { ficha: Ficha; grupo: SlugGrupo; aoMudar: () => Promise<void> }) {
  const { dados, ano, perfil } = useApp();
  const [aberto, setAberto] = useState(false);
  const [tipo, setTipo] = useState<'saiu' | 'intercambio'>('saiu');
  const [data, setData] = useState(hojeIso().startsWith(String(ano)) ? hojeIso() : `${ano}-12-31`);
  const [motivo, setMotivo] = useState('');
  const [outro, setOutro] = useState('');
  const [erro, setErro] = useState<string | null>(null);
  const [salvando, setSalvando] = useState(false);
  const t = ficha.turma;
  if (!perfil || TURMA_DO_GRUPO[grupo] !== 'matricula_crisma' || !t || t.situacao === 'crismado' || !podeVerFaltas(perfil, grupo)) return null;
  const pode = podeMarcarSaida(perfil, grupo);

  const fazer = async (f: () => Promise<void>) => {
    setErro(null); setSalvando(true);
    try { await f(); setAberto(false); await aoMudar(); } catch (e) { setErro(textoDoErro(e, 'Não deu certo. Tente de novo.')); } finally { setSalvando(false); }
  };
  const salvar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!data) { setErro('Escolha o dia em que a pessoa saiu.'); return; }
    if (data > hojeIso()) { setErro('O dia está no futuro.'); return; }
    const intercambio = tipo === 'intercambio';
    void fazer(() => dados.marcarSaida(ficha.id, grupo, ano, { intercambio, data, motivo: intercambio ? null : motivo === 'outro' ? outro : motivo || null }));
  };

  if (t.situacao === 'saiu') {
    return (
      <Aviso tipo="info" titulo={`${t.intercambio ? 'Saiu para intercâmbio' : 'Saiu da turma'}${t.data ? ` em ${formatarData(t.data)}` : ''}`}
        acao={pode ? <Botao variante="secundario" disabled={salvando} onClick={() => fazer(() => dados.voltarParaTurma(ficha.id, grupo, ano))}>Voltar para a turma</Botao> : undefined}>
        {erro ?? (t.intercambio
          ? (t.faltas != null ? `Tinha ${plural(t.faltas, 'falta', 'faltas')} até o dia em que saiu.` : 'Faltas até a saída: não registradas.')
          : t.motivo ? `Motivo: ${t.motivo}` : 'Sem motivo informado.')}
      </Aviso>
    );
  }
  if (!pode) return null;
  if (!aberto) return <Botao variante="discreto" className="importar__baixar" onClick={() => setAberto(true)}>Marcar que saiu</Botao>;
  return (
    <form className="cartao" onSubmit={salvar}>
      <h2 className="titulo-3" style={{ margin: 0 }}>Marcar que saiu</h2>
      <p className="apoio">A pessoa sai da turma de {ano}, da chamada e das faltas. A ficha e o histórico continuam.</p>
      {erro && <Aviso tipo="erro" titulo={erro} />}
      <div className="opcoes" role="group" aria-label="Como saiu">
        {([['saiu', 'Saiu'], ['intercambio', 'Intercâmbio']] as const).map(([v, n]) => (
          <button key={v} type="button" className={`opcoes__item${tipo === v ? ' opcoes__item--marcado' : ''}`} aria-pressed={tipo === v} onClick={() => setTipo(v)}>{n}</button>
        ))}
      </div>
      <label className="fnl-campo" htmlFor="saida-data"><span className="fnl-campo__rotulo">Dia em que saiu</span>
        <input id="saida-data" type="date" className="fnl-campo__entrada" max={hojeIso()} value={data} onChange={(e) => setData(e.target.value)} /></label>
      {tipo === 'intercambio' ? (
        <p className="apoio">O app guarda quantas faltas a pessoa tinha até esse dia, para quando ela voltar.</p>
      ) : <>
      <label className="fnl-campo" htmlFor="saida-motivo"><span className="fnl-campo__rotulo">Motivo (opcional)</span>
        <select id="saida-motivo" className="fnl-campo__entrada" value={motivo} onChange={(e) => setMotivo(e.target.value)}>
          <option value="">Não informado</option>{MOTIVOS.map((m) => <option key={m} value={m}>{m}</option>)}<option value="outro">Outro</option>
        </select></label>
      {motivo === 'outro' && <label className="fnl-campo" htmlFor="saida-outro"><span className="fnl-campo__rotulo">Qual?</span><input id="saida-outro" className="fnl-campo__entrada" value={outro} onChange={(e) => setOutro(e.target.value)} /></label>}
      </>}
      <div className="formulario__acoes"><Botao type="submit" disabled={salvando}>Marcar que saiu</Botao><Botao variante="discreto" onClick={() => setAberto(false)}>Cancelar</Botao></div>
    </form>
  );
}
