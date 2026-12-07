// Histórico: planilhas de anos anteriores, já organizadas (não de formulário), em modelos fixos.
// Aqui ficam só as regras (ler a planilha no modelo e achar a pessoa no app). Sem tela e sem banco.
import { CONFIG } from '../../core/dados/base';
import { normalizar, semelhancaNomes } from '../../core/importacao/texto';
import type { Planilha } from '../../core/importacao/planilha';
import {
  temChamada, TURMA_DO_GRUPO,
  type LinhaHistorico, type ModeloHistorico, type PessoaComparavel, type PessoaDaLinha, type SlugGrupo, type StatusPresenca,
} from '../../core/dados/tipos';
import { arrumarNome, lerData, lerTelefone } from '../pessoas/campos';

// ---------------- Modelos ----------------

type Coluna = 'nome' | 'nascimento' | 'celular' | 'salinha' | 'celula' | 'situacao' | 'data' | 'motivo' | 'retiro' | 'dataRetiro' | 'como' | 'funcao';

export interface Modelo {
  modelo: ModeloHistorico;
  titulo: string;
  descricao: string;
  /** Colunas do modelo, com o título que vai na planilha. */
  colunas: { coluna: Coluna; titulo: string; obrigatoria: boolean; ajuda?: string }[];
  /** Linhas de exemplo (inventadas) para o arquivo modelo. */
  exemplo: string[][];
  /** Só procura a pessoa entre quem já está na turma do ano (os outros modelos procuram em todo o app). */
  soDaTurma: boolean;
}

const NOME = { coluna: 'nome', titulo: 'Nome completo', obrigatoria: true } as const;
const NASC = { coluna: 'nascimento', titulo: 'Data de nascimento', obrigatoria: false, ajuda: 'Ajuda a achar a pessoa certa quando há nomes iguais.' } as const;

export function modelosDoGrupo(grupo: SlugGrupo): Modelo[] {
  const modulos = CONFIG[grupo].modulos ?? [];
  const crisma = TURMA_DO_GRUPO[grupo] === 'matricula_crisma';
  const lista: Modelo[] = [];
  if (modulos.includes('salinhas')) {
    lista.push({
      modelo: 'divisoes', titulo: 'Salinhas e células', soDaTurma: true,
      descricao: 'Uma linha por pessoa da turma, com a salinha e a célula daquele ano. Pode ser a própria planilha base.',
      colunas: [NOME, NASC, { coluna: 'salinha', titulo: 'Salinha', obrigatoria: false }, { coluna: 'celula', titulo: 'Célula', obrigatoria: false, ajuda: 'O número da célula.' }],
      exemplo: [['Pessoa Inventada Um', '05/03/2009', 'Anjos', '3'], ['Pessoa Inventada Dois', '', 'Lourdes', '']],
    });
  }
  lista.push({
    modelo: 'situacao', titulo: crisma ? 'Quem saiu e quem crismou' : 'Quem saiu', soDaTurma: true,
    descricao: crisma
      ? 'Só quem saiu da turma, foi para intercâmbio ou crismou. Quem não está na planilha continua como estava.'
      : 'Só quem saiu do grupo naquele ano. Quem não está na planilha continua como estava.',
    colunas: [NOME, NASC,
      { coluna: 'situacao', titulo: 'Situação', obrigatoria: false, ajuda: crisma ? 'Saiu, Intercâmbio ou Crismado. Sem essa coluna, você diz na tela se a lista é de quem saiu ou de quem crismou.' : 'Sem essa coluna, todos da lista contam como quem saiu.' },
      { coluna: 'data', titulo: 'Data', obrigatoria: false, ajuda: 'Quando saiu.' },
      { coluna: 'motivo', titulo: 'Motivo', obrigatoria: false, ajuda: 'Também vale uma coluna "Observação".' }],
    exemplo: crisma
      ? [['Pessoa Inventada Um', '', 'Saiu', '10/06/2025', 'Mudou de cidade'], ['Pessoa Inventada Dois', '', 'Crismado', '', '']]
      : [['Pessoa Inventada Um', '', 'Saiu', '10/06/2025', 'Mudou de cidade']],
  });
  if (temChamada(grupo)) {
    lista.push({
      modelo: 'presencas', titulo: 'Presenças', soDaTurma: true,
      descricao: 'Uma linha por pessoa e uma coluna por encontro, com o dia e o mês no título da coluna. Em cada encontro: P ou 0 (presente), F ou 1 (falta), J (justificada) ou A (atraso). Em branco: sem marcação. A planilha de chamada do grupo (datas numa linha, tema embaixo e a coluna do nome antes de "Faltas") também serve.',
      colunas: [NOME, NASC],
      exemplo: [['Pessoa Inventada Um', '', 'P', 'F', 'J'], ['Pessoa Inventada Dois', '', 'P', 'A', 'P']],
    });
  }
  lista.push({
    modelo: 'retiros', titulo: 'Retiros passados', soDaTurma: false,
    descricao: 'Uma linha por pessoa em cada retiro (quem fez e quem serviu). Quem ainda não está no app ganha uma ficha só com nome, nascimento e celular.',
    colunas: [NOME, NASC, { coluna: 'celular', titulo: 'Celular', obrigatoria: false },
      { coluna: 'retiro', titulo: 'Retiro', obrigatoria: true, ajuda: 'O nome do retiro, sempre escrito do mesmo jeito.' },
      { coluna: 'dataRetiro', titulo: 'Data do retiro', obrigatoria: true, ajuda: 'O primeiro dia. Se não souber o dia, use o primeiro dia do mês.' },
      { coluna: 'como', titulo: 'Como', obrigatoria: false, ajuda: 'Participante ou Servo. Em branco: participante.' },
      { coluna: 'funcao', titulo: 'Função', obrigatoria: false, ajuda: 'Dos servos: ministério ou função no retiro.' }],
    exemplo: [['Pessoa Inventada Um', '05/03/2009', '', 'Kerigma', '02/05/2025', 'Participante', ''], ['Pessoa Inventada Três', '', '(31) 90000-0000', 'Kerigma', '02/05/2025', 'Servo', 'Música']],
  });
  return lista;
}

