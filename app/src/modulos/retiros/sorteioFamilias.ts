// Montagem das famílias de um retiro, sem tela: sorteio por regras, famílias pelas células e divisão dos pais.
import type { FamiliaComPessoas, FamiliaDoRetiro, PessoaDaFamilia } from '../../core/dados/tipos';
import { normalizar } from '../../core/importacao/texto';

/** Quanto as idades de uma família se parecem. */
export type Idades = 'bem_parecidas' | 'parecidas' | 'misturadas';
export interface RegrasDoSorteio { idades: Idades; genero: boolean; celula: boolean; escola: boolean }

/** Até quantos da mesma célula (ou escola) ficam juntos sem o sorteio achar ruim: uma dupla faz bem. */
const DUPLA = 2;

/** "De 10 a 12 anos, 4 famílias." */
export interface Intervalo { de: number; ate: number; familias: number }

const idadeExata = (p: PessoaDaFamilia) => (p.nasc ? Number(p.nasc.slice(0, 4)) + Number(p.nasc.slice(5, 7)) / 12 : null);
const menina = (p: PessoaDaFamilia) => p.genero === 'feminino';
const escolaDe = (p: PessoaDaFamilia) => normalizar(p.escola ?? '').trim();

function embaralhar<T>(lista: T[], sortear: () => number): T[] {
  const r = [...lista];
  for (let i = r.length - 1; i > 0; i--) { const j = Math.floor(sortear() * (i + 1)); [r[i], r[j]] = [r[j], r[i]]; }
  return r;
}

/** Tamanho de cada família: tudo por igual, e as primeiras levam o que sobra. */
export const tamanhosIguais = (total: number, quantas: number): number[] =>
  Array.from({ length: quantas }, (_, i) => Math.floor(total / quantas) + (i < total % quantas ? 1 : 0));

/** "14 em cada família" ou "13 ou 14 em cada família". */
export function porFamilia(total: number, quantas: number): string {
  const [maior, menor] = [Math.ceil(total / quantas), Math.floor(total / quantas)];
  return `${maior === menor ? maior : `${menor} ou ${maior}`} em cada família`;
}

/** Quanto incomoda ter `n` juntos: passou da dupla, ao quadrado. Três incomodam pouco, seis incomodam muito. */
const incomodo = (n: number) => Math.max(0, n - DUPLA) ** 2;

/**
 * Sorteia as famílias, todas do mesmo tamanho. As pessoas vão em ordem de idade para faixas de famílias vizinhas: quanto menor a
 * faixa, mais parecidas as idades. Dentro da faixa, trocas de dois em dois equilibram gênero, célula e escola.
 */
export function sortearFamilias(pessoas: PessoaDaFamilia[], quantas: number, regras: RegrasDoSorteio, sortear: () => number = Math.random): string[][] {
  const tamanhos = tamanhosIguais(pessoas.length, quantas);
  const faixa = regras.idades === 'bem_parecidas' ? 2 : regras.idades === 'parecidas' ? Math.max(3, Math.ceil(quantas / 3)) : quantas;
  // Sem data de nascimento, entra no meio.
  const idades = pessoas.flatMap((p) => idadeExata(p) ?? []).sort((a, b) => a - b);
  const meio = idades[Math.floor(idades.length / 2)] ?? 0;
  const emOrdem = embaralhar(pessoas, sortear).sort((a, b) => (idadeExata(b) ?? meio) - (idadeExata(a) ?? meio));
  const familias: PessoaDaFamilia[][] = [];
  for (let i = 0, usadas = 0; i < quantas; i += faixa) {
    const metas = tamanhos.slice(i, i + faixa);
    const total = metas.reduce((a, b) => a + b, 0);
    const grupo = emOrdem.slice(usadas, usadas + total);
    usadas += total;
    // Uma volta por família, em ordem de idade: cada uma recebe um pouco de cada idade da faixa.
    const daFaixa = metas.map(() => [] as PessoaDaFamilia[]);
    grupo.forEach((p, n) => daFaixa[n % metas.length].push(p));
    equilibrar(daFaixa, grupo, regras);
    familias.push(...daFaixa);
  }
  return familias.map((f) => f.map((p) => p.id));
}

