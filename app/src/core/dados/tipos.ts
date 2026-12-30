// Tipos de domínio compartilhados pelas telas. Vocabulário do docs/glossario.md.

export type SlugGrupo = 'perse' | 'crisma' | 'goff' | 'master' | 'inter' | 'acorda';

export const GRUPOS: { slug: SlugGrupo; nome: string; dia: string }[] = [
  { slug: 'perse', nome: 'Persê', dia: 'terça' },
  { slug: 'crisma', nome: 'Crisma', dia: 'domingo' },
  { slug: 'goff', nome: 'Goff', dia: 'quinta' },
  { slug: 'master', nome: 'Master', dia: 'quarta' },
  { slug: 'inter', nome: 'Inter', dia: 'terça' },
  { slug: 'acorda', nome: 'Acorda', dia: 'fim de semana' },
];

/** Módulos de tela que cada grupo usa. A chamada (presença nos encontros) existe só na Crisma.
 *  Inter e Acorda vão ter telas próprias; por enquanto usam só a aba Servos. */
const MODULOS_DO_GRUPO: Record<SlugGrupo, ('chamada' | 'pessoas' | 'equipe')[]> = {
  perse: ['pessoas', 'equipe'],
  crisma: ['chamada', 'pessoas', 'equipe'],
  goff: ['pessoas', 'equipe'],
  master: ['pessoas', 'equipe'],
  inter: ['equipe'],
  acorda: ['equipe'],
};
export const temChamada = (g: SlugGrupo) => MODULOS_DO_GRUPO[g].includes('chamada');
/** Só a aba Servos: sem Início, Cronograma, Participantes nem Retiros. */
export const soServos = (g: SlugGrupo) => !MODULOS_DO_GRUPO[g].includes('pessoas');

/** O dia da semana em que o grupo se encontra ("terça"). Inter e Acorda: sem encontros no cronograma. */
export const diaDoEncontro = (g: SlugGrupo): string | null => (soServos(g) ? null : GRUPOS.find((x) => x.slug === g)!.dia);

/** "da Crisma", "do Goff": nome do grupo com a preposição certa. */
export function doGrupo(slug: SlugGrupo): string {
  const feminino: SlugGrupo[] = ['perse', 'crisma', 'inter'];
  return `${feminino.includes(slug) ? 'da' : 'do'} ${nomeDoGrupo(slug)}`;
}

/** Como o nome do grupo se escreve na fonte própria dele (faixa do grupo e capa do carômetro). */
export const NOME_EXIBIDO: Record<SlugGrupo, string> = { perse: 'persê', crisma: 'crisma', goff: 'GOFF', master: 'MASTER', inter: 'inter', acorda: 'ACORDA' };

/** "Retiro Kerigma", sem repetir a palavra em "Retiro 1º semestre". */
export const tituloDoRetiro = (nome: string) => (/^retiro\b/i.test(nome) ? nome : `Retiro ${nome}`);
/** Para escrever depois da palavra "retiro": "Retiro de férias" vira "de férias". */
export const depoisDeRetiro = (nome: string) => nome.replace(/^retiro\s+/i, '');
export function nomeDoGrupo(slug: SlugGrupo): string {
  return GRUPOS.find((g) => g.slug === slug)?.nome ?? slug;
}

/** Configuração por grupo e ano (coluna grupos.config). Regras do grupo vivem aqui, não nas telas. */
export interface ConfigGrupo {
  /** Quem é da turma deste grupo é considerado desta paróquia. */
  paroquia?: string;
  limite_faltas?: number;
  chamada_por?: 'casa' | 'salinha' | 'celula' | 'turma';
  /** Ministérios que, além da coordenação geral, montam as salinhas. */
  salinhas_montadas_por?: string[];
  retiro_conta_como_encontro?: boolean;
  alertas_faltas?: { seguidas?: number; faixas?: number[] };
  modulos?: string[];
  /** Quem vai a retiro já se inscreveu no grupo: no histórico, um nome só parecido e não confirmado fica de fora. */
  retiro_com_inscricao?: boolean;
  /** Os retiros têm limite de vagas e lista de espera. */
  retiro_com_vagas?: boolean;
  /** Retiros (pela série) em que as famílias podem ser as próprias células. */
  familias_pelas_celulas?: string[];
  /** Fora desses retiros, os pais de família ficam longe de quem é da mesma célula. */
  pais_longe_da_celula?: boolean;
  /** Como as escalas dos retiros começam. Cada retiro muda as suas. */
  escalas_padrao?: {
    sem_intercessao_noturna?: boolean;
    /** Só no retiro deste semestre. */
    ronda_noturna_no_semestre?: 1 | 2;
    /** `quem`: tipo do ministério ou função do retiro. `dia`: 0 = primeiro. `escala`: nome da escala. */
    regras: { quem: string; dia?: number; tipo: TipoRegraDaEscala; escala?: string }[];
  };
  /** Como o credenciamento dos retiros começa. Sem isto: por letras e sem o aviso de remédio. Cada retiro muda o seu. */
  credenciamento_padrao?: { por?: 'letra' | 'casa'; avisa_remedio?: boolean };
  /** A partir deste ano, falta justificada também conta como falta. */
  justificada_conta_desde?: number;
  /** A partir deste ano, quem já está na turma também é conferido na tela Inscrições (dado faltando, ficha repetida). */
  conferir_inscricoes_desde?: number;
  /** Dias em volta do encontro em que um feriado também é avisado: -2 e 1 são a sexta e a segunda de um domingo. */
  feriados_perto?: number[];
}

