// Para onde vão as respostas de uma planilha (que formulário é, ano, retiro) e como descrever uma importação feita.
import { useEffect, useState } from 'react';
import { useApp } from '../../core/contexto';
import { retiroComVagas } from '../../core/dados/base';
import { type ResumoImportacao, type RetiroInfo, type SlugGrupo, type TipoFormulario } from '../../core/dados/tipos';

/** Para onde vão as respostas: que formulário é, o ano e (nos retiros) qual retiro. */
export interface Destino {
  tipo: TipoFormulario | 'espera';
  ano: number;
  /** Retiro escolhido; 'novo' = ainda não está no app. */
  retiroId: string;
  retiroNome: string;
  retiroData: string;
  como: 'participante' | 'servo';
}

export const destinoInicial = (ano: number): Destino => ({ tipo: 'turma', ano, retiroId: '', retiroNome: '', retiroData: '', como: 'participante' });

/** A lista de espera é de um retiro (Persê, GOFF) ou da turma (Crisma)? */
export const esperaDeRetiro = (grupo: SlugGrupo, d: Destino) => d.tipo === 'espera' && retiroComVagas(grupo);

export const destinoPronto = (grupo: SlugGrupo, d: Destino) =>
  esperaDeRetiro(grupo, d) ? !!d.retiroId && d.retiroId !== 'novo' : d.tipo !== 'retiro' || (d.retiroId === 'novo' ? d.retiroNome.trim().length > 1 && !!d.retiroData : !!d.retiroId);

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

