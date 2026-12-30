// Gera dados FICTÍCIOS realistas para o protótipo (nomes, telefones e CPFs inventados).
// Inspirado no tamanho real da Crisma 2026 (~650 inscritos, ~544 ativos, casas, salinhas, células).
// Nunca use dados reais aqui: o repositório é público.
import { fakerPT_BR as faker } from '@faker-js/faker';
import { CONFIG, MINISTERIOS_BASE, NOME_MINISTERIO, statusDeFalta, tiposDeMinisterio } from './base';
import type { PessoaEntrada, SlugGrupo } from './tipos';
import { GRUPOS, PAI_DE_FAMILIA } from './tipos';

export type Linha = Record<string, unknown>;
export type Dataset = Record<string, Linha[]>;

const uuid = () => faker.string.uuid();
import { normalizar as semAcento } from '../importacao/texto';
const iso = (d: Date) => d.toISOString().slice(0, 10);

/** CPF fictício com dígitos verificadores válidos. */
export function cpfFicticio(): string {
  const n = Array.from({ length: 9 }, () => faker.number.int({ min: 0, max: 9 }));
  const dv = (base: number[]) => {
    const s = base.reduce((acc, d, i) => acc + d * (base.length + 1 - i), 0);
    const r = (s * 10) % 11;
    return r === 10 ? 0 : r;
  };
  n.push(dv(n));
  n.push(dv(n));
  return n.join('');
}

const telefone = () => '319' + faker.string.numeric(8);

const CASAS = [
  { nome: 'Eucaristia', cor: 'amarelo' },
  { nome: 'Juventude', cor: 'verde' },
  { nome: 'Cruz', cor: 'vermelho' },
  { nome: 'Virgem Maria', cor: 'roxo' },
];
const SALINHAS = ['Anjos', 'Graças', 'La Salette', 'Rainha', 'Lourdes', 'Aparecida', 'Guadalupe', 'Piedade', 'São José'];
const REGIOES = ['Buritis', 'Belvedere', 'Vila da Serra', 'Vale do Sereno', 'Sion', 'Serra', 'Centro', 'Gutierrez', 'Nova Suíça', 'Savassi', 'Lourdes', 'Funcionários', 'Cidade Jardim', 'Santo Agostinho'];
// Primeiros nomes de quem tem a idade dos grupos, a maioria bíblicos. Sobrenomes e responsáveis vêm do faker.
const NOMES_FEMININOS = ['Maria Clara', 'Maria Luísa', 'Ana Clara', 'Ana Beatriz', 'Sara', 'Rebeca', 'Ester', 'Raquel', 'Débora', 'Miriam', 'Rute', 'Noemi', 'Talita', 'Isabel', 'Elisa', 'Joana', 'Marta', 'Lia', 'Ana', 'Maria Eduarda', 'Helena', 'Alice', 'Sofia', 'Cecília', 'Laura', 'Lívia', 'Manuela', 'Valentina'];
const NOMES_MASCULINOS = ['Davi', 'Samuel', 'Gabriel', 'Rafael', 'Miguel', 'Daniel', 'Mateus', 'Tiago', 'João Pedro', 'João Miguel', 'Pedro', 'Lucas', 'Isaque', 'Elias', 'Natanael', 'Josué', 'Levi', 'Ezequiel', 'Benjamim', 'Jonas', 'Tomé', 'Felipe', 'André', 'Bento', 'Joaquim', 'Heitor', 'Arthur', 'Theo'];
const DIAS_CELULA = ['segunda', 'terça', 'quarta', 'quinta'];
const TEMAS = ['Pregação: Quem é Jesus', 'Salinha', 'Pregação: Espírito Santo', 'Salinha', 'Pregação: Igreja', 'Salinha', 'Pregação: Bioética', 'Salinha', 'Pregação: Castidade', 'Salinha', 'Pregação: Vocação'];

export interface OpcoesSeed {
  ano?: number;
  hoje?: Date;
  semente?: number;
}