export interface ResumoGrupo {
  grupo: SlugGrupo;
  ano: number;
  participantesAtivos: number;
  sairam: number;
  servos: number;
  presencaMediaRecente: number | null; // 0–1, últimos 4 encontros
  emRisco: number; // acima do limite de faltas
  /** A próxima data do cronograma, ou a que está acontecendo. Reunião não entra. */
  proximaData: Pick<DataDoCronograma, 'id' | 'tipo' | 'data' | 'dataFim' | 'nome' | 'conteudo' | 'pregador'> | null;
}

export interface EstadoDados {
  pessoas: number;
  presencas: number;
  vazio: boolean;
}

export type Recomendacao = 'continuar' | 'trocar_grupo' | 'trocar_ministerio' | 'pausar';
export const NOME_RECOMENDACAO: Record<Recomendacao, string> = {
  continuar: 'Continuar', trocar_grupo: 'Trocar de grupo', trocar_ministerio: 'Trocar de ministério', pausar: 'Pausar',
};
export type PapelEquipe = 'coord_geral_fanuel' | 'coord_geral' | 'coord_ministerio' | 'servo';
export const NOME_PAPEL: Record<PapelEquipe, string> = {
  coord_geral_fanuel: 'Coordenação geral do Fanuel', coord_geral: 'Coordenação geral', coord_ministerio: 'Coordenação de ministério', servo: 'Servo',
};

/** Um servo num grupo no ano (uma pessoa pode ter várias linhas, uma por grupo). */
export interface ServicoNoGrupo {
  grupo: SlugGrupo;
  papel: PapelEquipe;
  ministerios: string[];
  avaliacao: { recomendacao: Recomendacao; pontosFortes: string | null; aDesenvolver: string | null; observacao: string | null } | null;
}
export interface ServoResumo {
  pessoaId: string;
  nome: string;
  idade: number | null;
  servicos: ServicoNoGrupo[];
}

// ---------- Filtros por histórico ("caminho do servo") ----------
export interface RetiroInfo {
  id: string; chave: string; grupo: SlugGrupo; serie: string; nome: string; ano: number; data: string; dataFim: string | null;
  participantes: number; servos: number; intercessores: number; familias: number;
  /** As escalas deste retiro já foram configuradas (dá para copiar para outro). */
  temEscalas: boolean;
}

export type StatusInscricaoRetiro = 'inscrito' | 'confirmado' | 'lista_espera' | 'cancelado';
/** Quem se inscreveu num retiro, ou é da turma e ainda não se inscreveu. */
export interface PessoaNoRetiro {
  id: string; nome: string; nomeBusca: string; idade: number | null; dataNascimento: string | null; genero: 'feminino' | 'masculino' | null; telefone: string | null;
  responsaveis: ResponsavelEntrada[];
  observacoes: string | null;
  /** O que respondeu na inscrição deste retiro. */
  respostas: RespostaInscricao[];
  /** Tinha se inscrito e cancelou. */
  cancelou: boolean;
}
/** Como a ficha nova entra no grupo. `convidado`: só a ficha, sem turma nem equipe. */
export type ComoEntra = 'participante' | 'servo' | 'convidado';

export const PAI_DE_FAMILIA = 'Pai de família';
/** Funções que só existem em retiro. As outras são os ministérios do grupo. */
export const FUNCOES_DE_RETIRO = ['Cozinha', 'Intercessão', 'Limpeza', PAI_DE_FAMILIA, 'Pregação'] as const;
/** O que alguém faz no retiro: um ministério do grupo (`ministerioId`) ou uma função só do retiro. */
export interface FuncaoNoRetiro { ministerioId: string | null; nome: string }
export interface ServoNoRetiro {
  id: string; nome: string; idade: number | null; genero: 'feminino' | 'masculino' | null; funcoes: FuncaoNoRetiro[];
  /** Não é da equipe do grupo no ano. */
  convidado: boolean;
  /** Grupos em que serve no ano. */
  serveEm: SlugGrupo[];
}
/** Alguém na equipe do retiro, com o que faz. `funcoes: null` = fora da equipe. */
export interface LugarNoRetiro { pessoaId: string; funcoes: FuncaoNoRetiro[] | null }
/** Pessoa achada na busca de convidados. */
export interface PessoaParaRetiro { id: string; nome: string; idade: number | null; serveEm: SlugGrupo[] }
export interface RetiroComInscritos {
  id: string; grupo: SlugGrupo; ano: number; nome: string; data: string; dataFim: string | null;
  inscritos: PessoaNoRetiro[];
  /** Cancelaram e responderam o formulário de novo: alguém decide se voltam. */
  voltaram: { id: string; nome: string }[];
  /** Quem é da turma e não se inscreveu. Null nos grupos sem turma fixa. */
  semInscricao: PessoaNoRetiro[] | null;
  equipe: ServoNoRetiro[];
  serie: string | null;
  /** Quantas famílias o retiro tem. */
  familias: number;
  /** Quantas escalas foram montadas. */
  escalas: number;
  /** Quantos inscritos já chegaram. */
  chegaram: number;
}

