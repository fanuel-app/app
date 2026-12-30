// Regras da lista de espera: ler a planilha, a ordem da fila, as vagas abertas e a mensagem de chamada. Funções puras.
import type { Inscricao, PessoaComparavel, PessoaEntrada, RegraInscricao } from '../../core/dados/tipos';
import type { NovaEspera, PessoaEspera } from '../../core/dados/tipos-espera';
import type { Planilha } from '../../core/importacao/planilha';
import { converterLinha, mapearColunas } from '../pessoas/campos';
import { semelhantes } from '../pessoas/semelhantes';
import { comoComparavel, comparavel, desistencias, idadeNaRegra, primeiroNome, problemaDeIdade, quemJaSeInscreveu } from './regras';

/** As pessoas da aba da espera. `null`: faltam as colunas de nome e de nascimento (na de retiro, que pergunta menos, basta um celular). */
export function lerEspera(p: Planilha, deRetiro = false): NovaEspera[] | null {
  const mapa = mapearColunas(p.cabecalhos);
  const campos = Object.values(mapa);
  const temCelular = campos.includes('telefone') || campos.includes('resp1Telefone');
  if (!campos.includes('nome') || !(campos.includes('dataNascimento') || (deRetiro && temCelular))) return null;
  return p.linhas.flatMap((valores, i) => {
    const { dados: d, lidos } = converterLinha(valores, p.cabecalhos, mapa, p.linhaTitulos + i + 1);
    if (!d.nome) return [];
    const r = d.responsaveis?.[0];
    return [{
      linha: p.linhaTitulos + i + 1, nome: d.nome, dataNascimento: d.dataNascimento ?? null,
      nascimentoEscrito: lidos.find((x) => x.campo === 'dataNascimento')?.valor ?? null, genero: d.genero ?? null,
      telefone: d.telefone ?? null, responsavelNome: r?.nome ?? null, responsavelTelefone: r?.telefone ?? null,
    }];
  });
}

export const dadosDaEspera = (p: PessoaEspera): PessoaEntrada => ({
  nome: p.nome, dataNascimento: p.dataNascimento, telefone: p.telefone,
  responsaveis: p.responsavelNome ? [{ nome: p.responsavelNome, telefone: p.responsavelTelefone }] : [],
});

export type SituacaoEspera = 'fila' | 'sem_nascimento' | 'fora_da_regra' | 'inscrito' | 'repetida';
export interface ItemEspera {
  pessoa: PessoaEspera; idade: number | null; situacao: SituacaoEspera;
  /** Lugar na fila; só de quem pode ser chamado. */
  posicao: number | null;
  /** Nome de quem ela repete. */
  repetidaDe: string | null;
  homonimo: boolean;
}

const ORDEM: SituacaoEspera[] = ['fila', 'sem_nascimento', 'fora_da_regra', 'repetida', 'inscrito'];

/** Quem parece ter respondido duas vezes com o nome um pouco diferente (a repetição exata já é juntada na leitura).
 * Vale quem já foi chamado ou, senão, a primeira resposta. Só o nome igual, com outros dados, pode ser um homônimo: fica na fila, com aviso. */
function acharRepetidosNaEspera(pessoas: PessoaEspera[]) {
  const ordem = [...pessoas].sort((a, b) => Number(!a.chamadaEm) - Number(!b.chamadaEm) || a.linha - b.linha);
  const lugar = new Map(ordem.map((p, n) => [p.id, n]));
  const repetidaDe = new Map<string, string>();
  const homonimos = new Set<string>();
  const pares = semelhantes({ pessoas: ordem.map((p) => comoComparavel(p.id, dadosDaEspera(p))), conferidos: [] }).repetidas
    .map(({ a, b, motivo }) => ({ par: [a, b].sort((x, y) => lugar.get(x.id)! - lugar.get(y.id)!), motivo }));
  for (const { par: [primeira, depois], motivo } of pares.sort((x, y) => lugar.get(x.par[0].id)! - lugar.get(y.par[0].id)!)) {
    if (motivo === 'mesmo nome') homonimos.add(depois.id);
    else if (!repetidaDe.has(primeira.id)) repetidaDe.set(depois.id, primeira.nome);
  }
  return { repetidaDe, homonimos };
}

/** A fila na ordem da planilha. Quem não pode ser chamado, ou já se inscreveu, vai para o fim, sem número. */
export function filaDeEspera(pessoas: PessoaEspera[], regra: RegraInscricao | null, inscricoes: Inscricao[]): ItemEspera[] {
  return montarFila(pessoas, regra, inscricoes.map(comparavel), true);
}