export function gerarDatasetFicticio(op: OpcoesSeed = {}): Dataset {
  const ano = op.ano ?? 2026;
  const hoje = op.hoje ?? new Date(`${ano}-11-28T12:00:00`);
  faker.seed(op.semente ?? 2026);

  const d: Dataset = {
    grupos: [], anos: [], ministerios: [], pessoas: [], pessoas_documentos: [], responsaveis: [], consentimentos: [],
    equipe_membros: [], crisma_matriculas: [], casas: [], casa_membros: [], salinhas: [], salinha_membros: [],
    celulas: [], celula_membros: [], eventos: [], presencas: [], avaliacoes_servo: [], participacoes: [], inscricao_respostas: [], participacao_funcoes: [],
  };

  const anoId = uuid();
  d.anos.push({ id: anoId, ano, ativo: true });

  const grupoId: Record<string, string> = {};
  const minId: Record<string, Record<string, string>> = {};
  for (const g of GRUPOS) {
    grupoId[g.slug] = uuid();
    d.grupos.push({ id: grupoId[g.slug], slug: g.slug, nome: g.nome, dia_semana: g.dia, config: CONFIG[g.slug] });
    minId[g.slug] = {};
    tiposDeMinisterio(g.slug).forEach((tipo, ordem) => {
      const id = uuid();
      minId[g.slug][tipo] = id;
      d.ministerios.push({ id, grupo_id: grupoId[g.slug], nome: NOME_MINISTERIO[tipo], tipo, ordem });
    });
  }

  const novaPessoa = (idadeMin: number, idadeMax: number, extra: Linha = {}) => {
    const genero = faker.helpers.arrayElement(['feminino', 'masculino'] as const);
    const primeiro = faker.helpers.arrayElement(genero === 'feminino' ? NOMES_FEMININOS : NOMES_MASCULINOS);
    const nome = `${primeiro} ${faker.person.lastName()} ${faker.person.lastName()}`;
    const nasc = faker.date.birthdate({ mode: 'age', min: idadeMin, max: idadeMax, refDate: hoje });
    const p = {
      id: uuid(), nome, nome_busca: semAcento(nome), data_nascimento: iso(nasc), telefone: telefone(), genero,
      bairro: faker.helpers.arrayElement(REGIOES), ...extra,
    };
    d.pessoas.push(p);
    d.pessoas_documentos.push({ id: uuid(), pessoa_id: p.id, cpf: cpfFicticio(), origem: 'importacao' });
    return p;
  };

  // ---------- Servos (um "banco" compartilhado entre os grupos) ----------
  const servos = Array.from({ length: 220 }, () => novaPessoa(17, 32));
  let s = 0;
  const proximoServo = () => servos[s++ % servos.length];
  const equipe = (slug: SlugGrupo, papel: string, ministerio: string | null, pessoa = proximoServo()) => {
    d.equipe_membros.push({ id: uuid(), pessoa_id: pessoa.id, grupo_id: grupoId[slug], ano_id: anoId, ministerio_id: ministerio ? minId[slug][ministerio] : null, papel });
    return pessoa;
  };
  d.equipe_membros.push({ id: uuid(), pessoa_id: proximoServo().id, grupo_id: null, ano_id: anoId, ministerio_id: null, papel: 'coord_geral_fanuel' });
  for (const g of GRUPOS) {
    const nServos = g.slug === 'crisma' ? 50 : g.slug === 'inter' ? 28 : 18;
    for (let i = 0; i < (g.slug === 'master' ? 2 : 3); i++) equipe(g.slug, 'coord_geral', 'coordenacao');
    for (const m of MINISTERIOS_BASE.slice(1)) equipe(g.slug, 'coord_ministerio', m);
    if (minId[g.slug].celulas) equipe(g.slug, 'coord_ministerio', 'celulas');
    for (let i = 0; i < nServos; i++) equipe(g.slug, 'servo', faker.helpers.arrayElement(MINISTERIOS_BASE.slice(1)));
  }

  // ---------- Crisma: turma, casas, salinhas, células ----------
  const crisma = grupoId.crisma;
  const casaIds: { id: string; nome: string }[] = [];
  for (const c of CASAS) for (const sub of ['claro', 'escuro'] as const) {
    const id = uuid();
    casaIds.push({ id, nome: c.nome });
    d.casas.push({ id, grupo_id: crisma, ano_id: anoId, nome: c.nome, cor: sub === 'claro' ? `casa-${c.cor}` : `casa-${c.cor}-escuro`, subdivisao: sub });
  }
  const salinhaIds = SALINHAS.map((nome) => {
    const id = uuid();
    d.salinhas.push({ id, grupo_id: crisma, ano_id: anoId, nome });
    for (let i = 0; i < 2; i++) {
      const cat = equipe('crisma', 'servo', 'catequese');
      d.salinha_membros.push({ id: uuid(), salinha_id: id, pessoa_id: cat.id, funcao: 'catequista' });
    }
    return id;
  });
  const celulaIds = Array.from({ length: 35 }, (_, i) => {
    const id = uuid();
    const dia = DIAS_CELULA[Math.min(3, Math.floor(i / 9))];
    d.celulas.push({ id, ministerio_id: minId.crisma.celulas, ano_id: anoId, numero: i + 1, regiao: faker.helpers.arrayElement(REGIOES), dia_semana: dia, frequencia: 'semanal' });
    for (let k = 0; k < 3; k++) {
      const lider = equipe('crisma', 'servo', 'celulas');
      d.celula_membros.push({ id: uuid(), celula_id: id, pessoa_id: lider.id, funcao: 'conduz' });
    }
    return id;
  });

  // Encontros de domingo (fev–nov) + retiros, que contam como encontro.
  const encontros: { id: string; data: string; retiro: boolean }[] = [];
  const primeiro = new Date(`${ano}-02-08T12:00:00`);
  for (let w = 0, t = 0; w < 44; w++) {
    const dt = new Date(primeiro.getTime() + w * 7 * 86400000);
    if ([7, 12, 21, 22, 23, 24, 29].includes(w)) continue; // feriados, férias de julho
    const conteudo = TEMAS[t++ % TEMAS.length];
    const formato = conteudo === 'Salinha' ? 'salinhas' : 'pregacao';
    const id = uuid();
    d.eventos.push({ id, grupo_id: crisma, ano_id: anoId, tipo: 'encontro', formato, nome: 'Encontro de domingo', conteudo, data_inicio: iso(dt) });
    encontros.push({ id, data: iso(dt), retiro: false });
  }
  for (const r of [{ serie: 'kerigma', nome: 'Kerigma', ini: `${ano}-05-01`, fim: `${ano}-05-03` }, { serie: 'jovens_sarados', nome: 'Jovens Sarados', ini: `${ano}-09-18`, fim: `${ano}-09-20` }]) {
    const id = uuid();
    d.eventos.push({ id, grupo_id: crisma, ano_id: anoId, tipo: 'retiro', serie: r.serie, nome: r.nome, data_inicio: r.ini, data_fim: r.fim });
    encontros.push({ id, data: r.ini, retiro: true });
  }
  encontros.sort((a, b) => a.data.localeCompare(b.data));
  const passados = encontros.filter((e) => e.data <= iso(hoje));

  const TOTAL_INSCRITOS = 653;
  // Poucas observações inventadas, para mostrar a leitura nas salinhas (e uma vazia, que o app ignora).
  const OBSERVACOES: Record<number, string> = {
    120: 'Tem alergia a amendoim e leva a própria medicação.',
    131: 'Usa cadeira de rodas e precisa de sala no térreo.',
    145: 'Tem muita ansiedade em grupos grandes. Prefere ficar perto de um amigo.',
    150: 'Não',
  };
  const SAIRAM = 109;
  for (let i = 0; i < TOTAL_INSCRITOS; i++) {
    const p = novaPessoa(14, 17, { escola: faker.helpers.arrayElement(['Colégio Santo Agostinho', 'Colégio Loyola', 'Colégio Magnum', 'Colégio Santa Marcelina', 'Escola Estadual Central', 'Colégio Bernoulli']) });
    if (OBSERVACOES[i]) Object.assign(p, { observacoes: OBSERVACOES[i] });
    for (const ordem of [1, 2]) d.responsaveis.push({ id: uuid(), pessoa_id: p.id, ordem, nome: faker.person.fullName(), telefone: telefone(), parentesco: ordem === 1 ? 'mãe' : 'pai', no_grupo_de_pais: faker.datatype.boolean(0.8) });
    d.consentimentos.push({ id: uuid(), pessoa_id: p.id, tipo: 'dados', concedido: true, data: `${ano}-02-01`, origem: 'importacao', dado_por_responsavel: true });
    const saiu = i < SAIRAM;
    const saidaIdx = saiu ? faker.number.int({ min: 1, max: Math.max(1, passados.length - 1) }) : passados.length;
    const matricula: Linha = {
      id: uuid(), pessoa_id: p.id, ano_id: anoId,
      status: saiu ? faker.helpers.arrayElement(['desistente', 'desistente', 'desistente', 'intercambio']) : 'ativo',
      data_saida: saiu ? passados[saidaIdx]?.data ?? null : null,
      motivo_saida: saiu ? faker.helpers.arrayElement(['Horário de treino', 'Mudou de cidade', 'Não informou', 'Não informou']) : null,
    };
    d.crisma_matriculas.push(matricula);
    d.casa_membros.push({ id: uuid(), casa_id: casaIds[i % casaIds.length].id, pessoa_id: p.id });
    d.salinha_membros.push({ id: uuid(), salinha_id: salinhaIds[i % salinhaIds.length], pessoa_id: p.id, funcao: 'crismando' });
    d.celula_membros.push({ id: uuid(), celula_id: celulaIds[i % celulaIds.length], pessoa_id: p.id, funcao: 'participante' });
    // Presença: cada crismando tem uma "assiduidade" própria.
    // A maioria vem quase sempre; uma minoria (~15%) falta bastante, como nas planilhas reais.
    const assiduidade = faker.datatype.boolean(0.85) ? faker.number.float({ min: 0.88, max: 0.99 }) : faker.number.float({ min: 0.6, max: 0.86 });
    passados.slice(0, saidaIdx).forEach((e) => {
      const r = faker.number.float({ min: 0, max: 1 });
      const status = e.retiro ? (r < 0.85 ? 'presente' : 'falta') : r < assiduidade ? (r < assiduidade - 0.06 ? 'presente' : 'atraso') : r < assiduidade + 0.04 ? 'justificada' : 'falta';
      d.presencas.push({ id: uuid(), evento_id: e.id, pessoa_id: p.id, status });
      if (e.retiro && status === 'presente') d.participacoes.push({ id: uuid(), evento_id: e.id, pessoa_id: p.id, tipo: 'participante', status_inscricao: 'confirmado' });
    });
    // Intercâmbio: o motivo é o próprio intercâmbio, e fica guardado quantas faltas tinha até sair (na Crisma, o retiro conta como encontro).
    if (matricula.status === 'intercambio') {
      const contam: string[] = statusDeFalta('crisma', ano);
      matricula.motivo_saida = null;
      matricula.faltas_na_saida = d.presencas.filter((x) => x.pessoa_id === p.id && contam.includes(String(x.status))).length;
    }
  }
  // Avaliações de servos (proposta): ~60% dos servos já avaliados pela coordenação geral do grupo.
  const coordDoGrupo = new Map<string, string>();
  for (const m of d.equipe_membros) if (m.papel === 'coord_geral' && !coordDoGrupo.has(String(m.grupo_id))) coordDoGrupo.set(String(m.grupo_id), String(m.pessoa_id));
  const avaliados = new Set<string>();
  const FORTES = ['Muito disponível', 'Acolhe bem os participantes', 'Organizado com prazos', 'Liderança tranquila', 'Criativo nas dinâmicas', 'Pontual e comprometido'];
  const DESENVOLVER = ['Avisar antes quando vai faltar', 'Assumir mais iniciativa', 'Cuidar da comunicação com a equipe', 'Equilibrar com os estudos'];
  for (const m of d.equipe_membros) {
    if (!m.grupo_id || m.papel === 'coord_geral' || m.papel === 'coord_geral_fanuel') continue;
    const chave = `${m.pessoa_id}|${m.grupo_id}`;
    if (avaliados.has(chave) || !faker.datatype.boolean(0.6)) continue;
    avaliados.add(chave);
    d.avaliacoes_servo.push({
      id: uuid(), pessoa_id: m.pessoa_id, grupo_id: m.grupo_id, ano_id: anoId, avaliador_pessoa_id: coordDoGrupo.get(String(m.grupo_id)) ?? null,
      recomendacao: faker.helpers.weightedArrayElement([{ value: 'continuar', weight: 6 }, { value: 'trocar_grupo', weight: 2 }, { value: 'trocar_ministerio', weight: 1 }, { value: 'pausar', weight: 1 }]),
      pontos_fortes: faker.helpers.arrayElement(FORTES), a_desenvolver: faker.helpers.arrayElement(DESENVOLVER),
    });
  }
  const turmaPassada = gerarHistorico(d, { ano, hoje, anoId, grupoId, equipePorGrupo: equipePorGrupo(d), servos, novaPessoa });
  // Servos novos pelo caminho do servo: jovens que só conduziram célula este ano (prontos para entrar numa equipe no ano que vem).
  // Fica no fim para não mudar o resto dos dados fictícios.
  for (const celula of celulaIds.slice(0, 20)) {
    const jovem = equipe('crisma', 'servo', 'celulas', novaPessoa(17, 19));
    d.celula_membros.push({ id: uuid(), celula_id: celula, pessoa_id: jovem.id, funcao: 'conduz' });
  }
  // Células do Goff no ano (quinzenais): servos do Goff conduzem; parte da turma que crismou no ano passado frequenta.
  if (minId.goff.celulas) {
    const lideres = equipePorGrupo(d).get(grupoId.goff) ?? [];
    const goffIds = Array.from({ length: 8 }, (_, i) => {
      const id = uuid();
      d.celulas.push({ id, ministerio_id: minId.goff.celulas, ano_id: anoId, numero: i + 1, regiao: faker.helpers.arrayElement(REGIOES), dia_semana: 'quinta', frequencia: 'quinzenal' });
      if (lideres[i]) d.celula_membros.push({ id: uuid(), celula_id: id, pessoa_id: lideres[i], funcao: 'conduz' });
      return id;
    });
    turmaPassada.forEach((pessoaId, i) => {
      if (faker.datatype.boolean(0.4)) d.celula_membros.push({ id: uuid(), celula_id: goffIds[i % goffIds.length], pessoa_id: pessoaId, funcao: 'participante' });
    });
  }
  inscricoesFicticias(d, ano, grupoId.crisma, anoId);
  esperaFicticia(d, ano, grupoId.crisma, anoId);
  retiroComEspera(d, hoje, grupoId.perse, anoId);
  saudeNosRetiros(d);
  funcoesNosRetiros(d);
  transporteFicticio(d, anoId);
  return d;
}

