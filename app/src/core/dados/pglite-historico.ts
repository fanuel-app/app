// Histórico: planilhas de anos anteriores (casas e salinhas, quem saiu e quem crismou, presenças, retiros passados).
// Como a importação de formulários: tudo numa transação, e cada linha guarda o que fez, para o "Desfazer".
// O histórico não mexe na ficha da pessoa (só cria ficha nova nos retiros, para quem ainda não está no app).
import type { PGlite } from '@electric-sql/pglite';
import { normalizar } from '../importacao/texto';
import {
  acharOuCriarRetiro, idDoAno, idDoGrupo, importacaoFeita, inserirFicha, registrarImportacao,
  type Antes, type Banco, type Criado, type Voltar,
} from './pglite-pessoas';
import { TURMA_DO_GRUPO, type LinhaHistorico, type PedidoHistorico, type ResumoImportacao } from './tipos';

/** Cores das casas novas, na ordem (tokens casa-*). Casa com o mesmo nome em outro ano mantém a cor de lá. */
const CORES_CASA = ['amarelo', 'verde', 'vermelho', 'roxo'];

/** "Eucaristia escuro" → nome "Eucaristia", subdivisão escuro. */
function lerCasa(v: string): { nome: string; subdivisao: 'claro' | 'escuro' | null } {
  const r = /^(.*?)\s+(clar[oa]|escur[oa])$/i.exec(v.trim());
  if (!r) return { nome: v.trim(), subdivisao: null };
  return { nome: r[1].trim(), subdivisao: /^clar/i.test(r[2]) ? 'claro' : 'escuro' };
}

interface Contexto { db: Banco; grupoId: string; anoId: string; cache: Map<string, string> }

async function acharOuCriarCasa(x: Contexto, valor: string, criados: Criado[]): Promise<string> {
  const { nome, subdivisao } = lerCasa(valor);
  const chave = `casa:${normalizar(nome)}:${subdivisao}`;
  const salvo = x.cache.get(chave);
  if (salvo) return salvo;
  const r = await x.db.query<{ id: string; nome: string }>(
    `select id, nome from casas where grupo_id = $1 and ano_id = $2 and subdivisao is not distinct from $3 and deleted_at is null`, [x.grupoId, x.anoId, subdivisao]);
  let id = r.rows.find((c) => normalizar(c.nome) === normalizar(nome))?.id;
  if (!id) {
    const outra = await x.db.query<{ nome: string; cor: string }>(`select nome, cor from casas where grupo_id = $1 and deleted_at is null`, [x.grupoId]);
    const mesma = outra.rows.find((c) => normalizar(c.nome) === normalizar(nome));
    const base = mesma ? mesma.cor.replace(/^casa-/, '').replace(/-escuro$/, '')
      : CORES_CASA[new Set(r.rows.map((c) => normalizar(c.nome))).size % CORES_CASA.length];
    id = crypto.randomUUID();
    await x.db.query(`insert into casas (id, grupo_id, ano_id, nome, cor, subdivisao) values ($1, $2, $3, $4, $5, $6)`,
      [id, x.grupoId, x.anoId, nome, `casa-${base}${subdivisao === 'escuro' ? '-escuro' : ''}`, subdivisao]);
    criados.push({ tabela: 'casas', id });
  }
  x.cache.set(chave, id);
  return id;
}

async function acharOuCriarSalinha(x: Contexto, nome: string, criados: Criado[]): Promise<string> {
  const chave = `salinha:${normalizar(nome)}`;
  const salvo = x.cache.get(chave);
  if (salvo) return salvo;
  const r = await x.db.query<{ id: string; nome: string }>(`select id, nome from salinhas where grupo_id = $1 and ano_id = $2 and deleted_at is null`, [x.grupoId, x.anoId]);
  let id = r.rows.find((s) => normalizar(s.nome) === normalizar(nome))?.id;
  if (!id) {
    id = crypto.randomUUID();
    await x.db.query(`insert into salinhas (id, grupo_id, ano_id, nome) values ($1, $2, $3, $4)`, [id, x.grupoId, x.anoId, nome.trim()]);
    criados.push({ tabela: 'salinhas', id });
  }
  x.cache.set(chave, id);
  return id;
}