/** Como as mesas do credenciamento se dividem. `inicios`: por letra, a primeira letra de cada mesa. */
export interface ConfigCredenciamento { por: 'letra' | 'casa'; inicios: string[]; /** A mesa vê quem tem remédio, sem dizer qual. */ avisaRemedio: boolean }
/** O que está marcado para um inscrito no credenciamento. */
export interface MarcaCredenciamento {
  chegou: boolean;
  /** Não passa no credenciamento: chega direto na casa de retiro, no dia `chegaDia` (0 = primeiro; null = não se sabe). */
  vaiDireto: boolean; chegaDia: number | null;
  faltaAutorizacao: boolean; pagamentoPendente: boolean;
  /** Sai mais cedo ou volta com os pais: não conta nos ônibus da volta. */
  naoVoltaDeOnibus: boolean;
  /** O que a mesa precisa saber: "sai domingo às 12h". */
  recado: string | null;
}
export const SEM_MARCA: MarcaCredenciamento = { chegou: false, vaiDireto: false, chegaDia: null, faltaAutorizacao: false, pagamentoPendente: false, naoVoltaDeOnibus: false, recado: null };
/** Inscrito no retiro, ou quem se inscreveu e cancelou (`cancelou`). */
export interface PessoaNoCredenciamento extends PessoaNoRetiro, MarcaCredenciamento { /** `numero`: a posição na lista de famílias do retiro, a partir de 1. */ familia: { numero: number; nome: string } | null; casa: string | null }
/** `config: null` = ninguém mudou, vale o padrão do grupo. */
export interface Credenciamento { config: ConfigCredenciamento | null; pessoas: PessoaNoCredenciamento[] }

/** Participante ou servo, com o que conta para montar as famílias. */
export interface PessoaDaFamilia {
  id: string; nome: string; idade: number | null; nasc: string | null; genero: 'feminino' | 'masculino' | null; escola: string | null;
  /** Número da célula em que participa; para o servo, da que conduz. */
  celula: number | null;
  familiaId: string | null;
}
/** `pai`: é pai ou mãe de família. Líder de célula é por padrão, até alguém desmarcar. */
export interface ServoDaFamilia extends PessoaDaFamilia { pai: boolean }
/** `idadeDe` e `idadeAte`: só quando as famílias foram montadas por intervalo de idade. */
export interface FamiliaDoRetiro { id: string; nome: string; idadeDe: number | null; idadeAte: number | null }
export interface FamiliasDoRetiro {
  familias: FamiliaDoRetiro[];
  participantes: PessoaDaFamilia[];
  /** A equipe do retiro. */
  servos: ServoDaFamilia[];
}
/** Uma família com todos dentro (participantes e pais), para guardar ou desfazer. */
export interface FamiliaComPessoas extends FamiliaDoRetiro { pessoas: string[] }

/** Um momento ou um horário, num lugar. `dia` conta do primeiro dia do retiro (0). `inicio` e `fim` são minutos desde a meia-noite desse dia: 1560 é 2h, ainda na noite dele. */
export interface TurnoDaEscala {
  id: string; dia: number; inicio: number; fim: number;
  /** O momento: "Jantar". Com ele, `inicio` e `fim` só dão a ordem e não aparecem. Sem nome, é hora marcada. */
  nome: string | null;
  lugar: string | null;
  pessoas: number; pontos: number;
  /** Lugar só de homens ou só de mulheres. */
  genero: 'feminino' | 'masculino' | null;
  /** Quem está no turno. Menos gente que `pessoas` = lugar vazio. */
  quem: string[];
}
export interface EscalaDoRetiro { id: string; nome: string; /** Este retiro tem esta escala. */ ligada: boolean; turnos: TurnoDaEscala[] }
/**
 * "so": só faz a escala; "nao": não faz; "fora": fica fora de todas; "sem_madrugada": à noite, só a partir das 5h;
 * "max_retiro" e "max_dia": no máximo `valor` escalas; "exclui": quem faz `escalaId` não faz `outraEscalaId`; "seguidas": não pega dois momentos seguidos;
 * "descanso": quem fica na madrugada não pega outra na mesma noite nem no café da manhã; "genero": respeita os lugares só de homens e só de mulheres.
 */
export type TipoRegraDaEscala = 'so' | 'nao' | 'fora' | 'sem_madrugada' | 'max_retiro' | 'max_dia' | 'exclui' | 'seguidas' | 'descanso' | 'genero';
/** Vale para quem tem a função no retiro; `funcao: null` = todos. `dia: null` = todos os dias. */
export interface RegraDaEscala {
  id: string; funcao: FuncaoNoRetiro | null; dia: number | null; tipo: TipoRegraDaEscala;
  /** Em "so", "nao" e "exclui". */
  escalaId: string | null;
  /** Só em "exclui". */
  outraEscalaId: string | null;
  /** Só em "max_retiro" e "max_dia". */
  valor: number | null;
}
export interface EscalasDoRetiro {
  escalas: EscalaDoRetiro[]; regras: RegraDaEscala[];
  montada: boolean;
}

/** Grupos que têm retiros próprios. A Inter não tem retiro próprio: intercede nos retiros de todos. */
export const GRUPOS_COM_RETIRO: SlugGrupo[] = ['perse', 'crisma', 'goff', 'master'];