/** Ônibus e carros do último retiro de cada grupo no ano. Sem sorteio, para não mudar o resto. */
function transporteFicticio(d: Dataset, anoId: string) {
  d.onibus = []; d.onibus_lideres = []; d.onibus_contagens = []; d.transporte_servos = [];
  const doAno = d.eventos.filter((e) => e.tipo === 'retiro' && e.ano_id === anoId);
  for (const grupoId of new Set(doAno.map((e) => e.grupo_id))) {
    // O retiro inventado para a lista de espera ainda não tem equipe.
    const comEquipe = doAno.filter((e) => e.grupo_id === grupoId && d.participacoes.some((p) => p.evento_id === e.id && p.tipo === 'servo'));
    const retiro = comEquipe.sort((a, b) => String(a.data_inicio).localeCompare(String(b.data_inicio))).pop();
    if (!retiro) continue;
    const dele = d.participacoes.filter((p) => p.evento_id === retiro.id && p.status_inscricao !== 'cancelado');
    const servos = dele.filter((p) => p.tipo === 'servo').map((p) => p.pessoa_id);
    if (servos.length < 30) continue;
    const quantos = Math.ceil((dele.length - 12) / 46);
    for (let n = 0; n < quantos; n++) {
      const id = uuid();
      d.onibus.push({ id, evento_id: retiro.id, numero: n + 1, lugares: 46 });
      if (n < 6) for (const pessoa_id of servos.slice(16 + n * 2, 18 + n * 2)) d.onibus_lideres.push({ id: uuid(), onibus_id: id, pessoa_id });
    }
    const trecho = (i: number, x: Linha) => d.transporte_servos.push({ id: uuid(), evento_id: retiro.id, pessoa_id: servos[i], sentido: 'ida', como: 'carona', ...x });
    trecho(0, { como: 'dirige', lugares: 4, dia: -1, hora: '19:00', lugar: 'Buritis' });
    trecho(1, { como: 'dirige', lugares: 3, dia: 0, hora: '14:30', lugar: 'Centro' });
    trecho(2, { como: 'dirige', lugares: 4, dia: 0, hora: '18:00', lugar: 'Pampulha' });
    for (const i of [3, 4]) trecho(i, { carro_de: servos[0], dia: -1, hora: '19:00', lugar: 'Buritis' });
    for (const i of [5, 6, 7]) trecho(i, { carro_de: servos[1], dia: 0, hora: i === 7 ? '17:00' : '14:00', lugar: 'Centro' });
    trecho(8, { dia: 0, hora: '17:30', lugar: 'Savassi' });
    // Vai de ônibus e volta de carona.
    trecho(9, { sentido: 'volta', carro_de: servos[2], dia: 2, hora: '16:00', lugar: 'Pampulha' });
  }
}

