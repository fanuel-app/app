// Regras do credenciamento, sem tela: em que mesa cada um passa, o que aconteceu com ele e o que a mesa precisa saber.
import { CONFIG } from '../../core/dados/base';
import type { ConfigCredenciamento, PessoaNoCredenciamento, PessoaNoRetiro, SlugGrupo } from '../../core/dados/tipos';
import { normalizar } from '../../core/importacao/texto';
import { diaDaSemana } from './escalas';
import { PERGUNTA_DE_SAUDE, saudeDe } from './regras';
import { nomeAutomatico } from './sorteioFamilias';

export const LETRAS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ'];
/** Quantas mesas o retiro tem até alguém mudar. */
const MESAS = 6;
export const MAXIMO_DE_MESAS = 12;

export type Situacao = 'falta' | 'chegou' | 'direto' | 'cancelou';
/** Quem vai direto e já está na casa de retiro conta como "chegou". */
export function situacao(p: Pick<PessoaNoCredenciamento, 'cancelou' | 'chegou' | 'vaiDireto'>): Situacao {
  return p.cancelou ? 'cancelou' : p.chegou ? 'chegou' : p.vaiDireto ? 'direto' : 'falta';
}

const letraDe = (p: Pick<PessoaNoRetiro, 'nomeBusca'>) => { const l = p.nomeBusca.charAt(0).toUpperCase(); return LETRAS.includes(l) ? l : 'A'; };

/** Corta o alfabeto em `n` intervalos, deixando a mesa mais cheia com o mínimo possível de gente. Devolve a primeira letra de cada um. */
export function iniciosPorLetra(pessoas: Pick<PessoaNoRetiro, 'nomeBusca'>[], n: number): string[] {
  const conta = LETRAS.map((l) => pessoas.filter((p) => letraDe(p) === l).length);
  const usadas = LETRAS.map((_, i) => i).filter((i) => conta[i] > 0);
  const mesas = Math.min(n, Math.max(1, usadas.length));
  // melhor[k][i]: a divisão das letras usadas a partir da i-ésima em k mesas.
  const guardado = new Map<string, { maior: number; cortes: number[] }>();
  const melhor = (k: number, i: number): { maior: number; cortes: number[] } => {
    const chave = `${k}:${i}`;
    const ja = guardado.get(chave);
    if (ja) return ja;
    let r = { maior: Infinity, cortes: [] as number[] };
    if (k === 1) r = { maior: usadas.slice(i).reduce((s, x) => s + conta[x], 0), cortes: [i] };
    else {
      let soma = 0;
      for (let j = i; j <= usadas.length - k; j++) {
        soma += conta[usadas[j]];
        const resto = melhor(k - 1, j + 1);
        const maior = Math.max(soma, resto.maior);
        if (maior < r.maior) r = { maior, cortes: [i, ...resto.cortes] };
      }
    }
    guardado.set(chave, r);
    return r;
  };
  return melhor(mesas, 0).cortes.map((c, i) => (i === 0 ? 'A' : LETRAS[usadas[c]]));
}

/** O que vale até alguém mudar as mesas do retiro. */
export function configInicial(grupo: SlugGrupo, pessoas: PessoaNoCredenciamento[]): ConfigCredenciamento {
  const padrao = CONFIG[grupo].credenciamento_padrao;
  const por = padrao?.por === 'casa' && pessoas.some((p) => p.casa) ? 'casa' : 'letra';
  return { por, inicios: iniciosPorLetra(pessoas.filter((p) => !p.cancelou), MESAS), avisaRemedio: !!padrao?.avisa_remedio };
}

