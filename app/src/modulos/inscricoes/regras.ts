// Regras das inscrições: o que segura uma inscrição, o efeito de mudar a regra de idade e quem convidar no ano seguinte.
// Funções puras: recebem tudo pronto (carregar.ts) e não acessam os dados.
import { idadeEm } from '../../core/datas';
import type {
  AlvoInscricao, CampoConferido, Comparacao, DadoNaoLido, Inscricao, InscricaoPronta, MotivoRecusa, NaoAceitaPorIdade, PessoaComparavel, PessoaEntrada, PessoaParecida, RegraInscricao,
} from '../../core/dados/tipos';
import { MOTIVO, ehDuvida } from '../pessoas/analise';
import { diferencas, vazio } from '../pessoas/comparar';
import { formatarData, formatarIdade, formatarTelefone, mascararCpf } from '../pessoas/formato';
import { semelhantes, type Repetida } from '../pessoas/semelhantes';

/** A outra inscrição ou ficha que pode ser da mesma pessoa. */
export interface Outra { alvo: AlvoInscricao; dados: PessoaEntrada; onde: 'turma' | 'fanuel' | 'espera' | 'nao_aceita' }
export type Problema =
  | { tipo: 'novo_demais' | 'passou_da_idade'; idade: number; limite: number; dia: string }
  | { tipo: 'dado'; lido: DadoNaoLido }
  | { tipo: 'falta'; campo: 'dataNascimento' | 'telefone' }
  | { tipo: 'respondeu_de_novo' }
  /** `certa`: é a mesma pessoa (CPF, ou nome e nascimento), com algum dado diferente. */
  | { tipo: 'parecida'; motivo: string; certa: boolean; outra: Outra };
export type Lista = 'conferir' | 'confirmadas' | 'nao_aceitas';
export interface ItemInscricao {
  /** Única na tela: a inscrição ou, sem ela, a ficha. */
  chave: string;
  inscricao: Inscricao;
  lista: Lista;
  problemas: Problema[];
  /** Ficha que a pessoa já tem no Fanuel (achada pelo app, sem nenhuma dúvida). */
  fichaId: string | null;
  idade: number | null;
}

/** O que é preciso saber além das inscrições. Montado por `montarContexto`. */
export interface Contexto {
  repetidas: Repetida[];
  /** Fichas parecidas com cada inscrição que espera (pela chave do item). */
  parecidas: Map<string, PessoaParecida[]>;
  /** Dados das fichas que aparecem em `parecidas` e `repetidas`. */
  fichas: Map<string, PessoaEntrada>;
  /** Quem já está na turma também tem os dados conferidos? (turmas antigas, não) */
  confereTurma: boolean;
}

export const chaveDe = (i: AlvoInscricao) => i.id ?? i.pessoaId!;

// ---------------- Idade ----------------

/** A regra confere alguma idade? */
export const regraConfere = (r: RegraInscricao | null): r is RegraInscricao & { idadeCompletaAte: string } =>
  !!r?.idadeCompletaAte && (r.idadeMinima != null || r.idadeMaxima != null);

export const idadeNaRegra = (nascimento: string | null | undefined, r: RegraInscricao | null) => (r?.idadeCompletaAte ? idadeEm(nascimento, r.idadeCompletaAte) : idadeEm(nascimento));

export function problemaDeIdade(nascimento: string | null | undefined, r: RegraInscricao | null): Problema | null {
  if (!regraConfere(r)) return null;
  const idade = idadeEm(nascimento, r.idadeCompletaAte);
  if (idade == null) return null;
  if (r.idadeMinima != null && idade < r.idadeMinima) return { tipo: 'novo_demais', idade, limite: r.idadeMinima, dia: r.idadeCompletaAte };
  if (r.idadeMaxima != null && idade > r.idadeMaxima) return { tipo: 'passou_da_idade', idade, limite: r.idadeMaxima, dia: r.idadeCompletaAte };
  return null;
}