/** Exemplos inventados da tela Inscrições: um de cada motivo, gente não aceita e gente para convidar. Sem sorteio, para não mudar o resto. */
function inscricoesFicticias(d: Dataset, ano: number, grupoId: string, anoId: string) {
  const anoPassado = d.anos.find((a) => a.ano === ano - 1)!.id;
  d.regras_inscricao = [ano - 1, ano].map((a) => ({
    id: uuid(), grupo_id: grupoId, ano_id: a === ano ? anoId : anoPassado, idade_minima: 14, idade_maxima: 18, idade_completa_ate: `${a}-12-31`,
  }));
  d.inscricoes = [];
  const resp = (nome: string, telefone: string | null) => [{ nome, parentesco: 'Mãe', telefone }];
  const inscrever = (dados: PessoaEntrada, extra: Linha = {}) => {
    d.inscricoes.push({
      id: uuid(), grupo_id: grupoId, ano_id: anoId, pessoa_id: null, linha: d.inscricoes.length + 2, dados, atual: dados, respostas: [{ campo: 'ano_escolar', pergunta: 'Ano escolar', resposta: '9º ano' }],
      lidos: [], anteriores: [], diferentes_de: [], entrou_em: null, decisao: null, motivo: null, motivo_texto: null, decidida_em: null, estava_na_turma: false, ...extra,
    });
  };
  inscrever({ nome: 'Lorena Exemplo Prates', dataNascimento: `${ano - 13}-04-18`, telefone: '31900010001', responsaveis: resp('Cíntia Exemplo Prates', '31900010002') });
  inscrever({ nome: 'Otávio Exemplo Nunes', dataNascimento: `${ano - 19}-02-09`, telefone: '31900010003' });
  inscrever({ nome: 'Bianca Exemplo Torres', dataNascimento: `${ano - 15}-08-21`, telefone: '31900010004', responsaveis: resp('Paula Exemplo Torres', '31900010005') }, { lidos: [{ campo: 'cpf', valor: '123.456.789-00' }] });
  inscrever({ nome: 'Caio Exemplo Barros', dataNascimento: `${ano - 16}-01-30`, responsaveis: resp('Sônia Exemplo Barros', null) }, { lidos: [{ campo: 'telefone', valor: '9999-12' }] });
  inscrever({ nome: 'Yasmin Exemplo Duarte', telefone: '31900010006', responsaveis: resp('Rosa Exemplo Duarte', '31900010007') }, { lidos: [{ campo: 'dataNascimento', valor: `31/02/${ano - 15}` }] });
  const yago = { nome: 'Yago Exemplo Moreira', dataNascimento: `${ano - 15}-11-03`, telefone: '31900010008', escola: 'Escola Modelo', responsaveis: resp('Marta Exemplo Moreira', '31900010009') };
  inscrever(yago, { anteriores: [{ ...yago, telefone: '31900010010', escola: 'Colégio Modelo' }] });
  // Parecida com alguém que já está na turma: mesmo nome e nascimento, outro celular.
  const daTurma = new Set(d.crisma_matriculas.filter((m) => m.ano_id === anoId && m.status === 'ativo').map((m) => m.pessoa_id));
  const p = d.pessoas.find((x) => daTurma.has(x.id) && x.telefone)!;
  inscrever({ nome: String(p.nome), dataNascimento: String(p.data_nascimento), telefone: '31900010011', responsaveis: resp('Vera Exemplo Lima', '31900010012') });

  const naoAceita = (motivo: string, texto: string | null, decididaEm: string) => ({ decisao: 'nao_aceita', motivo, motivo_texto: texto, decidida_em: decididaEm });
  inscrever({ nome: 'Ícaro Exemplo Vidal', dataNascimento: `${ano - 12}-06-12`, responsaveis: resp('Lúcia Exemplo Vidal', '31900010013') }, naoAceita('novo_demais', null, `${ano}-02-10`));
  inscrever({ nome: 'Dalila Exemplo Reis', dataNascimento: `${ano - 15}-03-25`, telefone: '31900010014' }, naoAceita('outro', 'Vai fazer a Crisma em outra paróquia', `${ano}-02-12`));
  // Não aceitos no ano passado por serem novos demais: já cabem na regra deste ano.
  const anoAntes = { ano_id: anoPassado, ...naoAceita('novo_demais', null, `${ano - 1}-02-08`) };
  inscrever({ nome: 'Quésia Exemplo Farias', dataNascimento: `${ano - 14}-05-14`, responsaveis: resp('Neide Exemplo Farias', '31900010015') }, anoAntes);
  inscrever({ nome: 'Ravi Exemplo Siqueira', dataNascimento: `${ano - 14}-09-02`, telefone: '31900010016', responsaveis: resp('Ivone Exemplo Siqueira', '31900010017') }, anoAntes);
}