export const noIntervalo = (p: PessoaDaFamilia, i: Pick<Intervalo, 'de' | 'ate'>) => p.idade != null && p.idade >= i.de && p.idade <= i.ate;
/** Intervalos de dois anos, com famílias de tamanho parecido: um ponto de partida para a coordenação mudar. */
export function intervalosSugeridos(pessoas: PessoaDaFamilia[], tamanho: number): Intervalo[] {
  const idades = [...new Set(pessoas.flatMap((p) => p.idade ?? []))].sort((a, b) => a - b);
  const r: Intervalo[] = [];
  for (const idade of idades) {
    const ultimo = r[r.length - 1];
    if (ultimo && idade <= ultimo.de + 1) ultimo.ate = idade; else r.push({ de: idade, ate: idade, familias: 1 });
  }
  return r.map((i) => ({ ...i, familias: Math.max(1, Math.round(pessoas.filter((p) => noIntervalo(p, i)).length / tamanho)) }));
}
/** Os intervalos das famílias que o retiro já tem. */
export function intervalosDe(familias: FamiliaDoRetiro[]): Intervalo[] {
  const r: Intervalo[] = [];
  for (const { idadeDe: de, idadeAte: ate } of familias) {
    if (de == null || ate == null) continue;
    const igual = r.find((i) => i.de === de && i.ate === ate);
    if (igual) igual.familias++; else r.push({ de, ate, familias: 1 });
  }
  return r;
}
/** O que falta acertar num intervalo, ou nada. */
export function problemaDoIntervalo(i: Intervalo, todos: Intervalo[], pessoas: PessoaDaFamilia[]): string | null {
  if (![i.de, i.ate, i.familias].every((n) => Number.isInteger(n) && n >= 1)) return 'Preencha as idades e quantas famílias.';
  if (i.de > i.ate) return 'A primeira idade precisa ser a menor.';
  if (todos.some((x) => x !== i && x.de <= i.ate && i.de <= x.ate)) return 'Estas idades já estão em outro intervalo.';
  const n = pessoas.filter((p) => noIntervalo(p, i)).length;
  if (n === 0) return 'Ninguém inscrito com estas idades.';
  return i.familias > n ? `São só ${n} com estas idades.` : null;
}

/**
 * Troca pessoas de dois em dois enquanto as duas famílias melhorarem. São centenas de milhares de trocas possíveis num retiro grande:
 * as contagens de cada família ficam prontas, e cada troca só calcula o que muda.
 */