/** Troca a casa (ou salinha) da pessoa no ano. A anterior é apagada e volta no "Desfazer". */
async function trocarMembro(x: Contexto, tabela: 'casa_membros' | 'salinha_membros', pessoaId: string, alvoId: string, criados: Criado[], reativar: Criado[]) {
  const [pai, chave, extra] = tabela === 'casa_membros' ? ['casas', 'casa_id', ''] : ['salinhas', 'salinha_id', `and m.funcao = 'crismando'`];
  const atuais = await x.db.query<{ id: string; alvo: string }>(
    `select m.id, m.${chave} as alvo from ${tabela} m join ${pai} d on d.id = m.${chave}
     where m.pessoa_id = $1 and d.grupo_id = $2 and d.ano_id = $3 and m.deleted_at is null ${extra}`, [pessoaId, x.grupoId, x.anoId]);
  if (atuais.rows.length === 1 && atuais.rows[0].alvo === alvoId) return;
  for (const a of atuais.rows) {
    await x.db.query(`update ${tabela} set deleted_at = now() where id = $1`, [a.id]);
    reativar.push({ tabela, id: a.id });
  }
  const id = crypto.randomUUID();
  if (tabela === 'casa_membros') await x.db.query(`insert into casa_membros (id, casa_id, pessoa_id) values ($1, $2, $3)`, [id, alvoId, pessoaId]);
  else await x.db.query(`insert into salinha_membros (id, salinha_id, pessoa_id, funcao) values ($1, $2, $3, 'crismando')`, [id, alvoId, pessoaId]);
  criados.push({ tabela, id });
}

/** Encontro (ou retiro) do grupo nesse dia; cria um encontro se não houver. */
async function acharOuCriarEncontro(x: Contexto, data: string, tema: string | null, criados: Criado[]): Promise<string> {
  const chave = `encontro:${data}`;
  const salvo = x.cache.get(chave);
  if (salvo) return salvo;
  const r = await x.db.query<{ id: string }>(
    `select id from eventos where grupo_id = $1 and ano_id = $2 and tipo in ('encontro','retiro') and data_inicio = $3::date and deleted_at is null
     order by tipo limit 1`, [x.grupoId, x.anoId, data]);
  let id = r.rows[0]?.id;
  if (!id) {
    id = crypto.randomUUID();
    await x.db.query(`insert into eventos (id, grupo_id, ano_id, tipo, nome, conteudo, data_inicio) values ($1, $2, $3, 'encontro', 'Encontro', $4, $5)`,
      [id, x.grupoId, x.anoId, tema, data]);
    criados.push({ tabela: 'eventos', id });
  }
  x.cache.set(chave, id);
  return id;
}