/** Lista de espera inventada, com três vagas abertas: na fila, já chamada e nova demais. */
function esperaFicticia(d: Dataset, ano: number, grupoId: string, anoId: string) {
  const naTurma = d.crisma_matriculas.filter((m) => m.ano_id === anoId && m.status === 'ativo').length;
  d.lista_espera_config = [{ id: uuid(), grupo_id: grupoId, ano_id: anoId, vagas: naTurma + 3 }];
  d.lista_espera = [
    { nome: 'Helena Exemplo Matos', data_nascimento: `${ano - 15}-03-08`, chamada_em: `${ano}-03-02` },
    { nome: 'Pietro Exemplo Sales', data_nascimento: `${ano - 16}-07-19` },
    { nome: 'Melissa Exemplo Couto', data_nascimento: `${ano - 14}-10-27` },
    { nome: 'Benício Exemplo Rocha', data_nascimento: `${ano - 11}-01-15` },
  ].map((p, i) => ({
    id: uuid(), grupo_id: grupoId, ano_id: anoId, chave: `ficticia-${i}`, linha: i + 2, telefone: `319000200${i}1`,
    responsavel_nome: `Responsável Exemplo ${p.nome.split(' ')[0]}`, responsavel_telefone: `319000200${i}2`, ...p,
  }));
}

