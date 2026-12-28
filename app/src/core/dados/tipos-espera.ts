// Lista de espera da turma (tela Inscrições).
import type { SlugGrupo } from './tipos';

export interface PessoaEspera {
  id: string;
  /** Linha na planilha: é a ordem da fila. */
  linha: number;
  nome: string;
  dataNascimento: string | null;
  /** O que a pessoa escreveu como nascimento e não deu para ler. */
  nascimentoEscrito: string | null;
  telefone: string | null;
  responsavelNome: string | null;
  responsavelTelefone: string | null;
  chamadaEm: string | null;
}
export type NovaEspera = Omit<PessoaEspera, 'id' | 'chamadaEm'>;

export interface ConfigEspera {
  vagas: number | null;
  /** O formulário principal, que vai na mensagem de quem é chamado. */
  linkFormulario: string | null;
  /** Textos de chamada escritos por quem usa; `null`: o padrão do app. */
  mensagemResponsavel: string | null;
  mensagemParticipante: string | null;
  googleId: string | null;
  gid: number | null;
  nomePlanilha: string | null;
  lidaEm: string | null;
}
export interface Espera { config: ConfigEspera; pessoas: PessoaEspera[] }

export interface RepoEspera {
  listaEspera(grupo: SlugGrupo, ano: number): Promise<Espera>;
  salvarEspera(grupo: SlugGrupo, ano: number, mudancas: Partial<ConfigEspera>): Promise<void>;
  /** Junta o que veio da planilha, sem perder quem já foi chamado. Devolve quantos são novos. */
  guardarEspera(grupo: SlugGrupo, ano: number, pessoas: NovaEspera[], nomePlanilha: string): Promise<number>;
  /** `dia: null` desmarca. */
  marcarChamada(id: string, dia: string | null): Promise<void>;
  /** `tirar: false` volta atrás. */
  tirarDaEspera(id: string, tirar: boolean): Promise<void>;
}