/** O que está errado no formulário da regra; null = pode salvar. */
export function erroDaRegra(r: RegraInscricao): string | null {
  for (const i of [r.idadeMinima, r.idadeMaxima]) if (i != null && (!Number.isInteger(i) || i < 0 || i > 120)) return 'Escreva a idade só com números, de 0 a 120.';
  if (r.idadeMinima != null && r.idadeMaxima != null && r.idadeMinima > r.idadeMaxima) return 'A idade mínima não pode ser maior que a máxima.';
  if ((r.idadeMinima != null || r.idadeMaxima != null) && !r.idadeCompletaAte) return 'Escolha em que dia a idade é contada.';
  return null;
}

/** A regra do ano anterior com o dia levado para o ano novo. Só uma sugestão: ninguém salva sozinho. */
export function sugerirRegra(anterior: { ano: number; regra: RegraInscricao }, ano: number): RegraInscricao {
  const d = anterior.regra.idadeCompletaAte;
  if (!d) return anterior.regra;
  const novoAno = Number(d.slice(0, 4)) + ano - anterior.ano;
  const bissexto = new Date(Date.UTC(novoAno, 1, 29)).getUTCMonth() === 1;
  return { ...anterior.regra, idadeCompletaAte: `${novoAno}${d.slice(4) === '-02-29' && !bissexto ? '-02-28' : d.slice(4)}` };
}

/** "De 14 a 17 anos, completados até 30/06/2027". */
export function descreverRegra(r: RegraInscricao | null): string {
  if (!regraConfere(r)) return 'A idade não é conferida.';
  const { idadeMinima: min, idadeMaxima: max } = r;
  const faixa = min != null && max != null ? (min === max ? formatarIdade(min) : `De ${min} a ${formatarIdade(max)}`) : min != null ? `A partir de ${formatarIdade(min)}` : `Até ${formatarIdade(max!)}`;
  return `${faixa}, pela idade em ${formatarData(r.idadeCompletaAte)}.`;
}

// ---------------- Dados ----------------

const valorConferido = (d: PessoaEntrada, c: CampoConferido) =>
  (c === 'resp1Telefone' ? d.responsaveis?.[0]?.telefone : c === 'resp2Telefone' ? d.responsaveis?.[1]?.telefone : d[c]);

/** O celular para falar sobre a inscrição: do responsável, se houver. */
export function contatoDe(d: PessoaEntrada): { telefone: string; nome: string; responsavel: boolean } | null {
  const r = d.responsaveis?.find((x) => x.telefone);
  if (r) return { telefone: r.telefone!, nome: r.nome, responsavel: true };
  return d.telefone ? { telefone: d.telefone, nome: d.nome, responsavel: false } : null;
}

function problemasDeDados(i: Inscricao): Problema[] {
  // Campo preenchido depois (correção, ou outra resposta) resolve o que não deu para ler.
  const errados = i.lidos.filter((l) => vazio(valorConferido(i.dados, l.campo)));
  const r: Problema[] = errados.map((lido) => ({ tipo: 'dado', lido }));
  if (!i.dados.dataNascimento && !errados.some((l) => l.campo === 'dataNascimento')) r.push({ tipo: 'falta', campo: 'dataNascimento' });
  if (!contatoDe(i.dados) && !errados.some((l) => l.campo !== 'cpf' && l.campo !== 'dataNascimento')) r.push({ tipo: 'falta', campo: 'telefone' });
  return r;
}

// ---------------- Mesma pessoa? ----------------

export const comoComparavel = (id: string, d: PessoaEntrada): PessoaComparavel => ({
  id, nome: d.nome, dataNascimento: d.dataNascimento ?? null, telefone: d.telefone ?? null, cpf: d.cpf ?? null,
  responsaveis: (d.responsaveis ?? []).map((r) => ({ nome: r.nome, telefone: r.telefone ?? null })), naTurma: true,
});
export const comparavel = (i: Inscricao) => comoComparavel(chaveDe(i), i.dados);

/** Compara todas as fichas com quem espera e com quem não foi aceito. */
export function acharRepetidas(inscricoes: Inscricao[], c: Comparacao): Repetida[] {
  // Quem tem ficha já está em `c.pessoas`.
  const semFicha = inscricoes.filter((i) => !i.naTurma && !i.pessoaId).map(comparavel);
  return semelhantes({ pessoas: [...c.pessoas, ...semFicha], conferidos: c.conferidos }).repetidas;
}

