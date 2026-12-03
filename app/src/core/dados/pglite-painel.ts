// Números do painel da turma. A soma e os filtros são feitos em modulos/painel/regras.ts.
import { AGRUPAMENTOS, divisaoSql } from './pglite-chamada';
import type { Banco } from './pglite-pessoas';
import { TURMA_DO_GRUPO, type ConfigGrupo, type DadosPainel, type EncontroPainel, type PessoaPainel, type SlugGrupo } from './tipos';

export async function dadosPainel(db: Banco, grupo: SlugGrupo, ano: number, hoje: string): Promise<DadosPainel> {
  const g = await db.query<{ config: ConfigGrupo | null }>(`select config from grupos where slug = $1`, [grupo]);
  const por = g.rows[0]?.config?.chamada_por ?? 'turma';
  // Toda a turma do ano, inclusive quem saiu.
  const pessoas = await db.query<PessoaPainel>(
    `with todos as (
       select cm.pessoa_id, case when cm.status in ('desistente','intercambio') then 'saiu' else cm.status end as situacao, cm.data_saida, cm.motivo_saida
       from crisma_matriculas cm join anos a on a.id = cm.ano_id where $3 = 'matricula_crisma' and a.ano = $2 and cm.deleted_at is null
       union all
       select gp.pessoa_id, gp.status, gp.data_saida, gp.motivo_saida from grupo_participantes gp join anos a on a.id = gp.ano_id join grupos g on g.id = gp.grupo_id
       where $3 = 'participantes' and g.slug = $1 and a.ano = $2 and gp.deleted_at is null
     ),
     ${AGRUPAMENTOS},
     -- "Fez o retiro": presença marcada, ou inscrição confirmada sem falta marcada. Só inscrito não conta.
     fez as (
       select x.pessoa_id, x.evento_id from presencas x join eventos e on e.id = x.evento_id where e.tipo = 'retiro' and x.status in ('presente','atraso') and x.deleted_at is null
       union
       select pa.pessoa_id, pa.evento_id from participacoes pa join eventos e on e.id = pa.evento_id
       where e.tipo = 'retiro' and pa.tipo = 'participante' and pa.status_inscricao = 'confirmado' and pa.deleted_at is null
         and not exists (select 1 from presencas x where x.evento_id = pa.evento_id and x.pessoa_id = pa.pessoa_id and x.deleted_at is null and x.status in ('falta','justificada'))
     ),
     retiros as (
       select f.pessoa_id, array_agg(f.evento_id) as ids from fez f join eventos e on e.id = f.evento_id join grupos g on g.id = e.grupo_id join anos a on a.id = e.ano_id
       where g.slug = $1 and a.ano = $2 and e.deleted_at is null group by f.pessoa_id
     )
     select p.id, p.nome, t.situacao, to_char(t.data_saida, 'YYYY-MM-DD') as "saiuEm", t.motivo_saida as motivo,
            extract(year from age($4::date, p.data_nascimento))::int as idade, p.bairro, coalesce(r.ids, '{}') as retiros,
            ${divisaoSql('$5')}
     from todos t join pessoas p on p.id = t.pessoa_id left join casa ca on ca.pessoa_id = p.id left join salinha s on s.pessoa_id = p.id
     left join celula ce on ce.pessoa_id = p.id left join retiros r on r.pessoa_id = p.id
     where p.deleted_at is null order by p.nome_busca`, [grupo, ano, TURMA_DO_GRUPO[grupo], hoje, por]);
  // Marcas por encontro e por pessoa já agrupadas; a divisão vem da lista de pessoas.
  const marcas = await db.query<{ eventoId: string; pessoaId: string; veio: boolean }>(
    `select x.evento_id as "eventoId", x.pessoa_id as "pessoaId", x.status in ('presente','atraso') as veio
     from presencas x join eventos e on e.id = x.evento_id join grupos g on g.id = e.grupo_id join anos a on a.id = e.ano_id
     where g.slug = $1 and a.ano = $2 and e.data_inicio <= $3::date and x.deleted_at is null and e.deleted_at is null
       and exists (select 1 from presencas y where y.evento_id = e.id and y.status = 'presente' and y.deleted_at is null)`, [grupo, ano, hoje]);
  const eventos = await db.query<Omit<EncontroPainel, 'divisoes'>>(
    `select e.id, to_char(e.data_inicio, 'YYYY-MM-DD') as data, e.tipo, e.nome, e.conteudo from eventos e join grupos g on g.id = e.grupo_id join anos a on a.id = e.ano_id
     where g.slug = $1 and a.ano = $2 and e.deleted_at is null and (e.tipo = 'retiro' or e.tipo = 'encontro') order by e.data_inicio`, [grupo, ano]);
  const div = new Map(pessoas.rows.map((p) => [p.id, p.divisao]));
  const porEvento = new Map<string, EncontroPainel['divisoes']>();
  for (const m of marcas.rows) {
    const d = div.get(m.pessoaId);
    if (!d) continue;
    const e = porEvento.get(m.eventoId) ?? {};
    const c = (e[d] ??= { vieram: 0, total: 0 });
    c.total++;
    if (m.veio) c.vieram++;
    porEvento.set(m.eventoId, e);
  }
  return { por, hoje, pessoas: pessoas.rows, eventos: eventos.rows.map((e) => ({ ...e, divisoes: porEvento.get(e.id) ?? {} })) };
}
