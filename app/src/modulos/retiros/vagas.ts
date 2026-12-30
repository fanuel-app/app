// Vagas e lista de espera de um retiro, sem tela.
import type { PessoaComparavel, PessoaNoRetiro } from '../../core/dados/tipos';
import type { ConfigEspera } from '../../core/dados/tipos-espera';
import { plural } from '../../core/plural';
import { podeChamarEscrito, type ItemEspera } from '../inscricoes/espera';

type Genero = 'feminino' | 'masculino';

/** O que serve para reconhecer, na espera, quem já se inscreveu. */
export const comparavelDoRetiro = (p: PessoaNoRetiro): PessoaComparavel => ({
  id: p.id, nome: p.nome, dataNascimento: p.dataNascimento, telefone: p.telefone, cpf: null,
  responsaveis: p.responsaveis.map((r) => ({ nome: r.nome, telefone: r.telefone ?? null })), naTurma: true,
});

/** Do primeiro dia em diante, quem cancela não abre vaga. */
export const jaComecou = (r: { data: string }, hoje: string) => r.data <= hoje;

export interface VagasDoRetiro {
  livres: number;
  /** Inscritos além do total de vagas. */
  alem: number;
  /** Chamadas que ainda não se inscreveram: a vaga fica guardada para elas. */
  chamadas: number;
  podeChamar: number;
  /** A conta de cada quarto; vazio quando ninguém dividiu as vagas. */
  porGenero: Record<Genero, { vagas: number; inscritos: number; podeChamar: number }> | null;
  /** Inscritos sem gênero na ficha: não dá para saber em qual quarto contam. */
  semGenero: number;
}

/** Quantas pessoas da espera podem ser chamadas. `null`: ninguém disse quantas vagas são. */
export function contarVagasDoRetiro(c: Pick<ConfigEspera, 'vagas' | 'vagasFemininas'>, inscritos: Pick<PessoaNoRetiro, 'genero'>[], fila: ItemEspera[]): VagasDoRetiro | null {
  if (c.vagas == null) return null;
  const naFila = fila.filter((x) => x.situacao === 'fila');
  const chamadas = naFila.filter((x) => x.pessoa.chamadaEm).length;
  const livres = Math.max(0, c.vagas - inscritos.length);
  const guardadas = Math.max(0, livres - chamadas);
  const de = (g: Genero, vagas: number) => {
    const delas = naFila.filter((x) => x.pessoa.genero === g);
    const jaChamadas = delas.filter((x) => x.pessoa.chamadaEm).length;
    const quantos = inscritos.filter((p) => p.genero === g).length;
    return { vagas, inscritos: quantos, podeChamar: Math.max(0, Math.min(guardadas, vagas - quantos - jaChamadas, delas.length - jaChamadas)) };
  };
  return {
    livres, alem: Math.max(0, inscritos.length - c.vagas), chamadas, podeChamar: Math.min(guardadas, naFila.length - chamadas),
    porGenero: c.vagasFemininas == null ? null : { feminino: de('feminino', c.vagasFemininas), masculino: de('masculino', c.vagas - c.vagasFemininas) },
    semGenero: inscritos.filter((p) => !p.genero).length,
  };
}

/** "Pode chamar 1 menina e 2 meninos"; sem dividir as vagas, "Pode chamar 3 pessoas". */
export function quemChamar(v: VagasDoRetiro): string {
  if (!v.porGenero) return podeChamarEscrito(v.podeChamar);
  const { feminino: f, masculino: m } = v.porGenero;
  const partes = [f.podeChamar && plural(f.podeChamar, 'menina', 'meninas'), m.podeChamar && plural(m.podeChamar, 'menino', 'meninos')].filter(Boolean);
  return partes.length ? `Pode chamar ${partes.join(' e ')}` : podeChamarEscrito(0);
}

/** Há alguém para chamar agora? */
export const daParaChamar = (v: VagasDoRetiro) => (v.porGenero ? v.porGenero.feminino.podeChamar + v.porGenero.masculino.podeChamar : v.podeChamar) > 0;

/** "2 vagas livres", "vagas esgotadas" ou "3 além das vagas". */
export const vagasEscritas = (v: VagasDoRetiro) => (v.alem ? `${v.alem} além das vagas` : v.livres ? plural(v.livres, 'vaga livre', 'vagas livres') : 'vagas esgotadas');

/** A conta por trás do número. */
export function contaDasVagas(total: number, inscritos: number, v: VagasDoRetiro): string {
  const g = v.porGenero;
  return [
    `${plural(total, 'vaga', 'vagas')}, ${plural(inscritos, 'inscrito', 'inscritos')}`,
    g && ` (meninas ${g.feminino.inscritos} de ${g.feminino.vagas}, meninos ${g.masculino.inscritos} de ${g.masculino.vagas})`,
    v.chamadas > 0 && `, ${plural(v.chamadas, 'pessoa chamada', 'pessoas chamadas')} sem inscrição ainda`,
    '.',
    g && v.semGenero > 0 && ` ${plural(v.semGenero, 'inscrito está', 'inscritos estão')} sem gênero na ficha: confira antes de chamar.`,
  ].filter(Boolean).join('');
}

/** Uma fila para as meninas e outra para os meninos, cada uma com a sua ordem. Sem a pergunta do gênero, uma só. */
export function filasPorGenero(fila: ItemEspera[]): { titulo: string | null; itens: ItemEspera[] }[] {
  if (fila.every((x) => !x.pessoa.genero)) return [{ titulo: null, itens: fila }];
  const partes: [Genero | null, string][] = [['feminino', 'Meninas'], ['masculino', 'Meninos'], [null, 'Sem o gênero na resposta']];
  return partes.flatMap(([genero, titulo]) => {
    let posicao = 0;
    const itens = fila.filter((x) => x.pessoa.genero === genero).map((x) => ({ ...x, posicao: x.posicao == null ? null : ++posicao }));
    return itens.length ? [{ titulo, itens }] : [];
  });
}