/** A fila de um retiro: sem regra de idade, e o nascimento pode faltar. */
export const filaDoRetiro = (pessoas: PessoaEspera[], inscritos: PessoaComparavel[]): ItemEspera[] => montarFila(pessoas, null, inscritos, false);

function montarFila(pessoas: PessoaEspera[], regra: RegraInscricao | null, inscritos: PessoaComparavel[], pedeNascimento: boolean): ItemEspera[] {
  const jaVeio = quemJaSeInscreveu(pessoas.map((p) => ({ id: p.id, dados: dadosDaEspera(p) })), inscritos);
  const { repetidaDe, homonimos } = acharRepetidosNaEspera(pessoas);
  let posicao = 0;
  return [...pessoas].sort((a, b) => a.linha - b.linha).map((pessoa) => {
    const situacao: SituacaoEspera = jaVeio.has(pessoa.id) ? 'inscrito'
      : repetidaDe.has(pessoa.id) ? 'repetida'
      : pedeNascimento && !pessoa.dataNascimento ? 'sem_nascimento'
        : problemaDeIdade(pessoa.dataNascimento, regra) ? 'fora_da_regra' : 'fila';
    return { pessoa, situacao, idade: idadeNaRegra(pessoa.dataNascimento, regra), posicao: situacao === 'fila' ? ++posicao : null,
      repetidaDe: repetidaDe.get(pessoa.id) ?? null, homonimo: homonimos.has(pessoa.id) };
  }).sort((a, b) => ORDEM.indexOf(a.situacao) - ORDEM.indexOf(b.situacao));
}

export interface Vagas {
  /** Quem ocupa vaga: está na turma e não saiu. */
  naTurma: number;
  /** Entraram e saíram: aparecem em Confirmadas, mas a vaga voltou. */
  sairam: number;
  abertas: number;
  /** Desistiram antes de começar: a vaga voltou. */
  desistiram: number;
  /** Chamadas que ainda não se inscreveram: a vaga fica guardada para elas. */
  chamadas: number;
  podeChamar: number;
}
/** Quantas pessoas da fila podem ser chamadas com este total de vagas. `null`: ninguém disse quantas são. */
export function contarVagas(total: number | null, inscricoes: Inscricao[], fila: ItemEspera[]): Vagas | null {
  if (total == null) return null;
  const naTurma = inscricoes.filter((i) => i.naTurma && i.ativa).length;
  const abertas = Math.max(0, total - naTurma);
  const naFila = fila.filter((x) => x.situacao === 'fila');
  const chamadas = naFila.filter((x) => x.pessoa.chamadaEm).length;
  const sairam = inscricoes.filter((i) => i.naTurma && !i.ativa).length;
  return { naTurma, desistiram: desistencias(inscricoes), sairam, abertas, chamadas, podeChamar: Math.max(0, Math.min(abertas - chamadas, naFila.length - chamadas)) };
}

export const podeChamarEscrito = (n: number) => (n === 0 ? 'Ninguém para chamar agora' : n === 1 ? 'Pode chamar 1 pessoa' : `Pode chamar ${n} pessoas`);

/** O texto que o app sugere. As palavras entre chaves são trocadas na hora de abrir o WhatsApp. `doGrupo`: "da Crisma". */
export const mensagemPadrao = (paraResponsavel: boolean, doGrupo: string, temLink: boolean, deRetiro = false) =>
  `Olá, ${paraResponsavel ? '{responsável}' : '{nome}'}! Aqui é ${doGrupo} do Fanuel. Abriu uma vaga para ${paraResponsavel ? '{nome}' : 'você'} ${deRetiro ? 'no retiro {retiro}' : 'na turma de {ano}'}. ${temLink ? 'Para garantir, é só preencher este formulário: {link}' : 'Posso mandar o link do formulário?'}`;

/** Mensagem pronta para o WhatsApp. `responsavel`: o nome, quando é para ele; sem nome, fala direto com quem vai participar. */
export function mensagemVaga(p: { nome: string; responsavel: string | null }, doGrupo: string, ano: number, link: string | null, textos: { responsavel: string | null; participante: string | null }, retiro: string | null = null): string {
  const texto = (p.responsavel ? textos.responsavel : textos.participante) ?? mensagemPadrao(!!p.responsavel, doGrupo, !!link, retiro != null);
  return texto
    .split('{responsável}').join(p.responsavel ? primeiroNome(p.responsavel) : '')
    .split('{nome}').join(primeiroNome(p.nome))
    .split('{ano}').join(String(ano))
    .split('{retiro}').join(retiro ?? '')
    .split('{link}').join(link ?? '');
}
