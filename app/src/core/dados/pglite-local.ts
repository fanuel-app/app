// Adaptador LOCAL (fase A): Postgres rodando no navegador (PGlite), guardado no IndexedDB.
// Nada sai deste aparelho. Ver ADR-0002 e ADR-0003.
import { PGlite, type Transaction } from '@electric-sql/pglite';
import type { Copia, RepositorioDados } from './repositorio';
import type {
  Atribuicao, FotoAjuste, PessoaCarometro, Chamada, DadosPainel, Condicao, Contato, Encontro, Marca, DataDoCronograma, NovaData, ConfigGrupo, EstadoDados, Ficha, NovaConexao, NovoContato, PainelFaltas, PedidoHistorico, PedidoImportacao, PessoaEntrada, PlanilhaConectada, PessoaFiltrada, PessoaLista, FiltroSalvo, ModoFiltro, PessoaParecida,
  ResumoGrupo, ResumoImportacao, RetiroComInscritos, EscalasDoRetiro, ConfigCredenciamento, Credenciamento, MarcaCredenciamento, LugarNoRetiro, FamiliaComPessoas, FamiliasDoRetiro, PessoaParaRetiro, ComoEntra, RetiroInfo, Saida, ServoResumo, ServoSecretaria, SlugGrupo, StatusInscricaoRetiro,
  AlvoInscricao, AnotacaoInscricao, DecisaoInscricao, InscricaoPronta, InscricoesDoAno, NaoAceitaPorIdade, RegraInscricao, VoltaInscricoes,
  CandidatoEquipe, EquipeDoGrupo, LinhaEquipe, NovoMembro, PapelEquipe, PessoaMontagem, PessoaParaEquipe, ResumoEquipe,
} from './tipos';
import { ErroAmigavel, TURMA_DO_GRUPO, ehParticipante, type AnotacaoSalinha, type Grupinho, type LugarNaSalinha, type SalinhasDoAno, type VoltaSalinha,
} from './tipos';
import type { Comparacao, TipoConferencia } from './tipos';
import { garantirBase, statusDeFalta } from './base';
import { lerCopia } from './copia';
import * as pessoas from './pglite-pessoas';
import { importarHistorico } from './pglite-historico';
import { dadosPainel } from './pglite-painel';
import * as faltas from './pglite-faltas';
import * as inscricoes from './pglite-inscricoes';
import * as equipe from './pglite-equipe';
import * as chamadas from './pglite-chamada';
import * as datas from './pglite-cronograma';
import * as credenciamento from './pglite-credenciamento';
import * as transporte from './pglite-transporte';
import type { Sentido, Transporte, Trecho } from './tipos-transporte';
import * as escalas from './pglite-escalas';
import * as familias from './pglite-familias';
import * as retiros from './pglite-retiros';
import { hojeIso } from '../datas';
import * as conexoes from './pglite-conexoes';
import * as espera from './pglite-espera';
import * as salinhas from './pglite-salinhas';
import type { ConfigEspera, Espera, EsperaConectada, NovaEspera } from './tipos-espera';
import type { Dataset, Linha } from './seed-ficticio';