/** Para cada inscrição, com quem ela se parece. Cada par aparece numa só: em quem ainda espera, ou em quem chegou depois. */
function paresPorItem(inscricoes: Inscricao[], ctx: Contexto): Map<string, { motivo: string; outra: Outra; parecida?: PessoaParecida }[]> {
  const ordem = new Map(inscricoes.map((i, n) => [chaveDe(i), n]));
  // Uma ficha (id da pessoa) ou inscrição sem ficha (id dela) → a inscrição do ano.
  const porId = new Map<string, Inscricao>();
  for (const i of inscricoes) for (const id of [i.id, i.pessoaId]) if (id && !porId.get(id)?.naTurma) porId.set(id, i);
  const r = new Map<string, { motivo: string; outra: Outra; parecida?: PessoaParecida }[]>();

  const outraDe = (id: string): Outra | null => {
    const i = porId.get(id);
    if (i) return { alvo: { id: i.id, pessoaId: i.pessoaId }, dados: i.dados, onde: i.naTurma ? 'turma' : i.decisao === 'nao_aceita' ? 'nao_aceita' : 'espera' };
    const dados = ctx.fichas.get(id);
    return dados ? { alvo: { id: null, pessoaId: id }, dados, onde: 'fanuel' } : null;
  };
  const anotar = (dono: Inscricao, id: string, motivo: string, parecida?: PessoaParecida) => {
    const outra = outraDe(id);
    const outro = porId.get(id);
    if (!outra || outro === dono || dono.pessoaId === id) return;
    const ids = [outra.alvo.id, outra.alvo.pessoaId];
    if (dono.diferentesDe.some((x) => ids.includes(x)) || outro?.diferentesDe.some((x) => x === dono.id || x === dono.pessoaId)) return;
    const l = r.get(chaveDe(dono)) ?? [];
    if (!l.some((x) => chaveDe(x.outra.alvo) === chaveDe(outra.alvo))) r.set(chaveDe(dono), [...l, { motivo, outra, parecida }]);
  };

  for (const i of inscricoes) {
    if (i.naTurma || i.decisao || i.pessoaId) continue;
    for (const p of ctx.parecidas.get(chaveDe(i)) ?? []) anotar(i, p.pessoaId, MOTIVO[p.motivo], p);
  }
  for (const { a, b, motivo } of ctx.repetidas) {
    // Quem mostra a dúvida: quem espera; depois, quem está na turma e ninguém decidiu; no empate, quem chegou depois.
    const peso = (i: Inscricao | undefined) => (!i || i.decisao || (i.naTurma && (!ctx.confereTurma || !i.ativa)) ? 0 : i.naTurma ? 1 : 2);
    const [ia, ib] = [porId.get(a.id), porId.get(b.id)];
    const [pa, pb] = [peso(ia), peso(ib)];
    if (!pa && !pb) continue;
    const donoA = pa !== pb ? pa > pb : ordem.get(chaveDe(ia!))! > ordem.get(chaveDe(ib!))!;
    const [dono, outro] = donoA ? [ia!, b.id] : [ib!, a.id];
    if (!dono.naTurma && dono.pessoaId) continue; // já escolheram a ficha desta pessoa
    // Dentro da turma, não ter sido aceito antes (com outra ficha) já foi decidido.
    if (dono.naTurma && porId.get(outro)?.decisao === 'nao_aceita') continue;
    anotar(dono, outro, motivo);
  }
  return r;
}

// ---------------- Juntar tudo ----------------

