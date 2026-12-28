// Regras dos retiros, sem tela.
import { periodo } from '../../core/datas';
import { nomeDoGrupo, type PessoaNoRetiro, type RetiroComInscritos, type RetiroInfo } from '../../core/dados/tipos';
import { normalizar, observacaoRelevante } from '../../core/importacao/texto';
import { primeiroNome } from '../inscricoes/regras';

type Datas = Pick<RetiroInfo, 'data' | 'dataFim'>;
/** O retiro continua sendo "próximo" até o último dia. */
export const jaPassou = (r: Datas, hoje: string) => (r.dataFim ?? r.data) < hoje;

/** O próximo em destaque, os que vêm depois dele e os que já aconteceram, do mais recente ao mais antigo. */
export function separarRetiros(retiros: RetiroInfo[], hoje: string): { proximo: RetiroInfo | null; depois: RetiroInfo[]; passados: RetiroInfo[] } {
  const emOrdem = [...retiros].sort((a, b) => a.data.localeCompare(b.data));
  const [proximo = null, ...depois] = emOrdem.filter((r) => !jaPassou(r, hoje));
  return { proximo, depois, passados: emOrdem.filter((r) => jaPassou(r, hoje)).reverse() };
}

const PERGUNTA_DE_SAUDE = /\b(alergi|restric|remedio|medica|saude|doenca|intoleranci)/;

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
  return `Olá, ${primeiroNome(c.nome)}! Aqui é da ${nomeDoGrupo(retiro.grupo)} do Fanuel. As inscrições para o retiro ${retiro.nome} (${periodo(retiro.data, retiro.dataFim)}) estão abertas, e ainda não recebemos ${falta}. Posso mandar o link do formulário?`;
}