// As mesmas migrations SQL que irão para o Supabase na fase B.
const MIGRATIONS = import.meta.glob('../../../../db/migrations/*.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

/** Migrations renomeadas depois de já terem rodado em algum aparelho: nome atual → nome antigo, que vale como aplicada. */
const NOMES_ANTIGOS: Record<string, string> = {
  '20261218000002_foto_ajuste.sql': '20261218000001_foto_ajuste.sql',
};

/** Ordem de carga respeitando as chaves estrangeiras. */
const ORDEM_TABELAS = [
  'grupos', 'anos', 'ministerios', 'pessoas', 'pessoas_documentos', 'responsaveis', 'consentimentos', 'equipe_membros',
  'crisma_matriculas', 'grupo_participantes', 'casas', 'casa_membros', 'salinhas', 'salinha_membros', 'salinha_grupinhos', 'salinha_grupinho_pessoas', 'celulas', 'celula_membros',
  'eventos', 'presencas', 'avaliacoes_servo', 'retiro_familias', 'participacoes', 'participacao_funcoes',
  'escalas_config', 'escalas', 'escala_turnos', 'escala_pessoas', 'escala_regras', 'credenciamento_config', 'credenciamento_pessoas', 'onibus', 'onibus_contagens', 'onibus_lideres', 'transporte_servos', 'importacoes', 'importacao_itens',
  'planilhas_conectadas', 'planilha_respostas', 'contatos_familia', 'carteira_acompanhamento', 'pares_conferidos', 'inscricao_respostas',
  'filtros_salvos', 'regras_inscricao', 'inscricoes', 'lista_espera_config', 'lista_espera',
] as const;

export class RepositorioPGliteLocal implements RepositorioDados {
  private db: PGlite | null = null;
  private readonly dataDir?: string;
  /** `dataDir`: 'idb://fanuel' no navegador; vazio = memória (testes). */
  constructor(dataDir?: string) {
    this.dataDir = dataDir;
  }

  private get pg(): PGlite {
    if (!this.db) throw new Error('Banco ainda não iniciado. Chame iniciar() antes.');
    return this.db;
  }

  private iniciando: Promise<void> | null = null;

  /** Idempotente: chamadas simultâneas esperam a mesma inicialização. */
  iniciar(): Promise<void> {
    this.iniciando ??= this.abrirEMigrar();
    return this.iniciando;
  }

  private async abrirEMigrar(): Promise<void> {
    this.db = await PGlite.create(this.dataDir);
    gravarAoFimDaTransacao(this.db);
    await this.pg.exec(`create table if not exists _migrations (nome text primary key, aplicada_em timestamptz not null default now())`);
    const feitas = new Set((await this.pg.query<{ nome: string }>(`select nome from _migrations`)).rows.map((r) => r.nome));
    for (const caminho of Object.keys(MIGRATIONS).sort()) {
      const nome = caminho.split('/').pop()!;
      if (feitas.has(nome) || feitas.has(NOMES_ANTIGOS[nome])) continue;
      await this.pg.transaction(async (tx) => {
        await tx.exec(MIGRATIONS[caminho]);
        await tx.query(`insert into _migrations (nome) values ($1)`, [nome]);
      });
    }
    await this.pg.transaction((tx) => garantirBase(tx));
    await this.atualizarEstatisticas();
  }

  /** O PGlite não tem autovacuum: sem isto, as consultas com muitas junções ficam centenas de vezes mais lentas. */
  private async atualizarEstatisticas(): Promise<void> {
    await this.pg.exec('analyze');
  }

  async estado(): Promise<EstadoDados> {
    const r = await this.pg.query<{ pessoas: number; presencas: number }>(
      `select (select count(*) from pessoas where deleted_at is null)::int as pessoas, (select count(*) from presencas where deleted_at is null)::int as presencas`,
    );
    const { pessoas, presencas } = r.rows[0];
    return { pessoas, presencas, vazio: pessoas === 0 };
  }

  /** Apaga pessoas e todo o resto. Os grupos e ministérios voltam, para dar para importar em seguida. */
  async apagarTudo(): Promise<void> {
    await this.pg.transaction(async (tx) => {
      await esvaziar(tx);
      await garantirBase(tx);
    });
  }

  async carregarFicticios(): Promise<void> {
    // Carregado só quando usado: o gerador (faker) é pesado e não precisa ir no pacote principal.
    const { gerarDatasetFicticio } = await import('./seed-ficticio');
    await this.carregarDataset(gerarDatasetFicticio({ hoje: new Date() }));
  }

  /** Troca tudo o que está no aparelho por estas linhas. Esvaziar e inserir ficam na mesma transação: se algo falhar, volta tudo como estava. */
  async carregarDataset(d: Dataset): Promise<void> {
    await this.pg.transaction(async (tx) => {
      try {
        await esvaziar(tx);
        for (const tabela of ORDEM_TABELAS) {
          const linhas = d[tabela] ?? [];
          for (let i = 0; i < linhas.length; i += 2000) {
            const lote = linhas.slice(i, i + 2000);
            const colunas = colunasDe(lote);
            const lista = colunas.map((c) => `"${c}"`).join(', ');
            await tx.query(`insert into ${tabela} (${lista}) select ${lista} from json_populate_recordset(null::${tabela}, $1)`, [JSON.stringify(lote)]);
          }
        }
        await garantirBase(tx);
        // Cópias antigas guardavam uma função só, em `participacoes.funcao`.
        await tx.query(`select separar_funcoes_do_retiro()`);
      } catch (e) {
        // Só um erro daqui de dentro garante que nada mudou; depois da transação, a tela mostra o aviso geral.
        console.error(e);
        throw new ErroAmigavel('Não consegui carregar estes dados. Nada foi alterado: o que estava neste aparelho continua aqui.');
      }
    });
    await this.atualizarEstatisticas();
  }

  /** `ano`: ano escolhido no app; sem ano = o ano ativo. */
  async resumoGrupo(grupo: SlugGrupo, anoEscolhido?: number): Promise<ResumoGrupo> {
    const g = await this.pg.query<{ id: string; config: ConfigGrupo }>(`select id, config from grupos where slug = $1`, [grupo]);
    const a = await this.pg.query<{ id: string; ano: number }>(
      `select id, ano from anos where ($1::int is null and ativo) or ano = $1::int order by ativo desc limit 1`, [anoEscolhido ?? null]);
    const ano = a.rows[0];
    if (!g.rows[0] || !ano) {
      return { grupo, ano: anoEscolhido ?? new Date().getFullYear(), participantesAtivos: 0, sairam: 0, servos: 0, presencaMediaRecente: null, emRisco: 0, proximaData: null };
    }
    const grupoId = g.rows[0].id;
    const limite = g.rows[0].config?.limite_faltas ?? 5;
    const r = await this.pg.query<{ ativos: number; sairam: number; servos: number; risco: number; media: number | null }>(
      `with turma as (
         select t.pessoa_id, t.status from (
           select pessoa_id, status from crisma_matriculas where ano_id = $2 and deleted_at is null and $3 = 'matricula_crisma'
           union all
           select pessoa_id, status from grupo_participantes where grupo_id = $1 and ano_id = $2 and deleted_at is null and $3 = 'participantes'
         ) t join pessoas p on p.id = t.pessoa_id where p.deleted_at is null
       ), recentes as (
         select id from eventos where grupo_id = $1 and ano_id = $2 and tipo = 'encontro' and data_inicio <= $5::date and deleted_at is null
           and exists (select 1 from presencas x where x.evento_id = eventos.id and x.status = 'presente' and x.deleted_at is null)
         order by data_inicio desc limit 4
       ), faltas as (
         select pr.pessoa_id, count(*) filter (where pr.status = any($6::text[])) as f
         from presencas pr join eventos e on e.id = pr.evento_id
         where e.grupo_id = $1 and e.ano_id = $2 and pr.deleted_at is null and e.deleted_at is null group by pr.pessoa_id
       )
       select
         (select count(*) from turma where status in ('ativo','crismado'))::int as ativos,
         (select count(*) from turma where status in ('desistente','intercambio','saiu'))::int as sairam,
         (select count(distinct em.pessoa_id) from equipe_membros em join pessoas p on p.id = em.pessoa_id where em.grupo_id = $1 and em.ano_id = $2 and em.deleted_at is null and p.deleted_at is null)::int as servos,
         (select count(*) from turma t join faltas f using (pessoa_id) where t.status = 'ativo' and f.f > $4)::int as risco,
         (select avg(case when status in ('presente','atraso') then 1.0 else 0 end) from presencas x join pessoas p on p.id = x.pessoa_id where p.deleted_at is null and x.deleted_at is null and x.evento_id in (select id from recentes) and not ${inscricoes.NAO_ACEITA('x.pessoa_id', '$1', '$2')})::float as media`,
      [grupoId, ano.id, TURMA_DO_GRUPO[grupo], limite, hojeIso(), statusDeFalta(grupo, ano.ano, g.rows[0].config)],
    );
    const p = await this.pg.query<NonNullable<ResumoGrupo['proximaData']>>(
      `select id, tipo, to_char(data_inicio, 'YYYY-MM-DD') as data, to_char(data_fim, 'YYYY-MM-DD') as "dataFim", nome, conteudo, pregador from eventos e
       where grupo_id = $1 and ano_id = $2 and tipo not in ('reuniao','sem_encontro') and coalesce(data_fim, data_inicio) >= $3::date and deleted_at is null and ${datas.VALE} order by data_inicio limit 1`,
      [grupoId, ano.id, hojeIso()],
    );
    const x = r.rows[0];
    // Fora da Crisma, participante é também quem foi a retiro ou está em célula: a mesma conta da tela Participantes.
    if (TURMA_DO_GRUPO[grupo] === 'participantes') x.ativos = (await this.pessoasDoGrupo(grupo, ano.ano)).filter((p) => ehParticipante(p, grupo) && p.situacao !== 'saiu').length;
    return {
      grupo, ano: ano.ano, participantesAtivos: x.ativos, sairam: x.sairam, servos: x.servos,
      presencaMediaRecente: x.media, emRisco: x.risco, proximaData: p.rows[0] ?? null,
    };
  }
  async servosDoAno(anoEscolhido?: number): Promise<ServoResumo[]> {
    const r = await this.pg.query<{ servos: ServoResumo[] | null }>(
      `with ano as (select id from anos where ($1::int is null and ativo) or ano = $1::int order by ativo desc limit 1),
       servico as (
         select em.pessoa_id, g.slug as grupo,
                -- o papel mais alto da pessoa naquele grupo
                (array_agg(em.papel order by case em.papel when 'coord_geral' then 1 when 'coord_ministerio' then 2 else 3 end))[1] as papel,
                coalesce(array_agg(distinct m.nome) filter (where m.nome is not null and m.tipo <> 'coordenacao'), '{}') as ministerios,
                (select json_build_object('recomendacao', a.recomendacao, 'pontosFortes', a.pontos_fortes, 'aDesenvolver', a.a_desenvolver, 'observacao', a.observacao)
                   from avaliacoes_servo a where a.pessoa_id = em.pessoa_id and a.grupo_id = em.grupo_id and a.ano_id = em.ano_id and a.deleted_at is null) as avaliacao
         from equipe_membros em
         join grupos g on g.id = em.grupo_id
         left join ministerios m on m.id = em.ministerio_id
         where em.ano_id = (select id from ano) and em.deleted_at is null
         group by em.pessoa_id, g.slug, em.grupo_id, em.ano_id
       )
       select json_agg(json_build_object(
                'pessoaId', p.id, 'nome', p.nome,
                'idade', extract(year from age(p.data_nascimento))::int,
                'servicos', (select json_agg(json_build_object('grupo', s.grupo, 'papel', s.papel, 'ministerios', s.ministerios, 'avaliacao', s.avaliacao) order by s.grupo) from servico s where s.pessoa_id = p.id)
              ) order by p.nome_busca) as servos
       from pessoas p
       where p.deleted_at is null and exists (select 1 from servico s where s.pessoa_id = p.id)`,
      [anoEscolhido ?? null],
    );
    return r.rows[0]?.servos ?? [];
  }

  retiros(): Promise<RetiroInfo[]> { return retiros.retiros(this.pg); }
  retiro(id: string): Promise<RetiroComInscritos | null> { return retiros.retiro(this.pg, id); }
  mudarInscricaoNoRetiro(eventoId: string, pessoaId: string, status: StatusInscricaoRetiro | null): Promise<StatusInscricaoRetiro | null> {
    return retiros.mudarInscricaoNoRetiro(this.pg, eventoId, pessoaId, status);
  }
  mudarEquipeDoRetiro(eventoId: string, itens: LugarNoRetiro[]): Promise<LugarNoRetiro[]> { return retiros.mudarEquipeDoRetiro(this.pg, eventoId, itens); }
  buscarParaRetiro(eventoId: string, texto: string): Promise<PessoaParaRetiro[]> { return retiros.buscarParaRetiro(this.pg, eventoId, texto); }
  familiasDoRetiro(eventoId: string): Promise<FamiliasDoRetiro> { return familias.familiasDoRetiro(this.pg, eventoId); }
  guardarFamilias(eventoId: string, novas: FamiliaComPessoas[]): Promise<FamiliaComPessoas[]> { return familias.guardarFamilias(this.pg, eventoId, novas); }
  mudarDeFamilia(eventoId: string, itens: { pessoaId: string; familiaId: string | null }[]): Promise<void> { return familias.mudarDeFamilia(this.pg, eventoId, itens); }
  renomearFamilia(id: string, nome: string): Promise<void> { return familias.renomearFamilia(this.pg, id, nome); }
  escalasDoRetiro(eventoId: string): Promise<EscalasDoRetiro | null> { return escalas.escalasDoRetiro(this.pg, eventoId); }
  guardarEscalas(eventoId: string, novas: EscalasDoRetiro | null): Promise<EscalasDoRetiro | null> { return escalas.guardarEscalas(this.pg, eventoId, novas); }
  trocarNaEscala(turnoId: string, sai: string | null, entra: string | null): Promise<void> { return escalas.trocarNaEscala(this.pg, turnoId, sai, entra); }
  credenciamento(eventoId: string): Promise<Credenciamento> { return credenciamento.credenciamento(this.pg, eventoId); }
  marcarNoCredenciamento(eventoId: string, pessoaId: string, marca: MarcaCredenciamento): Promise<MarcaCredenciamento> { return credenciamento.marcarNoCredenciamento(this.pg, eventoId, pessoaId, marca); }
  configurarCredenciamento(eventoId: string, config: ConfigCredenciamento | null): Promise<ConfigCredenciamento | null> { return credenciamento.configurarCredenciamento(this.pg, eventoId, config); }
  transporte(eventoId: string): Promise<Transporte> { return transporte.transporte(this.pg, eventoId); }
  mudarTransporte(eventoId: string, pessoaId: string, sentido: Sentido, t: Trecho | null): Promise<void> { return transporte.mudarTransporte(this.pg, eventoId, pessoaId, sentido, t); }
  adicionarOnibus(eventoId: string, lugares: number): Promise<void> { return transporte.adicionarOnibus(this.pg, eventoId, lugares); }
  mudarLugaresDoOnibus(onibusId: string, lugares: number): Promise<void> { return transporte.mudarLugaresDoOnibus(this.pg, onibusId, lugares); }
  tirarOnibus(onibusId: string, tirar: boolean): Promise<void> { return transporte.tirarOnibus(this.pg, onibusId, tirar); }
  contarNoOnibus(onibusId: string, sentido: Sentido, quantos: number): Promise<void> { return transporte.contarNoOnibus(this.pg, onibusId, sentido, quantos); }
  marcarSaidaDoOnibus(onibusId: string, sentido: Sentido, quando: string | null): Promise<void> { return transporte.marcarSaidaDoOnibus(this.pg, onibusId, sentido, quando); }
  liderarOnibus(eventoId: string, pessoaId: string, onibusId: string | null): Promise<void> { return transporte.liderarOnibus(this.pg, eventoId, pessoaId, onibusId); }

  async anos(): Promise<number[]> {
    // Só anos com algum dado (equipe, turma, participantes ou evento; os encontros que o app cria sozinho não contam) ou abertos pelo Núcleo para montar a equipe.
    const r = await this.pg.query<{ ano: number }>(
      `select a.ano from anos a where a.deleted_at is null and (a.equipe_aberta or exists (select 1 from equipe_membros e where e.ano_id = a.id and e.deleted_at is null)
         or exists (select 1 from crisma_matriculas c where c.ano_id = a.id and c.deleted_at is null)
         or exists (select 1 from grupo_participantes gp where gp.ano_id = a.id and gp.deleted_at is null)
         or exists (select 1 from inscricoes i where i.ano_id = a.id and i.deleted_at is null and i.decisao is distinct from 'apagada')
         or exists (select 1 from eventos v where v.ano_id = a.id and v.deleted_at is null and (v.tipo <> 'encontro' or exists (select 1 from presencas x where x.evento_id = v.id and x.deleted_at is null))))
       order by a.ano desc`);
    return r.rows.map((x) => x.ano);
  }

  async buscarPorCondicoes(condicoes: Condicao[], modo: ModoFiltro = 'todas', anoEscolhido?: number): Promise<PessoaFiltrada[]> {
    if (condicoes.length === 0) return [];
    const params: unknown[] = [];
    const p = (v: unknown) => {
      params.push(v);
      return '$' + params.length;
    };
    const todas = `select id as pessoa_id from pessoas where deleted_at is null`;
    // Cada condição vira o conjunto de pessoas que a atendem; depois junta com "e" (intersect) ou "ou" (union).
    const conjunto = (c: Condicao): string => {
      switch (c.tipo) {
        case 'conduziu_celula':
        case 'na_celula':
          return `select m.pessoa_id from celula_membros m join celulas ce on ce.id = m.celula_id join anos a on a.id = ce.ano_id
            ${c.tipo === 'na_celula' ? `join ministerios mi on mi.id = ce.ministerio_id join grupos g on g.id = mi.grupo_id` : ''}
            where m.funcao = '${c.tipo === 'conduziu_celula' ? 'conduz' : 'participante'}' and a.ano = ${p(c.ano)} and m.deleted_at is null and ce.deleted_at is null
            ${c.tipo === 'na_celula' ? `and g.slug = ${p(c.grupo)}` : ''}`;
        case 'crismou':
          return `select cm.pessoa_id from crisma_matriculas cm join anos a on a.id = cm.ano_id where cm.status = 'crismado' and cm.deleted_at is null${c.ano == null ? '' : ` and a.ano = ${p(c.ano)}`}`;
        case 'no_ministerio':
          return `select em.pessoa_id from equipe_membros em join ministerios m on m.id = em.ministerio_id join grupos g on g.id = em.grupo_id join anos a on a.id = em.ano_id
            where lower(m.nome) = lower(${p(c.ministerio)}) and a.ano = ${p(c.ano)} and em.deleted_at is null${c.grupo === 'todos' ? '' : ` and g.slug = ${p(c.grupo)}`}`;
        case 'na_equipe':
          return `select em.pessoa_id from equipe_membros em join grupos g on g.id = em.grupo_id join anos a on a.id = em.ano_id where g.slug = ${p(c.grupo)} and a.ano = ${p(c.ano)} and em.deleted_at is null`;
        case 'sem_equipe':
          return `${todas} except select em.pessoa_id from equipe_membros em join anos a on a.id = em.ano_id where a.ano = ${p(c.ano)} and em.deleted_at is null`;
        case 'participou_retiros':
        case 'serviu_retiros': {
          // Em quantos retiros do grupo no ano (0 entra: quem não foi a nenhum).
          const tipo = c.tipo === 'participou_retiros' ? 'participante' : 'servo';
          return `select x.id as pessoa_id from (
              select p.id, (select count(distinct e.id) from participacoes pa join eventos e on e.id = pa.evento_id join grupos g on g.id = e.grupo_id join anos a on a.id = e.ano_id
                            where pa.pessoa_id = p.id and pa.tipo = '${tipo}' and e.tipo = 'retiro' and g.slug = ${p(c.grupo)} and a.ano = ${p(c.ano)}
                              and pa.deleted_at is null and e.deleted_at is null and coalesce(pa.status_inscricao, '') <> 'cancelado')::int as n
              from pessoas p where p.deleted_at is null) x
            where x.n = any(${p(c.quantos)}::int[])`;
        }
        default: {
          const tipo = c.tipo === 'participou' || c.tipo === 'nao_participou' ? 'participante' : 'servo';
          const serie = c.serie === 'qualquer' ? '' : ` and e.serie = ${p(c.serie)}`;
          const sql = `select pa.pessoa_id from participacoes pa join eventos e on e.id = pa.evento_id join grupos g on g.id = e.grupo_id join anos a on a.id = e.ano_id
                       where pa.tipo = '${tipo}' and g.slug = ${p(c.grupo)} and a.ano = ${p(c.ano)}${serie} and pa.deleted_at is null and coalesce(pa.status_inscricao, '') <> 'cancelado'`;
          return c.tipo.startsWith('nao_') ? `${todas} except ${sql}` : sql;
        }
      }
    };
    const ids = condicoes.map((c) => `(${conjunto(c)})`).join(modo === 'todas' ? ' intersect ' : ' union ');
    const ano = p(anoEscolhido ?? null);
    const r = await this.pg.query<PessoaFiltrada>(
      `with ids as (select distinct pessoa_id from (${ids}) x),
            escolhido as (select id from anos where (${ano}::int is null and ativo) or ano = ${ano}::int order by ativo desc limit 1)
       select p.id as "pessoaId", p.nome, extract(year from age(p.data_nascimento))::int as idade, p.telefone,
              (select max(a.ano) from crisma_matriculas cm join anos a on a.id = cm.ano_id where cm.pessoa_id = p.id and cm.status = 'crismado' and cm.deleted_at is null) as "anoCrisma",
              coalesce((select array_agg(distinct g.slug) from equipe_membros em join grupos g on g.id = em.grupo_id
                        where em.pessoa_id = p.id and em.ano_id = (select id from escolhido) and em.deleted_at is null), '{}') as "gruposNoAno",
              coalesce(
                (select g.slug from equipe_membros em join grupos g on g.id = em.grupo_id join anos a on a.id = em.ano_id
                  where em.pessoa_id = p.id and em.deleted_at is null order by a.ano desc limit 1),
                (select g.slug from participacoes pa join eventos e on e.id = pa.evento_id join grupos g on g.id = e.grupo_id
                  where pa.pessoa_id = p.id and pa.deleted_at is null order by e.data_inicio desc limit 1),
                'crisma') as grupo
       from pessoas p join ids on ids.pessoa_id = p.id
       where p.deleted_at is null
       order by p.nome_busca`,
      params,
    );
    return r.rows;
  }

  // ---------- Filtros salvos (Núcleo) ----------
  async filtrosSalvos(): Promise<FiltroSalvo[]> {
    const r = await this.pg.query<FiltroSalvo>(`select id, nome, condicoes, modo from filtros_salvos where deleted_at is null order by created_at`);
    return r.rows;
  }

  async salvarFiltro(f: FiltroSalvo): Promise<void> {
    await this.pg.query(
      `insert into filtros_salvos (id, nome, condicoes, modo) values ($1, $2, $3, $4)
       on conflict (id) do update set nome = excluded.nome, condicoes = excluded.condicoes, modo = excluded.modo, deleted_at = null`,
      [f.id, f.nome, JSON.stringify(f.condicoes), f.modo]);
  }

  async apagarFiltro(id: string): Promise<void> {
    await this.pg.query(`update filtros_salvos set deleted_at = now() where id = $1`, [id]);
  }

  async restaurarFiltro(id: string): Promise<void> {
    await this.pg.query(`update filtros_salvos set deleted_at = null where id = $1`, [id]);
  }

  // ---------- Pessoas e importação (P1): implementação em pglite-pessoas.ts ----------
  pessoasDoGrupo(grupo: SlugGrupo, ano: number): Promise<PessoaLista[]> { return pessoas.pessoasDoGrupo(this.pg, grupo, ano); }
  carometro(grupo: SlugGrupo, ano: number): Promise<PessoaCarometro[]> { return pessoas.carometro(this.pg, grupo, ano); }
  carometroDePessoas(ids: string[], ano: number): Promise<PessoaCarometro[]> { return pessoas.carometroDePessoas(this.pg, ids, ano); }
  ficha(pessoaId: string, ano: number, grupo: SlugGrupo): Promise<Ficha | null> { return pessoas.ficha(this.pg, pessoaId, ano, grupo); }
  criarPessoa(dados: PessoaEntrada, grupo: SlugGrupo, ano: number, como?: ComoEntra): Promise<string> { return pessoas.criarPessoa(this.pg, dados, grupo, ano, como); }
  atualizarPessoa(pessoaId: string, dados: PessoaEntrada): Promise<void> { return pessoas.atualizarPessoa(this.pg, pessoaId, dados); }
  ajustarFoto(pessoaId: string, ajuste: FotoAjuste | null): Promise<void> { return pessoas.ajustarFoto(this.pg, pessoaId, ajuste); }
  apagarPessoa(pessoaId: string): Promise<void> { return pessoas.apagarPessoa(this.pg, pessoaId, true); }
  restaurarPessoa(pessoaId: string): Promise<void> { return pessoas.apagarPessoa(this.pg, pessoaId, false); }
  mapeamentoLembrado(assinatura: string): Promise<Record<string, string> | null> { return pessoas.mapeamentoLembrado(this.pg, assinatura); }
  pessoasParecidas(linhas: PessoaEntrada[]): Promise<PessoaParecida[][]> { return pessoas.pessoasParecidas(this.pg, linhas); }
  async importar(pedido: PedidoImportacao): Promise<ResumoImportacao> {
    const r = await pessoas.importar(this.pg, pedido);
    if (pedido.linhas.length > 50) await this.atualizarEstatisticas();
    return r;
  }
  comparacao(grupo: SlugGrupo, ano: number): Promise<Comparacao> { return pessoas.comparacao(this.pg, grupo, ano); }
  conferirPar(a: string, b: string, tipo: TipoConferencia): Promise<void> { return pessoas.conferirPar(this.pg, a, b, tipo); }
  desfazerConferencia(a: string, b: string, tipo: TipoConferencia): Promise<void> { return pessoas.desfazerConferencia(this.pg, a, b, tipo); }
  importacoes(grupo: SlugGrupo): Promise<ResumoImportacao[]> { return pessoas.importacoes(this.pg, grupo); }
  desfazerImportacao(importacaoId: string): Promise<void> { return pessoas.desfazerImportacao(this.pg, importacaoId); }
  importarHistorico(pedido: PedidoHistorico): Promise<ResumoImportacao> { return importarHistorico(this.pg, pedido); }

  // ---------- Chamada ----------
  encontros(grupo: SlugGrupo, ano: number): Promise<Encontro[]> { return chamadas.encontros(this.pg, grupo, ano); }
  chamada(eventoId: string): Promise<Chamada | null> { return chamadas.chamada(this.pg, eventoId); }
  marcarPresencas(eventoId: string, marcas: Marca[]): Promise<void> { return chamadas.marcarPresencas(this.pg, eventoId, marcas); }

  // ---------- Cronograma ----------
  cronograma(grupo: SlugGrupo, ano: number): Promise<DataDoCronograma[]> { return datas.cronograma(this.pg, grupo, ano); }
  salvarData(n: NovaData, id?: string): Promise<string> { return datas.salvarData(this.pg, n, id); }
  apagarData(id: string): Promise<void> { return datas.apagarData(this.pg, id, true); }
  restaurarData(id: string): Promise<void> { return datas.apagarData(this.pg, id, false); }

  // ---------- Saída e faltas ----------
  marcarSaida(pessoaId: string, grupo: SlugGrupo, ano: number, s: Saida): Promise<void> { return faltas.situacaoNaTurma(this.pg, pessoaId, grupo, ano, s); }
  voltarParaTurma(pessoaId: string, grupo: SlugGrupo, ano: number): Promise<void> { return faltas.situacaoNaTurma(this.pg, pessoaId, grupo, ano, null); }
  faltas(grupo: SlugGrupo, ano: number): Promise<PainelFaltas> { return faltas.painelFaltas(this.pg, grupo, ano, hojeIso()); }
  contatos(pessoaId: string, grupo: SlugGrupo, ano: number): Promise<Contato[]> { return faltas.contatos(this.pg, pessoaId, grupo, ano); }
  registrarContato(c: NovoContato): Promise<string> { return faltas.registrarContato(this.pg, c); }
  apagarContato(id: string): Promise<void> { return faltas.apagarContato(this.pg, id); }

  secretaria(grupo: SlugGrupo, ano: number): Promise<ServoSecretaria[]> { return faltas.secretaria(this.pg, grupo, ano); }
  atribuir(grupo: SlugGrupo, ano: number, itens: Atribuicao[]): Promise<void> { return faltas.atribuir(this.pg, grupo, ano, itens); }

  painel(grupo: SlugGrupo, ano: number): Promise<DadosPainel> { return dadosPainel(this.pg, grupo, ano, hojeIso()); }

  // ---------- Inscrições ----------
  listaEspera(grupo: SlugGrupo, ano: number, eventoId?: string): Promise<Espera> { return espera.listaEspera(this.pg, grupo, ano, eventoId); }
  esperasConectadas(grupo: SlugGrupo): Promise<EsperaConectada[]> { return espera.esperasConectadas(this.pg, grupo); }
  salvarEspera(grupo: SlugGrupo, ano: number, m: Partial<ConfigEspera>, eventoId?: string): Promise<void> { return espera.salvarEspera(this.pg, grupo, ano, m, eventoId); }
  guardarEspera(grupo: SlugGrupo, ano: number, pessoas: NovaEspera[], nome: string, eventoId?: string): Promise<number> { return espera.guardarEspera(this.pg, grupo, ano, pessoas, nome, eventoId); }
  marcarChamada(id: string, dia: string | null): Promise<void> { return espera.marcarChamada(this.pg, id, dia); }
  tirarDaEspera(id: string, tirar: boolean): Promise<void> { return espera.tirarDaEspera(this.pg, id, tirar); }
  inscricoes(grupo: SlugGrupo, ano: number): Promise<InscricoesDoAno> { return inscricoes.inscricoes(this.pg, grupo, ano); }
  salvarRegraInscricao(grupo: SlugGrupo, ano: number, r: RegraInscricao): Promise<VoltaInscricoes> { return inscricoes.salvarRegra(this.pg, grupo, ano, r); }
  decidirInscricao(grupo: SlugGrupo, ano: number, alvo: AlvoInscricao, d: DecisaoInscricao): Promise<VoltaInscricoes> { return inscricoes.decidirInscricao(this.pg, grupo, ano, alvo, d); }
  entrarNaTurma(grupo: SlugGrupo, ano: number, prontas: InscricaoPronta[]): Promise<VoltaInscricoes> { return inscricoes.entrarNaTurma(this.pg, grupo, ano, prontas); }
  desfazerInscricoes(v: VoltaInscricoes): Promise<void> { return inscricoes.desfazerInscricoes(this.pg, v); }
  apagarInscricaoDeVez(id: string): Promise<boolean> { return inscricoes.apagarInscricaoDeVez(this.pg, id); }
  naoAceitasPorIdade(grupo: SlugGrupo, ano: number): Promise<NaoAceitaPorIdade[]> { return inscricoes.naoAceitasPorIdade(this.pg, grupo, ano); }
  marcarConvite(id: string, ano: number, dia: string | null): Promise<void> { return inscricoes.marcarConvite(this.pg, id, ano, dia); }
  anotarInscricoes(planilhaId: string, pessoas: AnotacaoInscricao[], tratadas: string[]): Promise<void> { return inscricoes.anotarInscricoes(this.pg, planilhaId, pessoas, tratadas); }

  // ---------- Equipe e ministérios ----------
  salinhas(grupo: SlugGrupo, ano: number): Promise<SalinhasDoAno> { return salinhas.salinhasDoAno(this.pg, grupo, ano); }
  criarSalinhas(grupo: SlugGrupo, ano: number, nomes: string[]): Promise<string[]> { return salinhas.criarSalinhas(this.pg, grupo, ano, nomes); }
  renomearSalinha(id: string, nome: string): Promise<void> { return salinhas.renomearSalinha(this.pg, id, nome); }
  ajustarSalinha(id: string, ajuste: { vagas?: number | null; maisVelhos?: boolean }): Promise<void> { return salinhas.ajustarSalinha(this.pg, id, ajuste); }
  apagarSalinha(id: string): Promise<VoltaSalinha> { return salinhas.apagarSalinha(this.pg, id); }
  restaurarSalinha(volta: VoltaSalinha): Promise<void> { return salinhas.restaurarSalinha(this.pg, volta); }
  salvarGrupinho(grupo: SlugGrupo, ano: number, g: Omit<Grupinho, 'id'> & { id?: string }): Promise<string> { return salinhas.salvarGrupinho(this.pg, grupo, ano, g); }
  apagarGrupinho(id: string): Promise<void> { return salinhas.apagarGrupinho(this.pg, id); }
  restaurarGrupinho(id: string): Promise<void> { return salinhas.restaurarGrupinho(this.pg, id); }
  anotarParaSalinha(pessoaId: string, anotacao: AnotacaoSalinha): Promise<AnotacaoSalinha> { return salinhas.anotarParaSalinha(this.pg, pessoaId, anotacao); }
  porNaSalinha(grupo: SlugGrupo, ano: number, itens: LugarNaSalinha[]): Promise<LugarNaSalinha[]> { return salinhas.porNaSalinha(this.pg, grupo, ano, itens); }
  equipeDoGrupo(grupo: SlugGrupo, ano: number): Promise<EquipeDoGrupo> { return equipe.equipeDoGrupo(this.pg, grupo, ano); }
  equipeDoAnoAnterior(grupo: SlugGrupo, ano: number): Promise<CandidatoEquipe[]> { return equipe.equipeDoAnoAnterior(this.pg, grupo, ano); }
  buscarParaEquipe(grupo: SlugGrupo, ano: number, texto: string): Promise<PessoaParaEquipe[]> { return equipe.buscarParaEquipe(this.pg, grupo, ano, texto); }
  adicionarNaEquipe(grupo: SlugGrupo, ano: number, itens: NovoMembro[]): Promise<LinhaEquipe[]> { return equipe.adicionarNaEquipe(this.pg, grupo, ano, itens); }
  moverMembros(grupo: SlugGrupo, ano: number, ids: string[], ministerioId: string | null): Promise<LinhaEquipe[]> { return equipe.moverMembros(this.pg, grupo, ano, ids, ministerioId); }
  definirPapel(grupo: SlugGrupo, ano: number, ids: string[], papel: PapelEquipe): Promise<LinhaEquipe[]> { return equipe.definirPapel(this.pg, grupo, ano, ids, papel); }
  tirarDaEquipe(grupo: SlugGrupo, ano: number, pessoaIds: string[]): Promise<LinhaEquipe[]> { return equipe.tirarDaEquipe(this.pg, grupo, ano, pessoaIds); }
  desfazerEquipe(linhas: LinhaEquipe[]): Promise<void> { return equipe.restaurarEquipe(this.pg, linhas); }
  criarMinisterio(grupo: SlugGrupo, nome: string): Promise<string> { return equipe.criarMinisterio(this.pg, grupo, nome); }
  renomearMinisterio(id: string, nome: string): Promise<void> { return equipe.renomearMinisterio(this.pg, id, nome); }
  encerrarMinisterio(id: string, ano: number): Promise<void> { return equipe.encerrarMinisterio(this.pg, id, ano); }
  reabrirMinisterio(id: string): Promise<void> { return equipe.reabrirMinisterio(this.pg, id); }
  comecarAno(ano: number): Promise<void> { return equipe.comecarAno(this.pg, ano); }
  montagemConcluida(ano: number): Promise<boolean> { return equipe.montagemConcluida(this.pg, ano); }
  concluirMontagem(ano: number, concluida: boolean): Promise<void> { return equipe.concluirMontagem(this.pg, ano, concluida); }
  montagemDoAno(ano: number, ids?: string[]): Promise<PessoaMontagem[]> { return equipe.montagemDoAno(this.pg, ano, ids); }
  resumoEquipes(ano: number): Promise<ResumoEquipe[]> { return equipe.resumoEquipes(this.pg, ano); }

  // ---------- Planilhas conectadas ----------
  planilhasConectadas(grupo: SlugGrupo): Promise<PlanilhaConectada[]> { return conexoes.planilhasConectadas(this.pg, grupo); }
  conectarPlanilha(c: NovaConexao): Promise<string> { return conexoes.conectarPlanilha(this.pg, c); }
  desconectarPlanilha(id: string): Promise<void> { return conexoes.desconectarPlanilha(this.pg, id); }
  respostasTratadas(id: string): Promise<Set<string>> { return conexoes.respostasTratadas(this.pg, id); }
  registrarSincronizacao(id: string): Promise<void> { return conexoes.registrarSincronizacao(this.pg, id); }
  entradaDaPessoa(pessoaId: string): Promise<PessoaEntrada> { return pessoas.entradaDaPessoa(this.pg, pessoaId); }

  // ---------- Cópia de tudo ----------
  async exportarTudo(): Promise<Copia> {
    const tabelas: Copia['tabelas'] = {};
    for (const t of ORDEM_TABELAS) {
      const r = await this.pg.query<{ linhas: Record<string, unknown>[] }>(`select coalesce(json_agg(x), '[]'::json) as linhas from ${t} x`);
      tabelas[t] = r.rows[0].linhas;
    }
    return { app: 'fanuel', versao: 1, exportadaEm: new Date().toISOString(), tabelas };
  }

  async importarTudo(copia: Copia): Promise<void> {
    const conhecidas = new Set<string>(ORDEM_TABELAS);
    const tabelas = Object.fromEntries(Object.entries(lerCopia(copia).tabelas).filter(([t]) => conhecidas.has(t)));
    await this.carregarDataset(tabelas as Dataset);
  }
}

/**
 * PGlite 0.6: `transaction()` confirma (COMMIT) sem copiar para o IndexedDB; a cópia só acontece na operação seguinte.
 * Quem fecha a aba logo depois perde a última gravação. Aqui toda transação só termina depois de copiada.
 */
function gravarAoFimDaTransacao(db: PGlite): void {
  const original = db.transaction.bind(db);
  db.transaction = (async (f: Parameters<typeof original>[0]) => {
    const r = await original(f);
    await db.syncToFs();
    return r;
  }) as typeof db.transaction;
}

async function esvaziar(tx: Transaction): Promise<void> {
  await tx.exec(`truncate ${[...ORDEM_TABELAS].reverse().join(', ')} cascade`);
}

function colunasDe(lote: Linha[]): string[] {
  const c = new Set<string>();
  for (const l of lote) for (const k of Object.keys(l)) c.add(k);
  return [...c];
}
