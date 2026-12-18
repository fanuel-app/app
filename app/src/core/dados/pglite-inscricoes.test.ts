import { PGlite } from '@electric-sql/pglite';
import { describe, expect, it, vi } from 'vitest';
import { conferencia, confirmarProntas } from '../../modulos/inscricoes/carregar';
import { quemConvidar } from '../../modulos/inscricoes/regras';
import { mapearColunas } from '../../modulos/pessoas/campos';
import { sincronizar, type Leitor } from '../../modulos/pessoas/sincronizar';
import { montar } from '../importacao/planilha';
import { RepositorioPGliteLocal } from './pglite-local';
import { cpfFicticio, gerarDatasetFicticio } from './seed-ficticio';
import type { PessoaEntrada } from './tipos';

const ANO = 2027;
const REGRA = { idadeMinima: 14, idadeMaxima: 17, idadeCompletaAte: '2027-06-30' };
const CAB = ['Carimbo de data/hora', 'Nome completo', 'Data de nascimento', 'Celular', 'CPF', 'Escola'];
const leitor = (linhas: string[][]): Leitor => async () => ({ nome: 'x', planilha: montar([CAB, ...linhas]) });
const NOMES = ['Ana', 'Bento', 'Clara', 'Davi', 'Elisa', 'Felipe', 'Gilda', 'Heitor', 'Iris', 'Jonas', 'Kelly', 'Levi', 'Marta', 'Nilo', 'Olga', 'Paulo', 'Rute', 'Saulo', 'Tais', 'Vitor'];
const SOBRENOMES = ['Abreu', 'Borges', 'Cardoso', 'Dantas', 'Esteves', 'Fontes', 'Guedes', 'Holanda', 'Ibarra', 'Jordao', 'Klein', 'Lacerda', 'Macedo', 'Nobrega', 'Ornelas', 'Peixoto'];

async function novo(conectada = true) {
  const repo = new RepositorioPGliteLocal();
  await repo.iniciar();
  await repo.salvarRegraInscricao('crisma', ANO, REGRA);
  if (conectada) await conectar(repo);
  return repo;
}
async function conectar(repo: RepositorioPGliteLocal) {
  const mapeamento = Object.fromEntries(Object.entries(mapearColunas(CAB)).filter(([, c]) => c !== 'ignorar'));
  await repo.conectarPlanilha({ grupo: 'crisma', ano: ANO, nome: 'Inscrições', googleId: 'x', gid: 0, mapeamento, tipo: 'turma', retiro: null });
}
const ler = async (repo: RepositorioPGliteLocal, linhas: string[][]) => sincronizar(repo, (await repo.planilhasConectadas('crisma'))[0], leitor(linhas));
const tela = (repo: RepositorioPGliteLocal, ano = ANO) => conferencia(repo, 'crisma', ano);
const turma = async (repo: RepositorioPGliteLocal, ano = ANO) => (await repo.pessoasDoGrupo('crisma', ano)).filter((p) => p.vinculos.includes('turma')).map((p) => p.nome).sort();
/** Nome → [lista, tipos de problema]. */
const resumo = async (repo: RepositorioPGliteLocal) => Object.fromEntries((await tela(repo)).itens.map((x) => [x.inscricao.dados.nome, [x.lista, ...x.problemas.map((p) => p.tipo)]]));
const item = async (repo: RepositorioPGliteLocal, nome: string) => (await tela(repo)).itens.find((x) => x.inscricao.dados.nome === nome && x.lista !== 'confirmadas') ?? (await tela(repo)).itens.find((x) => x.inscricao.dados.nome === nome)!;
const alvo = (x: Awaited<ReturnType<typeof item>>) => ({ id: x.inscricao.id, pessoaId: x.inscricao.pessoaId });