/** Cabeçalho do arquivo modelo. Nas presenças, três encontros de exemplo. */
export const cabecalhoModelo = (m: Modelo, ano: number) =>
  [...m.colunas.map((c) => c.titulo), ...(m.modelo === 'presencas' ? [`02/03/${ano}`, `09/03/${ano}`, `16/03/${ano}`] : [])];

// ---------------- Ler a planilha ----------------

/** Liga cada título de coluna a uma coluna do modelo (aceita pequenas variações). */
export function reconhecerColuna(titulo: string, modelo: ModeloHistorico): Coluna | null {
  const h = ` ${normalizar(titulo)} `;
  const tem = (...p: string[]) => p.some((x) => h.includes(x));
  if (tem('nasc', 'aniversario')) return 'nascimento';
  if (modelo === 'retiros' && tem('retiro')) return tem('data', ' dia ') ? 'dataRetiro' : 'retiro';
  if (tem(' nome ') || h === ' crismando ') return 'nome';
  if (tem('celular', 'telefone', 'whats')) return 'celular';
  if (tem('salinha')) return 'salinha';
  if (tem('celula')) return 'celula';
  if (tem('situac', 'status')) return 'situacao';
  if (tem('motivo') || (modelo === 'situacao' && tem('observac'))) return 'motivo';
  if (tem(' como ', 'participou como', 'tipo')) return 'como';
  if (tem('funcao', 'ministerio')) return 'funcao';
  if (tem(' data ', 'quando')) return modelo === 'retiros' ? 'dataRetiro' : 'data';
  return null;
}

export interface LinhaLida {
  linha: number;
  nome: string;
  nascimento: string | null;
  celular: string | null;
  /** O que vai para o app, sem a pessoa (ela é achada depois). Null = a linha não tem nada a importar. */
  conteudo: DistributiveOmit<LinhaHistorico, 'pessoa' | 'linha'> | null;
  avisos: string[];
}
type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;

export interface Leitura {
  linhas: LinhaLida[];
  /** Colunas reconhecidas e as que ficaram de fora. */
  colunas: { titulo: string; coluna: Coluna | 'encontro' | 'outro_ano' | null }[];
  /** Os dias de encontro da planilha de presenças, para marcar quais foram retiro. */
  encontros: { data: string; tema: string | null }[];
  /** A lista não diz a situação: a pessoa escolhe se é de quem saiu ou de quem crismou. */
  pedeLista: boolean;
  /** Problema que impede importar (ex.: falta a coluna do nome). */
  erro: string | null;
}