function equilibrar(familias: PessoaDaFamilia[][], grupo: PessoaDaFamilia[], regras: RegrasDoSorteio) {
  const parteMeninas = grupo.filter(menina).length / (grupo.length || 1);
  const idades = grupo.flatMap((p) => idadeExata(p) ?? []);
  const media = idades.reduce((a, b) => a + b, 0) / (idades.length || 1);
  const dados = new Map(grupo.map((p) => [p, { menina: menina(p) ? 1 : 0, juntos: [p.celula, escolaDe(p)], idade: (idadeExata(p) ?? media) - media }]));
  type Dados = { menina: number; juntos: (string | number | null)[]; idade: number };
  const pesos = [regras.celula ? 2 : 0, regras.escola ? 1 : 0];
  const contas = familias.map((f) => {
    const deles = f.map((p) => dados.get(p)!);
    const quantos = pesos.map((_, k) => {
      const n = new Map<string | number, number>();
      for (const d of deles) { const v = d.juntos[k]; if (v) n.set(v, (n.get(v) ?? 0) + 1); }
      return n;
    });
    return { tamanho: f.length, meninas: deles.reduce((s, d) => s + d.menina, 0), idade: deles.reduce((s, d) => s + d.idade, 0), quantos };
  });
  type Conta = (typeof contas)[number];
  /** Quanto a família piora (ou melhora, se negativo) quando um sai e outro entra. */
  const diferenca = (c: Conta, sai: Dados, entra: Dados) => {
    let r = 0;
    if (regras.genero && sai.menina !== entra.menina) {
      const sobra = c.meninas - parteMeninas * c.tamanho;
      r += (sobra + entra.menina - sai.menina) ** 2 - sobra ** 2;
    }
    for (let k = 0; k < pesos.length; k++) {
      const [x, y] = [sai.juntos[k], entra.juntos[k]];
      if (!pesos[k] || x === y) continue;
      if (x) { const n = c.quantos[k].get(x)!; r += pesos[k] * (incomodo(n - 1) - incomodo(n)); }
      if (y) { const n = c.quantos[k].get(y) ?? 0; r += pesos[k] * (incomodo(n + 1) - incomodo(n)); }
    }
    if (regras.idades === 'misturadas') r += ((c.idade + entra.idade - sai.idade) ** 2 - c.idade ** 2) / c.tamanho;
    return r;
  };
  const trocar = (c: Conta, sai: Dados, entra: Dados) => {
    c.meninas += entra.menina - sai.menina;
    c.idade += entra.idade - sai.idade;
    c.quantos.forEach((n, k) => {
      const [x, y] = [sai.juntos[k], entra.juntos[k]];
      if (x) n.set(x, n.get(x)! - 1);
      if (y) n.set(y, (n.get(y) ?? 0) + 1);
    });
  };
  for (let volta = 0, mudou = true; mudou && volta < 6; volta++) {
    mudou = false;
    for (let a = 0; a < familias.length; a++) for (let b = a + 1; b < familias.length; b++) {
      for (let i = 0; i < familias[a].length; i++) for (let j = 0; j < familias[b].length; j++) {
        const [p, q] = [familias[a][i], familias[b][j]];
        const [dp, dq] = [dados.get(p)!, dados.get(q)!];
        if (diferenca(contas[a], dp, dq) + diferenca(contas[b], dq, dp) >= -1e-9) continue;
        trocar(contas[a], dp, dq); trocar(contas[b], dq, dp);
        familias[a][i] = q; familias[b][j] = p;
        mudou = true;
      }
    }
  }
}

/** Cada célula é uma família. Com menos famílias que células, as menores se juntam. Quem não tem célula fica de fora. */
export function familiasPorCelula(pessoas: PessoaDaFamilia[], quantas: number): { celulas: number[]; pessoas: string[] }[] {
  const porNumero = new Map<number, string[]>();
  for (const p of pessoas) if (p.celula != null) porNumero.set(p.celula, [...(porNumero.get(p.celula) ?? []), p.id]);
  const maioresPrimeiro = [...porNumero].sort(([a, x], [b, y]) => y.length - x.length || a - b);
  const r: { celulas: number[]; pessoas: string[] }[] = [];
  for (const [n, ids] of maioresPrimeiro) {
    // Depois da última família, cada célula entra na que tem menos gente.
    if (r.length < Math.max(1, quantas)) r.push({ celulas: [n], pessoas: ids });
    else {
      const menor = r.reduce((a, b) => (b.pessoas.length <= a.pessoas.length ? b : a));
      menor.celulas = [...menor.celulas, n].sort((a, b) => a - b);
      menor.pessoas = [...menor.pessoas, ...ids];
    }
  }
  return r.sort((a, b) => a.celulas[0] - b.celulas[0]);
}

export const nomeDasCelulas = (celulas: number[]) =>
  celulas.length === 1 ? `Célula ${celulas[0]}` : `Células ${celulas.slice(0, -1).join(', ')} e ${celulas[celulas.length - 1]}`;

const homem = (p: PessoaDaFamilia) => p.genero === 'masculino';
export const temHomem = (pais: PessoaDaFamilia[]) => pais.some(homem);
/** Quantos da família (outros pais e participantes) são da célula deste pai. */
export const daMesmaCelula = (pai: PessoaDaFamilia, familia: PessoaDaFamilia[]) =>
  pai.celula == null ? 0 : familia.filter((p) => p.id !== pai.id && p.celula === pai.celula).length;

/** Uma família à espera dos pais: os participantes e os pais que já estão certos nela. */
export interface FamiliaSemPais { filhos: PessoaDaFamilia[]; pais: PessoaDaFamilia[] }

