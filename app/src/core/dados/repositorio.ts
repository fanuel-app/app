import type {
  Comparacao, TipoConferencia,
  Atribuicao, FotoAjuste, PessoaCarometro, Chamada, DadosPainel, Condicao, Contato, Encontro, Marca, DataDoCronograma, NovaData, EstadoDados, Ficha, NovaConexao, NovoContato, PainelFaltas, PedidoHistorico, PedidoImportacao, PessoaEntrada, PlanilhaConectada, PessoaFiltrada, PessoaLista, FiltroSalvo, ModoFiltro, PessoaParecida,
  ResumoGrupo, ResumoImportacao, RetiroComInscritos, EscalasDoRetiro, ConfigCredenciamento, Credenciamento, MarcaCredenciamento, LugarNoRetiro, FamiliaComPessoas, FamiliasDoRetiro, PessoaParaRetiro, ComoEntra, RetiroInfo, Saida, ServoResumo, ServoSecretaria, SlugGrupo, StatusInscricaoRetiro,
  AlvoInscricao, AnotacaoInscricao, DecisaoInscricao, InscricaoPronta, InscricoesDoAno, NaoAceitaPorIdade, RegraInscricao, VoltaInscricoes,
  CandidatoEquipe, EquipeDoGrupo, LinhaEquipe, NovoMembro, PapelEquipe, PessoaMontagem, PessoaParaEquipe, ResumoEquipe, Grupinho, LugarNaSalinha, AnotacaoSalinha, SalinhasDoAno, VoltaSalinha,
} from './tipos';

/** Todas as tabelas, linha por linha ("Exportar tudo" / "Importar tudo"). */
import type { RepoEspera } from './tipos-espera';
import type { Sentido, Transporte, Trecho } from './tipos-transporte';

export interface Copia {
  app: 'fanuel';
  versao: 1;
  exportadaEm: string;
  tabelas: Record<string, Record<string, unknown>[]>;
}

/**
 * Interface única de dados (ADR-0002). As telas só falam com ela.
 * Fase A: adaptador local (PGlite no navegador). Fase B: adaptador Supabase, com a mesma interface.
 */
