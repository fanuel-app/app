// Lê de novo a aba da lista de espera. Usado pelo botão da lista, por Planilhas conectadas e pela atualização automática.
import { ErroAmigavel, type SlugGrupo } from '../../core/dados/tipos';
import type { NovaEspera, RepoEspera } from '../../core/dados/tipos-espera';
import { lerChave } from '../../core/google/chave';
import { lerPlanilhaGoogle } from '../../core/google/planilhas';
import type { Planilha } from '../../core/importacao/planilha';
import { lerEspera } from './espera';

/** As pessoas da aba, ou o aviso de que não parece a aba da lista de espera. */
export function pessoasDaAba(planilha: Planilha, deRetiro = false): NovaEspera[] {
  const pessoas = lerEspera(planilha, deRetiro);
  if (!pessoas) throw new ErroAmigavel(`Não achei as colunas de nome e de ${deRetiro ? 'celular' : 'data de nascimento'}. Confira se é a aba da lista de espera.`);
  return pessoas;
}

/** Devolve quantas pessoas novas chegaram. Sem planilha conectada, não faz nada. */
export async function atualizarEspera(dados: Pick<RepoEspera, 'listaEspera' | 'guardarEspera'>, grupo: SlugGrupo, ano: number, retiroId?: string): Promise<number> {
  const { config } = await dados.listaEspera(grupo, ano, retiroId);
  if (!config.googleId) return 0;
  const chave = await lerChave();
  if (!chave) throw new ErroAmigavel('Falta a chave do Google neste aparelho. Coloque em Planilhas conectadas.');
  const p = await lerPlanilhaGoogle(chave, config.googleId, config.gid);
  return dados.guardarEspera(grupo, ano, pessoasDaAba(p.planilha, !!retiroId), p.nome, retiroId);
}