export interface Mesa { nome: string; pessoas: PessoaNoCredenciamento[] }
/** As mesas, com quem passa em cada uma em ordem alfabética. Quem cancelou só entra com `comCancelados`. */
export function mesasDe(config: ConfigCredenciamento, pessoas: PessoaNoCredenciamento[], comCancelados = false): Mesa[] {
  const vao = comCancelados ? pessoas : pessoas.filter((p) => !p.cancelou);
  if (config.por === 'casa') {
    const casas = [...new Set(vao.flatMap((p) => p.casa ?? []))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
    const sem = vao.filter((p) => !p.casa);
    return [...casas.map((nome) => ({ nome, pessoas: vao.filter((p) => p.casa === nome) })), ...(sem.length ? [{ nome: 'Sem casa', pessoas: sem }] : [])];
  }
  return config.inicios.map((de, i) => {
    const proxima = config.inicios[i + 1];
    const ate = proxima ? LETRAS[LETRAS.indexOf(proxima) - 1] : 'Z';
    return { nome: `Mesa ${i + 1}: ${de === ate ? de : `${de} a ${ate}`}`, pessoas: vao.filter((p) => { const l = letraDe(p); return l >= de && l <= ate; }) };
  });
}

const REMEDIO = /\b(remedio|medica|insulina|comprimido|bombinha|antialergic|uso continuo|toma |tomo |\d+ ?mg)/;
const SO_ALERGIA = /\b(alergi|intoleranci|restric|vegetarian|vegan|celiac)/;
/** Tem remédio? Quando a pergunta junta tudo e a resposta não deixa claro, melhor conferir. */
export function remedioDe(p: Pick<PessoaNoRetiro, 'respostas'>): 'tem' | 'conferir' | null {
  const achados = p.respostas.flatMap((r) => {
    const pergunta = normalizar(r.pergunta);
    if (!PERGUNTA_DE_SAUDE.test(pergunta) || !/\b(remedio|medica|saude)/.test(pergunta) || !saudeDe({ respostas: [r] })) return [];
    if (/\b(remedio|medica)/.test(pergunta) && !/\b(alergi|restric|doenca|saude|intoleranci)/.test(pergunta)) return ['tem' as const];
    const resposta = normalizar(r.resposta);
    return REMEDIO.test(resposta) ? ['tem' as const] : SO_ALERGIA.test(resposta) ? [] : ['conferir' as const];
  });
  return achados.includes('tem') ? 'tem' : achados[0] ?? null;
}

/** O número vem sempre primeiro, para achar o crachá: "Família 3" ou "Família 3 · Sabedoria". Família que é a célula já tem o número dela no nome. */
export const nomeDaFamilia = (f: NonNullable<PessoaNoCredenciamento['familia']>) => (nomeAutomatico(f.nome) ? f.nome : `Família ${f.numero} · ${f.nome}`);

export const temPendencia = (p: PessoaNoCredenciamento) => p.faltaAutorizacao || p.pagamentoPendente;

/** O que aparece ao lado do nome. Na planilha das mesas (`naMesa`), o pagamento vira "Falar com a secretaria". */
export function avisosDe(p: PessoaNoCredenciamento, config: ConfigCredenciamento, naMesa = false): string[] {
  const remedio = config.avisaRemedio ? remedioDe(p) : null;
  return [
    p.pagamentoPendente && (naMesa ? 'Falar com a secretaria' : 'Pagamento pendente'),
    p.faltaAutorizacao && 'Falta a autorização',
    p.naoVoltaDeOnibus && 'Não volta de ônibus',
    remedio && (remedio === 'tem' ? 'Tem remédio' : 'Conferir se tem remédio'),
    p.recado,
  ].filter((x): x is string => !!x);
}

/** "Vai direto, sábado". */
export const textoDireto = (p: PessoaNoCredenciamento, data: string) => `Vai direto${p.chegaDia == null ? '' : `, ${diaDaSemana(data, p.chegaDia)}`}`;

const SITUACAO_NA_PLANILHA: Record<Situacao, string> = { falta: '', chegou: 'Chegou', direto: 'Vai direto', cancelou: 'Cancelou' };
/** Uma pessoa na planilha da mesa: nome, família, situação e avisos. Sem telefone e sem o motivo dos avisos, porque quem ajuda na mesa também vê. */
export function linhaDaPlanilha(p: PessoaNoCredenciamento, config: ConfigCredenciamento, data: string): [string, string, string, string] {
  const s = situacao(p);
  const chega = s === 'direto' && p.chegaDia != null && `Chega ${diaDaSemana(data, p.chegaDia)}`;
  return [p.nome, p.familia ? nomeDaFamilia(p.familia) : '', SITUACAO_NA_PLANILHA[s], [chega, ...avisosDe(p, config, true)].filter(Boolean).join(' · ')];
}