export interface RepositorioDados {
  /** Abre o banco e aplica as migrations pendentes. */
  iniciar(): Promise<void>;
  estado(): Promise<EstadoDados>;
  /** Apaga tudo e carrega os dados fictícios de demonstração. */
  carregarFicticios(): Promise<void>;
  /** Apaga todos os dados deste aparelho (mantém a estrutura). */
  apagarTudo(): Promise<void>;
  resumoGrupo(grupo: SlugGrupo, ano?: number): Promise<ResumoGrupo>;
  /** Todos os servos do ano ativo, com onde servem e a avaliação de cada grupo (Núcleo). */
  servosDoAno(ano?: number): Promise<ServoResumo[]>;
  /** Retiros de todos os grupos e anos (para montar filtros). */
  retiros(): Promise<RetiroInfo[]>;
  /** Um retiro, com quem se inscreveu e, onde há turma fixa, quem falta. Null se não existe ou foi apagado. */
  retiro(id: string): Promise<RetiroComInscritos | null>;
  /** Inscreve ou cancela (`null` tira a inscrição). Devolve como estava: passe de volta para desfazer. */
  mudarInscricaoNoRetiro(eventoId: string, pessoaId: string, status: StatusInscricaoRetiro | null): Promise<StatusInscricaoRetiro | null>;
  /** Coloca na equipe do retiro, troca as funções ou tira (`funcoes: null`). Devolve como estava: passe de volta para desfazer. */
  mudarEquipeDoRetiro(eventoId: string, itens: LugarNoRetiro[]): Promise<LugarNoRetiro[]>;
  /** Procura, em todo o Fanuel, quem ainda não está no retiro. */
  buscarParaRetiro(eventoId: string, texto: string): Promise<PessoaParaRetiro[]>;
  familiasDoRetiro(eventoId: string): Promise<FamiliasDoRetiro>;
  /** Troca todas as famílias do retiro. Devolve as que estavam: passe de volta para desfazer. */
  guardarFamilias(eventoId: string, familias: FamiliaComPessoas[]): Promise<FamiliaComPessoas[]>;
  /** `familiaId: null` deixa a pessoa sem família. */
  mudarDeFamilia(eventoId: string, itens: { pessoaId: string; familiaId: string | null }[]): Promise<void>;
  renomearFamilia(id: string, nome: string): Promise<void>;
  /** As escalas do retiro, com quem está em cada turno. Null se ninguém configurou ainda. */
  escalasDoRetiro(eventoId: string): Promise<EscalasDoRetiro | null>;
  /** Troca a configuração e as pessoas de todas as escalas do retiro. Devolve como estava: passe de volta para desfazer. */
  guardarEscalas(eventoId: string, novas: EscalasDoRetiro | null): Promise<EscalasDoRetiro | null>;
  /** Tira `sai` e coloca `entra` num turno. Para desfazer, troque os dois. */
  trocarNaEscala(turnoId: string, sai: string | null, entra: string | null): Promise<void>;
  /** Os inscritos do retiro e quem cancelou, com o que está marcado no credenciamento. */
  credenciamento(eventoId: string): Promise<Credenciamento>;
  /** Troca o que está marcado para um inscrito. Devolve como estava: passe de volta para desfazer. */
  marcarNoCredenciamento(eventoId: string, pessoaId: string, marca: MarcaCredenciamento): Promise<MarcaCredenciamento>;
  /** Como as mesas se dividem (`null` = padrão do grupo). Devolve como estava: passe de volta para desfazer. */
  configurarCredenciamento(eventoId: string, config: ConfigCredenciamento | null): Promise<ConfigCredenciamento | null>;
  /** Os ônibus do retiro e como cada servo vai e volta. */
  transporte(eventoId: string): Promise<Transporte>;
  /** Como o servo vai ou volta. `null`: na ida, ônibus; na volta, igual à ida. */
  mudarTransporte(eventoId: string, pessoaId: string, sentido: Sentido, t: Trecho | null): Promise<void>;
  /** Adiciona o próximo ônibus do retiro. */
  adicionarOnibus(eventoId: string, lugares: number): Promise<void>;
  mudarLugaresDoOnibus(onibusId: string, lugares: number): Promise<void>;
  /** `tirar: false` desfaz. */
  tirarOnibus(onibusId: string, tirar: boolean): Promise<void>;
  /** Um toque: quantos entraram no ônibus, ou uma correção (negativo). Cada toque fica guardado separado. */
  contarNoOnibus(onibusId: string, sentido: Sentido, quantos: number): Promise<void>;
  /** `quando: null` = ainda não saiu. */
  marcarSaidaDoOnibus(onibusId: string, sentido: Sentido, quando: string | null): Promise<void>;
  /** O ônibus que a pessoa lidera, um só. `null`: não é líder. */
  liderarOnibus(eventoId: string, pessoaId: string, onibusId: string | null): Promise<void>;
  /** Anos com dados (mais recente primeiro). */
  anos(): Promise<number[]>;
  /** Pessoas que atendem todas as condições (ou pelo menos uma, com `modo = 'alguma'`). `ano`: ano escolhido no app, para `gruposNoAno`; sem ano = o ano ativo. */
  buscarPorCondicoes(condicoes: Condicao[], modo?: ModoFiltro, ano?: number): Promise<PessoaFiltrada[]>;
  /** Filtros salvos com nome (Filtros e Montar a equipe), para todo o Núcleo. */
  filtrosSalvos(): Promise<FiltroSalvo[]>;
  /** Cria ou atualiza pelo id. */
  salvarFiltro(f: FiltroSalvo): Promise<void>;
  /** Apaga (soft delete). `restaurarFiltro` desfaz. */
  apagarFiltro(id: string): Promise<void>;
  restaurarFiltro(id: string): Promise<void>;

