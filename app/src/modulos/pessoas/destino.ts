// Para onde vão as respostas de uma importação (que formulário é, ano, retiro) e como descrever uma importação feita.
import { useEffect, useState } from 'react';
import { useApp } from '../../core/contexto';
import { NOME_PARTICIPANTE, doGrupo, type PedidoImportacao, type ResumoImportacao, type RetiroInfo, type SlugGrupo, type TipoFormulario } from '../../core/dados/tipos';

/** Para onde vão as respostas: que formulário é, o ano e (nos retiros) qual retiro. */
export interface Destino {
  tipo: TipoFormulario;
  ano: number;
  /** Retiro escolhido; 'novo' = ainda não está no app. */
  retiroId: string;
  retiroNome: string;
  retiroData: string;
  como: 'participante' | 'servo';
}

export const destinoInicial = (ano: number): Destino => ({ tipo: 'turma', ano, retiroId: '', retiroNome: '', retiroData: '', como: 'participante' });

export const destinoPronto = (d: Destino) =>
  d.tipo !== 'retiro' || (d.retiroId === 'novo' ? d.retiroNome.trim().length > 1 && !!d.retiroData : !!d.retiroId);

/** O pedaço do pedido de importação que diz para onde vão as respostas. */
export const pedidoDoDestino = (d: Destino): Pick<PedidoImportacao, 'tipo' | 'ano' | 'retiro' | 'retiroNovo'> => ({
  tipo: d.tipo, ano: d.ano,
  retiro: d.tipo === 'retiro' && d.retiroId !== 'novo' ? { eventoId: d.retiroId, tipo: d.como } : null,
  retiroNovo: d.tipo === 'retiro' && d.retiroId === 'novo' ? { nome: d.retiroNome.trim(), data: d.retiroData, tipo: d.como } : null,
});

/** Frase que diz onde as pessoas entram (no passo Confirmar). */
export function textoDestino(d: Destino, grupo: SlugGrupo, retiros: RetiroInfo[]): string {
  if (d.tipo === 'servos') return `As pessoas entram na equipe ${doGrupo(grupo)} em ${d.ano}, como servos, ainda sem ministério.`;
  if (d.tipo === 'retiro') {
    const nome = d.retiroId === 'novo' ? d.retiroNome.trim() : retiros.find((r) => r.id === d.retiroId)?.nome ?? '';
    return `As pessoas entram no retiro ${nome} de ${d.ano}, como ${d.como === 'servo' ? 'servos' : 'participantes'}.`;
  }
  return `As pessoas entram como ${NOME_PARTICIPANTE[grupo].varios.toLowerCase()} ${doGrupo(grupo)} em ${d.ano}.`;
}

/** Retiros do grupo no ano escolhido (para o seletor). */
export function useRetiros(grupo: SlugGrupo, ano: number): RetiroInfo[] {
  const { dados, versao } = useApp();
  const [retiros, setRetiros] = useState<RetiroInfo[]>([]);
  useEffect(() => { dados.retiros().then((r) => setRetiros(r.filter((x) => x.grupo === grupo && x.ano === ano))); }, [dados, versao, grupo, ano]);
  return retiros;
}

const NOME_HISTORICO: Record<string, string> = {
  historico_divisoes: 'salinhas e células', historico_situacao: 'quem saiu e quem crismou', historico_presencas: 'presenças', historico_retiros: 'retiros',
};
/** "turma de 2026", "retiro Kerigma 2026", "servos de 2026", "histórico de presenças 2025". */
export function descreverImportacao(i: ResumoImportacao): string {
  if (i.tipo === 'retiro') return `retiro ${i.retiro ?? ''} ${i.ano}`.replace('  ', ' ');
  if (i.tipo === 'servos') return `servos de ${i.ano}`;
  if (i.tipo.startsWith('historico_')) return `histórico de ${NOME_HISTORICO[i.tipo]} ${i.ano}`;
  return `turma de ${i.ano}`;
}

