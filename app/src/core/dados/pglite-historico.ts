// Histórico: planilhas de anos anteriores (salinhas e células, quem saiu e quem crismou, presenças, retiros passados).
// Como a importação de formulários: tudo numa transação, e cada linha guarda o que fez, para o "Desfazer".
// O histórico não mexe na ficha da pessoa (só cria ficha nova nos retiros, para quem ainda não está no app).
import type { PGlite } from '@electric-sql/pglite';
import { normalizar } from '../importacao/texto';
import {
  acharOuCriarRetiro, idDoAno, idDoGrupo, importacaoFeita, inserirFicha, registrarImportacao,
  type Antes, type Banco, type Criado, type Voltar,
} from './pglite-pessoas';
import { TURMA_DO_GRUPO, type LinhaHistorico, type PedidoHistorico, type ResumoImportacao } from './tipos';

interface Contexto { db: Banco; grupoId: string; anoId: string; cache: Map<string, string> }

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

async function acharOuCriarCelula(x: Contexto, numero: number, criados: Criado[]): Promise<string | null> {
  const chave = `celula:${numero}`;
  const salvo = x.cache.get(chave);
  if (salvo) return salvo;
  const m = await x.db.query<{ id: string }>(`select id from ministerios where grupo_id = $1 and tipo = 'celulas' and deleted_at is null limit 1`, [x.grupoId]);
  if (!m.rows[0]) return null;
  const r = await x.db.query<{ id: string }>(`select id from celulas where ministerio_id = $1 and ano_id = $2 and numero = $3 and deleted_at is null`, [m.rows[0].id, x.anoId, numero]);
  let id = r.rows[0]?.id;
  if (!id) {
    // O número é único no ano: uma célula desfeita antes volta em vez de nascer outra.
    const nova = await x.db.query<{ id: string }>(
      `insert into celulas (id, ministerio_id, ano_id, numero) values ($1, $2, $3, $4)
       on conflict (ministerio_id, ano_id, numero) do update set deleted_at = null returning id`, [crypto.randomUUID(), m.rows[0].id, x.anoId, numero]);
    id = nova.rows[0].id;
    criados.push({ tabela: 'celulas', id });
  }
  x.cache.set(chave, id);
  return id;
}

const MEMBROS = {
  salinha_membros: { chave: 'salinha_id', funcao: 'crismando', juntar: 'join salinhas d on d.id = m.salinha_id join grupos g on g.id = d.grupo_id' },
  celula_membros: { chave: 'celula_id', funcao: 'participante', juntar: 'join celulas d on d.id = m.celula_id join ministerios mi on mi.id = d.ministerio_id join grupos g on g.id = mi.grupo_id' },
} as const;