/** Separa as inscrições nas três listas, com o motivo de cada uma esperar. */
export function avaliar(inscricoes: Inscricao[], regra: RegraInscricao | null, ctx: Contexto): ItemInscricao[] {
  const pares = paresPorItem(inscricoes, ctx);
  return inscricoes.map((i) => {
    const item: ItemInscricao = { chave: chaveDe(i), inscricao: i, lista: 'confirmadas', problemas: [], fichaId: i.pessoaId, idade: idadeNaRegra(i.dados.dataNascimento, regra) };
    if (i.decisao === 'nao_aceita') return { ...item, lista: 'nao_aceitas' };
    if (i.decisao === 'aceita' || (i.naTurma && !i.ativa)) return item;
    const p = item.problemas;
    const idade = problemaDeIdade(i.dados.dataNascimento, regra);
    if (idade) p.push(idade);
    if (!i.naTurma || ctx.confereTurma) p.push(...problemasDeDados(i));
    if (i.anteriores.length) p.push({ tipo: 'respondeu_de_novo' });
    const daPessoa = pares.get(item.chave) ?? [];
    // Mesma pessoa sem nada diferente: o app junta sozinho na ficha que ela já tem.
    const certa = !i.naTurma && !i.pessoaId ? daPessoa.find((x) => x.parecida && !ehDuvida(x.parecida)) : undefined;
    if (certa) {
      const outraInscricao = inscricoes.find((x) => x.pessoaId === certa.outra.alvo.pessoaId);
      const mudou = diferencas(certa.outra.dados, i.dados, outraInscricao?.original).length > 0;
      if (mudou || certa.outra.onde === 'nao_aceita') p.push({ tipo: 'parecida', certa: true, motivo: certa.motivo, outra: certa.outra });
      else item.fichaId = certa.outra.alvo.pessoaId;
    } else for (const { motivo, outra } of daPessoa) p.push({ tipo: 'parecida', certa: false, motivo, outra });
    return { ...item, lista: p.length || !i.naTurma ? 'conferir' : 'confirmadas' };
  });
}

/** Quem esperava e não tem mais nenhum problema: pode entrar na turma. */
export const prontasParaEntrar = (itens: ItemInscricao[]): InscricaoPronta[] =>
  itens.filter((x) => x.lista === 'conferir' && !x.inscricao.naTurma && x.problemas.length === 0).map((x) => ({ id: x.inscricao.id!, fichaId: x.fichaId }));

export interface EfeitoRegra {
  /** Estão confirmadas e vão para conferir (sem sair da turma). */
  paraConferir: number;
  /** Só esperavam pela idade: passam a confirmadas. */
  confirmam: number;
}
/** O que muda nas listas se a regra passar de `antes` para `depois`. */
export function efeitoDaRegra(inscricoes: Inscricao[], antes: RegraInscricao | null, depois: RegraInscricao, ctx: Contexto): EfeitoRegra {
  const de = avaliar(inscricoes, antes, ctx);
  const para = avaliar(inscricoes, depois, ctx);
  let paraConferir = 0;
  let confirmam = 0;
  para.forEach((x, i) => {
    const pendente = (y: ItemInscricao) => y.lista === 'conferir' && y.problemas.length > 0;
    if (pendente(x) && !pendente(de[i])) paraConferir++;
    if (!pendente(x) && pendente(de[i])) confirmam++;
  });
  return { paraConferir, confirmam };
}

// ---------------- Textos ----------------

const NOME_CAMPO: Record<CampoConferido, string> = {
  dataNascimento: 'A data de nascimento', telefone: 'O celular', cpf: 'O CPF', resp1Telefone: 'O celular do responsável 1', resp2Telefone: 'O celular do responsável 2',
};
const ONDE: Record<Outra['onde'], string> = {
  turma: 'que já está na turma', fanuel: 'que já tem ficha no Fanuel', espera: 'que também espera aqui', nao_aceita: 'que não foi aceita neste ano',
};

/** O problema em uma frase, para quem vai conferir. */
export function textoProblema(p: Problema): string {
  switch (p.tipo) {
    case 'novo_demais': return `Novo demais: em ${formatarData(p.dia)} a idade é ${formatarIdade(p.idade)}, e a mínima é ${p.limite}.`;
    case 'passou_da_idade': return `Passou da idade: em ${formatarData(p.dia)} a idade é ${formatarIdade(p.idade)}, e a máxima é ${p.limite}.`;
    case 'dado': {
      const c = p.lido.campo;
      const porque = c === 'cpf' ? 'não existe' : c === 'dataNascimento' ? 'não pode ser essa' : 'está incompleto';
      return `${NOME_CAMPO[c]} ${porque}: “${p.lido.valor}”.`;
    }
    case 'falta': return p.campo === 'telefone' ? 'Falta um celular, da pessoa ou do responsável.' : 'Falta a data de nascimento.';
    case 'respondeu_de_novo': return 'A pessoa respondeu mais de uma vez, com dados diferentes.';
    case 'parecida': {
      if (p.certa && p.outra.onde === 'nao_aceita') return 'Esta pessoa já não foi aceita neste ano e respondeu de novo.';
      if (p.certa) return `É de alguém ${ONDE[p.outra.onde]}, mas com dados diferentes.`;
      return `Parece com ${p.outra.dados.nome}, ${ONDE[p.outra.onde]} (${p.motivo}).`;
    }
  }
}

