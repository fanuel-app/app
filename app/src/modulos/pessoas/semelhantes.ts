// Acha, entre as fichas, as que podem ser a mesma pessoa e quem é irmão. Só aponta: quem decide é a pessoa.
import type { Comparacao, PessoaComparavel } from '../../core/dados/tipos';
import { distancia, normalizar, semelhancaNomes } from '../../core/importacao/texto';

export interface Repetida { a: PessoaComparavel; b: PessoaComparavel; motivo: string }
/** `pares`: todas as ligações da família. `pendentes`: as que ninguém confirmou ainda (vazio = família confirmada). */
export interface Familia { pessoas: PessoaComparavel[]; motivos: string[]; pares: [string, string][]; pendentes: [string, string][] }
export interface Semelhantes { repetidas: Repetida[]; familias: Familia[] }
interface Montagem { pessoas: Map<string, PessoaComparavel>; motivos: Set<string>; pares: [string, string][]; pendentes: [string, string][] }

/** Um mesmo contato em mais gente que isso é número genérico ("não tenho"), não família. */
const MAXIMO_POR_CONTATO = 6;

const primeiro = (n: string) => normalizar(n).split(' ')[0];
const chavePar = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

/** Mesmo primeiro nome, ou com um erro de digitação. "Júlia" e "Júlio" (ou "Rafael" e "Rafaela") são pessoas diferentes. */
function mesmoPrimeiroNome(a: string, b: string): boolean {
  const x = primeiro(a);
  const y = primeiro(b);
  return x === y || (Math.min(x.length, y.length) >= 5 && x.slice(-1) === y.slice(-1) && distancia(x, y, 1) <= 1);
}

const contatosResp = (p: PessoaComparavel) => p.responsaveis.flatMap((r) => [r.telefone && `tel:${r.telefone}`, r.email && `mail:${r.email.toLowerCase()}`].filter(Boolean) as string[]);

/** Por que as duas fichas parecem a mesma pessoa; null se não parecem. */
function motivoRepetida(a: PessoaComparavel, b: PessoaComparavel): string | null {
  const nomeParecido = mesmoPrimeiroNome(a.nome, b.nome) && semelhancaNomes(a.nome, b.nome) >= 0.85;
  if (a.cpf && a.cpf === b.cpf) return mesmoPrimeiroNome(a.nome, b.nome) ? 'mesmo CPF' : 'mesmo CPF com nomes diferentes (confira qual está certo)';
  if (!nomeParecido) return null;
  const identico = semelhancaNomes(a.nome, b.nome) === 1;
  const mesmoNascimento = !!a.dataNascimento && a.dataNascimento === b.dataNascimento;
  if (mesmoNascimento) return identico ? 'mesmo nome e nascimento' : 'nome parecido e mesmo nascimento';
  // Homônimos: CPF e nascimento diferentes nas duas fichas são duas pessoas.
  const outraPessoa = !!(a.cpf && b.cpf && a.cpf !== b.cpf && a.dataNascimento && b.dataNascimento);
  if (identico && !outraPessoa) return 'mesmo nome';
  if (a.telefone && a.telefone === b.telefone) return 'nome parecido e mesmo celular';
  const doB = new Set(contatosResp(b));
  return contatosResp(a).some((c) => doB.has(c)) ? 'nome parecido e mesmo responsável' : null;
}

/** Chaves que juntam quem vale a pena comparar (evita comparar todo mundo com todo mundo). */
function grupos(pessoas: PessoaComparavel[], chaves: (p: PessoaComparavel) => (string | null | undefined | false)[]) {
  const m = new Map<string, PessoaComparavel[]>();
  for (const p of pessoas) for (const k of new Set(chaves(p))) if (k) m.set(k, [...(m.get(k) ?? []), p]);
  return m;
}
function paraCadaPar(m: Map<string, PessoaComparavel[]>, f: (a: PessoaComparavel, b: PessoaComparavel, chave: string) => void) {
  for (const [k, l] of m) for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) f(l[i], l[j], k);
}

