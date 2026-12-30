// O que o app precisa ter mesmo sem nenhuma pessoa: os grupos, as regras de cada um e os ministérios.
// Não são dados pessoais. Sem isto não dá para importar nem cadastrar ninguém.
import { hojeIso } from '../datas';
import { GRUPOS, diaDoEncontro, type ConfigGrupo, type SlugGrupo, type StatusPresenca } from './tipos';

/** As regras que a Acolhida da Crisma já usa nas planilhas. */
const ESCALAS_CRISMA: ConfigGrupo['escalas_padrao'] = {
  regras: [
    { quem: 'braco', dia: 0, tipo: 'so', escala: 'Limpeza' }, { quem: 'braco', dia: 1, tipo: 'so', escala: 'Intercessão noturna' },
    { quem: 'musica', dia: 0, tipo: 'so', escala: 'Intercessão noturna' }, { quem: 'musica', dia: 1, tipo: 'so', escala: 'Limpeza' },
    { quem: 'secretaria', tipo: 'sem_madrugada' }, { quem: 'coordenacao', tipo: 'fora' }, { quem: 'Cozinha', tipo: 'fora' },
  ],
};
const FORA_DAS_ESCALAS: NonNullable<ConfigGrupo['escalas_padrao']>['regras'] = [{ quem: 'coordenacao', tipo: 'fora' }, { quem: 'Cozinha', tipo: 'fora' }];

export const CONFIG: Record<SlugGrupo, ConfigGrupo> = {
  crisma: { paroquia: 'Paróquia Bom Jesus do Vale', retiro_com_inscricao: true, escalas_padrao: ESCALAS_CRISMA, credenciamento_padrao: { por: 'casa' }, familias_pelas_celulas: ['kerigma'], pais_longe_da_celula: true, limite_faltas: 5, justificada_conta_desde: 2026, conferir_inscricoes_desde: 2027, feriados_perto: [-2, 1], chamada_por: 'casa', salinhas_montadas_por: ['secretaria', 'acolhida'], retiro_conta_como_encontro: true, alertas_faltas: { seguidas: 3, faixas: [5, 10] }, modulos: ['inscricoes', 'presenca', 'casas', 'salinhas', 'celulas', 'retiros'] },
  perse: { modulos: ['retiros'], retiro_com_vagas: true, escalas_padrao: { sem_intercessao_noturna: true, ronda_noturna_no_semestre: 1, regras: FORA_DAS_ESCALAS }, credenciamento_padrao: { avisa_remedio: true } },
  goff: { modulos: ['retiros', 'celulas'], retiro_com_vagas: true, escalas_padrao: { regras: FORA_DAS_ESCALAS } },
  master: { modulos: ['retiros', 'celulas'], escalas_padrao: { regras: FORA_DAS_ESCALAS } },
  inter: { modulos: [] },
  acorda: { modulos: ['acoes'] },
};

/** O grupo tem a tela Inscrições? Vale a configuração do app: aparelho com dados antigos não tem este módulo guardado. */
export const temInscricoes = (grupo: SlugGrupo): boolean => !!CONFIG[grupo].modulos?.includes('inscricoes');
/** O grupo monta salinhas? A aba fica dentro de Inscrições. */
export const temSalinhas = (grupo: SlugGrupo): boolean => temInscricoes(grupo) && !!CONFIG[grupo].modulos?.includes('salinhas');
/** Os retiros do grupo têm limite de vagas e lista de espera? */
export const retiroComVagas = (grupo: SlugGrupo): boolean => !!CONFIG[grupo].retiro_com_vagas;
/** Neste retiro, as famílias podem ser as próprias células? */
export const familiasPelasCelulas = (grupo: SlugGrupo, serie: string | null): boolean => !!serie && !!CONFIG[grupo].familias_pelas_celulas?.includes(serie);
/** Os pais não ficam com gente da própria célula neste retiro? */
export const paisLongeDaCelula = (grupo: SlugGrupo, serie: string | null): boolean => !!CONFIG[grupo].pais_longe_da_celula && !familiasPelasCelulas(grupo, serie);
/** Além do próprio dia, a quantos dias do encontro um feriado também é avisado. */
export const feriadosPerto = (grupo: SlugGrupo): number[] => CONFIG[grupo].feriados_perto ?? [];
/** Neste ano, quem já está na turma também é conferido? (turmas antigas, do histórico, não) */
export const confereTurma = (grupo: SlugGrupo, ano: number): boolean => ano >= (CONFIG[grupo].conferir_inscricoes_desde ?? Infinity);