  // ---------- Pessoas (P1) ----------
  /** Pessoas ligadas ao grupo no ano: turma (crismandos/participantes), equipe e quem foi aos retiros. */
  pessoasDoGrupo(grupo: SlugGrupo, ano: number): Promise<PessoaLista[]>;
  /** Carômetro do grupo no ano: as mesmas pessoas da lista, com foto, apelido, salinha e célula. */
  carometro(grupo: SlugGrupo, ano: number): Promise<PessoaCarometro[]>;
  /** Carômetro de pessoas escolhidas (ex.: Filtros do Núcleo), com salinha, célula e ministérios de qualquer grupo no ano. */
  carometroDePessoas(ids: string[], ano: number): Promise<PessoaCarometro[]>;
  /** A ficha completa. `ano` escolhe casa, salinha, célula e presença. Null se não existe ou foi apagada. */
  ficha(pessoaId: string, ano: number, grupo: SlugGrupo): Promise<Ficha | null>;
  /** Cria uma ficha (e põe a pessoa na turma do grupo no ano). Devolve o id. */
  criarPessoa(dados: PessoaEntrada, grupo: SlugGrupo, ano: number, como?: ComoEntra): Promise<string>;
  atualizarPessoa(pessoaId: string, dados: PessoaEntrada): Promise<void>;
  /** Apaga a ficha (soft delete). `restaurarPessoa` desfaz. */
  /** Enquadramento da foto (zoom e posição). `null` volta à foto como veio. */
  ajustarFoto(pessoaId: string, ajuste: FotoAjuste | null): Promise<void>;
  apagarPessoa(pessoaId: string): Promise<void>;
  restaurarPessoa(pessoaId: string): Promise<void>;

  // ---------- Repetidas e irmãos ----------
  /** O que é preciso para comparar as fichas entre si, e o que já foi conferido. */
  comparacao(grupo: SlugGrupo, ano: number): Promise<Comparacao>;
  /** Guarda que o app errou sobre um par. */
  conferirPar(a: string, b: string, tipo: TipoConferencia): Promise<void>;
  /** Desfaz uma conferência (o par volta a ser avaliado só pelo app). */
  desfazerConferencia(a: string, b: string, tipo: TipoConferencia): Promise<void>;

  // ---------- Importação guiada ----------
  /** O mapeamento de colunas usado da última vez numa planilha com as mesmas colunas. */
  mapeamentoLembrado(assinatura: string): Promise<Record<string, string> | null>;
  /** Para cada linha, quem já existe e parece ser a mesma pessoa (CPF, nome + nascimento, ou nome parecido). */
  pessoasParecidas(linhas: PessoaEntrada[]): Promise<PessoaParecida[][]>;
  importar(pedido: PedidoImportacao): Promise<ResumoImportacao>;
  importacoes(grupo: SlugGrupo): Promise<ResumoImportacao[]>;
  /** Desfaz tudo o que a importação fez: apaga as fichas criadas e volta as atualizadas como estavam. */
  desfazerImportacao(importacaoId: string): Promise<void>;
  /** Histórico (planilhas antigas em modelo fixo): salinhas e células, saídas, presenças ou retiros. Desfaz como as outras. */
  importarHistorico(pedido: PedidoHistorico): Promise<ResumoImportacao>;

  // ---------- Salinhas ----------
  salinhas(grupo: SlugGrupo, ano: number): Promise<SalinhasDoAno>;
  criarSalinhas(grupo: SlugGrupo, ano: number, nomes: string[]): Promise<string[]>;
  renomearSalinha(id: string, nome: string): Promise<void>;
  ajustarSalinha(id: string, ajuste: { vagas?: number | null; maisVelhos?: boolean }): Promise<void>;
  apagarSalinha(id: string): Promise<VoltaSalinha>;
  restaurarSalinha(volta: VoltaSalinha): Promise<void>;
  /** Cria (sem `id`) ou muda um grupinho. Devolve o id. */
  salvarGrupinho(grupo: SlugGrupo, ano: number, g: Omit<Grupinho, 'id'> & { id?: string }): Promise<string>;
  apagarGrupinho(id: string): Promise<void>;
  restaurarGrupinho(id: string): Promise<void>;
  /** O que a salinha mostra da observação. Devolve como estava (Desfazer). */
  anotarParaSalinha(pessoaId: string, anotacao: AnotacaoSalinha): Promise<AnotacaoSalinha>;
  /** Põe (ou tira) pessoas das salinhas; devolve como estava, para o Desfazer. */
  porNaSalinha(grupo: SlugGrupo, ano: number, itens: LugarNaSalinha[]): Promise<LugarNaSalinha[]>;