/** O próximo retiro da Persê, quase cheio e com lista de espera. Se os do ano já passaram, inventa um para daqui a três semanas. Sem sorteio. */
function retiroComEspera(d: Dataset, hoje: Date, grupoId: string, anoId: string) {
  const daPerse = d.eventos.filter((e) => e.tipo === 'retiro' && e.grupo_id === grupoId && e.ano_id === anoId).sort((a, b) => String(a.data_inicio).localeCompare(String(b.data_inicio)));
  let proximo = daPerse.find((e) => String(e.data_inicio) > iso(hoje));
  if (!proximo) {
    const dia = (n: number) => { const x = new Date(hoje); x.setDate(x.getDate() + n); return iso(x); };
    proximo = { id: uuid(), grupo_id: grupoId, ano_id: anoId, tipo: 'retiro', serie: 'extra', nome: 'Retiro de férias', data_inicio: dia(21), data_fim: dia(23) };
    d.eventos.push(proximo);
  }
  const ja = new Set(d.participacoes.filter((p) => p.evento_id === proximo.id).map((p) => p.pessoa_id));
  const doAnterior = d.participacoes.filter((p) => p.evento_id === daPerse[0].id && p.tipo === 'participante' && !ja.has(p.pessoa_id)).slice(0, 119);
  const pessoa = new Map(d.pessoas.map((p) => [p.id, p]));
  doAnterior.forEach((p, i) => d.participacoes.push({
    id: uuid(), evento_id: proximo.id, pessoa_id: p.pessoa_id, tipo: 'participante',
    // O último cancelou e respondeu o formulário de novo.
    ...(i === 118 ? { status_inscricao: 'cancelado', reinscrita_em: iso(hoje) } : { status_inscricao: 'inscrito' }),
  }));
  const meninas = doAnterior.slice(0, 118).filter((p) => pessoa.get(p.pessoa_id)?.genero === 'feminino').length;
  d.lista_espera_config.push({ id: uuid(), grupo_id: grupoId, ano_id: anoId, evento_id: proximo.id, vagas: 120, vagas_femininas: meninas + 1 });
  const ano = hoje.getFullYear();
  const naFila: [string, string][] = [
    ['Yasmin Exemplo Prates', 'feminino'], ['Otávio Exemplo Lemos', 'masculino'], ['Bianca Exemplo Tavares', 'feminino'], ['Clara Exemplo Moura', 'feminino'],
    ['Enzo Exemplo Barros', 'masculino'], ['Lorena Exemplo Pinho', 'feminino'], ['Caio Exemplo Freitas', 'masculino'],
  ];
  naFila.forEach(([nome, genero], i) => d.lista_espera.push({
    id: uuid(), grupo_id: grupoId, ano_id: anoId, evento_id: proximo.id, chave: `ficticia-${i}`, linha: i + 2, nome, genero, data_nascimento: `${ano - 11 - (i % 4)}-0${i + 1}-12`,
    telefone: `319000300${i}1`, responsavel_nome: `Responsável Exemplo ${nome.split(' ')[0]}`, responsavel_telefone: `319000300${i}2`,
  }));
}

/** Quem está na equipe de cada grupo no ano ativo. */
function equipePorGrupo(d: Dataset): Map<string, string[]> {
  const m = new Map<string, string[]>();
  for (const e of d.equipe_membros) {
    if (!e.grupo_id) continue;
    const lista = m.get(String(e.grupo_id)) ?? [];
    if (!lista.includes(String(e.pessoa_id))) lista.push(String(e.pessoa_id));
    m.set(String(e.grupo_id), lista);
  }
  return m;
}