/** "qualquer" = qualquer retiro daquele grupo naquele ano. */
export type Condicao =
  /** `ano: null` = crismou em qualquer ano. */
  | { tipo: 'crismou'; ano: number | null }
  | { tipo: 'conduziu_celula'; ano: number }
  /** Em quantos retiros do grupo, no ano, a pessoa participou ou serviu (ex.: [2] = nos dois; [1, 2] = em pelo menos um; [0] = em nenhum).
   *  Pela quantidade e não pelo nome, porque os nomes dos retiros mudam todo ano (menos os da Crisma). */
  | { tipo: 'participou_retiros' | 'serviu_retiros'; grupo: SlugGrupo; quantos: number[]; ano: number }
  /** Frequentou uma célula do grupo no ano (sem ser líder). */
  | { tipo: 'na_celula'; grupo: SlugGrupo; ano: number }
  | { tipo: 'na_equipe'; grupo: SlugGrupo; ano: number }
  /** Não está em nenhuma equipe no ano. */
  | { tipo: 'sem_equipe'; ano: number }
  /** Pelo nome do ministério, para juntar o mesmo ministério de vários grupos (ex.: todas as Secretarias). */
  | { tipo: 'no_ministerio'; grupo: SlugGrupo | 'todos'; ministerio: string; ano: number }
  /** Antigas (um retiro pelo nome). Filtros guardados antes viram `participou_retiros`/`serviu_retiros` ao abrir (ver `atualizarCondicao`). */
  | { tipo: 'participou' | 'serviu' | 'nao_participou' | 'nao_serviu'; grupo: SlugGrupo; serie: string | 'qualquer'; ano: number };

/** A pessoa precisa atender todas as condições, ou pelo menos uma. */
export type ModoFiltro = 'todas' | 'alguma';

/** Filtro guardado com nome. Fica no banco, para todo o Núcleo. */
export interface FiltroSalvo { id: string; nome: string; condicoes: Condicao[]; modo: ModoFiltro }

export interface PessoaFiltrada {
  pessoaId: string;
  nome: string;
  idade: number | null;
  anoCrisma: number | null;
  gruposNoAno: SlugGrupo[]; // equipes em que serve no ano escolhido no app
  telefone: string | null;
  /** Grupo em que a ficha abre: onde serve no ano ativo, senão o último grupo por onde passou. */
  grupo: SlugGrupo;
}

// ---------- Pessoas (P1) ----------

/** Onde ficam os participantes de cada grupo no ano. A Crisma tem matrícula própria (status, saída, crismado). */
export const TURMA_DO_GRUPO: Record<SlugGrupo, 'matricula_crisma' | 'participantes'> = {
  perse: 'participantes', crisma: 'matricula_crisma', goff: 'participantes', master: 'participantes', inter: 'participantes', acorda: 'participantes',
};
/** Como chamar quem participa do grupo (nas telas). */
export const NOME_PARTICIPANTE: Record<SlugGrupo, { um: string; varios: string }> = {
  perse: { um: 'Participante', varios: 'Participantes' }, crisma: { um: 'Crismando', varios: 'Crismandos' },
  goff: { um: 'Participante', varios: 'Participantes' }, master: { um: 'Participante', varios: 'Participantes' },
  inter: { um: 'Participante', varios: 'Participantes' }, acorda: { um: 'Voluntário', varios: 'Voluntários' },
};

export interface ResponsavelEntrada { nome: string; parentesco?: string | null; telefone?: string | null }

/** Dados de uma ficha para criar ou atualizar (formulário e importação usam o mesmo formato). */
export interface PessoaEntrada {
  nome: string;
  apelido?: string | null;
  dataNascimento?: string | null; // AAAA-MM-DD
  telefone?: string | null; // só dígitos, com DDD
  genero?: 'feminino' | 'masculino' | null;
  escola?: string | null;
  bairro?: string | null;
  rua?: string | null;
  paroquia?: string | null;
  batizado?: boolean | null;
  batismoParoquia?: string | null;
  primeiraComunhao?: boolean | null;
  comunhaoParoquia?: string | null;
  observacoes?: string | null;
  /** Código do arquivo da foto no Drive. A imagem nunca é guardada pelo app: o carômetro mostra a miniatura direto do Drive. */
  fotoDriveId?: string | null;
  cpf?: string | null; // só dígitos
  responsaveis?: ResponsavelEntrada[]; // até 2, na ordem
  consentimentoDados?: boolean | null;
  consentimentoImagem?: boolean | null;
}

/** "turma" = crismando (Crisma) ou inscrito no grupo (outros); "equipe" = servo; "retiro" = participou de um retiro do grupo; "celula" = participa de uma célula do grupo (fora da Crisma). */
export type Vinculo = 'turma' | 'equipe' | 'retiro' | 'celula';
/** Participante do grupo no ano: onde a turma é matrícula (Crisma), só ela; nos outros grupos, também quem foi a retiro ou está em célula. */
export const ehParticipante = (p: { vinculos: Vinculo[] }, grupo: SlugGrupo) =>
  p.vinculos.includes('turma') || (TURMA_DO_GRUPO[grupo] === 'participantes' && (p.vinculos.includes('retiro') || p.vinculos.includes('celula')));

/** Uma linha da lista de Pessoas de um grupo num ano. */
export interface PessoaLista {
  id: string;
  nome: string;
  nomeBusca: string;
  apelido: string | null;
  idade: number | null;
  telefone: string | null;
  vinculos: Vinculo[];
  /** Situação na turma: ativo, saiu ou crismado. Null se a pessoa não é da turma. */
  situacao: 'ativo' | 'saiu' | 'crismado' | null;
  saida: { data: string | null; motivo: string | null } | null;
  ministerios: string[];
  /** Ano escolar respondido na inscrição deste grupo e ano. */
  anoEscolar: string | null;
}

/** Como a foto é enquadrada: `zoom` de 1 a 4; `x` e `y` de 0 a 100 (50 = centro). */
export interface FotoAjuste { zoom: number; x: number; y: number }