export function lerSituacao(v: string): 'saiu' | 'intercambio' | 'crismado' | null {
  const s = normalizar(v);
  if (/^crism/.test(s)) return 'crismado';
  if (/^interc/.test(s)) return 'intercambio';
  if (/^(saiu|sai|desist|evad)/.test(s)) return 'saiu';
  return null;
}

export function lerPresenca(v: string): StatusPresenca | null | 'invalido' {
  const s = normalizar(v);
  // Símbolo que a normalização apaga (✓, ❌) precisa de aviso; só vazio ou traço é "sem marcação".
  if (!s) return /^[\s–—-]*$/.test(v) ? null : 'invalido';
  // Chamadas do grupo: em 2025, 0 = presença e 1 = falta; em 2026, P, F, A (atraso) e J.
  if (/^(p|presente|x|0|sim|s|ok)$/.test(s)) return 'presente';
  if (/^(a|atraso|atrasado|atrasada)$/.test(s)) return 'atraso';
  if (/^(f|falta|faltou|1|nao|n|ausente)$/.test(s)) return 'falta';
  if (/^(j|fj|justific.*)$/.test(s)) return 'justificada';
  return 'invalido';
}

/**
 * Título de uma coluna de encontro: "02/03", "02/03/2025 - Tema" ou a data como número (link e Excel).
 * Sem ano, vale o ano escolhido. O número esconde um ano que ninguém digitou: também vale o escolhido.
 */
export function lerEncontro(titulo: string, ano: number): { data: string; tema: string | null } | 'outro_ano' | null {
  const t = titulo.trim();
  const semAno = /^(\d{1,2})\/(\d{1,2})(?![/\d])/.exec(t);
  const numero = /^\d{4,5}(\.\d+)?$/.test(t);
  let data = semAno ? lerData(`${semAno[1]}/${semAno[2]}/${ano}`) : lerData(t);
  if (data && numero) data = lerData(`${data.slice(8)}/${data.slice(5, 7)}/${ano}`);
  if (!data) return null;
  if (!data.startsWith(`${ano}-`)) return 'outro_ano';
  return { data, tema: t.replace(/^[\d/.-]+\s*[-–:·]?\s*/, '').trim() || null };
}

/** Célula de data na linha das datas da chamada: "02/03" ou o número de dias (link e Excel). */
const ehData = (v: string) => /^\s*(\d{1,2}\/\d{1,2}|\d{5}(\.\d+)?\s*$)/.test(v);

/**
 * A planilha de chamada do grupo tem as datas numa linha, o tema na de baixo e o nome na coluna antes de "Faltas".
 * Devolve no formato do modelo (uma coluna de nome e uma por encontro), ou null se não for uma chamada assim.
 */
function arrumarChamada(p: Planilha, ano: number): Planilha | null {
  const topo = p.tabela.slice(0, 10);
  const d = topo.findIndex((l) => l.filter(ehData).length >= 3);
  if (d < 0) return null;
  const dias = topo[d].flatMap((v, i) => (ehData(v) ? [i] : []));
  const faltas = topo.flatMap((l) => l.flatMap((v, i) => (normalizar(v) === 'faltas' && i > 0 && i < dias[0] ? [i] : [])))[0];
  if (faltas === undefined) return null;
  const nome = faltas - 1;
  const temTema = dias.some((i) => lerPresenca(p.tabela[d + 1]?.[i] ?? '') === 'invalido');
  const inicio = d + (temTema ? 2 : 1);
  const titulos = dias.map((i) => {
    const e = lerEncontro(p.tabela[d][i], ano);
    if (!e || e === 'outro_ano') return p.tabela[d][i];
    const tema = temTema ? p.tabela[d + 1][i]?.trim() : '';
    return `${e.data.split('-').reverse().join('/')}${tema ? ` - ${tema}` : ''}`;
  });
  // Linhas de totais e de legenda não têm nome: ficam em branco, sem mudar a numeração.
  const linhas = p.tabela.slice(inicio).map((l) => (/\p{L}/u.test(l[nome] ?? '') ? [l[nome], ...dias.map((i) => l[i] ?? '')] : []));
  return { cabecalhos: ['Nome completo', ...titulos], linhas, linhaTitulos: inicio, tabela: p.tabela };
}