  // ---------- Chamada (P2) ----------
  /** Encontros do ano (e retiros, se contam como encontro), do mais novo para o mais antigo. */
  encontros(grupo: SlugGrupo, ano: number): Promise<Encontro[]>;
  chamada(eventoId: string): Promise<Chamada | null>;
  /** Grava as marcas. `status: null` tira a marcação. */
  marcarPresencas(eventoId: string, marcas: Marca[]): Promise<void>;

  // ---------- Cronograma ----------
  /** As datas do grupo no ano, da primeira para a última. */
  cronograma(grupo: SlugGrupo, ano: number): Promise<DataDoCronograma[]>;
  /** Cria ou, com `id`, muda a data. O tipo não muda depois de criada. */
  salvarData(n: NovaData, id?: string): Promise<string>;
  /** Só data sem chamada nem inscrições. */
  apagarData(id: string): Promise<void>;
  restaurarData(id: string): Promise<void>;

  // ---------- Saída e faltas (P2) ----------
  /** Marca que a pessoa saiu da turma. */
  marcarSaida(pessoaId: string, grupo: SlugGrupo, ano: number, s: Saida): Promise<void>;
  /** Volta para a turma. */
  voltarParaTurma(pessoaId: string, grupo: SlugGrupo, ano: number): Promise<void>;
  faltas(grupo: SlugGrupo, ano: number): Promise<PainelFaltas>;
  contatos(pessoaId: string, grupo: SlugGrupo, ano: number): Promise<Contato[]>;
  registrarContato(c: NovoContato): Promise<string>;
  apagarContato(id: string): Promise<void>;

  /** Quem é da secretaria do grupo no ano. */
  secretaria(grupo: SlugGrupo, ano: number): Promise<ServoSecretaria[]>;
  /** Define quem acompanha cada pessoa. `servoId: null` = ninguém. */
  atribuir(grupo: SlugGrupo, ano: number, itens: Atribuicao[]): Promise<void>;

  /** Números da turma no ano (painel). */
  painel(grupo: SlugGrupo, ano: number): Promise<DadosPainel>;

  // ---------- Lista de espera ----------
  listaEspera: RepoEspera['listaEspera'];
  salvarEspera: RepoEspera['salvarEspera'];
  guardarEspera: RepoEspera['guardarEspera'];
  esperasConectadas: RepoEspera['esperasConectadas'];
  marcarChamada: RepoEspera['marcarChamada'];
  tirarDaEspera: RepoEspera['tirarDaEspera'];

  // ---------- Inscrições ----------
  /** Todas as inscrições do grupo no ano (na turma, esperando e não aceitas) e a regra de idade. */
  inscricoes(grupo: SlugGrupo, ano: number): Promise<InscricoesDoAno>;
  /** As mudanças devolvem como tudo estava: passe para `desfazerInscricoes` para voltar. */
  salvarRegraInscricao(grupo: SlugGrupo, ano: number, r: RegraInscricao): Promise<VoltaInscricoes>;
  decidirInscricao(grupo: SlugGrupo, ano: number, alvo: AlvoInscricao, d: DecisaoInscricao): Promise<VoltaInscricoes>;
  /** Põe na turma quem esperava e não tem mais nenhum problema. */
  entrarNaTurma(grupo: SlugGrupo, ano: number, prontas: InscricaoPronta[]): Promise<VoltaInscricoes>;
  desfazerInscricoes(v: VoltaInscricoes): Promise<void>;
  /** Apaga de verdade, sem volta (LGPD). Só quem não foi aceito. Devolve true se a pessoa tem outra história no Fanuel e a ficha ficou. */
  apagarInscricaoDeVez(id: string): Promise<boolean>;
  /** Quem não foi aceito no ano anterior por ser novo demais. */
  naoAceitasPorIdade(grupo: SlugGrupo, ano: number): Promise<NaoAceitaPorIdade[]>;
  /** Marca (ou desmarca, com `null`) o dia em que o convite para `ano` foi enviado. */
  marcarConvite(id: string, ano: number, dia: string | null): Promise<void>;
  /** Anota o que a releitura da planilha achou de quem já está na turma e marca respostas como tratadas. */
  anotarInscricoes(planilhaId: string, pessoas: AnotacaoInscricao[], tratadas: string[]): Promise<void>;

