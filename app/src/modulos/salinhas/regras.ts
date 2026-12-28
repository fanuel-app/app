// Divisão dos crismandos entre as salinhas e o resumo de cada uma, sem tela.
import type { CrismandoSalinha, LugarNaSalinha, Salinha } from '../../core/dados/tipos';
import { normalizar } from '../../core/importacao/texto';
import { blocosELonges, lugaresDe, passamAFicarFora, type Lugares, type Vinculos } from './regrasGrupinhos';

export interface Equilibrio { genero: boolean; idade: boolean; escola: boolean; irmaos: boolean }

const escolaDe = (p: CrismandoSalinha) => normalizar(p.escola ?? '').trim();

/**
 * Quantos crismandos cada salinha deve ter: o número escrito nela; o que sobrar é dividido por igual entre as sem número.
 * Se todas têm número e a turma não cabe, o que passa é dividido na proporção de cada uma.
 */
export function tamanhos(salinhas: Salinha[], total: number): Map<string, number> {
  const livres = salinhas.filter((s) => s.vagas == null);
  const escritas = salinhas.reduce((n, s) => n + (s.vagas ?? 0), 0);
  const sobra = Math.max(0, total - escritas);
  const r = new Map(salinhas.map((s) => [s.id, s.vagas ?? 0]));
  if (livres.length) livres.forEach((s, i) => r.set(s.id, Math.floor(sobra / livres.length) + (i < sobra % livres.length ? 1 : 0)));
  else if (sobra) {
    for (const s of salinhas) r.set(s.id, s.vagas! + Math.floor((sobra * s.vagas!) / escritas));
    let falta = total - [...r.values()].reduce((a, b) => a + b, 0);
    for (const s of salinhas) if (falta-- > 0) r.set(s.id, r.get(s.id)! + 1);
  }
  return r;
}