/**
 * Divide todos os pais, em quantidades próximas e com pelo menos um homem em cada família enquanto houver homens.
 * `pelasCelulas`: quem conduz vai para a família da sua célula, e os outros completam. `longeDaCelula`: evita juntar o pai com
 * alguém da própria célula. Quem já está em `pais` não muda de lugar.
 */
export function dividirPais(pais: PessoaDaFamilia[], familias: FamiliaSemPais[], regras: { pelasCelulas: boolean; longeDaCelula: boolean }, sortear: () => number = Math.random): string[][] {
  const r = familias.map((f) => [...f.pais]);
  if (!r.length) return [];
  const fixos = new Set(r.flat().map((p) => p.id));
  let fila = embaralhar(pais.filter((p) => !fixos.has(p.id)), sortear);
  if (regras.pelasCelulas) {
    fila = fila.filter((p) => {
      const n = familias.map((f) => daMesmaCelula(p, f.filhos));
      const maior = Math.max(...n);
      if (maior === 0) return true;
      r[n.indexOf(maior)].push(p);
      fixos.add(p.id);
      return false;
    });
  }
  // Os homens primeiro, para as famílias sem homem; depois, sempre a família com menos pais.
  for (const p of [...fila.filter(homem), ...fila.filter((x) => !homem(x))]) {
    const semHomem = homem(p) ? r.filter((f) => !temHomem(f)) : [];
    (semHomem.length ? semHomem : r).reduce((a, b) => (b.length < a.length ? b : a)).push(p);
  }
  const custo = (i: number) => (temHomem(r[i]) ? 0 : 1000)
    + (regras.longeDaCelula ? r[i].reduce((s, p) => s + 20 * daMesmaCelula(p, r[i]) + daMesmaCelula(p, familias[i].filhos), 0) : 0);
  for (let volta = 0, mudou = true; mudou && volta < 10; volta++) {
    mudou = false;
    for (let a = 0; a < r.length; a++) for (let b = a + 1; b < r.length; b++) for (let i = 0; i < r[a].length; i++) for (let j = 0; j < r[b].length; j++) {
      const [p, q] = [r[a][i], r[b][j]];
      if (fixos.has(p.id) || fixos.has(q.id)) continue;
      const antes = custo(a) + custo(b);
      r[a][i] = q; r[b][j] = p;
      if (custo(a) + custo(b) < antes) mudou = true; else { r[a][i] = p; r[b][j] = q; }
    }
  }
  return r.map((f) => f.map((p) => p.id));
}

/** O nome que o app dá quando a lista não tem nome para a família. */
export const nomeAutomatico = (nome: string) => /^(Família \d+|Células? \d+(, \d+)*( e \d+)?)$/.test(nome);

/**
 * Lugar para quem está sem família (inscrito depois, ou sem célula): entre as menores, a da mesma célula se for família de células,
 * e depois a de idade mais próxima. Nas famílias por intervalo de idade, só vale a do intervalo; quem não cabe em nenhum continua sem.
 */
export function lugaresParaQuemFalta(participantes: PessoaDaFamilia[], familias: Omit<FamiliaDoRetiro, 'nome'>[], pelasCelulas = false): { pessoaId: string; familiaId: string }[] {
  if (!familias.length) return [];
  const dentro = new Map(familias.map(({ id }) => [id, participantes.filter((p) => p.familiaId === id)]));
  return participantes.filter((p) => !p.familiaId).flatMap((p) => {
    const podem = familias.filter((f) => f.idadeDe == null || f.idadeAte == null || noIntervalo(p, { de: f.idadeDe, ate: f.idadeAte })).map((f) => f.id);
    if (!podem.length) return [];
    const menor = Math.min(...podem.map((id) => dentro.get(id)!.length));
    const idade = idadeExata(p);
    const distancia = (f: PessoaDaFamilia[]) => {
      const i = f.flatMap((x) => idadeExata(x) ?? []);
      return idade == null || !i.length ? 0 : Math.abs(i.reduce((a, b) => a + b, 0) / i.length - idade);
    };
    const daCelula = pelasCelulas && p.celula != null ? podem.find((id) => dentro.get(id)!.some((x) => x.celula === p.celula)) : undefined;
    const familiaId = daCelula ?? podem.filter((id) => dentro.get(id)!.length === menor).sort((a, b) => distancia(dentro.get(a)!) - distancia(dentro.get(b)!))[0];
    dentro.get(familiaId)!.push(p);
    return [{ pessoaId: p.id, familiaId }];
  });
}