/**
 * Lê a planilha no modelo escolhido, para o ano escolhido. Não procura pessoas ainda.
 * `lista`: de que é a lista de situação quando ela não tem a coluna "Situação".
 */
export function lerHistorico(planilha: Planilha, modelo: ModeloHistorico, grupo: SlugGrupo, ano: number, lista?: 'saiu' | 'crismado'): Leitura {
  const crisma = TURMA_DO_GRUPO[grupo] === 'matricula_crisma';
  const semNome = !planilha.cabecalhos.some((t) => reconhecerColuna(t, modelo) === 'nome');
  const p = (modelo === 'presencas' && semNome && arrumarChamada(planilha, ano)) || planilha;
  const encontros: { i: number; data: string; tema: string | null }[] = [];
  const colunas: Leitura['colunas'] = p.cabecalhos.map((titulo, i) => {
    const e = modelo === 'presencas' ? lerEncontro(titulo, ano) : null;
    if (e === 'outro_ano') return { titulo, coluna: 'outro_ano' };
    if (e) { encontros.push({ i, ...e }); return { titulo, coluna: 'encontro' }; }
    return { titulo, coluna: reconhecerColuna(titulo, modelo) };
  });
  const indice = (c: Coluna) => colunas.findIndex((x) => x.coluna === c);
  const faltando = modelosDoGrupo(grupo).find((m) => m.modelo === modelo)!.colunas.filter((c) => c.obrigatoria && indice(c.coluna) < 0);
  let erro = faltando.length ? `Falta a coluna ${faltando.map((c) => `"${c.titulo}"`).join(' e ')}.` : null;
  if (!erro && modelo === 'presencas' && encontros.length === 0) {
    erro = colunas.some((c) => c.coluna === 'outro_ano')
      ? `As datas dos encontros não são de ${ano}. Confira o "Ano das planilhas".`
      : 'Nenhuma coluna de encontro: o título de cada encontro precisa ser o dia e o mês (ex.: 02/03).';
  }
  const dias = encontros.map(({ data, tema }) => ({ data, tema }));
  const semSituacao = modelo === 'situacao' && indice('situacao') < 0;
  const daLista = semSituacao ? (crisma ? lista : 'saiu') : undefined;
  const pedeLista = semSituacao && crisma;
  if (erro) return { linhas: [], colunas, erro, encontros: dias, pedeLista };

  const linhas = p.linhas.map((valores, n): LinhaLida => {
    const v = (c: Coluna) => { const i = indice(c); return i < 0 ? '' : valores[i]?.trim() ?? ''; };
    const nome = arrumarNome(v('nome'));
    const linha = p.linhaTitulos + 1 + n;
    // Sem nome não há o que importar (linhas de totais, colunas soltas ao lado da lista).
    if (!nome) return { linha, nome, nascimento: null, celular: null, conteudo: null, avisos: [] };
    const avisos: string[] = [];
    const data = (c: Coluna) => { const t = v(c); if (!t) return null; const d = lerData(t); if (!d) avisos.push(`Não entendi a data "${t}".`); return d; };
    const nascimento = data('nascimento');
    const fone = v('celular') ? lerTelefone(v('celular')) : null;
    let conteudo: LinhaLida['conteudo'] = null;
    if (modelo === 'divisoes') {
      const salinha = v('salinha') || null;
      const texto = /^[\s–—-]*$/.test(v('celula')) ? '' : v('celula');
      const numero = /\d+/.exec(texto)?.[0];
      if (texto && !numero) avisos.push(`Não entendi a célula "${texto}": use o número.`);
      conteudo = salinha || numero ? { modelo, salinha, celula: numero ? Number(numero) : null } : null;
    } else if (modelo === 'situacao') {
      let situacao = semSituacao ? daLista ?? null : lerSituacao(v('situacao'));
      if (daLista === 'saiu' && /interc/.test(normalizar(v('motivo')))) situacao = 'intercambio';
      if (situacao && !crisma && situacao !== 'saiu') situacao = 'saiu';
      if (!situacao && v('situacao')) avisos.push(`Não entendi a situação "${v('situacao')}".`);
      conteudo = situacao ? { modelo, situacao, data: data('data'), motivo: v('motivo') || null } : null;
    } else if (modelo === 'presencas') {
      const marcas = encontros.flatMap((e) => {
        const s = lerPresenca(valores[e.i] ?? '');
        if (s === 'invalido') { avisos.push(`Não entendi "${valores[e.i]}" no encontro de ${e.data.split('-').reverse().join('/')}.`); return []; }
        return s ? [{ data: e.data, tema: e.tema, status: s }] : [];
      });
      conteudo = marcas.length ? { modelo, marcas } : null;
    } else {
      const retiro = v('retiro');
      let dataRetiro = data('dataRetiro');
      if (dataRetiro && !dataRetiro.startsWith(`${ano}-`)) {
        avisos.push(`A data do retiro (${dataRetiro.split('-').reverse().join('/')}) não é de ${ano}.`);
        dataRetiro = null;
      }
      if (retiro && !dataRetiro && !v('dataRetiro')) avisos.push('Falta a data do retiro.');
      const como = /serv|equipe/.test(normalizar(v('como'))) ? 'servo' : 'participante';
      conteudo = retiro && dataRetiro ? { modelo, retiro, data: dataRetiro, como, funcao: v('funcao') || null } : null;
    }
    return { linha, nome, nascimento, celular: fone, conteudo, avisos };
  });
  return { linhas, colunas, erro: null, encontros: dias, pedeLista };
}