/** Retiros de cada grupo. Kerigma e Jovens Sarados são os nomes da Crisma; os outros grupos ainda vão escolher os deles. */
/** `dias`: quando não é o fim de semana de três dias. */
const RETIROS_POR_GRUPO: Record<SlugGrupo, { serie: string; nome: string; mes: string; dias?: number }[]> = {
  crisma: [{ serie: 'kerigma', nome: 'Kerigma', mes: '05-01' }, { serie: 'jovens_sarados', nome: 'Jovens Sarados', mes: '09-18' }],
  perse: [{ serie: 'mandamentos', nome: 'Retiro 1º semestre', mes: '04-17' }, { serie: 'milagres', nome: 'Retiro 2º semestre', mes: '10-09' }],
  goff: [{ serie: 'ecclesiae', nome: 'Retiro 1º semestre', mes: '03-19', dias: 4 }, { serie: 'raizes', nome: 'Retiro 2º semestre', mes: '08-13', dias: 4 }],
  master: [{ serie: 'master_1', nome: 'Retiro 1º semestre', mes: '06-05' }, { serie: 'master_2', nome: 'Retiro 2º semestre', mes: '11-06' }],
  inter: [],
  acorda: [],
};

/** Primeiro ano com dados no app. */
const PRIMEIRO_ANO = 2025;

/** A pergunta de saúde do formulário de retiro, respondida por parte dos inscritos. Por último, para não mudar o sorteio do resto. */
function saudeNosRetiros(d: Dataset): void {
  const RESPOSTAS = ['Não', 'Alergia a amendoim', 'nenhuma', 'Intolerância à lactose', 'Remédio para asma', 'Não tem', 'Alergia a dipirona'];
  const evento = new Map(d.eventos.map((e) => [e.id, e]));
  d.participacoes.filter((p) => p.tipo === 'participante').forEach((p, i) => {
    const e = evento.get(p.evento_id);
    if (i % 4 || !e) return;
    d.inscricao_respostas.push({
      id: uuid(), pessoa_id: p.pessoa_id, grupo_id: e.grupo_id, ano_id: e.ano_id, evento_id: e.id, campo: null,
      pergunta: 'Alergia, restrição alimentar ou remédio de uso contínuo', resposta: RESPOSTAS[(i / 4) % RESPOSTAS.length],
    });
  });
}

/** Quem é da equipe do grupo serve no próprio ministério; alguns ajudam também na limpeza. */
function funcoesNosRetiros(d: Dataset): void {
  const grupoDo = new Map(d.eventos.map((e) => [e.id, e.grupo_id]));
  const crisma = d.grupos.find((g) => g.slug === 'crisma')!.id;
  const daCrisma = new Set(d.eventos.filter((e) => e.grupo_id === crisma).map((e) => e.id));
  const ministerio = new Map(d.equipe_membros.map((m) => [`${m.grupo_id}|${m.pessoa_id}`, m.ministerio_id]));
  d.participacoes.filter((p) => p.tipo === 'servo' && !p.funcao).forEach((p, i) => {
    const ministerio_id = ministerio.get(`${grupoDo.get(p.evento_id)}|${p.pessoa_id}`);
    if (ministerio_id) d.participacao_funcoes.push({ id: uuid(), participacao_id: p.id, ministerio_id, funcao: null });
    if (i % 9 === 0) d.participacao_funcoes.push({ id: uuid(), participacao_id: p.id, ministerio_id: null, funcao: 'Limpeza' });
    // Os líderes de célula já são pais de família. Na Crisma, que tem muitos, poucos completam; nos outros grupos, metade da equipe.
    if (i % (daCrisma.has(p.evento_id) ? 15 : 2) === 1) d.participacao_funcoes.push({ id: uuid(), participacao_id: p.id, ministerio_id: null, funcao: PAI_DE_FAMILIA });
  });
}

interface CtxHistorico {
  ano: number; hoje: Date; anoId: string; grupoId: Record<string, string>;
  equipePorGrupo: Map<string, string[]>;
  servos: { id: unknown; data_nascimento: unknown }[];
  novaPessoa: (min: number, max: number, extra?: Linha) => Linha;
}

/**
 * Histórico fictício para os filtros prontos ("caminho do servo"):
 * o ano de 2025 (início dos dados do app), quem crismou em 2025, retiros de 2025 e 2026 de todos os grupos e quem participou/serviu.
 * Segue o caminho real: crisma → retiros do Goff → serve na Persê → dá célula de Crisma → equipe.
 */
