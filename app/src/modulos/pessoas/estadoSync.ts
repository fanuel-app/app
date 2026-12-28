// Estado da sincronização nesta aba: evita rodar duas vezes ao mesmo tempo e guarda o que está esperando conferência.
import { useEffect, useSyncExternalStore } from 'react';
import { useApp } from '../../core/contexto';
import { temInscricoes } from '../../core/dados/base';
import { textoDoErro } from '../../core/erros';
import type { RepositorioDados } from '../../core/dados/repositorio';
import { ErroAmigavel, type PlanilhaConectada, type SlugGrupo } from '../../core/dados/tipos';
import { lerChave } from '../../core/google/chave';
import { lerPlanilhaGoogle } from '../../core/google/planilhas';
import { atualizarEspera } from '../inscricoes/atualizarEspera';
import { sincronizar, type ResultadoSync } from './sincronizar';

export interface EstadoSync { rodando: boolean; erro: string | null; resultado: ResultadoSync | null }
const PARADO: EstadoSync = { rodando: false, erro: null, resultado: null };
let estados: Record<string, EstadoSync> = {};
const ouvintes = new Set<() => void>();
const mudar = (id: string, e: Partial<EstadoSync>) => {
  estados = { ...estados, [id]: { ...(estados[id] ?? PARADO), ...e } };
  ouvintes.forEach((f) => f());
};
export const useEstadosSync = () => useSyncExternalStore((f) => { ouvintes.add(f); return () => { ouvintes.delete(f); }; }, () => estados);

const emCurso = new Map<string, Promise<boolean>>();

/** Devolve true se algo mudou nos dados. Chamadas simultâneas esperam a mesma execução. */
export function sincronizarAgora(dados: RepositorioDados, c: PlanilhaConectada): Promise<boolean> {
  const atual = emCurso.get(c.id);
  if (atual) return atual;
  const p = (async () => {
    mudar(c.id, { rodando: true, erro: null });
    try {
      const chave = await lerChave();
      if (!chave) throw new ErroAmigavel('A chave do Google não está neste aparelho.');
      const resultado = await sincronizar(dados, c, (id, gid) => lerPlanilhaGoogle(chave, id, gid));
      mudar(c.id, { resultado });
      return resultado.novas + resultado.atualizadas + resultado.esperando > 0 || !c.inscricoesConferidas;
    } catch (e) {
      mudar(c.id, { erro: textoDoErro(e, 'Tente de novo em alguns minutos.') });
      return false;
    } finally {
      mudar(c.id, { rodando: false });
      emCurso.delete(c.id);
    }
  })();
  emCurso.set(c.id, p);
  return p;
}

const INTERVALO = 5 * 60_000;
const ultima = new Map<SlugGrupo, number>();

/** Com o app aberto e visível, atualiza ao abrir e a cada 5 minutos. Só para quem pode editar as pessoas do grupo. */
export function useSincronizacaoAutomatica(grupo: SlugGrupo, pode: boolean) {
  const { dados, anos, atualizarEstado } = useApp();
  useEffect(() => {
    if (!pode) return;
    const rodar = async () => {
      if (document.visibilityState !== 'visible' || Date.now() - (ultima.get(grupo) ?? 0) < INTERVALO) return;
      ultima.set(grupo, Date.now());
      try {
        if (!(await lerChave())) return;
        let mudou = false;
        for (const c of await dados.planilhasConectadas(grupo)) mudou = (await sincronizarAgora(dados, c)) || mudou;
        // A lista de espera: uma planilha à parte, sem nada para conferir.
        for (const ano of temInscricoes(grupo) ? anos : []) {
          try { mudou = (await atualizarEspera(dados, grupo, ano)) > 0 || mudou; } catch (e) { console.warn(e); }
        }
        if (mudou) await atualizarEstado();
      } catch { /* navegador sem armazenamento: fica o botão manual */ }
    };
    void rodar();
    const t = setInterval(rodar, 60_000);
    document.addEventListener('visibilitychange', rodar);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', rodar); };
  }, [dados, anos, atualizarEstado, grupo, pode]);
}