export interface PedidoDeFamilias {
  modo: 'sortear' | 'intervalos' | 'celulas'; quantas: number; /** Só no modo por intervalos, que não usa `quantas`. */ intervalos?: Intervalo[]; nomes: string[]; regras: RegrasDoSorteio; pais: PessoaDaFamilia[]; longeDaCelula: boolean;
  /** Os pais que continuam: um conjunto por família, na ordem. */
  manter?: PessoaDaFamilia[][];
}
/** As famílias prontas para guardar. Os nomes vão na ordem da lista; faltando nome, vale "Família 3" ou "Células 2 e 5". */
export function montarFamilias(participantes: PessoaDaFamilia[], pedido: PedidoDeFamilias, sortear: () => number = Math.random): FamiliaComPessoas[] {
  const deCelulas = pedido.modo === 'celulas' ? familiasPorCelula(participantes, pedido.quantas) : null;
  // Uma linha por família, com o intervalo dela. Dentro do intervalo, as idades se misturam.
  const deIntervalos = pedido.modo === 'intervalos' ? [...pedido.intervalos ?? []].sort((a, b) => a.de - b.de).flatMap((i) =>
    sortearFamilias(participantes.filter((p) => noIntervalo(p, i)), i.familias, { ...pedido.regras, idades: 'misturadas' }, sortear).map((pessoas) => ({ i, pessoas }))) : null;
  const grupos = (deCelulas ?? deIntervalos)?.map((f) => f.pessoas) ?? sortearFamilias(participantes, pedido.quantas, pedido.regras, sortear);
  const familias = grupos.map((pessoas, i) => ({
    id: crypto.randomUUID(), nome: pedido.nomes[i] ?? (deCelulas ? nomeDasCelulas(deCelulas[i].celulas) : `Família ${i + 1}`),
    idadeDe: deIntervalos?.[i].i.de ?? null, idadeAte: deIntervalos?.[i].i.ate ?? null, pessoas,
  }));
  if (deCelulas) {
    const familiaDe = new Map(familias.flatMap((f) => f.pessoas.map((id) => [id, f.id] as const)));
    const comFamilia = participantes.map((p) => ({ ...p, familiaId: familiaDe.get(p.id) ?? null }));
    for (const l of lugaresParaQuemFalta(comFamilia, familias)) familias.find((f) => f.id === l.familiaId)!.pessoas.push(l.pessoaId);
  }
  const por = new Map(participantes.map((p) => [p.id, p]));
  const pais = dividirPais(pedido.pais, familias.map((f, i) => ({ filhos: f.pessoas.map((id) => por.get(id)!), pais: pedido.manter?.[i] ?? [] })),
    { pelasCelulas: !!deCelulas, longeDaCelula: pedido.longeDaCelula && !deCelulas }, sortear);
  return familias.map((f, i) => ({ ...f, pessoas: [...f.pessoas, ...pais[i]] }));
}

/** "8 meninas · 6 meninos · 14 a 15 anos" */
export function resumoDaFamilia(pessoas: PessoaDaFamilia[]): string {
  const idades = pessoas.flatMap((p) => p.idade ?? []);
  const [menor, maior] = [Math.min(...idades), Math.max(...idades)];
  const meninas = pessoas.filter(menina).length;
  const meninos = pessoas.filter((p) => p.genero === 'masculino').length;
  return [
    meninas > 0 && `${meninas} ${meninas === 1 ? 'menina' : 'meninas'}`, meninos > 0 && `${meninos} ${meninos === 1 ? 'menino' : 'meninos'}`,
    idades.length > 0 && (menor === maior ? `${menor} anos` : `${menor} a ${maior} anos`),
  ].filter(Boolean).join(' · ');
}