describe('inscrições: leitura da planilha', () => {
  it('sem problema entra na turma; com problema espera, sem ficha; reler não muda nada', async () => {
    const repo = await novo();
    const linhas = [
      ['1', 'Ana Inventada Prado', '10/01/2012', '31911110001', '', ''],
      ['2', 'Beto Inventado Nunes', '10/01/2014', '31911110002', '', ''],
      ['3', 'Caio Inventado Melo', '10/01/2012', '31911110003', '123.456.789-00', ''],
      ['4', 'Duda Inventada Reis', '31/02/2012', '31911110004', '', ''],
      ['5', 'Edu Inventado Lopes', '10/01/2012', '9999', '', ''],
      ['6', 'Flor Inventada Dias', '10/01/2012', '31911110006', '', 'Escola A'],
      ['7', 'Flor Inventada Dias', '10/01/2012', '31911110007', '', 'Escola B'],
      ['8', 'Gil Inventado Paz', '10/01/2012', '31911110008', '', ''],
      ['9', 'Gil Inventado Paz', '10/01/2012', '31911110008', '', ''], // igual: junta sem perguntar
    ];
    const r = await ler(repo, linhas);
    expect(r).toMatchObject({ novas: 2, esperando: 5, pendentes: [] });
    expect(await turma(repo)).toEqual(['Ana Inventada Prado', 'Gil Inventado Paz']);
    expect((await repo.estado()).pessoas).toBe(2);
    expect(await resumo(repo)).toEqual({
      'Ana Inventada Prado': ['confirmadas'], 'Gil Inventado Paz': ['confirmadas'], 'Beto Inventado Nunes': ['conferir', 'novo_demais'], 'Caio Inventado Melo': ['conferir', 'dado'],
      'Duda Inventada Reis': ['conferir', 'dado'], 'Edu Inventado Lopes': ['conferir', 'dado'], 'Flor Inventada Dias': ['conferir', 'respondeu_de_novo'],
    });
    expect(await ler(repo, linhas)).toMatchObject({ novas: 0, atualizadas: 0, esperando: 0 });
    expect((await tela(repo)).itens).toHaveLength(7);
    // Desconectar e conectar de novo também não traz ninguém duas vezes.
    await repo.desconectarPlanilha((await repo.planilhasConectadas('crisma'))[0].id);
    await conectar(repo);
    await ler(repo, linhas);
    expect((await tela(repo)).itens).toHaveLength(7);
    expect((await repo.estado()).pessoas).toBe(2);
  }, 60_000);

  it('a correção feita no app não é desfeita pela planilha, nem quando a resposta muda em outro campo', async () => {
    const repo = await novo();
    const linha = (escola: string) => [['1', 'Caio Inventado Melo', '10/01/2012', '31911110003', '123.456.789-00', escola]];
    await ler(repo, linha('Escola A'));
    const x = await item(repo, 'Caio Inventado Melo');
    const cpf = '52998224725';
    const v1 = await repo.decidirInscricao('crisma', ANO, alvo(x), { tipo: 'corrigir', dados: { ...x.inscricao.dados, cpf, telefone: '31922220000' } });
    const { entraram, volta } = await confirmarProntas(repo, 'crisma', ANO);
    expect(entraram).toBe(1);
    const ficha = async () => { const i = await item(repo, 'Caio Inventado Melo'); return [i.lista, i.inscricao.dados.cpf, i.inscricao.dados.telefone, i.inscricao.dados.escola]; };
    expect(await ficha()).toEqual(['confirmadas', cpf, '31922220000', 'Escola A']);
    await ler(repo, linha('Escola A'));
    expect(await ficha()).toEqual(['confirmadas', cpf, '31922220000', 'Escola A']);
    // Mudou a escola na planilha: pergunta só sobre a escola.
    await ler(repo, linha('Escola B'));
    const i = (await tela(repo)).itens.filter((y) => y.lista === 'conferir');
    expect(i).toHaveLength(1);
    expect(i[0].problemas.map((p) => p.tipo)).toContain('parecida');
    expect((await turma(repo))).toHaveLength(1);
    expect((await repo.entradaDaPessoa(x.inscricao.pessoaId ?? (await tela(repo)).itens.find((y) => y.lista === 'confirmadas')!.inscricao.pessoaId!)).telefone).toBe('31922220000');
    // Desfazer, na ordem inversa, volta tudo.
    await repo.desfazerInscricoes(volta!);
    await repo.desfazerInscricoes(v1);
    expect(await turma(repo)).toEqual([]);
  }, 60_000);

  it('responder de novo, agora certo, entra na turma e não deixa a antiga esperando', async () => {
    const repo = await novo();
    await ler(repo, [['1', 'Duda Inventada Reis', '10/01/2012', '99', '', '']]);
    expect(await ler(repo, [['1', 'Duda Inventada Reis', '10/01/2012', '31911110004', '', '']])).toMatchObject({ novas: 1, esperando: 0 });
    expect(await resumo(repo)).toEqual({ 'Duda Inventada Reis': ['confirmadas'] });
  }, 60_000);

  it('desfazer a importação tira quem esperava', async () => {
    const repo = await novo();
    await ler(repo, [['1', 'Beto Inventado Nunes', '10/01/2014', '31911110002', '', '']]);
    const [i] = await repo.importacoes('crisma');
    expect(i.esperando).toBe(1);
    await repo.desfazerImportacao(i.id);
    expect((await tela(repo)).itens).toEqual([]);
  }, 60_000);

  it('turma que já existia antes da tela: ninguém se perde, e a releitura acha os dados errados', async () => {
      // Banco como estava: só as migrations anteriores, com 320 inscrições inventadas de uma planilha conectada.
      const antigo = new PGlite();
      const todas = Object.entries(import.meta.glob('../../../../db/migrations/*.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>)
        .map(([c, sql]) => [c.split('/').pop()!, sql]).sort(([a], [b]) => a.localeCompare(b));
      await antigo.exec('create table _migrations (nome text primary key, aplicada_em timestamptz not null default now())');
      for (const [nome, sql] of todas.filter(([c]) => c < '20261218')) { await antigo.exec(sql); await antigo.query('insert into _migrations (nome) values ($1)', [nome]); }
      const id = () => crypto.randomUUID();
      const [grupo, ano, planilha] = [id(), id(), id()];
      const mapeamento = Object.fromEntries(Object.entries(mapearColunas(CAB)).filter(([, c]) => c !== 'ignorar'));
      const linhas: string[][] = [];
      await antigo.transaction(async (tx) => {
        await tx.query(`insert into grupos (id, slug, nome, config) values ($1, 'crisma', 'Crisma', '{}')`, [grupo]);
        await tx.query(`insert into anos (id, ano, ativo) values ($1, $2, true)`, [ano, ANO]);
        await tx.query(`insert into planilhas_conectadas (id, grupo_id, ano_id, destino, nome, google_id, aba_gid, mapeamento) values ($1, $2, $3, 'turma', 'Inscrições', 'x', 0, $4)`, [planilha, grupo, ano, JSON.stringify(mapeamento)]);
        for (let i = 0; i < 320; i++) {
          const nome = `${NOMES[i % 20]} ${SOBRENOMES[Math.floor(i / 20)]} ${SOBRENOMES[(i * 7 + 3) % 16]}`;
          const p = id();
          const dia = `${String(1 + (i % 28)).padStart(2, '0')}`;
          const mes = `${String(1 + (Math.floor(i / 28) % 12)).padStart(2, '0')}`;
          const nasc = i === 0 ? '2015-01-01' : `2011-${mes}-${dia}`;
          const fone = `319${String(10000000 + i)}`;
          await tx.query(`insert into pessoas (id, nome, nome_busca, data_nascimento, telefone) values ($1, $2, $3, $4, $5)`, [p, nome, nome.toLowerCase(), nasc, fone]);
          await tx.query(`insert into crisma_matriculas (id, pessoa_id, ano_id) values ($1, $2, $3)`, [id(), p, ano]);
          linhas.push([String(i), nome, nasc.split('-').reverse().join('/'), fone, i === 1 ? '123.456.789-00' : '', '']);
        }
      });
      const tabelas = ['pessoas', 'crisma_matriculas', 'pessoas_documentos', 'responsaveis'];
      const ler2 = (db: PGlite) => Promise.all(tabelas.map(async (t) => (await db.query(`select jsonb_strip_nulls(to_jsonb(x)) - 'updated_at' as x from ${t} x order by id`)).rows));
      const antes = await ler2(antigo);

      // O app abre este mesmo banco e aplica o que falta.
      vi.spyOn(PGlite, 'create').mockResolvedValueOnce(antigo as never);
      const repo = new RepositorioPGliteLocal();
      await repo.iniciar();
      const t = await tela(repo);
      expect(t.itens).toHaveLength(320);
      expect(t.itens.every((x) => x.lista === 'confirmadas' && x.inscricao.naTurma)).toBe(true);
      expect(t.regra).toBeNull();

      // Respostas já tratadas antes da atualização (como a sincronização antiga deixava).
      const { impressaoDe } = await import('../../modulos/pessoas/analise');
      for (const l of linhas) await antigo.query(`insert into planilha_respostas (id, planilha_id, impressao) values ($1, $2, $3)`, [id(), planilha, await impressaoDe(l, CAB, mapeamento)]);
      expect(await ler(repo, linhas)).toMatchObject({ novas: 0, atualizadas: 0, esperando: 0 });
      await repo.salvarRegraInscricao('crisma', ANO, REGRA);
      const conferir = (await tela(repo)).itens.filter((x) => x.lista === 'conferir');
      expect(conferir.map((x) => [x.inscricao.naTurma, ...x.problemas.map((p) => p.tipo)]).sort()).toEqual([[true, 'dado'], [true, 'novo_demais']]);
      expect(await turma(repo)).toHaveLength(320);
      expect(await ler2(antigo)).toEqual(antes);
      expect((await repo.planilhasConectadas('crisma'))[0].inscricoesConferidas).toBe(true);
  }, 120_000);
});

describe('inscrições: decisões', () => {
  it('não aceitar guarda o motivo, não volta pela planilha e dá para voltar atrás', async () => {
    const repo = await novo();
    const linhas = [['1', 'Beto Inventado Nunes', '10/01/2014', '31911110002', '', '']];
    await ler(repo, linhas);
    const x = await item(repo, 'Beto Inventado Nunes');
    const volta = await repo.decidirInscricao('crisma', ANO, alvo(x), { tipo: 'nao_aceitar', motivo: 'novo_demais', texto: ' ' });
    expect((await item(repo, 'Beto Inventado Nunes')).inscricao).toMatchObject({ decisao: 'nao_aceita', motivo: 'novo_demais', motivoTexto: null });
    expect((await item(repo, 'Beto Inventado Nunes')).inscricao.decididaEm).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await ler(repo, linhas);
    await repo.desconectarPlanilha((await repo.planilhasConectadas('crisma'))[0].id);
    await conectar(repo);
    await ler(repo, linhas);
    expect(await resumo(repo)).toEqual({ 'Beto Inventado Nunes': ['nao_aceitas'] });
    // Respondeu de novo com algo diferente: pergunta, não entra sozinha.
    await ler(repo, [...linhas, ['2', 'Beto Inventado Nunes', '10/01/2012', '31911110002', '', '']]);
    expect((await tela(repo)).itens.map((i) => i.lista).sort()).toEqual(['conferir', 'nao_aceitas']);
    await repo.desfazerInscricoes(volta);
    expect((await item(repo, 'Beto Inventado Nunes')).lista).toBe('conferir');
  }, 60_000);

  it('aceitar como exceção entra na turma; mudar a regra depois não mexe', async () => {
    const repo = await novo();
    await ler(repo, [['1', 'Beto Inventado Nunes', '10/01/2014', '31911110002', '', ''], ['2', 'Lia Inventada Couto', '10/08/2013', '31911110009', '', '']]);
    await repo.decidirInscricao('crisma', ANO, alvo(await item(repo, 'Beto Inventado Nunes')), { tipo: 'aceitar' });
    expect(await turma(repo)).toEqual(['Beto Inventado Nunes']);
    // Só esperava pela idade e agora cabe: entra sozinha. Desfazer volta as duas coisas.
    const v1 = await repo.salvarRegraInscricao('crisma', ANO, { ...REGRA, idadeMinima: 13 });
    const { entraram, volta } = await confirmarProntas(repo, 'crisma', ANO);
    expect(entraram).toBe(1);
    expect(await turma(repo)).toEqual(['Beto Inventado Nunes', 'Lia Inventada Couto']);
    await repo.desfazerInscricoes(volta!);
    await repo.desfazerInscricoes(v1);
    expect((await tela(repo)).regra).toEqual(REGRA);
    expect(await resumo(repo)).toEqual({ 'Beto Inventado Nunes': ['confirmadas'], 'Lia Inventada Couto': ['conferir', 'novo_demais'] });
    // Regra mais dura: quem está na turma vai para conferir sem sair dela.
    await repo.salvarRegraInscricao('crisma', ANO, { ...REGRA, idadeMinima: null });
    await confirmarProntas(repo, 'crisma', ANO);
    await repo.salvarRegraInscricao('crisma', ANO, REGRA);
    expect((await item(repo, 'Lia Inventada Couto')).lista).toBe('conferir');
    expect(await turma(repo)).toHaveLength(2);
  }, 60_000);

  it('não aceitar quem está na turma tira da turma, da chamada, das faltas e do painel, e volta inteira', async () => {
    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
    const encontro = (await repo.encontros('crisma', 2026)).find((e) => e.presentes > 0)!;
    const chamada = (await repo.chamada(encontro.id))!;
    const p = chamada.pessoas.find((x) => x.status === 'presente')!;
    const medir = async () => ({
      turma: (await turma(repo, 2026)).length, ativos: (await repo.resumoGrupo('crisma', 2026)).participantesAtivos, chamada: (await repo.chamada(encontro.id))!.pessoas.length,
      contagem: (await repo.encontros('crisma', 2026)).find((e) => e.id === encontro.id)!.presentes, faltas: (await repo.faltas('crisma', 2026)).pessoas.length,
      nasFaltas: (await repo.faltas('crisma', 2026)).pessoas.some((x) => x.id === p.id), carometro: (await repo.carometro('crisma', 2026)).some((x) => x.id === p.id),
    });
    const antes = await medir();
    const volta = await repo.decidirInscricao('crisma', 2026, { id: null, pessoaId: p.id }, { tipo: 'nao_aceitar', motivo: 'outro', texto: 'Motivo inventado' });
    const depois = await medir();
    expect(depois).toMatchObject({ turma: antes.turma - 1, ativos: antes.ativos - 1, chamada: antes.chamada - 1, faltas: antes.faltas - 1, nasFaltas: false, carometro: false });
    expect(depois.contagem).toBe(antes.contagem - 1);
    // Outra planilha com a mesma pessoa não a traz de volta.
    await repo.importar({ grupo: 'crisma', ano: 2026, arquivo: 'x.csv', assinatura: 'x', mapeamento: {}, linhas: [{ linha: 2, dados: { nome: p.nome }, decisao: { tipo: 'atualizar', pessoaId: p.id } }] });
    expect((await medir()).turma).toBe(antes.turma - 1);
    const i = (await tela(repo, 2026)).itens.find((x) => x.inscricao.pessoaId === p.id)!;
    expect(i.inscricao).toMatchObject({ decisao: 'nao_aceita', motivoTexto: 'Motivo inventado' });
    await repo.decidirInscricao('crisma', 2026, { id: i.inscricao.id, pessoaId: p.id }, { tipo: 'voltar' });
    expect(await medir()).toEqual(antes);
    await repo.desfazerInscricoes(volta);
    expect(await medir()).toEqual(antes);
  }, 120_000);

  it('mesma pessoa: completa a ficha que já existe; pessoas diferentes: entram as duas', async () => {
    const repo = await novo();
    const daFicha: PessoaEntrada = { nome: 'Ana Inventada Prado', dataNascimento: '2012-01-10', telefone: '31911110001', cpf: cpfFicticio() };
    const ficha = await repo.criarPessoa(daFicha, 'perse', 2026);
    const linhas = [['1', 'Ana Inventada Prado', '10/01/2012', '31922220001', '', 'Escola A'], ['2', 'Ana Inventada Prados', '10/01/2012', '31933330001', '', '']];
    await ler(repo, linhas);
    expect(await turma(repo)).toEqual([]);
    const x = await item(repo, 'Ana Inventada Prado');
    const p = x.problemas.find((y) => y.tipo === 'parecida')!;
    expect(p).toMatchObject({ certa: true, outra: { onde: 'fanuel', alvo: { pessoaId: ficha } } });
    await repo.decidirInscricao('crisma', ANO, alvo(x), { tipo: 'mesma_pessoa', com: { id: null, pessoaId: ficha }, dados: { ...daFicha, telefone: '31922220001', escola: 'Escola A' } });
    await confirmarProntas(repo, 'crisma', ANO);
    expect(await turma(repo)).toEqual(['Ana Inventada Prado']);
    expect(await repo.entradaDaPessoa(ficha)).toMatchObject({ telefone: '31922220001', escola: 'Escola A', cpf: daFicha.cpf });
    const y = await item(repo, 'Ana Inventada Prados');
    expect(y.problemas).toHaveLength(1);
    const volta = await repo.decidirInscricao('crisma', ANO, alvo(y), { tipo: 'outra_pessoa', com: { id: null, pessoaId: ficha } });
    await confirmarProntas(repo, 'crisma', ANO);
    expect(await turma(repo)).toHaveLength(2);
    expect((await tela(repo)).itens.filter((i) => i.lista !== 'confirmadas')).toEqual([]);
    expect(volta.inscricoes).toHaveLength(1);
  }, 60_000);

  it('duas fichas da mesma pessoa na turma viram uma só, e dá para desfazer', async () => {
    const repo = await novo(false);
    const a = await repo.criarPessoa({ nome: 'Gil Inventado Paz', dataNascimento: '2012-01-10', telefone: '31911110001' }, 'crisma', ANO);
    const b = await repo.criarPessoa({ nome: 'Gil Inventado Paz', dataNascimento: '2012-01-10', telefone: '31911110002', cpf: '52998224725' }, 'crisma', ANO);
    const x = (await tela(repo)).itens.find((i) => i.lista === 'conferir')!;
    const outra = x.inscricao.pessoaId === a ? b : a;
    const volta = await repo.decidirInscricao('crisma', ANO, alvo(x), { tipo: 'mesma_pessoa', com: { id: null, pessoaId: outra }, dados: { nome: 'Gil Inventado Paz', telefone: '31911110002', cpf: '52998224725' } });
    expect((await tela(repo)).itens.map((i) => [i.lista, i.inscricao.dados.telefone, i.inscricao.dados.cpf, i.inscricao.dados.dataNascimento])).toEqual([['confirmadas', '31911110002', '52998224725', '2012-01-10']]);
    expect((await repo.estado()).pessoas).toBe(1);
    await repo.desfazerInscricoes(volta);
    expect((await tela(repo)).itens.map((i) => [i.inscricao.dados.telefone, i.inscricao.dados.cpf]).sort()).toEqual([['31911110001', null], ['31911110002', '52998224725']]);
  }, 60_000);

  it('apagar de vez não deixa dado da pessoa em lugar nenhum, e a resposta não volta', async () => {
    const repo = await novo();
    const linhas = [['1', 'Zilda Inventadíssima Rocha', '10/01/2014', '31987651234', '', ''], ['2', 'Quincas Inventadíssimo Sá', '10/01/2012', '31987654321', '', '']];
    await ler(repo, linhas);
    for (const nome of ['Zilda Inventadíssima Rocha', 'Quincas Inventadíssimo Sá']) {
      const x = await item(repo, nome);
      await expect(x.inscricao.id ? repo.apagarInscricaoDeVez(x.inscricao.id) : Promise.reject(new Error('Só dá'))).rejects.toThrow(/Só dá/);
      await repo.decidirInscricao('crisma', ANO, alvo(x), { tipo: 'nao_aceitar', motivo: 'outro', texto: 'x' });
      expect(await repo.apagarInscricaoDeVez((await item(repo, nome)).inscricao.id!)).toBe(false);
    }
    const tudo = JSON.stringify((await repo.exportarTudo()).tabelas);
    for (const pista of ['Zilda', 'Quincas', 'zilda', 'quincas', '31987651234', '31987654321']) expect(tudo).not.toContain(pista);
    await ler(repo, linhas);
    expect((await tela(repo)).itens).toEqual([]);

    // Quem tem outra história no Fanuel continua com a ficha.
    const ficha = await repo.criarPessoa({ nome: 'Noa Inventada Lins', dataNascimento: '2012-01-10', telefone: '31911110001' }, 'perse', 2026);
    await repo.importar({ grupo: 'crisma', ano: ANO, arquivo: 'x', assinatura: 'x', mapeamento: {}, linhas: [{ linha: 2, dados: { nome: 'Noa Inventada Lins' }, decisao: { tipo: 'atualizar', pessoaId: ficha } }] });
    await repo.decidirInscricao('crisma', ANO, { id: null, pessoaId: ficha }, { tipo: 'nao_aceitar', motivo: 'outro', texto: null });
    expect(await repo.apagarInscricaoDeVez((await item(repo, 'Noa Inventada Lins')).inscricao.id!)).toBe(true);
    expect((await repo.entradaDaPessoa(ficha)).nome).toBe('Noa Inventada Lins');
  }, 60_000);

  it('para convidar: novo demais no ano anterior, com a marca do convite', async () => {
    const repo = await novo();
    await ler(repo, [['1', 'Beto Inventado Nunes', '10/01/2014', '31911110002', '', '']]);
    await repo.decidirInscricao('crisma', ANO, alvo(await item(repo, 'Beto Inventado Nunes')), { tipo: 'nao_aceitar', motivo: 'novo_demais', texto: null });
    const proximo = await tela(repo, 2028);
    expect(proximo).toMatchObject({ regra: null, regraAnterior: { ano: ANO, regra: REGRA } });
    const lista = await repo.naoAceitasPorIdade('crisma', 2028);
    const regra = { ...REGRA, idadeCompletaAte: '2028-06-30' };
    expect(quemConvidar(lista, proximo.regra, [])).toBeNull();
    expect(quemConvidar(lista, regra, [])).toMatchObject([{ idade: 14, enviadoEm: null }]);
    await repo.marcarConvite(lista[0].id, 2028, '2027-12-01');
    expect((await repo.naoAceitasPorIdade('crisma', 2028))[0].conviteEnviadoEm).toBe('2027-12-01');
    await repo.marcarConvite(lista[0].id, 2028, null);
    expect((await repo.naoAceitasPorIdade('crisma', 2028))[0].conviteEnviadoEm).toBeNull();
    expect(await repo.naoAceitasPorIdade('crisma', 2029)).toEqual([]);
  }, 60_000);

  it('dados fictícios: têm um caso de cada motivo e gente para convidar; a cópia leva tudo', async () => {
    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    await repo.carregarDataset(gerarDatasetFicticio({ hoje: new Date('2026-11-28T12:00:00') }));
    const t = await tela(repo, 2026);
    const motivos = new Set(t.itens.filter((x) => x.lista === 'conferir').flatMap((x) => x.problemas.map((p) => p.tipo)));
    expect([...motivos].sort()).toEqual(['dado', 'novo_demais', 'parecida', 'passou_da_idade', 'respondeu_de_novo']);
    expect(t.itens.filter((x) => x.lista === 'conferir')).toHaveLength(7);
    expect(t.itens.filter((x) => x.lista === 'nao_aceitas')).toHaveLength(2);
    expect(quemConvidar(await repo.naoAceitasPorIdade('crisma', 2026), t.regra, t.inscricoes)).toHaveLength(2);
    const copia = await repo.exportarTudo();
    const outro = new RepositorioPGliteLocal();
    await outro.iniciar();
    await outro.importarTudo(copia);
    expect((await tela(outro, 2026)).itens.map((x) => x.lista)).toEqual(t.itens.map((x) => x.lista));
  }, 120_000);
});