export function semelhantes({ pessoas, conferidos }: Comparacao): Semelhantes {
  const descartados = (tipo: string) => new Set(conferidos.filter((c) => c.tipo === tipo).map((c) => chavePar(c.a, c.b)));
  const diferentes = descartados('pessoas_diferentes');
  const naoIrmaos = descartados('nao_sao_irmaos');
  const irmaosConfirmados = descartados('irmaos');

  const repetidas = new Map<string, Repetida>();
  paraCadaPar(grupos(pessoas, (p) => [
    p.cpf && `cpf:${p.cpf}`, p.dataNascimento && `nasc:${p.dataNascimento}`, p.telefone && `tel:${p.telefone}`,
    `nome:${primeiro(p.nome).slice(0, 3)}`, ...contatosResp(p).map((c) => `resp:${c}`),
  ]), (a, b) => {
    const k = chavePar(a.id, b.id);
    if (repetidas.has(k) || diferentes.has(k) || irmaosConfirmados.has(k) || !(a.naTurma || b.naTurma)) return;
    const motivo = motivoRepetida(a, b);
    if (motivo) repetidas.set(k, { a, b, motivo });
  });

  // Irmãos: mesmo celular ou e-mail de responsável; ou mesmo nome de responsável junto com o mesmo sobrenome.
  const ligacoes = new Map<string, { a: PessoaComparavel; b: PessoaComparavel; motivos: Set<string> }>();
  const ligar = (a: PessoaComparavel, b: PessoaComparavel, motivo: string) => {
    const k = chavePar(a.id, b.id);
    if (naoIrmaos.has(k) || (!irmaosConfirmados.has(k) && (repetidas.has(k) || motivoRepetida(a, b)))) return;
    const l = ligacoes.get(k) ?? { a, b, motivos: new Set<string>() };
    l.motivos.add(motivo);
    ligacoes.set(k, l);
  };
  const porContato = grupos(pessoas, contatosResp);
  for (const [k, l] of porContato) if (l.length > MAXIMO_POR_CONTATO) porContato.delete(k);
  paraCadaPar(porContato, (a, b, k) => ligar(a, b, k.startsWith('tel:') ? 'mesmo celular de responsável' : 'mesmo e-mail de responsável'));
  const sobrenomes = (p: PessoaComparavel) => normalizar(p.nome).split(' ').slice(1).filter((s) => s.length > 2 && s !== 'dos' && s !== 'das');
  const porResponsavel = grupos(pessoas, (p) => p.responsaveis.map((r) => normalizar(r.nome)).filter((n) => n.split(' ').length >= 3));
  for (const [k, l] of porResponsavel) if (l.length > MAXIMO_POR_CONTATO) porResponsavel.delete(k);
  paraCadaPar(porResponsavel, (a, b) => {
    const doB = new Set(sobrenomes(b));
    if (sobrenomes(a).some((s) => doB.has(s))) ligar(a, b, 'mesmo nome de responsável (confira)');
  });

  const porId = new Map(pessoas.map((p) => [p.id, p]));
  for (const k of irmaosConfirmados) {
    const [a, b] = k.split('|').map((id) => porId.get(id));
    if (a && b) ligar(a, b, 'irmãos confirmados');
  }

  // Junta os pares em famílias (A–B e B–C são a mesma família).
  const pai = new Map<string, string>();
  const raiz = (x: string): string => { const p = pai.get(x) ?? x; if (p === x) return x; const r = raiz(p); pai.set(x, r); return r; };
  for (const { a, b } of ligacoes.values()) pai.set(raiz(a.id), raiz(b.id));
  const familias = new Map<string, Montagem>();
  for (const { a, b, motivos } of ligacoes.values()) {
    const r = raiz(a.id);
    const f: Montagem = familias.get(r) ?? { pessoas: new Map(), motivos: new Set(), pares: [], pendentes: [] };
    f.pessoas.set(a.id, a).set(b.id, b);
    motivos.forEach((m) => f.motivos.add(m));
    f.pares.push([a.id, b.id]);
    if (!irmaosConfirmados.has(chavePar(a.id, b.id))) f.pendentes.push([a.id, b.id]);
    familias.set(r, f);
  }
  const porNome = (a: PessoaComparavel, b: PessoaComparavel) => a.nome.localeCompare(b.nome, 'pt-BR');
  return {
    repetidas: [...repetidas.values()].sort((x, y) => porNome(x.a, y.a)),
    familias: [...familias.values()].map((f) => ({ pessoas: [...f.pessoas.values()].sort(porNome), motivos: [...f.motivos], pares: f.pares, pendentes: f.pendentes }))
      .filter((f) => f.pessoas.some((p) => p.naTurma)).sort((x, y) => porNome(x.pessoas[0], y.pessoas[0])),
  };
}