  // ---------- Equipe e ministérios (Núcleo) ----------
  equipeDoGrupo(grupo: SlugGrupo, ano: number): Promise<EquipeDoGrupo>;
  /** Quem serviu no ano anterior e ainda não está na equipe de `ano`. */
  equipeDoAnoAnterior(grupo: SlugGrupo, ano: number): Promise<CandidatoEquipe[]>;
  /** Pessoas (de qualquer grupo) que ainda não estão na equipe do grupo no ano. */
  buscarParaEquipe(grupo: SlugGrupo, ano: number, texto: string): Promise<PessoaParaEquipe[]>;
  /** As mudanças de equipe devolvem como as linhas estavam: passe para `desfazerEquipe` para voltar. */
  adicionarNaEquipe(grupo: SlugGrupo, ano: number, itens: NovoMembro[]): Promise<LinhaEquipe[]>;
  moverMembros(grupo: SlugGrupo, ano: number, ids: string[], ministerioId: string | null): Promise<LinhaEquipe[]>;
  definirPapel(grupo: SlugGrupo, ano: number, ids: string[], papel: PapelEquipe): Promise<LinhaEquipe[]>;
  tirarDaEquipe(grupo: SlugGrupo, ano: number, pessoaIds: string[]): Promise<LinhaEquipe[]>;
  desfazerEquipe(linhas: LinhaEquipe[]): Promise<void>;
  criarMinisterio(grupo: SlugGrupo, nome: string): Promise<string>;
  renomearMinisterio(id: string, nome: string): Promise<void>;
  /** Só se ninguém estiver nele em `ano`. */
  encerrarMinisterio(id: string, ano: number): Promise<void>;
  reabrirMinisterio(id: string): Promise<void>;
  /** Montar o ano (Núcleo): quem serviu no ano anterior, quem conduziu célula e quem já está numa equipe do ano. Com `ids`, só essas pessoas. */
  montagemDoAno(ano: number, ids?: string[]): Promise<PessoaMontagem[]>;
  resumoEquipes(ano: number): Promise<ResumoEquipe[]>;
  /** Abre o ano para montar a equipe (passa a aparecer no seletor de ano). */
  comecarAno(ano: number): Promise<void>;
  /** Se o Núcleo já marcou a montagem da equipe do ano como concluída. */
  montagemConcluida(ano: number): Promise<boolean>;
  /** Marca (ou desmarca, para reabrir) a montagem da equipe do ano como concluída. */
  concluirMontagem(ano: number, concluida: boolean): Promise<void>;

  // ---------- Planilhas conectadas ----------
  planilhasConectadas(grupo: SlugGrupo): Promise<PlanilhaConectada[]>;
  conectarPlanilha(c: NovaConexao): Promise<string>;
  /** Para de acompanhar. As fichas que já entraram ficam. */
  desconectarPlanilha(id: string): Promise<void>;
  /** Impressões digitais das respostas já tratadas. */
  respostasTratadas(id: string): Promise<Set<string>>;
  registrarSincronizacao(id: string): Promise<void>;
  /** Ficha no formato de entrada, para comparar com a planilha. */
  entradaDaPessoa(pessoaId: string): Promise<PessoaEntrada>;

  // ---------- Cópia de tudo ----------
  exportarTudo(): Promise<Copia>;
  /** Substitui todos os dados deste aparelho pela cópia. */
  importarTudo(copia: Copia): Promise<void>;
}