function embaralhar<T>(lista: T[], sortear: () => number): T[] {
  const r = [...lista];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(sortear() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

/**
 * Sorteia os crismandos nas salinhas, respeitando o tamanho de cada uma. A dos mais velhos recebe primeiro quem tem mais idade;
 * nas outras, gênero, idade e escola (o que estiver marcado) se espalham na proporção do tamanho. Os grupinhos entram antes, e
 * irmãos vão para salinhas diferentes quando dá. Quem já tem salinha fica nela, a não ser que `refazer`. Devolve só o que muda.
 */
export function dividirEmSalinhas(
  crismandos: CrismandoSalinha[], salinhas: Salinha[], vinculos: Vinculos, equilibrar: Equilibrio, refazer = false, sortear: () => number = Math.random,
): LugarNaSalinha[] {
  if (!salinhas.length) return [];
  const meta = tamanhos(salinhas, crismandos.length);
  const lugar: Lugares = new Map();
  const dentro = new Map(salinhas.map((s) => [s.id, [] as CrismandoSalinha[]]));
  const por = (p: CrismandoSalinha, s: string) => { dentro.get(s)!.push(p); lugar.set(p.id, s); };
  if (!refazer) for (const p of crismandos) if (p.salinhaId && dentro.has(p.salinhaId)) por(p, p.salinhaId);

  const fila = embaralhar(crismandos.filter((p) => !lugar.has(p.id)), sortear);
  const idade = (p: CrismandoSalinha) => p.idade ?? 0;
  const porIdade = [...fila].sort((a, b) => idade(b) - idade(a));
  const pessoa = new Map(crismandos.map((p) => [p.id, p]));
  // Duplas de idade próxima, para poderem ir juntas à salinha dos mais velhos.
  const { blocoDe, longe } = blocosELonges(vinculos.grupinhos, [...lugar.keys(), ...porIdade.map((p) => p.id)], lugar);
  const irmaos = new Map<string, string[]>();
  if (equilibrar.irmaos) for (const f of vinculos.familias) for (const id of f) irmaos.set(id, [...(irmaos.get(id) ?? []), ...f.filter((x) => x !== id)]);
  const comIrmao = (ps: CrismandoSalinha[], s: string) => ps.some((p) => irmaos.get(p.id)?.some((i) => lugar.get(i) === s));
  const comLonge = (ps: CrismandoSalinha[], s: string) => ps.some((p) => [...(longe.get(p.id) ?? [])].some((i) => lugar.get(i) === s));
  /** Quem vai com `p` e ainda não tem salinha, e onde já está alguém do bloco. */
  const bloco = (p: CrismandoSalinha) => {
    const ids = blocoDe.get(p.id) ?? [p.id];
    return { novos: ids.filter((id) => !lugar.has(id)).map((id) => pessoa.get(id)!), onde: ids.flatMap((id) => lugar.get(id) ?? [])[0] };
  };

  const velhos = salinhas.find((s) => s.maisVelhos);
  if (velhos) {
    const la = dentro.get(velhos.id)!;
    const cabem = meta.get(velhos.id)! - la.length;
    // Só pela idade: um grupinho entra se todos tiverem idade para isso; senão, fica inteiro nas outras salinhas.
    const minima = la.length ? Math.min(...la.map(idade)) : 0;
    const corte = Math.max(minima, porIdade[cabem - 1] ? idade(porIdade[cabem - 1]) : 0);
    for (const p of porIdade) {
      if (la.length >= meta.get(velhos.id)! || idade(p) < minima) break;
      if (lugar.has(p.id)) continue;
      const { novos, onde } = bloco(p);
      if (onde && onde !== velhos.id) continue;
      if (novos.length > 1 && (la.length + novos.length > meta.get(velhos.id)! || novos.some((x) => idade(x) < corte))) continue;
      if (!comIrmao(novos, velhos.id) && !comLonge(novos, velhos.id)) for (const x of novos) por(x, velhos.id);
    }
  }
  const outras = salinhas.filter((s) => s !== velhos || salinhas.length === 1);

  // Primeiro enche: cada um vai para a salinha mais vazia em relação ao tamanho dela. Grupinhos e irmãos antes, que têm menos opções.
  const vazia = (id: string) => dentro.get(id)!.length / (meta.get(id) || 1);
  // Só um número escrito é limite para um bloco; sem número, a salinha cresce um pouco e as outras compensam.
  const espaco = (s: Salinha) => (s.vagas == null ? Infinity : Math.max(meta.get(s.id)!, s.vagas) - dentro.get(s.id)!.length);
  const colocar = (ps: CrismandoSalinha[]): void => {
    const cabem = ps.length === 1 ? outras : outras.filter((s) => espaco(s) >= ps.length);
    if (!cabem.length) {
      // Não cabe inteiro em nenhuma: o maior pedaço que couber, e depois o resto.
      const n = Math.max(1, ...outras.map(espaco));
      colocar(ps.slice(0, n));
      return colocar(ps.slice(n));
    }
    const custo = (id: string) => [comLonge(ps, id) ? 1 : 0, comIrmao(ps, id) ? 1 : 0, dentro.get(id)!.length + ps.length > meta.get(id)! ? 1 : 0, vazia(id)];
    const [melhor] = cabem.map((s) => ({ id: s.id, c: custo(s.id) })).sort((a, b) => a.c.map((v, i) => v - b.c[i]).find((d) => d !== 0) ?? 0);
    for (const p of ps) por(p, melhor.id);
  };
  const prioridade = (p: CrismandoSalinha) => (blocoDe.get(p.id)?.length ?? 0) * 2 + (longe.has(p.id) ? 2 : 0) + (irmaos.has(p.id) ? 1 : 0);
  for (const p of fila.filter((x) => !lugar.has(x.id)).sort((a, b) => prioridade(b) - prioridade(a))) {
    if (lugar.has(p.id)) continue;
    const { novos, onde } = bloco(p);
    const deles = outras.find((s) => s.id === onde);
    if (deles && espaco(deles) >= novos.length) for (const x of novos) por(x, deles.id);
    else colocar(novos);
  }
  // Depois equilibra, trocando de dois em dois entre os recém-sorteados (os tamanhos não mudam). Quem é de grupinho fica onde está.
  const livres = new Set(fila.filter((p) => !blocoDe.has(p.id) && !longe.has(p.id)).map((p) => p.id));
  const salas = outras.map((s) => dentro.get(s.id)!);
  const irmaoNaSala = (p: CrismandoSalinha, i: number) => !!irmaos.get(p.id)?.some((id) => salas[i].some((x) => x.id === id));
  equilibrarComTrocas(salas, livres, atributos(equilibrar), irmaoNaSala);
  return salinhas.flatMap((s) => dentro.get(s.id)!.filter((p) => p.salinhaId !== s.id).map((p) => ({ pessoaId: p.id, salinhaId: s.id, funcao: 'crismando' as const })));
}

type Atributo = (p: CrismandoSalinha) => string;
const atributos = (e: Equilibrio): Atributo[] => [
  ...(e.genero ? [(p: CrismandoSalinha) => p.genero ?? ''] : []),
  ...(e.idade ? [(p: CrismandoSalinha) => String(p.idade ?? '')] : []),
  ...(e.escola ? [escolaDe] : []),
];

/** Troca pares de salinhas diferentes enquanto isso aproximar cada uma da mistura da turma toda. */
function equilibrarComTrocas(
  salas: CrismandoSalinha[][], podeMover: Set<string>, olhar: Atributo[], temIrmao: (p: CrismandoSalinha, sala: number) => boolean,
) {
  const todos = salas.flat();
  // Quanto cada salinha tem a mais (ou a menos) de cada valor, em relação à parte que lhe cabe.
  const sobras = olhar.map((valor) => {
    const total = new Map<string, number>();
    for (const p of todos) total.set(valor(p), (total.get(valor(p)) ?? 0) + 1);
    return salas.map((l) => {
      const m = new Map([...total].map(([v, n]) => [v, (-n * l.length) / todos.length]));
      for (const p of l) m.set(valor(p), m.get(valor(p))! + 1);
      return m;
    });
  });
  for (let volta = 0, mudou = true; mudou && volta < 10; volta++) {
    mudou = false;
    for (let a = 0; a < salas.length; a++) for (let b = a + 1; b < salas.length; b++) {
      for (let i = 0; i < salas[a].length; i++) for (let j = 0; j < salas[b].length; j++) {
        const p = salas[a][i];
        const q = salas[b][j];
        if (!podeMover.has(p.id) || !podeMover.has(q.id)) continue;
        let ganho = 0;
        for (let k = 0; k < olhar.length; k++) {
          const [vp, vq] = [olhar[k](p), olhar[k](q)];
          if (vp !== vq) ganho += sobras[k][a].get(vp)! - sobras[k][a].get(vq)! + sobras[k][b].get(vq)! - sobras[k][b].get(vp)! - 2;
        }
        if (ganho <= 1e-9 || temIrmao(q, a) || temIrmao(p, b)) continue;
        for (let k = 0; k < olhar.length; k++) {
          const [vp, vq] = [olhar[k](p), olhar[k](q)];
          for (const [sala, sai, entra] of [[a, vp, vq], [b, vq, vp]] as const) {
            sobras[k][sala].set(sai, sobras[k][sala].get(sai)! - 1);
            sobras[k][sala].set(entra, sobras[k][sala].get(entra)! + 1);
          }
        }
        salas[a][i] = q;
        salas[b][j] = p;
        mudou = true;
      }
    }
  }
}

export interface TrocaCasada { vai: CrismandoSalinha; vem: CrismandoSalinha }

/** O que os dois têm em comum, para explicar a sugestão. */
export function emComum(a: CrismandoSalinha, b: CrismandoSalinha): string[] {
  return [
    ...(a.genero && a.genero === b.genero ? [a.genero === 'feminino' ? 'também é menina' : 'também é menino'] : []),
    ...(a.idade != null && a.idade === b.idade ? ['mesma idade'] : []),
    ...(escolaDe(a) && escolaDe(a) === escolaDe(b) ? ['mesma escola'] : []),
  ];
}

// Quanto menor, mais parecidos: gênero pesa mais, depois cada ano de idade, depois a escola.
const diferenca = (a: CrismandoSalinha, b: CrismandoSalinha) =>
  (a.genero === b.genero ? 0 : 4) + (a.idade == null || b.idade == null ? 2 : 2 * Math.abs(a.idade - b.idade)) + (escolaDe(a) === escolaDe(b) ? 0 : 1);

/**
 * Quem pode vir de `destino` no lugar de `vai`, do mais parecido para o menos: assim nenhuma das duas salinhas perde o equilíbrio.
 * Fica de fora quem tem observação na salinha (a escolha costuma ser feita à mão), quem encontraria um irmão ao chegar e quem
 * deixaria um grupinho fora da regra.
 * `saindo`: todos os que saem junto; `vindo`: quem já foi escolhido para vir.
 */
export function sugestoesDeTroca(
  vai: CrismandoSalinha, destino: string, crismandos: CrismandoSalinha[], vinculos: Vinculos, saindo: string[] = [vai.id], vindo: string[] = [],
): CrismandoSalinha[] {
  const vaoFicar = new Set([...crismandos.filter((p) => p.salinhaId === vai.salinhaId && !saindo.includes(p.id)).map((p) => p.id), ...vindo]);
  const encontraIrmao = (id: string) => vinculos.familias.some((f) => f.includes(id) && f.some((x) => x !== id && vaoFicar.has(x)));
  const antes = lugaresDe(crismandos);
  const depois = new Map([...antes, ...saindo.map((id) => [id, destino] as const), ...vindo.map((id) => [id, vai.salinhaId!] as const)]);
  const quebraGrupinho = (id: string) => passamAFicarFora(vinculos.grupinhos.filter((g) => g.pessoas.includes(id)), antes, new Map(depois).set(id, vai.salinhaId!)).length > 0;
  return crismandos
    .filter((p) => p.salinhaId === destino && !p.naSalinha && !vindo.includes(p.id) && !encontraIrmao(p.id) && !quebraGrupinho(p.id))
    .sort((a, b) => diferenca(vai, a) - diferenca(vai, b));
}

/** Um par para cada um que vai, sem repetir ninguém. Quem não tem par fica de fora da lista. */
export function trocasCasadas(vao: CrismandoSalinha[], destino: string, crismandos: CrismandoSalinha[], vinculos: Vinculos): TrocaCasada[] {
  const trocas: TrocaCasada[] = [];
  for (const vai of vao) {
    const [vem] = sugestoesDeTroca(vai, destino, crismandos, vinculos, vao.map((p) => p.id), trocas.map((t) => t.vem.id));
    if (vem) trocas.push({ vai, vem });
  }
  return trocas;
}

/** Contagens de uma salinha, para conferir o equilíbrio. */
export function resumoDaSalinha(pessoas: CrismandoSalinha[], familias: string[][]) {
  const idades = pessoas.flatMap((p) => (p.idade == null ? [] : [p.idade]));
  const ids = new Set(pessoas.map((p) => p.id));
  const [menor, maior] = [Math.min(...idades), Math.max(...idades)];
  return {
    total: pessoas.length,
    meninas: pessoas.filter((p) => p.genero === 'feminino').length,
    meninos: pessoas.filter((p) => p.genero === 'masculino').length,
    idades: !idades.length ? '' : menor === maior ? `${menor} anos` : `${menor} a ${maior} anos`,
    irmaosJuntos: new Set(familias.map((f) => f.filter((id) => ids.has(id))).filter((f) => f.length > 1).flat()).size,
  };
}
