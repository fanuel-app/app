// O que o app precisa ter mesmo sem nenhuma pessoa: os grupos, as regras de cada um e os ministérios.
// Não são dados pessoais. Sem isto não dá para importar nem cadastrar ninguém.
import { GRUPOS, type ConfigGrupo, type SlugGrupo, type StatusPresenca } from './tipos';

export const CONFIG: Record<SlugGrupo, ConfigGrupo> = {
  crisma: { paroquia: 'Paróquia Bom Jesus do Vale', retiro_com_inscricao: true, limite_faltas: 5, justificada_conta_desde: 2026, conferir_inscricoes_desde: 2027, chamada_por: 'casa', salinhas_montadas_por: ['secretaria', 'acolhida'], retiro_conta_como_encontro: true, alertas_faltas: { seguidas: 3, faixas: [5, 10] }, modulos: ['inscricoes', 'presenca', 'casas', 'salinhas', 'celulas', 'retiros'] },
  perse: { modulos: ['retiros'] },
  goff: { modulos: ['retiros', 'celulas'] },
  master: { modulos: ['retiros', 'celulas'] },
  inter: { modulos: [] },
  acorda: { modulos: ['acoes'] },
};

/** O grupo tem a tela Inscrições? Vale a configuração do app: aparelho com dados antigos não tem este módulo guardado. */
export const temInscricoes = (grupo: SlugGrupo): boolean => !!CONFIG[grupo].modulos?.includes('inscricoes');
/** O grupo monta salinhas? A aba fica dentro de Inscrições. */
export const temSalinhas = (grupo: SlugGrupo): boolean => temInscricoes(grupo) && !!CONFIG[grupo].modulos?.includes('salinhas');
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

/** Cria os grupos que faltam e os ministérios de quem não tem nenhum (primeiro uso, depois de "Apagar dados" ou de importar uma cópia incompleta). */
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
}