/** Troca a salinha (ou célula) da pessoa no ano. A anterior é apagada e volta no "Desfazer". */
async function trocarMembro(x: Contexto, tabela: keyof typeof MEMBROS, pessoaId: string, alvoId: string, criados: Criado[], reativar: Criado[]) {
  const { chave, funcao, juntar } = MEMBROS[tabela];
  const atuais = await x.db.query<{ id: string; alvo: string }>(
    `select m.id, m.${chave} as alvo from ${tabela} m ${juntar}
     where m.pessoa_id = $1 and g.id = $2 and d.ano_id = $3 and m.funcao = $4 and m.deleted_at is null`, [pessoaId, x.grupoId, x.anoId, funcao]);
  if (atuais.rows.length === 1 && atuais.rows[0].alvo === alvoId) return;
  for (const a of atuais.rows) {
    await x.db.query(`update ${tabela} set deleted_at = now() where id = $1`, [a.id]);
    reativar.push({ tabela, id: a.id });
  }
  const id = crypto.randomUUID();
  await x.db.query(`insert into ${tabela} (id, ${chave}, pessoa_id, funcao) values ($1, $2, $3, $4)`, [id, alvoId, pessoaId, funcao]);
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

async function retiroDoAno(x: Contexto, nome: string, data: string, criados: Criado[]): Promise<string> {
  const chave = `retiro:${normalizar(nome)}`;
  let id = x.cache.get(chave);
  if (!id) {
    id = await acharOuCriarRetiro(x.db, x.grupoId, x.anoId, nome, data, criados);
    x.cache.set(chave, id);
  }
  return id;
}

async function porNoRetiroPassado(x: Contexto, eventoId: string, pessoaId: string, como: 'participante' | 'servo', funcao: string | null, criados: Criado[]) {
  const r = await x.db.query<{ id: string }>(
    `insert into participacoes as t (id, evento_id, pessoa_id, tipo, funcao, status_inscricao) values ($1, $2, $3, $4, $5, 'confirmado')
     on conflict (evento_id, pessoa_id) do update set deleted_at = null, tipo = excluded.tipo, funcao = excluded.funcao, status_inscricao = 'confirmado'
     where t.deleted_at is not null returning t.id`, [crypto.randomUUID(), eventoId, pessoaId, como, funcao]);
  if (!r.rows[0]) return;
  criados.push({ tabela: 'participacoes', id: r.rows[0].id });
  // Participação que voltou: as funções antigas saem, e a da planilha entra no fim da importação.
  await x.db.query(`update participacao_funcoes set deleted_at = now() where participacao_id = $1 and deleted_at is null`, [r.rows[0].id]);
}

/** Aplica uma linha do histórico à pessoa. O que criar vai para `criados`; o que apagar ou mudar, para `antes`. */
async function aplicar(x: Contexto, pedido: PedidoHistorico, l: LinhaHistorico, pessoaId: string, criados: Criado[], antes: Required<Pick<Antes, 'reativar' | 'voltar'>>): Promise<void> {
  if (l.modelo === 'divisoes') {
    if (l.salinha) await trocarMembro(x, 'salinha_membros', pessoaId, await acharOuCriarSalinha(x, l.salinha, criados), criados, antes.reativar);
    const celulaId = l.celula == null ? null : await acharOuCriarCelula(x, l.celula, criados);
    if (celulaId) await trocarMembro(x, 'celula_membros', pessoaId, celulaId, criados, antes.reativar);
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
      const retiro = pedido.retiros?.[m.data]?.trim();
      const eventoId = retiro ? await retiroDoAno(x, retiro, m.data, criados) : await acharOuCriarEncontro(x, m.data, m.tema, criados);
      if (retiro && (m.status === 'presente' || m.status === 'atraso')) await porNoRetiroPassado(x, eventoId, pessoaId, 'participante', null, criados);
      // A chamada já feita no app vale mais que a planilha: só grava onde não há marcação.
      const r = await x.db.query<{ id: string }>(
        `insert into presencas as t (id, evento_id, pessoa_id, status) values ($1, $2, $3, $4)
         on conflict (evento_id, pessoa_id) do update set deleted_at = null, status = excluded.status, motivo_justificativa = null, observacao = null
         where t.deleted_at is not null returning t.id`, [crypto.randomUUID(), eventoId, pessoaId, m.status]);
      if (r.rows[0]) criados.push({ tabela: 'presencas', id: r.rows[0].id });
    }
  } else {
    await porNoRetiroPassado(x, await retiroDoAno(x, l.retiro, l.data, criados), pessoaId, l.como, l.funcao, criados);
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
    if (pedido.modelo === 'retiros') await tx.query(`select separar_funcoes_do_retiro()`);
    await registrarImportacao(tx, {
      id, grupoId: x.grupoId, anoId: x.anoId, tipo: `historico_${pedido.modelo}`, eventoId: null, arquivo: pedido.arquivo,
      assinatura: `historico_${pedido.modelo}`, mapeamento: {}, linhas: pedido.linhas.length + pedido.ignoradas,
      criadas, atualizadas, ignoradas: pedido.ignoradas, itens,
    });
    return importacaoFeita(tx, pedido.grupo, id);
  });
}