/** Um cartão do carômetro: foto (código do arquivo no Drive), nome, apelido e onde a pessoa está no ano. */
export interface PessoaCarometro {
  id: string;
  nome: string;
  nomeBusca: string;
  apelido: string | null;
  fotoDriveId: string | null;
  fotoAjuste: FotoAjuste | null;
  vinculos: Vinculo[];
  situacao: PessoaLista['situacao'];
  salinha: string | null;
  celula: string | null;
  /** Ministérios em que serve no ano (inclusive a coordenação). */
  ministerios: string[];
}
export interface ItemHistorico {
  ano: number;
  grupo: SlugGrupo;
  tipo: 'turma' | 'equipe' | 'retiro_participante' | 'retiro_servo';
  descricao: string;
}

export interface Ficha {
  id: string;
  nome: string;
  apelido: string | null;
  dataNascimento: string | null;
  idade: number | null;
  telefone: string | null;
  genero: 'feminino' | 'masculino' | null;
  escola: string | null;
  bairro: string | null;
  rua: string | null;
  paroquia: string | null;
  /** A paróquia vem da configuração do grupo e não se edita na ficha. */
  paroquiaFixa: boolean;
  batizado: boolean | null;
  batismoParoquia: string | null;
  primeiraComunhao: boolean | null;
  comunhaoParoquia: string | null;
  observacoes: string | null;
  /** Código do arquivo da foto no Drive (a imagem fica lá). */
  fotoDriveId: string | null;
  fotoAjuste: FotoAjuste | null;
  cpf: string | null;
  responsaveis: (ResponsavelEntrada & { ordem: number })[];
  consentimentos: { tipo: 'dados' | 'imagem'; concedido: boolean; data: string | null }[];
  /** Agrupamentos da Crisma no ano escolhido. */
  casa: { nome: string; cor: string; subdivisao: string | null } | null;
  salinha: string | null;
  celula: string | null;
  /** Presença nos encontros do grupo no ano escolhido (só onde há chamada). */
  presenca: { presentes: number; atrasos: number; faltas: number; justificadas: number; justificadaConta: boolean } | null;
  /** Situação na turma do grupo, no ano escolhido. Null se não é da turma. */
  turma: SituacaoTurma | null;
  historico: ItemHistorico[];
  /** Respostas das inscrições (formulários), da mais recente para a mais antiga. */
  inscricoes: { titulo: string; respostas: RespostaInscricao[] }[];
  atualizadoEm: string;
}

// ---------- Importação ----------

/** Que formulário é: inscrição no grupo (turma do ano), num retiro ou de servos (equipe do ano). */
export type TipoFormulario = 'turma' | 'retiro' | 'servos';
/** Modelos de planilha do histórico (anos antigos, planilhas já organizadas, não de formulário). */
export type ModeloHistorico = 'divisoes' | 'situacao' | 'presencas' | 'retiros';
export type TipoImportacao = TipoFormulario | `historico_${ModeloHistorico}`;

export type DecisaoLinha = { tipo: 'nova' } | { tipo: 'atualizar'; pessoaId: string } | { tipo: 'ignorar' };

/** Resposta do formulário que não é campo da ficha. `campo` marca as que o app usa (filtro, coluna). */
export interface RespostaInscricao {
  campo: 'ano_escolar' | null;
  pergunta: string;
  resposta: string;
}

export interface LinhaImportacao {
  linha: number; // número da linha na planilha (a primeira resposta é a linha 2)
  dados: PessoaEntrada;
  decisao: DecisaoLinha;
  /** Respostas da inscrição (ficam na inscrição do grupo no ano, ou do retiro). */
  respostas?: RespostaInscricao[];
  /** Fichas parecidas que alguém disse que são de outra pessoa (só em `nova`). */
  diferentesDe?: string[];
}

export interface PedidoImportacao {
  grupo: SlugGrupo;
  ano: number;
  arquivo: string;
  assinatura: string;
  mapeamento: Record<string, string>;
  linhas: LinhaImportacao[];
  /** Que formulário é. Sem ele: 'retiro' se tiver retiro, senão 'turma'. */
  tipo?: TipoFormulario;
  /** Inscrição num retiro em vez da turma. */
  retiro?: { eventoId: string; tipo: 'participante' | 'servo' } | null;
  /** Veio de uma planilha conectada: marca estas respostas como tratadas na mesma operação. */
  conexao?: { id: string; impressoes: string[] };
  /** Inscrições com problema: ficam em Inscrições até alguém conferir, sem ficha e fora da turma. */
  esperam?: NovaInscricao[];
}

/** Planilha do Google que o app acompanha. */
export interface PlanilhaConectada {
  id: string;
  grupo: SlugGrupo;
  ano: number;
  nome: string;
  googleId: string;
  gid: number | null;
  mapeamento: Record<string, string>;
  tipo: TipoFormulario;
  retiro: { eventoId: string; nome: string; tipo: 'participante' | 'servo' } | null;
  sincronizadaEm: string | null;
  /** As respostas que já tinham entrado foram relidas, para achar dados errados (Inscrições). */
  inscricoesConferidas: boolean;
}
export type NovaConexao = Omit<PlanilhaConectada, 'id' | 'retiro' | 'sincronizadaEm' | 'inscricoesConferidas'> & {
  retiro: PedidoImportacao['retiro'];
  /** Retiro que ainda não está no app: é criado ao conectar. */
  retiroNovo?: { nome: string; data: string; tipo: 'participante' | 'servo' } | null;
};