// ---------------- Achar a pessoa ----------------

export type Achado =
  | { tipo: 'certo'; pessoaId: string; nome: string }
  /** Nome parecido (erro de digitação, sobrenome a mais): a pessoa confere. */
  | { tipo: 'parecido'; pessoaId: string; nome: string }
  | { tipo: 'varias'; nomes: string[] }
  | { tipo: 'nenhuma' };

interface Candidato { id: string; nome: string; nomeBusca: string; nasc: string | null }

/** Prepara a lista de quem pode ser a pessoa da linha (normaliza uma vez só). */
export function candidatos(pessoas: PessoaComparavel[], soDaTurma: boolean): Candidato[] {
  return pessoas.filter((p) => !soDaTurma || p.naTurma).map((p) => ({ id: p.id, nome: p.nome, nomeBusca: normalizar(p.nome), nasc: p.dataNascimento }));
}

/**
 * Acha a pessoa pelo nome (e pelo nascimento, se veio). Nome igual = certo; nome muito parecido e só um = parecido;
 * nascimento diferente nunca é a mesma pessoa.
 */
export function acharPessoa(nome: string, nascimento: string | null, lista: Candidato[]): Achado {
  const n = normalizar(nome);
  if (!n) return { tipo: 'nenhuma' };
  const compativel = (c: Candidato) => !nascimento || !c.nasc || c.nasc === nascimento;
  const iguais = lista.filter((c) => c.nomeBusca === n && compativel(c));
  if (iguais.length > 1 && nascimento) {
    const mesmo = iguais.filter((c) => c.nasc === nascimento);
    if (mesmo.length === 1) return { tipo: 'certo', pessoaId: mesmo[0].id, nome: mesmo[0].nome };
  }
  if (iguais.length === 1) return { tipo: 'certo', pessoaId: iguais[0].id, nome: iguais[0].nome };
  if (iguais.length > 1) return { tipo: 'varias', nomes: iguais.map((c) => c.nome) };

  const notas = lista.filter(compativel)
    .filter((c) => Math.abs(c.nomeBusca.length - n.length) <= 12)
    .map((c) => ({ c, s: semelhancaNomes(n, c.nomeBusca), nasc: !!nascimento && c.nasc === nascimento }))
    .filter((x) => x.s >= (x.nasc ? 0.7 : 0.85))
    .sort((a, b) => b.s - a.s);
  if (notas.length === 1 || (notas.length > 1 && notas[0].s - notas[1].s >= 0.05)) return { tipo: 'parecido', pessoaId: notas[0].c.id, nome: notas[0].c.nome };
  if (notas.length > 1) return { tipo: 'varias', nomes: notas.slice(0, 3).map((x) => x.c.nome) };
  return { tipo: 'nenhuma' };
}