/** Aplica uma linha do histórico à pessoa. O que criar vai para `criados`; o que apagar ou mudar, para `antes`. */
async function aplicar(x: Contexto, pedido: PedidoHistorico, l: LinhaHistorico, pessoaId: string, criados: Criado[], antes: Required<Pick<Antes, 'reativar' | 'voltar'>>): Promise<void> {
  if (l.modelo === 'divisoes') {
    if (l.casa) await trocarMembro(x, 'casa_membros', pessoaId, await acharOuCriarCasa(x, l.casa, criados), criados, antes.reativar);
    if (l.salinha) await trocarMembro(x, 'salinha_membros', pessoaId, await acharOuCriarSalinha(x, l.salinha, criados), criados, antes.reativar);
  } else if (l.modelo === 'situacao') {
    const crisma = TURMA_DO_GRUPO[pedido.grupo] === 'matricula_crisma';
    const tabela: Voltar['tabela'] = crisma ? 'crisma_matriculas' : 'grupo_participantes';
    const r = await x.db.query<Voltar['valores'] & { id: string }>(
      `select id, status, to_char(data_saida, 'YYYY-MM-DD') as data_saida, motivo_saida from ${tabela}
       where pessoa_id = $1 and ano_id = $2 and deleted_at is null ${crisma ? '' : 'and grupo_id = $3'}`, crisma ? [pessoaId, x.anoId] : [pessoaId, x.anoId, x.grupoId]);
    const atual = r.rows[0];
    if (!atual) return;
    const status = crisma ? { saiu: 'desistente', intercambio: 'intercambio', crismado: 'crismado' }[l.situacao] : 'saiu';
    const data = l.situacao === 'crismado' ? null : l.data;
    const motivo = l.situacao === 'crismado' ? null : l.motivo;
    if (atual.status === status && atual.data_saida === data && atual.motivo_saida === motivo) return;
    antes.voltar.push({ tabela, id: atual.id, valores: { status: atual.status, data_saida: atual.data_saida, motivo_saida: atual.motivo_saida } });
    await x.db.query(`update ${tabela} set status = $2, data_saida = $3::date, motivo_saida = $4 where id = $1`, [atual.id, status, data, motivo]);
  } else if (l.modelo === 'presencas') {
    for (const m of l.marcas) {
      const eventoId = await acharOuCriarEncontro(x, m.data, m.tema, criados);
      // A chamada já feita no app vale mais que a planilha: só grava onde não há marcação.
      const r = await x.db.query<{ id: string }>(
        `insert into presencas as t (id, evento_id, pessoa_id, status) values ($1, $2, $3, $4)
         on conflict (evento_id, pessoa_id) do update set deleted_at = null, status = excluded.status, motivo_justificativa = null, observacao = null
         where t.deleted_at is not null returning t.id`, [crypto.randomUUID(), eventoId, pessoaId, m.status]);
      if (r.rows[0]) criados.push({ tabela: 'presencas', id: r.rows[0].id });
    }
  } else {
    const chave = `retiro:${normalizar(l.retiro)}`;
    let eventoId = x.cache.get(chave);
    if (!eventoId) {
      eventoId = await acharOuCriarRetiro(x.db, x.grupoId, x.anoId, l.retiro, l.data, criados);
      x.cache.set(chave, eventoId);
    }
    const r = await x.db.query<{ id: string }>(
      `insert into participacoes as t (id, evento_id, pessoa_id, tipo, funcao, status_inscricao) values ($1, $2, $3, $4, $5, 'confirmado')
       on conflict (evento_id, pessoa_id) do update set deleted_at = null, tipo = excluded.tipo, funcao = excluded.funcao, status_inscricao = 'confirmado'
       where t.deleted_at is not null returning t.id`, [crypto.randomUUID(), eventoId, pessoaId, l.como, l.funcao]);
    if (r.rows[0]) criados.push({ tabela: 'participacoes', id: r.rows[0].id });
  }
}

export async function importarHistorico(db: PGlite, pedido: PedidoHistorico): Promise<ResumoImportacao> {
  return db.transaction(async (tx) => {
    const id = crypto.randomUUID();
    const x: Contexto = { db: tx, grupoId: await idDoGrupo(tx, pedido.grupo), anoId: await idDoAno(tx, pedido.ano), cache: new Map() };
    const itens: unknown[][] = [];
    let criadas = 0;
    let atualizadas = 0;
    const fichasNovas = new Map<string, string>();
    for (const l of pedido.linhas) {
      const criados: Criado[] = [];
      const antes = { reativar: [] as Criado[], voltar: [] as Voltar[] };
      let pessoaId = 'nova' in l.pessoa ? fichasNovas.get(l.pessoa.chave) : l.pessoa.pessoaId;
      let acao: 'criada' | 'atualizada' = 'atualizada';
      if ('nova' in l.pessoa && !pessoaId) {
        const f = await inserirFicha(tx, l.pessoa.nova, 'importacao');
        pessoaId = f.id;
        fichasNovas.set(l.pessoa.chave, f.id);
        criados.push(...f.criados);
        acao = 'criada';
        criadas++;
      } else atualizadas++;
      await aplicar(x, pedido, l, pessoaId!, criados, antes);
      itens.push([crypto.randomUUID(), id, l.linha, pessoaId, acao, JSON.stringify(antes), JSON.stringify(criados)]);
    }
    await registrarImportacao(tx, {
      id, grupoId: x.grupoId, anoId: x.anoId, tipo: `historico_${pedido.modelo}`, eventoId: null, arquivo: pedido.arquivo,
      assinatura: `historico_${pedido.modelo}`, mapeamento: {}, linhas: pedido.linhas.length + pedido.ignoradas,
      criadas, atualizadas, ignoradas: pedido.ignoradas, itens,
    });
    return importacaoFeita(tx, pedido.grupo, id);
  });
}