export interface PessoaParecida {
  pessoaId: string;
  nome: string;
  dataNascimento: string | null;
  /**
   * cpf = mesmo CPF e nome compatível; nome_nascimento = nome idêntico e mesmo nascimento: o app junta sozinho.
   * cpf_outro_nome (ex.: irmãos com o CPF da mãe) e nome (nome parecido, ex.: gêmeos): a pessoa decide.
   */
  motivo: 'cpf' | 'nome_nascimento' | 'cpf_outro_nome' | 'nome';
}

export interface ResumoImportacao {
  id: string;
  grupo: SlugGrupo;
  ano: number;
  tipo: TipoImportacao;
  /** Nome do retiro, nas inscrições de retiro. */
  retiro: string | null;
  arquivo: string;
  feitaEm: string;
  linhas: number;
  criadas: number;
  atualizadas: number;
  ignoradas: number;
  /** Foram para Inscrições › Para conferir. */
  esperando: number;
  desfeitaEm: string | null;
}

// ---------- Histórico (planilhas antigas) ----------

/** Linha do histórico já ligada a uma pessoa (ou com os dados para criar a ficha, nos retiros). */
/** `chave`: linhas da mesma pessoa nova têm a mesma, para ganhar uma ficha só. */
export type PessoaDaLinha = { pessoaId: string } | { chave: string; nova: { nome: string; dataNascimento: string | null; telefone: string | null } };

export type LinhaHistorico =
  | { modelo: 'divisoes'; linha: number; pessoa: PessoaDaLinha; salinha: string | null; celula: number | null }
  | { modelo: 'situacao'; linha: number; pessoa: PessoaDaLinha; situacao: 'saiu' | 'intercambio' | 'crismado'; data: string | null; motivo: string | null }
  | { modelo: 'presencas'; linha: number; pessoa: PessoaDaLinha; marcas: { data: string; tema: string | null; status: StatusPresenca }[] }
  | { modelo: 'retiros'; linha: number; pessoa: PessoaDaLinha; retiro: string; data: string; como: 'participante' | 'servo'; funcao: string | null };

export interface PedidoHistorico {
  grupo: SlugGrupo;
  ano: number;
  modelo: ModeloHistorico;
  arquivo: string;
  linhas: LinhaHistorico[];
  /** Presenças: os dias que foram retiro (data AAAA-MM-DD → nome do retiro). */
  retiros?: Record<string, string>;
  /** Linhas da planilha que ficaram de fora (não achou a pessoa, valor que não deu para ler). */
  ignoradas: number;
}

// ---------- Chamada (P2) ----------
export type StatusPresenca = 'presente' | 'atraso' | 'falta' | 'justificada';
export const NOME_STATUS: Record<StatusPresenca, string> = { presente: 'Presente', atraso: 'Atraso', falta: 'Falta', justificada: 'Justificada' };

export interface Encontro {
  id: string; data: string; tipo: 'encontro' | 'retiro'; formato: 'pregacao' | 'salinhas' | 'reposicao' | null; nome: string; conteudo: string | null; pregador: string | null;
  /** Presentes inclui atrasos. */
  presentes: number; marcados: number; semMarcar: number;
}

// ---------- Cronograma ----------
export type TipoData = 'encontro' | 'retiro' | 'celebracao' | 'acao' | 'reuniao' | 'sem_encontro';
/** Férias são um período `sem_encontro` com esse nome. */
export const FERIAS = 'Férias';
export interface DataDoCronograma {
  id: string; tipo: TipoData; data: string; /** Só quando dura mais de um dia. */ dataFim: string | null;
  formato: Encontro['formato']; nome: string; conteudo: string | null; pregador: string | null; local: string | null; comentario: string | null;
  /** Já tem chamada ou inscrições: não dá para apagar. */
  emUso: boolean;
}
export type NovaData = { grupo: SlugGrupo; ano: number } & Pick<DataDoCronograma, 'tipo' | 'data' | 'nome'> & Partial<Pick<DataDoCronograma, 'dataFim' | 'formato' | 'conteudo' | 'pregador' | 'local' | 'comentario'>>;

export interface PessoaChamada {
  id: string; nome: string; nomeBusca: string;
  /** Casa, salinha ou célula, conforme a configuração do grupo. */
  divisao: string; cor: string | null; apoio: string[];
  status: StatusPresenca | null; motivo: string | null;
  /** Faltas antes deste encontro, no ano. Justificada não conta nem interrompe as seguidas. */
  faltas: number; seguidas: number;
  saiu: boolean;
}
export interface Chamada {
  id: string; grupo: SlugGrupo; ano: number; data: string; nome: string; conteudo: string | null; pregador: string | null;
  por: 'casa' | 'salinha' | 'celula' | 'turma'; limiteFaltas: number | null; alertaSeguidas: number | null; pessoas: PessoaChamada[];
}
export interface Marca { pessoaId: string; status: StatusPresenca | null; motivo?: string | null }

// ---------- Saída da turma e faltas (P2) ----------
/** `faltas`: no intercâmbio, quantas faltas a pessoa tinha até o dia em que saiu (o app conta ao marcar). */
export interface SituacaoTurma { situacao: 'ativo' | 'saiu' | 'crismado'; intercambio: boolean; data: string | null; motivo: string | null; faltas: number | null }
/** No intercâmbio o motivo é o próprio intercâmbio: `motivo` é ignorado. */
export interface Saida { intercambio: boolean; data: string; motivo: string | null }