/** Grupos de motivo, para o filtro da lista. */
export type GrupoMotivo = 'idade' | 'dados' | 'repetida';
export const NOME_GRUPO: Record<GrupoMotivo, string> = { idade: 'Idade', dados: 'Dado errado ou faltando', repetida: 'Repetida ou parecida' };
export const grupoDoProblema = (p: Problema): GrupoMotivo =>
  (p.tipo === 'novo_demais' || p.tipo === 'passou_da_idade' ? 'idade' : p.tipo === 'dado' || p.tipo === 'falta' ? 'dados' : 'repetida');

export const NOME_MOTIVO: Record<MotivoRecusa, string> = {
  novo_demais: 'Novo demais', passou_da_idade: 'Passou da idade', repetida: 'Inscrição repetida', desistiu: 'Desistiu', outro: 'Outro motivo',
};
/** Quem desistiu antes de a turma começar: sai de Confirmadas e a vaga volta. */
export const desistencias = (inscricoes: Inscricao[]) => inscricoes.filter((i) => i.decisao === 'nao_aceita' && i.motivo === 'desistiu').length;
/** O motivo que já vem escolhido ao não aceitar. */
export function motivoSugerido(problemas: Problema[]): MotivoRecusa {
  const p = problemas[0];
  if (!p) return 'outro';
  if (p.tipo === 'novo_demais' || p.tipo === 'passou_da_idade') return p.tipo;
  // Dado errado ou faltando não é motivo para recusar: corrige-se.
  return grupoDoProblema(p) === 'repetida' ? 'repetida' : 'outro';
}

/** Dúvida de identidade (é a mesma pessoa?) ainda sem resposta: precisa ser resolvida antes de aceitar. */
export const duvidaDeIdentidade = (problemas: Problema[]) => problemas.find((p) => p.tipo === 'parecida');

// ---------------- Comparar lado a lado ----------------

const ROTULOS: [keyof PessoaEntrada, string][] = [
  ['nome', 'Nome'], ['apelido', 'Como gosta de ser chamado'], ['dataNascimento', 'Nascimento'], ['cpf', 'CPF'], ['telefone', 'Celular'], ['responsaveis', 'Responsáveis'],
  ['genero', 'Gênero'], ['escola', 'Escola'], ['bairro', 'Bairro'], ['rua', 'Rua e número'], ['paroquia', 'Paróquia'],
  ['batizado', 'É batizado'], ['batismoParoquia', 'Paróquia do batismo'], ['primeiraComunhao', 'Fez a Primeira Comunhão'], ['comunhaoParoquia', 'Paróquia da Primeira Comunhão'], ['observacoes', 'Observações'],
];
export function valorEscrito(d: PessoaEntrada, campo: keyof PessoaEntrada): string {
  const v = d[campo];
  if (campo === 'responsaveis') return (d.responsaveis ?? []).map((r) => [r.nome, formatarTelefone(r.telefone)].filter(Boolean).join(' · ')).join('; ');
  if (vazio(v)) return '';
  if (typeof v === 'boolean') return v ? 'Sim' : 'Não';
  if (campo === 'cpf') return mascararCpf(String(v));
  if (campo === 'genero') return v === 'feminino' ? 'Feminino' : 'Masculino';
  return campo === 'dataNascimento' ? formatarData(String(v)) : campo === 'telefone' ? formatarTelefone(String(v)) : String(v);
}
/** Campos para mostrar lado a lado: os que identificam a pessoa e os que são diferentes. */
export function ladoALado(a: PessoaEntrada, b: PessoaEntrada): { campo: keyof PessoaEntrada; rotulo: string; a: string; b: string; diferente: boolean }[] {
  // Compara o valor inteiro, não o que aparece: o CPF é mostrado pela metade.
  const inteiro = (d: PessoaEntrada, campo: keyof PessoaEntrada) => (campo === 'cpf' ? d.cpf ?? '' : valorEscrito(d, campo));
  return ROTULOS.map(([campo, rotulo]) => ({ campo, rotulo, a: valorEscrito(a, campo), b: valorEscrito(b, campo), diferente: inteiro(a, campo) !== inteiro(b, campo) }))
    .filter((x) => (x.a || x.b) && (x.diferente || ['nome', 'dataNascimento', 'telefone', 'responsaveis'].includes(x.campo)));
}

