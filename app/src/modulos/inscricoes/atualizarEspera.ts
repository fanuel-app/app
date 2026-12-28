// Lê de novo a aba da lista de espera. Usado pelo botão da lista, por Planilhas conectadas e pela atualização automática.
import { temInscricoes } from '../../core/dados/base';
import type { RepositorioDados } from '../../core/dados/repositorio';
import { ErroAmigavel, type SlugGrupo } from '../../core/dados/tipos';
import type { ConfigEspera, NovaEspera, RepoEspera } from '../../core/dados/tipos-espera';
import { lerChave } from '../../core/google/chave';
import { lerPlanilhaGoogle } from '../../core/google/planilhas';
import type { Planilha } from '../../core/importacao/planilha';
import { lerEspera } from './espera';

/** As pessoas da aba, ou o aviso de que não parece a aba da lista de espera. */
export function pessoasDaAba(planilha: Planilha): NovaEspera[] {
  const pessoas = lerEspera(planilha);
  if (!pessoas) throw new ErroAmigavel('Não achei as colunas de nome e de data de nascimento. Confira se é a aba da lista de espera.');
  return pessoas;
}

export type EsperaConectada = ConfigEspera & { ano: number };

/** As listas de espera com planilha conectada, de todos os anos. */
export async function esperasConectadas(dados: RepositorioDados, grupo: SlugGrupo, anos: number[]): Promise<EsperaConectada[]> {
  if (!temInscricoes(grupo)) return [];
  const listas = await Promise.all(anos.map(async (ano) => ({ ...(await dados.listaEspera(grupo, ano)).config, ano })));
  return listas.filter((x) => x.googleId);
}

/** Devolve quantas pessoas novas chegaram. Sem planilha conectada, não faz nada. */
export async function atualizarEspera(dados: RepoEspera | RepositorioDados, grupo: SlugGrupo, ano: number): Promise<number> {
  const { config } = await dados.listaEspera(grupo, ano);
  if (!config.googleId) return 0;
  const chave = await lerChave();
  if (!chave) throw new ErroAmigavel('Falta a chave do Google neste aparelho. Coloque em Planilhas conectadas.');
  const p = await lerPlanilhaGoogle(chave, config.googleId, config.gid);
  return dados.guardarEspera(grupo, ano, pessoasDaAba(p.planilha), p.nome);
}