/** Devolve quem crismou no ano passado (para as células do Goff). */
function gerarHistorico(d: Dataset, c: CtxHistorico): unknown[] {
  const anoIdPor = new Map<number, string>([[c.ano, c.anoId]]);
  // Os dados do app começam em 2025: não existe histórico anterior.
  for (let a = PRIMEIRO_ANO; a < c.ano; a++) {
    const id = uuid();
    anoIdPor.set(a, id);
    d.anos.push({ id, ano: a, ativo: false });
  }
  const crismou = (pessoaId: unknown, ano: number) =>
    d.crisma_matriculas.push({ id: uuid(), pessoa_id: pessoaId, ano_id: anoIdPor.get(ano), status: 'crismado' });

  // Servos crismaram antes de 2025: esse histórico não existe no app.
  // Turma que crismou no ano passado: parte está no Goff, parte já serve na Persê.
  const jovens = Array.from({ length: 300 }, () => c.novaPessoa(16, 18));
  for (const j of jovens) crismou(j.id, c.ano - 1);

  // Retiros de 2025 e 2026 de todos os grupos (os da Crisma 2026 já existem).
  const retiro = new Map<string, { id: string; passou: boolean }>();
  for (const a of [c.ano - 1, c.ano]) {
    for (const g of GRUPOS) {
      for (const r of RETIROS_POR_GRUPO[g.slug]) {
        if (g.slug === 'crisma' && a === c.ano) {
          const ex = d.eventos.find((e) => e.serie === r.serie && e.ano_id === c.anoId);
          if (ex) retiro.set(`${g.slug}:${r.serie}:${a}`, { id: String(ex.id), passou: String(ex.data_inicio) <= iso(c.hoje) });
          continue;
        }
        const id = uuid();
        const ini = `${a}-${r.mes}`;
        const fim = new Date(`${ini}T12:00:00`);
        fim.setDate(fim.getDate() + (r.dias ?? 3) - 1);
        d.eventos.push({ id, grupo_id: c.grupoId[g.slug], ano_id: anoIdPor.get(a), tipo: 'retiro', serie: r.serie, nome: r.nome, data_inicio: ini, data_fim: iso(fim) });
        retiro.set(`${g.slug}:${r.serie}:${a}`, { id, passou: ini <= iso(c.hoje) });
      }
    }
  }
  const ja = new Set<string>();
  const part = (chave: string, pessoaId: unknown, tipo: 'participante' | 'servo', funcao?: string) => {
    const r = retiro.get(chave);
    if (!r || !r.passou) return;
    const k = `${r.id}|${pessoaId}`;
    if (ja.has(k)) return;
    ja.add(k);
    d.participacoes.push({ id: uuid(), evento_id: r.id, pessoa_id: pessoaId, tipo, funcao: funcao ?? null, status_inscricao: 'confirmado' });
  };
  for (const p of d.participacoes) ja.add(`${p.evento_id}|${p.pessoa_id}`);

  // Turma de 2025: retiros da Crisma em 2025; depois Goff em 2026; quem foi ao Goff pode servir na Persê.
  for (const j of jovens) {
    for (const r of RETIROS_POR_GRUPO.crisma) if (faker.datatype.boolean(0.85)) part(`crisma:${r.serie}:${c.ano - 1}`, j.id, 'participante');
    let foiGoff = false;
    for (const r of RETIROS_POR_GRUPO.goff) if (faker.datatype.boolean(0.55)) { part(`goff:${r.serie}:${c.ano}`, j.id, 'participante'); foiGoff = true; }
    if (foiGoff) for (const r of RETIROS_POR_GRUPO.perse) if (faker.datatype.boolean(0.35)) part(`perse:${r.serie}:${c.ano}`, j.id, 'servo', 'Limpeza');
  }
  // Equipes de 2025: as mesmas pessoas, sorteadas de novo entre os grupos (para dar para comparar os anos).
  const anoPassado = anoIdPor.get(c.ano - 1)!;
  const ministeriosDo = new Map<string, { id: unknown; tipo: unknown }[]>();
  for (const m of d.ministerios) {
    const l = ministeriosDo.get(String(m.grupo_id)) ?? [];
    l.push({ id: m.id, tipo: m.tipo });
    ministeriosDo.set(String(m.grupo_id), l);
  }
  const pool = faker.helpers.shuffle(c.servos.slice(30));
  let k = 0;
  for (const g of GRUPOS) {
    const ms = ministeriosDo.get(c.grupoId[g.slug]) ?? [];
    const coord = ms.find((m) => m.tipo === 'coordenacao');
    const outros = ms.filter((m) => m.tipo !== 'coordenacao');
    const n = g.slug === 'crisma' ? 45 : g.slug === 'inter' ? 25 : 16;
    for (let i = 0; i < n; i++) {
      const pessoa = pool[k++ % pool.length];
      const papel = i < 2 ? 'coord_geral' : i < 2 + outros.length ? 'coord_ministerio' : 'servo';
      const min = papel === 'coord_geral' ? coord : outros[i % outros.length];
      d.equipe_membros.push({ id: uuid(), pessoa_id: pessoa.id, grupo_id: c.grupoId[g.slug], ano_id: anoPassado, ministerio_id: min?.id ?? null, papel });
    }
  }

  // Equipes servem nos retiros do próprio grupo; a Inter intercede em retiros de todos os grupos.
  for (const a of [c.ano - 1, c.ano]) {
    for (const g of GRUPOS) {
      const equipe = c.equipePorGrupo.get(c.grupoId[g.slug]) ?? [];
      for (const r of RETIROS_POR_GRUPO[g.slug]) for (const pid of equipe) if (faker.datatype.boolean(a === c.ano ? 0.75 : 0.5)) part(`${g.slug}:${r.serie}:${a}`, pid, 'servo');
    }
    const inter = c.equipePorGrupo.get(c.grupoId.inter) ?? [];
    for (const g of GRUPOS) for (const r of RETIROS_POR_GRUPO[g.slug]) for (const pid of inter) if (faker.datatype.boolean(0.25)) part(`${g.slug}:${r.serie}:${a}`, pid, 'servo', 'Intercessão');
  }
  // Persê: quem participa dos retiros deste ano, de 10 a 15 anos.
  for (let i = 0; i < 150; i++) {
    const p = c.novaPessoa(10, 15);
    for (const [n, r] of RETIROS_POR_GRUPO.perse.entries()) if (n === 0 || i % 4) part(`perse:${r.serie}:${c.ano}`, p.id, 'participante');
  }
  return jovens.map((j) => j.id);
}
