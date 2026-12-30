// Regras dos retiros, sem tela.
import { periodo } from '../../core/datas';
import {
  depoisDeRetiro, doGrupo, FUNCOES_DE_RETIRO, nomeDoGrupo, type FuncaoNoRetiro, type MinisterioEquipe, type PessoaNoRetiro, type RetiroComInscritos, type RetiroInfo, type ServoNoRetiro,
} from '../../core/dados/tipos';
import { normalizar, observacaoRelevante } from '../../core/importacao/texto';
import { primeiroNome } from '../inscricoes/regras';
import { formatarIdade } from '../pessoas/formato';

type Datas = Pick<RetiroInfo, 'data' | 'dataFim'>;
/** O retiro continua sendo "próximo" até o último dia. */
export const jaPassou = (r: Datas, hoje: string) => (r.dataFim ?? r.data) < hoje;

/** O próximo em destaque, os que vêm depois dele e os que já aconteceram, do mais recente ao mais antigo. */
export function separarRetiros(retiros: RetiroInfo[], hoje: string): { proximo: RetiroInfo | null; depois: RetiroInfo[]; passados: RetiroInfo[] } {
  const emOrdem = [...retiros].sort((a, b) => a.data.localeCompare(b.data));
  const [proximo = null, ...depois] = emOrdem.filter((r) => !jaPassou(r, hoje));
  return { proximo, depois, passados: emOrdem.filter((r) => jaPassou(r, hoje)).reverse() };
}

export const PERGUNTA_DE_SAUDE = /\b(alergi|restric|remedio|medica|saude|doenca|intoleranci)/;

/** O que a pessoa respondeu sobre saúde na inscrição do retiro. "Não" e parecidos ficam de fora. */
export function saudeDe(p: Pick<PessoaNoRetiro, 'respostas'>): string | null {
  const respostas = p.respostas.filter((r) => PERGUNTA_DE_SAUDE.test(normalizar(r.pergunta))).flatMap((r) => observacaoRelevante(r.resposta) ?? []);
  return [...new Set(respostas)].join(' · ') || null;
}

export interface ContatoWhatsapp { quem: 'responsavel' | 'participante'; nome: string; telefone: string }

/** Com quem dá para falar no WhatsApp: o primeiro responsável com celular e a própria pessoa. */
export function contatosWhatsapp(p: Pick<PessoaNoRetiro, 'nome' | 'telefone' | 'responsaveis'>): ContatoWhatsapp[] {
  const celular = (t: string | null | undefined): t is string => t?.length === 11;
  const contatos: ContatoWhatsapp[] = [];
  const r = p.responsaveis.find((x) => celular(x.telefone));
  if (r) contatos.push({ quem: 'responsavel', nome: r.nome, telefone: r.telefone! });
  if (celular(p.telefone)) contatos.push({ quem: 'participante', nome: p.nome, telefone: p.telefone });
  return contatos;
}

/** Para quem ainda não se inscreveu. O app só prepara a mensagem: quem envia é a pessoa. */
export function mensagemInscricao(c: ContatoWhatsapp, participante: string, retiro: Pick<RetiroComInscritos, 'grupo' | 'nome' | 'data' | 'dataFim'>): string {
  const falta = c.quem === 'responsavel' ? `a de ${primeiroNome(participante)}` : 'a sua';
  return `Olá, ${primeiroNome(c.nome)}! Aqui é ${doGrupo(retiro.grupo)} do Fanuel. As inscrições para o retiro ${depoisDeRetiro(retiro.nome)} (${periodo(retiro.data, retiro.dataFim)}) estão abertas, e ainda não recebemos ${falta}. Posso mandar o link do formulário?`;
}

/** Para quem ainda não chegou no credenciamento. */
export function mensagemNaoChegou(c: ContatoWhatsapp, participante: string, retiro: Pick<RetiroComInscritos, 'grupo' | 'nome'>): string {
  const pergunta = c.quem === 'responsavel' ? `${primeiroNome(participante)} ainda não chegou no credenciamento do retiro ${depoisDeRetiro(retiro.nome)}. Ainda vem?` : `Você ainda não chegou no credenciamento do retiro ${depoisDeRetiro(retiro.nome)}. Ainda vem?`;
  return `Olá, ${primeiroNome(c.nome)}! Aqui é ${doGrupo(retiro.grupo)} do Fanuel. ${pergunta}`;
}

/** Identifica a função: o ministério, ou o nome quando é uma função só do retiro. */
export const chaveDaFuncao = (f: FuncaoNoRetiro) => f.ministerioId ?? f.nome;
export const SEM_FUNCAO = 'sem';

/** A equipe por função, em ordem alfabética. Quem faz mais de uma coisa aparece em cada uma; quem ainda não tem função vem primeiro. */
export function porFuncao(equipe: ServoNoRetiro[]): { chave: string; nome: string; pessoas: ServoNoRetiro[] }[] {
  const secoes = new Map<string, { chave: string; nome: string; pessoas: ServoNoRetiro[] }>();
  for (const p of equipe) {
    for (const f of p.funcoes) {
      const chave = chaveDaFuncao(f);
      const s = secoes.get(chave) ?? { chave, nome: f.nome, pessoas: [] };
      s.pessoas.push(p);
      secoes.set(chave, s);
    }
  }
  const sem = equipe.filter((p) => p.funcoes.length === 0);
  return [
    ...(sem.length ? [{ chave: SEM_FUNCAO, nome: 'Sem função ainda', pessoas: sem }] : []),
    ...[...secoes.values()].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')),
  ];
}

/** "Convidado · Master" ou "Também: Limpeza"; sem nada disso, a idade. */
export function apoioDoServo(p: ServoNoRetiro, secao: string): string {
  const outras = p.funcoes.filter((f) => chaveDaFuncao(f) !== secao).map((f) => f.nome);
  return [
    p.convidado && ['Convidado', ...p.serveEm.map(nomeDoGrupo)].join(' · '),
    outras.length > 0 && `Também: ${outras.join(', ')}`,
  ].filter(Boolean).join(' · ') || (p.idade == null ? 'Sem idade' : formatarIdade(p.idade));
}

/** As funções que aparecem primeiro: as da pessoa e as só de retiro. Os outros ministérios ficam em "Mais funções". */
export function opcoesDeFuncao(ministerios: MinisterioEquipe[], dela: FuncaoNoRetiro[]): { primeiras: FuncaoNoRetiro[]; outras: FuncaoNoRetiro[] } {
  const primeiras = [...dela, ...FUNCOES_DE_RETIRO.map((nome) => ({ ministerioId: null, nome }))]
    .filter((f, i, todas) => todas.findIndex((x) => chaveDaFuncao(x) === chaveDaFuncao(f)) === i);
  const ja = new Set(primeiras.map(chaveDaFuncao));
  return { primeiras, outras: ministerios.filter((m) => !m.encerrado && !ja.has(m.id)).map((m) => ({ ministerioId: m.id, nome: m.nome })) };
}
