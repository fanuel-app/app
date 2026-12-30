// Lista de espera: da turma (tela Inscrições) ou de um retiro (tela Retiros).
import type { SlugGrupo } from './tipos';

export interface PessoaEspera {
  id: string;
  /** Linha na planilha: é a ordem da fila. */
  linha: number;
  nome: string;
  dataNascimento: string | null;
  genero: 'feminino' | 'masculino' | null;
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
  /** Só em retiro: das vagas, quantas são para meninas. `null`: não divide. */
  vagasFemininas: number | null;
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
/** `retiro: null`: a lista da turma do ano. */
export type EsperaConectada = ConfigEspera & { ano: number; retiro: { id: string; nome: string } | null };

/** `eventoId`: a lista de um retiro; sem ele, a da turma. */
export interface RepoEspera {
  listaEspera(grupo: SlugGrupo, ano: number, eventoId?: string): Promise<Espera>;
  salvarEspera(grupo: SlugGrupo, ano: number, mudancas: Partial<ConfigEspera>, eventoId?: string): Promise<void>;
  /** Junta o que veio da planilha, sem perder quem já foi chamado. Devolve quantos são novos. */
  guardarEspera(grupo: SlugGrupo, ano: number, pessoas: NovaEspera[], nomePlanilha: string, eventoId?: string): Promise<number>;
  /** As listas do grupo com planilha conectada, de todos os anos. */
  esperasConectadas(grupo: SlugGrupo): Promise<EsperaConectada[]>;
  /** `dia: null` desmarca. */
  marcarChamada(id: string, dia: string | null): Promise<void>;
  /** `tirar: false` volta atrás. */
  tirarDaEspera(id: string, tirar: boolean): Promise<void>;
}