/**
 * Marcas que contam como falta no grupo, naquele ano. Aparelho (ou cópia antiga) sem a configuração segue o padrão.
 */
export function statusDeFalta(grupo: SlugGrupo, ano: number, config?: ConfigGrupo | null): StatusPresenca[] {
  const desde = config?.justificada_conta_desde ?? CONFIG[grupo].justificada_conta_desde;
  return desde != null && ano >= desde ? ['falta', 'justificada'] : ['falta'];
}

/** Primeiro ano com histórico no app (planilhas importadas). A ficha avisa que a Caminhada no Fanuel começa nele. */
export const HISTORICO_DESDE = 2025;

export const MINISTERIOS_BASE = ['coordenacao', 'secretaria', 'braco', 'midia', 'decoracao', 'acolhida', 'animacao', 'musica'] as const;
export const NOME_MINISTERIO: Record<string, string> = {
  coordenacao: 'Coordenação', secretaria: 'Secretaria', braco: 'Braço', midia: 'Mídia', decoracao: 'Decoração',
  acolhida: 'Acolhida', animacao: 'Animação', musica: 'Música', celulas: 'Células', catequese: 'Catequese',
};

export function tiposDeMinisterio(grupo: SlugGrupo): string[] {
  const tipos: string[] = [...MINISTERIOS_BASE];
  if (['crisma', 'goff', 'master'].includes(grupo)) tipos.push('celulas');
  if (grupo === 'crisma') tipos.push('catequese');
  return tipos;
}

interface Consulta { query<T>(sql: string, params?: unknown[]): Promise<{ rows: T[] }> }

const DIAS_DA_SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];

/**
 * Cria os encontros de cada grupo, no dia da semana dele, de hoje até o fim de cada ano aberto. A coordenação só completa.
 * O id sai do grupo e do dia: rodar de novo não repete, nem traz de volta o encontro apagado ou que mudou de dia.
 */
export async function preencherEncontros(db: Consulta): Promise<void> {
  const hoje = hojeIso();
  for (const { slug } of GRUPOS) {
    const dia = diaDoEncontro(slug);
    if (!dia) continue;
    await db.query(
      `insert into eventos (id, grupo_id, ano_id, tipo, nome, data_inicio)
       select md5('encontro:' || g.slug || ':' || to_char(d, 'YYYY-MM-DD'))::uuid, g.id, a.id, 'encontro', $2, d::date
       from grupos g cross join anos a cross join lateral generate_series(greatest(make_date(a.ano, 1, 1), $4::date)::timestamp, make_date(a.ano, 12, 31)::timestamp, interval '1 day') d
       where g.slug = $1 and a.deleted_at is null and extract(dow from d) = $3::int
         and not exists (select 1 from eventos e where e.grupo_id = g.id and e.ano_id = a.id and e.tipo = 'encontro' and e.data_inicio = d::date and e.deleted_at is null)
       on conflict (id) do nothing`, [slug, `Encontro de ${dia}`, DIAS_DA_SEMANA.indexOf(dia), hoje]);
  }
}

/** Cria os grupos que faltam os ministérios de quem não tem nenhum e os encontros do ano (primeiro uso, depois de "Apagar dados" ou de importar uma cópia incompleta). */
export async function garantirBase(db: Consulta): Promise<void> {
  const ja = await db.query<{ id: string; slug: SlugGrupo; comMinisterio: boolean }>(
    `select id, slug, exists (select 1 from ministerios m where m.grupo_id = g.id) as "comMinisterio" from grupos g`);
  for (const g of GRUPOS) {
    const existente = ja.rows.find((x) => x.slug === g.slug);
    if (existente?.comMinisterio) continue;
    const id = existente?.id ?? crypto.randomUUID();
    if (!existente) await db.query(`insert into grupos (id, slug, nome, dia_semana, config) values ($1, $2, $3, $4, $5)`, [id, g.slug, g.nome, g.dia, JSON.stringify(CONFIG[g.slug])]);
    for (const [ordem, tipo] of tiposDeMinisterio(g.slug).entries()) {
      await db.query(`insert into ministerios (id, grupo_id, nome, tipo, ordem) values ($1, $2, $3, $4, $5)`, [crypto.randomUUID(), id, NOME_MINISTERIO[tipo], tipo, ordem]);
    }
  }
  await preencherEncontros(db);
}