export type ResultadoContato = 'feito' | 'sem_resposta' | 'retornar' | 'dispensado';
export interface Contato {
  id: string; data: string; meio: 'ligacao' | 'whatsapp' | 'pessoalmente' | null; quem: 'crismando' | 'responsavel_1' | 'responsavel_2' | null;
  resultado: ResultadoContato; observacao: string | null; feitoPor: string | null; faltasNaEpoca: number;
}
export type NovoContato = Omit<Contato, 'id'> & { pessoaId: string; grupo: SlugGrupo; ano: number };

/** Todos da turma, com as faltas até hoje e quem acompanha. */
export interface FaltasPessoa {
  id: string; nome: string; nomeBusca: string; divisao: string; cor: string | null; celula: string | null;
  faltas: number; seguidas: number; atrasos: number; justificadas: number;
  /** Servo da secretaria que acompanha. Null se ninguém, ou se quem acompanhava saiu da secretaria. */
  servoId: string | null;
  ultimoContato: { data: string; resultado: ResultadoContato; faltasNaEpoca: number; feitoPor: string | null } | null;
}
export interface PainelFaltas { por: Chamada['por']; justificadaConta: boolean; seguidas: number | null; faixas: number[]; pessoas: FaltasPessoa[] }

// ---------- Quem acompanha cada crismando (P2) ----------
export interface ServoSecretaria { id: string; nome: string }
export interface Atribuicao { pessoaId: string; servoId: string | null }

// ---------- Painel (P2) ----------
export interface PessoaPainel {
  id: string; nome: string; situacao: 'ativo' | 'saiu' | 'crismado'; saiuEm: string | null; motivo: string | null;
  idade: number | null; genero: 'feminino' | 'masculino' | null; escola: string | null; bairro: string | null; retiros: string[];
  /** Idade no dia em que saiu. Null se não saiu ou se falta alguma das datas. */
  idadeAoSair: number | null;
  /** Faltas no ano, com a regra da tela Faltas; de quem saiu, até o dia da saída. Null = nunca teve marca na chamada. */
  faltas: number | null;
}
export interface EncontroPainel {
  id: string; data: string; tipo: 'encontro' | 'retiro'; nome: string; conteudo: string | null;
  /** Quem veio (com atraso) e quem tinha marca. Total zero = sem chamada salva. */
  vieram: number; total: number;
}
export interface DadosPainel { hoje: string; pessoas: PessoaPainel[]; eventos: EncontroPainel[] }

// ---------- Repetidas e irmãos ----------
export interface PessoaComparavel {
  id: string; nome: string; dataNascimento: string | null; telefone: string | null; cpf: string | null;
  responsaveis: { nome: string; telefone: string | null }[];
  /** Está na turma do grupo no ano escolhido. */
  naTurma: boolean;
}
export type TipoConferencia = 'pessoas_diferentes' | 'nao_sao_irmaos' | 'irmaos';
export interface Comparacao { pessoas: PessoaComparavel[]; conferidos: { a: string; b: string; tipo: TipoConferencia }[] }

// ---------- Inscrições ----------
/** Regra de idade de um grupo num ano. Tudo em branco = não confere a idade. A idade é contada no dia `idadeCompletaAte`. */
export interface RegraInscricao { idadeMinima: number | null; idadeMaxima: number | null; idadeCompletaAte: string | null }
export type MotivoRecusa = 'novo_demais' | 'passou_da_idade' | 'repetida' | 'desistiu' | 'outro';
export type CampoConferido = 'dataNascimento' | 'telefone' | 'cpf' | 'resp1Telefone' | 'resp2Telefone';
/** O que a pessoa escreveu e não deu para aproveitar. */
export interface DadoNaoLido { campo: CampoConferido; valor: string }

export interface NovaInscricao {
  linha: number | null;
  impressao: string | null;
  dados: PessoaEntrada;
  respostas: RespostaInscricao[];
  lidos: DadoNaoLido[];
  /** Respostas anteriores da mesma pessoa, com algo diferente. */
  anteriores: PessoaEntrada[];
  /** Ids (ficha ou inscrição) que alguém disse que são outra pessoa. */
  diferentesDe: string[];
  /** Ficha já escolhida por quem importou. */
  pessoaId?: string | null;
  /** Inscrição que ainda esperava e foi trocada por esta (a pessoa respondeu de novo). */
  substitui?: string | null;
}
/** Uma inscrição do ano: quem está na turma, quem espera e quem não foi aceito. */
export interface Inscricao extends Omit<NovaInscricao, 'respostas' | 'substitui'> {
  /** Vazio = está na turma e ninguém precisou mexer. */
  id: string | null;
  pessoaId: string | null;
  naTurma: boolean;
  /** Está na turma e não saiu nem crismou. */
  ativa: boolean;
  /** O que a pessoa respondeu, antes das correções feitas no app (vazio = não guardado). */
  original: PessoaEntrada | null;
  decisao: 'aceita' | 'nao_aceita' | null;
  motivo: MotivoRecusa | null;
  motivoTexto: string | null;
  decididaEm: string | null;
}
export interface InscricoesDoAno {
  regra: RegraInscricao | null;
  /** A regra mais recente de um ano anterior, para sugerir no ano novo. */
  regraAnterior: { ano: number; regra: RegraInscricao } | null;
  inscricoes: Inscricao[];
  /** Impressões digitais de todas as inscrições guardadas no ano, inclusive as apagadas. */
  impressoes: string[];
}
/** Quem mudar: a inscrição guardada ou, para quem está na turma sem nenhuma, a ficha. */
export interface AlvoInscricao { id: string | null; pessoaId: string | null }
export type DecisaoInscricao =
  /** Aceitar mesmo com o problema. */
  | { tipo: 'aceitar' }
  | { tipo: 'nao_aceitar'; motivo: MotivoRecusa; texto: string | null }
  /** Volta atrás no "não aceitar". */
  | { tipo: 'voltar' }
  /** Dados completos, já corrigidos (ou escolhidos entre as respostas da mesma pessoa). */
  | { tipo: 'corrigir'; dados: PessoaEntrada }
  | { tipo: 'mesma_pessoa'; com: AlvoInscricao; dados: PessoaEntrada }
  | { tipo: 'outra_pessoa'; com: AlvoInscricao };