// ---------------- Para convidar ----------------

export interface Convite { id: string; dados: PessoaEntrada; idade: number; enviadoEm: string | null; inscrito: boolean }

/** Quais destas pessoas já têm inscrição no ano: parecidas com alguém de qualquer das listas. */
export function quemJaSeInscreveu(pessoas: { id: string; dados: PessoaEntrada }[], inscritos: PessoaComparavel[]): Set<string> {
  const ids = new Set(pessoas.map((p) => p.id));
  return new Set(semelhantes({ pessoas: [...pessoas.map((p) => comoComparavel(p.id, p.dados)), ...inscritos], conferidos: [] }).repetidas
    .filter(({ a, b }) => ids.has(a.id) !== ids.has(b.id)).flatMap(({ a, b }) => [a.id, b.id]));
}

/** Quem não foi aceito no ano anterior por ser novo demais e já cabe na regra deste ano. `inscrito` marca quem já se inscreveu
 * (antes ou depois do convite); esses vão para o fim. Sem regra: null. */
export function quemConvidar(naoAceitas: NaoAceitaPorIdade[], regra: RegraInscricao | null, inscricoes: Inscricao[]): Convite[] | null {
  if (!regraConfere(regra)) return null;
  const jaVeio = quemJaSeInscreveu(naoAceitas, inscricoes.map(comparavel));
  return naoAceitas.flatMap((n) => {
    const idade = idadeEm(n.dados.dataNascimento, regra.idadeCompletaAte);
    if (idade == null || problemaDeIdade(n.dados.dataNascimento, regra)) return [];
    return [{ id: n.id, dados: n.dados, idade, enviadoEm: n.conviteEnviadoEm, inscrito: jaVeio.has(n.id) }];
  }).sort((a, b) => Number(a.inscrito) - Number(b.inscrito));
}

export const primeiroNome = (n: string) => n.trim().split(/\s+/)[0];

/** Mensagem pronta para o WhatsApp. A pessoa confere, cola o link do formulário e envia. */
export function mensagemConvite(d: PessoaEntrada, grupo: string, ano: number): string {
  const c = contatoDe(d);
  const nome = primeiroNome(d.nome);
  return c?.responsavel
    ? `Olá, ${primeiroNome(c.nome)}! Aqui é da ${grupo} do Fanuel. No ano passado, ${nome} se inscreveu e ainda não tinha a idade mínima. Em ${ano} já pode participar! As inscrições estão abertas. Posso mandar o link do formulário?`
    : `Olá, ${nome}! Aqui é da ${grupo} do Fanuel. No ano passado você se inscreveu e ainda não tinha a idade mínima. Em ${ano} já pode participar! As inscrições estão abertas. Posso mandar o link do formulário?`;
}

/** Mensagem para tirar uma dúvida da inscrição. */
export function mensagemConferir(d: PessoaEntrada, grupo: string, ano: number): string {
  const c = contatoDe(d);
  return c?.responsavel
    ? `Olá, ${primeiroNome(c.nome)}! Aqui é da ${grupo} do Fanuel. Recebemos a inscrição de ${primeiroNome(d.nome)} para ${ano} e precisamos confirmar uma informação.`
    : `Olá, ${primeiroNome(d.nome)}! Aqui é da ${grupo} do Fanuel. Recebemos a sua inscrição para ${ano} e precisamos confirmar uma informação.`;
}