/** Dá para criar uma ficha só com nome e sobrenome. */
export const podeCriarFicha = (l: LinhaLida) => l.nome.split(' ').length >= 2;

/**
 * Acha a pessoa de cada linha. Quando a planilha pode criar fichas (retiros), quem vai ganhar uma passa a valer
 * para as linhas seguintes: a mesma pessoa em vários retiros fica com uma ficha só (id "nova:<linha>").
 */
export function acharPessoas(linhas: LinhaLida[], pessoas: Candidato[], criaFichas: boolean): Achado[] {
  const lista = [...pessoas];
  return linhas.map((l): Achado => {
    if (!l.conteudo) return { tipo: 'nenhuma' };
    const a = acharPessoa(l.nome, l.nascimento, lista);
    if (a.tipo === 'nenhuma' && criaFichas && podeCriarFicha(l)) {
      lista.push({ id: `nova:${l.linha}`, nome: l.nome, nomeBusca: normalizar(l.nome), nasc: l.nascimento });
    } else if (a.tipo === 'certo') {
      // O nascimento que só veio numa linha seguinte passa a valer, para não juntar outra pessoa depois.
      const nova = lista.find((c) => c.id === a.pessoaId && c.id.startsWith('nova:'));
      if (nova) nova.nasc ??= l.nascimento;
    }
    return a;
  });
}

/** Um "é a mesma pessoa?" vale para todas as linhas com o mesmo nome. */
export const chaveParecido = (l: LinhaLida, pessoaId: string) => `${normalizar(l.nome)}>${pessoaId}`;

/** O valor que mais se repete; no empate, o que apareceu por último. */
function maisComum(valores: (string | null)[]): string | null {
  const vezes = new Map<string, number>();
  for (const v of valores) if (v) { const n = vezes.get(v) ?? 0; vezes.delete(v); vezes.set(v, n + 1); }
  return [...vezes].reduce<[string | null, number]>((melhor, x) => (x[1] >= melhor[1] ? x : melhor), [null, 0])[0];
}

/** As linhas que vão entrar, cada uma com a sua pessoa. `recusados`: os "não é a mesma pessoa" (chaveParecido). */
export function montarLinhas(linhas: LinhaLida[], achados: Achado[], recusados: Set<string>, modelo: ModeloHistorico, grupo: SlugGrupo): LinhaHistorico[] {
  const novas = new Map<string, LinhaLida[]>();
  const prontas = linhas.flatMap((l, i): LinhaHistorico[] => {
    const a = achados[i];
    if (!l.conteudo) return [];
    let chave: string | null = null;
    let pessoaId: string | null = null;
    if (a.tipo === 'certo' || (a.tipo === 'parecido' && !recusados.has(chaveParecido(l, a.pessoaId)))) {
      if (a.pessoaId.startsWith('nova:')) chave = a.pessoaId; else pessoaId = a.pessoaId;
    } else if (a.tipo === 'parecido') {
      // Não é a mesma: ganha ficha própria, menos onde a pessoa deveria já ter se inscrito.
      if (modelo === 'retiros' && (a.pessoaId.startsWith('nova:') || !CONFIG[grupo].retiro_com_inscricao)) chave = `outra:${normalizar(l.nome)}`;
    } else if (a.tipo === 'nenhuma' && modelo === 'retiros') chave = `nova:${l.linha}`;
    if (chave && !podeCriarFicha(l)) return [];
    if (chave) novas.set(chave, [...(novas.get(chave) ?? []), l]);
    else if (!pessoaId) return [];
    const pessoa: PessoaDaLinha = chave ? { chave, nova: { nome: l.nome, dataNascimento: null, telefone: null } } : { pessoaId: pessoaId! };
    return [{ ...l.conteudo, linha: l.linha, pessoa } as LinhaHistorico];
  });
  // A ficha nova fica com o que mais se repete entre as linhas da pessoa.
  for (const { pessoa } of prontas) {
    if (!('nova' in pessoa)) continue;
    const dela = novas.get(pessoa.chave)!;
    pessoa.nova = { nome: maisComum(dela.map((l) => l.nome))!, dataNascimento: maisComum(dela.map((l) => l.nascimento)), telefone: maisComum(dela.map((l) => l.celular)) };
  }
  return prontas;
}