/** Pronta para entrar na turma. `fichaId`: a ficha que a pessoa já tem no Fanuel. */
export interface InscricaoPronta { id: string; fichaId: string | null }
/** Como as linhas estavam antes de uma mudança: passe para `desfazerInscricoes`. */
export interface VoltaInscricoes { pessoas: string[]; inscricoes: string[]; grupo: SlugGrupo; ano: number; tabelas: Record<string, Record<string, unknown>[]> }
/** Problema achado ao reler a planilha, de quem já está na turma. */
export interface AnotacaoInscricao { pessoaId: string; linha: number; impressao: string; lidos: DadoNaoLido[]; anteriores: PessoaEntrada[] }
/** Quem não foi aceito no ano anterior por ser novo demais. */
export interface NaoAceitaPorIdade { id: string; dados: PessoaEntrada; conviteEnviadoEm: string | null }

// ---------- Equipe e ministérios (Núcleo) ----------
/** Ministérios que o app usa para outras telas (chamada, células): podem ser renomeados, nunca encerrados. */
export const MINISTERIOS_FIXOS = ['coordenacao', 'secretaria', 'celulas'];
export interface MinisterioEquipe { id: string; nome: string; tipo: string; encerrado: boolean; fixo: boolean }
/** Uma linha da equipe: a pessoa num ministério. Quem serve em dois ministérios tem duas linhas. */
export interface MembroEquipe { id: string; pessoaId: string; nome: string; idade: number | null; papel: PapelEquipe; ministerioId: string | null }
export interface EquipeDoGrupo { ministerios: MinisterioEquipe[]; membros: MembroEquipe[] }
export interface NovoMembro { pessoaId: string; ministerioId: string | null; papel: PapelEquipe }
/** Como a linha estava antes de uma mudança: serve para o "Desfazer". */
export interface LinhaEquipe { id: string; ministerioId: string | null; papel: PapelEquipe; apagada: boolean }
/** Quem serviu no ano anterior e pode vir para a equipe deste ano. */
export interface CandidatoEquipe { pessoaId: string; nome: string; linhas: { ministerioId: string | null; papel: PapelEquipe }[]; recomendacao: Recomendacao | null }
export interface PessoaParaEquipe { id: string; nome: string; idade: number | null }
/** Onde a pessoa serviu no ano anterior (um item por grupo; o ministério fica na aba Servos do grupo). */
export interface ServicoAnterior { grupo: SlugGrupo; papel: PapelEquipe; recomendacao: Recomendacao | null }
/** Uma pessoa na tela de montar o ano: o que fez no ano anterior e onde já está no ano que está sendo montado. */
export interface PessoaMontagem {
  pessoaId: string; nome: string; idade: number | null;
  antes: ServicoAnterior[];
  conduziuCelula: boolean;
  /** Servo novo pelo caminho do servo: conduziu célula no ano anterior e não serviu em equipe fora do ministério Células. */
  novo: boolean;
  agora: { grupo: SlugGrupo; semMinisterio: boolean }[];
}
export interface ResumoEquipe { grupo: SlugGrupo; servos: number; semMinisterio: number }

/** Erro com texto já pronto para a pessoa ler (as telas mostram a mensagem como está). */
export class ErroAmigavel extends Error {}

// ---------- Salinhas ----------
export interface CrismandoSalinha { id: string; nome: string; nomeBusca: string; idade: number | null; genero: 'feminino' | 'masculino' | null; escola: string | null; salinhaId: string | null; observacao: string | null; naSalinha: string | null; ajustada: boolean }
/** `vagas` nulo: fica com uma parte igual do que sobrar. `maisVelhos`: recebe os crismandos de mais idade (uma por ano). */
export interface Salinha { id: string; nome: string; vagas: number | null; maisVelhos: boolean }
export interface SalinhasDoAno {
  salinhas: Salinha[];
  /** Turma do ano sem quem saiu. */
  crismandos: CrismandoSalinha[];
  /** Quem da equipe está em cada salinha. */
  servos: { pessoaId: string; nome: string; salinhaId: string; funcao: 'catequista' | 'apoio' }[];
  /** Equipe do ano, de onde saem os catequistas. `catequese`: está no ministério Catequese. */
  equipe: { pessoaId: string; nome: string; catequese: boolean }[];
  nomesAnoAnterior: string[];
  grupinhos: Grupinho[];
}
/** Regra para algumas pessoas na divisão: na mesma salinha, cada uma numa salinha, ou de duas em duas. */
export interface Grupinho { id: string; regra: 'juntos' | 'separar' | 'duplas'; pessoas: string[] }
export interface LugarNaSalinha { pessoaId: string; salinhaId: string | null; funcao: 'catequista' | 'crismando' | 'apoio' }
/** O que a salinha mostra da observação. Sem ajuste, é a própria resposta; ajustada e sem texto, não mostra. */
export interface AnotacaoSalinha { texto: string | null; ajustada: boolean }
export interface VoltaSalinha { salinhaId: string; membros: string[] }
