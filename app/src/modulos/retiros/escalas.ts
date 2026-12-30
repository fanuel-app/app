// Regras das escalas de um retiro, sem tela: a configuração inicial, a montagem automática e quem pode ficar em cada turno.
import { CONFIG } from '../../core/dados/base';
import { dataEscrita } from '../../core/datas';
import { plural } from '../../core/plural';
import type { EscalaDoRetiro, EscalasDoRetiro, MinisterioEquipe, RegraDaEscala, RetiroComInscritos, ServoNoRetiro, TurnoDaEscala } from '../../core/dados/tipos';

const DIA = 24 * 60;
const HORA = 60;
/** Fim da madrugada: quem tem a regra "sem madrugada" só entra a partir daqui. */
const AMANHECER = 5 * HORA;
/** Um turno que começa antes desta hora, no mesmo dia da madrugada, tira o descanso. */
const DESCANSO_ATE = 10 * HORA;

export type Pessoa = Pick<ServoNoRetiro, 'id' | 'nome' | 'genero' | 'funcoes'>;
/** Um turno com a escala dele. */
export interface TurnoCompleto { escala: EscalaDoRetiro; turno: TurnoDaEscala }

// ---------- Textos ----------
/** 1560 → "02:00". */
export const hora = (min: number) => `${String(Math.floor((min % DIA) / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
/** "14:30" → 870. */
export const minutos = (texto: string) => Number(texto.slice(0, 2)) * 60 + Number(texto.slice(3, 5));
export const quando = (t: Pick<TurnoDaEscala, 'inicio' | 'fim' | 'nome'>) => {
  const refeicao = refeicaoDoBanho(t);
  return refeicao ? `Banho no ${refeicao.toLowerCase()}` : t.nome ?? `${hora(t.inicio)} às ${hora(t.fim)}`;
};
export const deNoite = (t: Pick<TurnoDaEscala, 'inicio'>) => t.inicio >= 23 * HORA;
/** "sexta", pelo primeiro dia do retiro. */
export function diaDaSemana(data: string, dia: number): string {
  const d = new Date(`${data}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + dia);
  return dataEscrita(d.toISOString().slice(0, 10), 'semana').replace('-feira', '');
}
export const maiuscula = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
/** "Sexta" ou "Noite de sexta". */
export const diaDoTurno = (data: string, t: Pick<TurnoDaEscala, 'dia' | 'inicio'>) => { const d = diaDaSemana(data, t.dia); return deNoite(t) ? `Noite de ${d}` : maiuscula(d); };
/** "Limpeza, cozinha". */
export const tarefa = ({ escala, turno }: TurnoCompleto) => escala.nome + (turno.lugar ? `, ${turno.lugar.toLowerCase()}` : '');
const nomeDaEscala = (id: string | null, escalas: EscalaDoRetiro[]) => escalas.find((x) => x.id === id)?.nome.toLowerCase() ?? '';
export function textoDaRegra(r: RegraDaEscala, escalas: EscalaDoRetiro[], data: string): string {
  const nome = nomeDaEscala(r.escalaId, escalas);
  switch (r.tipo) {
    case 'max_retiro': return `No máximo ${plural(r.valor!, 'escala', 'escalas')} no retiro`;
    case 'max_dia': return `No máximo ${plural(r.valor!, 'escala', 'escalas')} por dia`;
    case 'exclui': return `Quem faz ${nome} não faz ${nomeDaEscala(r.outraEscalaId, escalas)}`;
    case 'seguidas': return 'Não pega dois momentos seguidos, como almoço e lanche';
    case 'descanso': return 'Quem fica na madrugada não pega outra escala nessa noite nem no café da manhã';
    case 'genero': return 'Banheiro e banho: homens no masculino, mulheres no feminino';
    default: {
      const oQue = { so: `só faz ${nome}`, nao: `não faz ${nome}`, fora: 'fica fora das escalas', sem_madrugada: 'à noite, só a partir das 5h' }[r.tipo];
      return `${r.dia == null ? 'Todos os dias' : maiuscula(diaDaSemana(data, r.dia))}: ${oQue}`;
    }
  }
}
export const novaRegra = (tipo: RegraDaEscala['tipo'], x: Partial<RegraDaEscala> = {}): RegraDaEscala =>
  ({ id: crypto.randomUUID(), funcao: null, dia: null, tipo, escalaId: null, outraEscalaId: null, valor: null, ...x });

// ---------- Configuração ----------
const novoTurno = (dia: number, inicio: number, fim: number, x: Partial<TurnoDaEscala> = {}): TurnoDaEscala =>
  ({ id: crypto.randomUUID(), dia, inicio, fim, nome: null, lugar: null, pessoas: 1, pontos: 1, genero: null, quem: [], ...x });
export const novaEscala = (nome: string, turnos: TurnoDaEscala[], ligada = true): EscalaDoRetiro => ({ id: crypto.randomUUID(), nome, ligada, turnos });

/** Os momentos do dia, em ordem. A hora só serve para ordenar e para comparar com as escalas de hora marcada: não aparece em lugar nenhum. */
const HORA_DO_MOMENTO: Record<string, number> = {
  'Café da manhã': 8 * HORA, Manhã: 10 * HORA, Almoço: 12 * HORA, Lanche: 16 * HORA, Banho: 17 * HORA, Jantar: 19 * HORA, 'Lanche da noite': 22 * HORA,
};
export const MOMENTOS = Object.keys(HORA_DO_MOMENTO);
/** O banho acontece durante uma refeição, escolhida em cada retiro. Por dentro, ele ganha a hora dela: assim, ninguém fica nos dois. Com a hora do próprio Banho, falta escolher. */
export const BANHO = 'Banho';
export const REFEICOES = MOMENTOS.filter((m) => m !== BANHO && m !== 'Manhã');
function refeicaoDoBanho(t: Pick<TurnoDaEscala, 'inicio' | 'nome'>): string | null {
  return t.nome === BANHO ? REFEICOES.find((m) => HORA_DO_MOMENTO[m] === t.inicio) ?? null : null;
}
export interface BanhoDoRetiro { dia: number; inicio: number; refeicao: string | null }
/** Os banhos das escalas que o retiro tem, em ordem. */
export function banhosDoRetiro(e: Pick<EscalasDoRetiro, 'escalas'>): BanhoDoRetiro[] {
  const banhos = new Map(turnosLigados(e).filter((t) => t.turno.nome === BANHO).map(({ turno: t }) => [`${t.dia}|${t.inicio}`, { dia: t.dia, inicio: t.inicio, refeicao: refeicaoDoBanho(t) }]));
  return [...banhos.values()].sort((a, b) => a.dia - b.dia || a.inicio - b.inicio);
}
/** Muda a refeição de um banho, em todas as escalas que acontecem nele. */
export const juntarBanho = (escalas: EscalaDoRetiro[], { dia, inicio }: Pick<BanhoDoRetiro, 'dia' | 'inicio'>, refeicao: string): EscalaDoRetiro[] => escalas.map((x) => ({
  ...x, turnos: x.turnos.map((t) => (t.nome === BANHO && t.dia === dia && t.inicio === inicio ? { ...t, inicio: HORA_DO_MOMENTO[refeicao], fim: HORA_DO_MOMENTO[refeicao] + HORA } : t)),
}));
export const turnoDoMomento = (dia: number, nome: string, x: Partial<TurnoDaEscala> = {}): TurnoDaEscala =>
  novoTurno(dia, HORA_DO_MOMENTO[nome], HORA_DO_MOMENTO[nome] + HORA, { ...x, nome });

/** De `inicio` a `fim`, trocando a cada `passo` minutos. Fim menor que o começo passa da meia-noite; começo antes das 6h já é da noite desse dia. */
export function turnosSeguidos(dia: number, inicio: number, fim: number, passo: number, x: Partial<TurnoDaEscala>): TurnoDaEscala[] {
  const ate = fim <= inicio ? fim + DIA : fim;
  const pula = inicio < 6 * HORA ? DIA : 0;
  const turnos: TurnoDaEscala[] = [];
  for (let t = inicio; t + passo <= ate; t += passo) turnos.push(novoTurno(dia, t + pula, t + passo + pula, x));
  return turnos;
}

/** Quantos dias tem o retiro. */
export const diasDoRetiro = (r: Pick<RetiroComInscritos, 'data' | 'dataFim'>) =>
  Math.max(1, Math.round((Date.parse(r.dataFim ?? r.data) - Date.parse(r.data)) / (DIA * 60_000)) + 1);

/** Equipe do tamanho em que as quantidades abaixo cabem sem ninguém repetir. */
const EQUIPE_DE_REFERENCIA = 110;

/** Como as escalas de um retiro começam: momentos comuns, as regras do grupo e gente conforme o tamanho da equipe. */
export function escalasIniciais(retiro: Pick<RetiroComInscritos, 'grupo' | 'data' | 'dataFim' | 'equipe'>, ministerios: MinisterioEquipe[]): EscalasDoRetiro {
  const padrao = CONFIG[retiro.grupo].escalas_padrao;
  const dias = diasDoRetiro(retiro);
  const ultimo = dias - 1;
  const n = (q: number) => Math.max(1, Math.round((q * Math.min(1, retiro.equipe.length / EQUIPE_DE_REFERENCIA))));
  const refeicoes = Array.from({ length: dias }, (_, d) => [
    ...(d > 0 || dias === 1 ? ['Café da manhã', 'Almoço'] : []), ...(d > 0 && d < ultimo ? ['Lanche'] : []), ...(d < ultimo ? ['Jantar'] : []),
  ].map((nome) => ({ d, nome }))).flat();
  const banhos = Array.from({ length: ultimo }, (_, d) => ({ d: d + 1, nome: BANHO }));
  const nosMomentos = (lugares: Partial<TurnoDaEscala>[], quais = refeicoes) => quais.flatMap((r) => lugares.map((l) => turnoDoMomento(r.d, r.nome, l)));
  const noites = Array.from({ length: ultimo }, (_, d) => d);
  const intercessaoNoturna = noites.flatMap((d) => [
    ...turnosSeguidos(d, 0, 5 * HORA, 30, { pessoas: n(3), pontos: 3 }),
    ...turnosSeguidos(d, 5 * HORA, 7 * HORA, 30, { pessoas: n(3), pontos: 2 }),
  ]);
  const semestre = Number(retiro.data.slice(5, 7)) <= 6 ? 1 : 2;
  const escalas = [
    novaEscala('Limpeza', nosMomentos([
      { lugar: 'Banheiro masculino', pessoas: n(2), pontos: 3, genero: 'masculino' }, { lugar: 'Banheiro feminino', pessoas: n(2), pontos: 3, genero: 'feminino' },
      { lugar: 'Cozinha', pessoas: n(6), pontos: 2 }, { lugar: 'Refeitório', pessoas: n(4), pontos: 2 }])),
    novaEscala('Refeitório', nosMomentos([{ pessoas: n(16), pontos: 1 }], refeicoes.filter((r) => r.nome !== 'Lanche'))),
    novaEscala('Banho', nosMomentos([
      { lugar: 'Masculino', genero: 'masculino', pessoas: n(2), pontos: 2 }, { lugar: 'Feminino', genero: 'feminino', pessoas: n(2), pontos: 2 }], banhos)),
    novaEscala('Intercessão nas refeições', nosMomentos([{ pessoas: n(4), pontos: 1 }])),
    ...(noites.length ? [novaEscala('Intercessão noturna', intercessaoNoturna, !padrao?.sem_intercessao_noturna)] : []),
    ...(noites.length && padrao?.ronda_noturna_no_semestre === semestre
      ? [novaEscala('Ronda noturna', noites.flatMap((d) => turnosSeguidos(d, 23 * HORA, 7 * HORA, 2 * HORA, { pessoas: n(6), pontos: 3 })))] : []),
  ].filter((x) => x.turnos.length > 0);
  const regras = (padrao?.regras ?? []).flatMap(({ quem, dia = null, tipo, escala }): RegraDaEscala[] => {
    const m = ministerios.find((x) => x.tipo === quem && !x.encerrado);
    // Tipo de ministério que o grupo não tem mais: a regra não entra. Com maiúscula é função do retiro.
    if (!m && quem === quem.toLowerCase()) return [];
    const alvo = escala ? escalas.find((x) => x.nome === escala) : undefined;
    if ((escala && !alvo) || (dia != null && dia >= dias)) return [];
    return [novaRegra(tipo, { funcao: { ministerioId: m?.id ?? null, nome: m?.nome ?? quem }, dia, escalaId: alvo?.id ?? null })];
  });
  return { escalas, regras: [novaRegra('descanso'), novaRegra('genero'), ...regras], montada: false };
}

/** A configuração de outro retiro do grupo, sem as pessoas. A refeição do banho é escolhida de novo. */
export function copiarEscalas(de: EscalasDoRetiro, dias: number): EscalasDoRetiro {
  const ids = new Map(de.escalas.map((x) => [x.id, crypto.randomUUID()]));
  return {
    ...de, montada: false,
    escalas: de.escalas.map((x) => ({ ...x, id: ids.get(x.id)!, turnos: x.turnos.filter((t) => t.dia < dias).map((t) => ({ ...t, ...(t.nome === BANHO && { inicio: HORA_DO_MOMENTO[BANHO], fim: HORA_DO_MOMENTO[BANHO] + HORA }), id: crypto.randomUUID(), quem: [] })) })),
    regras: de.regras.filter((r) => r.dia == null || r.dia < dias).map((r) => ({ ...r, id: crypto.randomUUID(), escalaId: r.escalaId && ids.get(r.escalaId)!, outraEscalaId: r.outraEscalaId && ids.get(r.outraEscalaId)! })),
  };
}

// ---------- Mudar uma escala ----------
export interface Lugar { chave: string; nome: string; genero: TurnoDaEscala['genero'] }
/** Um momento ou uma hora marcada, com o turno de cada lugar que tem. */
export interface Horario { chave: string; dia: number; inicio: number; fim: number; nome: string | null; turnos: Record<string, TurnoDaEscala> }
/** A escala do jeito que a tela mostra: lugares de um lado, horários do outro. */
export interface EscalaAberta { id: string; nome: string; lugares: Lugar[]; horarios: Horario[] }

export function abrirEscala(escala: EscalaDoRetiro): EscalaAberta {
  const lugares = new Map<string, Lugar>();
  const horarios = new Map<string, Horario>();
  for (const t of escala.turnos) {
    const l = `${t.lugar ?? ''}|${t.genero ?? ''}`;
    const h = `${t.dia}|${t.inicio}|${t.fim}|${t.nome ?? ''}`;
    if (!lugares.has(l)) lugares.set(l, { chave: l, nome: t.lugar ?? '', genero: t.genero });
    const horario = horarios.get(h) ?? { chave: h, dia: t.dia, inicio: t.inicio, fim: t.fim, nome: t.nome, turnos: {} };
    horario.turnos[l] = t;
    horarios.set(h, horario);
  }
  if (lugares.size === 0) lugares.set('|', { chave: '|', nome: '', genero: null });
  return { id: escala.id, nome: escala.nome, lugares: [...lugares.values()], horarios: [...horarios.values()] };
}
export const fecharEscala = (a: EscalaAberta, ligada: boolean): EscalaDoRetiro => ({
  id: a.id, nome: a.nome.trim(), ligada,
  turnos: [...a.horarios].sort((x, y) => x.dia - y.dia || x.inicio - y.inicio).flatMap((h) => a.lugares.flatMap((l) => (h.turnos[l.chave]
    ? [{ ...h.turnos[l.chave], dia: h.dia, inicio: h.inicio, fim: h.fim, nome: h.nome?.trim() || null, lugar: l.nome.trim() || null, genero: l.genero }] : []))),
});
/** O número que vale em todos os horários do lugar, ou null se varia. */
export function valorDoLugar(a: EscalaAberta, chave: string, campo: 'pessoas' | 'pontos'): number | null {
  const valores = new Set(a.horarios.flatMap((h) => h.turnos[chave]?.[campo] ?? []));
  return valores.size === 1 ? [...valores][0] : null;
}
/** Muda pessoas ou pontos de um lugar: em todos os horários, ou só em um. */
export const mudarTurnos = (a: EscalaAberta, lugar: string, valor: Partial<TurnoDaEscala>, horario?: string): EscalaAberta => ({
  ...a, horarios: a.horarios.map((h) => ((horario && h.chave !== horario) || !h.turnos[lugar] ? h : { ...h, turnos: { ...h.turnos, [lugar]: { ...h.turnos[lugar], ...valor } } })),
});
export function adicionarLugar(a: EscalaAberta): EscalaAberta {
  const chave = crypto.randomUUID();
  return { ...a, lugares: [...a.lugares, { chave, nome: '', genero: null }], horarios: a.horarios.map((h) => ({ ...h, turnos: { ...h.turnos, [chave]: novoTurno(h.dia, h.inicio, h.fim, { pessoas: 2, pontos: 2 }) } })) };
}
/** Horários novos, com os mesmos lugares, pessoas e pontos do último que a escala já tem. */
export function adicionarHorarios(a: EscalaAberta, novos: TurnoDaEscala[]): EscalaAberta {
  const modelo = a.horarios[a.horarios.length - 1]?.turnos;
  return { ...a, horarios: [...a.horarios, ...novos.map((n) => ({
    chave: n.id, dia: n.dia, inicio: n.inicio, fim: n.fim, nome: n.nome,
    turnos: Object.fromEntries(a.lugares.map((l) => [l.chave, novoTurno(n.dia, n.inicio, n.fim, { pessoas: modelo?.[l.chave]?.pessoas ?? 2, pontos: modelo?.[l.chave]?.pontos ?? 2 })])),
  }))].sort((x, y) => x.dia - y.dia || x.inicio - y.inicio) };
}

// ---------- Quem pode ----------
type Regras = Pick<EscalasDoRetiro, 'escalas' | 'regras'>;
export const turnosLigados = (e: Pick<EscalasDoRetiro, 'escalas'>): TurnoCompleto[] => e.escalas.filter((x) => x.ligada).flatMap((escala) => escala.turnos.map((turno) => ({ escala, turno })));
const comeco = (t: TurnoDaEscala) => t.dia * DIA + t.inicio;
const final = (t: TurnoDaEscala) => t.dia * DIA + t.fim;
export const emOrdem = (a: TurnoCompleto, b: TurnoCompleto) => comeco(a.turno) - comeco(b.turno);
/** Os turnos de cada pessoa, em ordem de horário. */
export function turnosPorPessoa(todos: TurnoCompleto[]): Map<string, TurnoCompleto[]> {
  const mapa = new Map<string, TurnoCompleto[]>();
  for (const t of [...todos].sort(emOrdem)) for (const id of t.turno.quem) mapa.set(id, [...(mapa.get(id) ?? []), t]);
  return mapa;
}
export const somaDePontos = (ts: TurnoCompleto[]) => ts.reduce((s, t) => s + t.turno.pontos, 0);

const madrugada = (t: TurnoDaEscala) => t.inicio % DIA < 6 * HORA;
const mesmoDia = (a: TurnoDaEscala, b: TurnoDaEscala) => Math.floor(comeco(a) / DIA) === Math.floor(comeco(b) / DIA);
const seguido = (a: TurnoDaEscala, b: TurnoDaEscala) => madrugada(a) && !madrugada(b) && mesmoDia(a, b) && b.inicio % DIA < DESCANSO_ATE;
/** Madrugada e logo o café da manhã, ou duas escalas na mesma noite. */
const semDescanso = (a: TurnoDaEscala, b: TurnoDaEscala) => seguido(a, b) || seguido(b, a) || (deNoite(a) && deNoite(b) && a.dia === b.dia);

const ORDEM = MOMENTOS.filter((m) => m !== BANHO).map((m) => HORA_DO_MOMENTO[m]);
/** Dois momentos vizinhos na lista do dia (o banho conta como a refeição dele). Com hora marcada, menos de uma hora entre um e outro. */
function seguidos(a: TurnoDaEscala, b: TurnoDaEscala): boolean {
  const [i, j] = [ORDEM.indexOf(a.inicio), ORDEM.indexOf(b.inicio)];
  if (a.nome && b.nome && i >= 0 && j >= 0) return a.dia === b.dia && Math.abs(i - j) === 1;
  return comeco(a) - final(b) < HORA && comeco(b) - final(a) < HORA;
}

const valePara = (r: RegraDaEscala, p: Pessoa) => !r.funcao || p.funcoes.some((f) => (r.funcao!.ministerioId ? f.ministerioId === r.funcao!.ministerioId : !f.ministerioId && f.nome === r.funcao!.nome));

/** Os textos valem para quem ainda não está no turno e para quem já está e deixou de cumprir a regra. */
function regraQueImpede(p: Pessoa, { escala, turno }: TurnoCompleto, dela: TurnoCompleto[], { regras, escalas }: Regras): string | null {
  const minhas = regras.filter((r) => (r.dia == null || r.dia === turno.dia) && valePara(r, p));
  for (const r of minhas) {
    const quem = r.funcao?.nome ?? 'Todos';
    const hora = turno.inicio % DIA;
    switch (r.tipo) {
      case 'fora': return `${quem} fica fora das escalas`;
      case 'nao': if (r.escalaId === escala.id) return `${quem} não faz ${escala.nome.toLowerCase()}`; break;
      case 'sem_madrugada': if (deNoite(turno) && (hora < AMANHECER || hora >= 23 * HORA)) return `${quem} só a partir das 5h`; break;
      case 'genero': if (turno.genero && p.genero !== turno.genero) return p.genero ? (turno.genero === 'masculino' ? 'Lugar só para homens' : 'Lugar só para mulheres') : 'Falta o gênero na ficha'; break;
      case 'descanso': if (dela.some((x) => semDescanso(x.turno, turno))) return 'Sem descanso da madrugada'; break;
      case 'max_retiro': if (dela.length >= r.valor!) return `Passa de ${plural(r.valor!, 'escala', 'escalas')} no retiro`; break;
      case 'max_dia': if (dela.filter((x) => x.turno.dia === turno.dia).length >= r.valor!) return `Passa de ${plural(r.valor!, 'escala', 'escalas')} por dia`; break;
      case 'seguidas': if (dela.some((x) => seguidos(x.turno, turno))) return 'Dois momentos seguidos'; break;
      case 'exclui': {
        const outra = escala.id === r.escalaId ? r.outraEscalaId : escala.id === r.outraEscalaId ? r.escalaId : null;
        if (outra && dela.some((x) => x.escala.id === outra)) return `Não combina com ${nomeDaEscala(outra, escalas)}`;
        break;
      }
    }
  }
  // Só vale se a escala existe neste retiro. Com mais de uma, a pessoa pode fazer qualquer uma delas.
  const so = minhas.filter((r) => r.tipo === 'so' && escalas.some((x) => x.id === r.escalaId && x.ligada));
  if (so.length && !so.some((r) => r.escalaId === escala.id)) return `${so[0].funcao?.nome ?? 'Todos'} só faz ${nomeDaEscala(so[0].escalaId, escalas)} nesse dia`;
  return null;
}

/** Por que a pessoa não pode ficar no turno, ou null. `dela` são os turnos em que já está. */
export function impedimento(p: Pessoa, t: TurnoCompleto, dela: TurnoCompleto[], e: Regras): string | null {
  if (dela.some((x) => x.turno.id === t.turno.id)) return 'Já está aqui';
  const junto = dela.find((x) => comeco(x.turno) < final(t.turno) && comeco(t.turno) < final(x.turno));
  if (junto) return `Nesse momento está em: ${tarefa(junto).toLowerCase()}`;
  return regraQueImpede(p, t, dela, e);
}

const vezes = (t: TurnoCompleto, dela: TurnoCompleto[]) => dela.filter((x) => x.escala.id === t.escala.id).length;

// ---------- Montagem ----------
const REPETIR = 10_000;
/** O sorteio muda o resultado: tenta algumas vezes e fica com a que tem menos vazios e repetições. Com lugares demais, uma vez só, para não demorar. */
const TENTATIVAS = 8;
const MUITOS_LUGARES = 600;

/**
 * Distribui a equipe: os lugares mais difíceis primeiro, sempre para quem pode e tem menos pontos. Repetir uma escala só quando falta gente.
 * `soVazios`: não mexe em quem já está, só preenche o que falta.
 */
export function montarEscalas(e: EscalasDoRetiro, equipe: Pessoa[], { sorte = Math.random, soVazios = false }: { sorte?: () => number; soVazios?: boolean } = {}): EscalasDoRetiro {
  const tentativas = turnosLigados(e).reduce((s, t) => s + t.turno.pessoas, 0) > MUITOS_LUGARES ? 1 : TENTATIVAS;
  let melhor: { escalas: EscalasDoRetiro; nota: number } | null = null;
  for (let i = 0; i < tentativas && melhor?.nota !== 0; i++) {
    const escalas = umaMontagem(e, equipe, sorte, soVazios);
    const { vazios, repetem } = problemas(escalas, equipe);
    const nota = vazios * REPETIR + repetem;
    if (!melhor || nota < melhor.nota) melhor = { escalas, nota };
  }
  return melhor!.escalas;
}

function umaMontagem(e: EscalasDoRetiro, equipe: Pessoa[], sorte: () => number, soVazios: boolean): EscalasDoRetiro {
  const turnos = turnosLigados(e);
  const antes = soVazios ? turnosPorPessoa(turnos) : new Map<string, TurnoCompleto[]>();
  const pessoas: Colocado[] = equipe.map((p) => { const dela = [...(antes.get(p.id) ?? [])]; return { p, dela, pontos: somaDePontos(dela) }; });
  const folga = new Map(turnos.map((t) => [t.turno.id, pessoas.filter((x) => !impedimento(x.p, t, [], e)).length / t.turno.pessoas]));
  const vagas = turnos.flatMap((t) => Array.from({ length: Math.max(0, t.turno.pessoas - (soVazios ? t.turno.quem.length : 0)) }, () => ({ t, sorte: sorte() })))
    .sort((a, b) => b.t.turno.pontos - a.t.turno.pontos || folga.get(a.t.turno.id)! - folga.get(b.t.turno.id)! || a.sorte - b.sorte);
  const sobraram: TurnoCompleto[] = [];
  for (const { t } of vagas) {
    let melhor: { x: Colocado; custo: number } | null = null;
    for (const x of pessoas) {
      if (impedimento(x.p, t, x.dela, e)) continue;
      const custo = vezes(t, x.dela) * REPETIR + x.pontos * 10 + x.dela.length + sorte();
      if (!melhor || custo < melhor.custo) melhor = { x, custo };
    }
    if (!melhor) { sobraram.push(t); continue; }
    melhor.x.dela.push(t);
    melhor.x.pontos += t.turno.pontos;
  }
  if (!soVazios) { completarComTrocas(pessoas, sobraram, e); resolverComTrocas(pessoas, e); }
  const quem = new Map<string, string[]>();
  for (const { p, dela } of pessoas) for (const { turno } of dela) quem.set(turno.id, [...(quem.get(turno.id) ?? []), p.id]);
  return { ...e, montada: true, escalas: e.escalas.map((x) => ({ ...x, turnos: x.turnos.map((t) => ({ ...t, quem: quem.get(t.id) ?? [] })) })) };
}

interface Colocado { p: Pessoa; dela: TurnoCompleto[]; pontos: number }

/** Quanto incomoda alguém ficar com estes turnos: repetir pesa mais; depois, os pontos. */
const incomodo = (dela: TurnoCompleto[]) => (dela.length - new Set(dela.map((t) => t.escala.id)).size) * REPETIR + somaDePontos(dela) ** 2;
const mudar = (x: Colocado, dela: TurnoCompleto[]) => { x.dela = dela; x.pontos = somaDePontos(dela); };

/** Lugar que ficou vazio porque as regras não deixaram: alguém entra nele e passa outro turno seu adiante. */
function completarComTrocas(pessoas: Colocado[], vazios: TurnoCompleto[], e: Regras): void {
  const semJeito = new Set<string>();
  const encaixar = (t: TurnoCompleto): boolean => {
    for (const x of pessoas) {
      if (impedimento(x.p, t, [], e)) continue;
      for (const u of x.dela) {
        const semU = x.dela.filter((y) => y !== u);
        if (impedimento(x.p, t, semU, e)) continue;
        const outra = pessoas.filter((y) => y !== x && !impedimento(y.p, u, y.dela, e)).sort((a, b) => incomodo([...a.dela, u]) - incomodo(a.dela) - incomodo([...b.dela, u]) + incomodo(b.dela))[0];
        if (outra) { mudar(x, [...semU, t]); mudar(outra, [...outra.dela, u]); return true; }
      }
    }
    return false;
  };
  for (const t of vazios) if (!semJeito.has(t.turno.id) && !encaixar(t)) semJeito.add(t.turno.id);
}

/** Quem repete ou ficou com pontos demais passa o turno adiante, ou troca com alguém, se os dois juntos ficarem melhor. */
function resolverComTrocas(pessoas: Colocado[], e: Regras): void {
  const cabe = (x: Colocado, t: TurnoCompleto, resto: TurnoCompleto[]) => !impedimento(x.p, t, resto, e);
  const passar = (x: Colocado, t: TurnoCompleto): boolean => {
    const semT = x.dela.filter((y) => y !== t);
    for (const y of pessoas) {
      if (y === x) continue;
      const antes = incomodo(x.dela) + incomodo(y.dela);
      if (cabe(y, t, y.dela) && incomodo(semT) + incomodo([...y.dela, t]) < antes) { mudar(x, semT); mudar(y, [...y.dela, t]); return true; }
      for (const u of y.dela) {
        const semU = y.dela.filter((z) => z !== u);
        if (cabe(y, t, semU) && cabe(x, u, semT) && incomodo([...semT, u]) + incomodo([...semU, t]) < antes) { mudar(x, [...semT, u]); mudar(y, [...semU, t]); return true; }
      }
    }
    return false;
  };
  const comTurno = pessoas.filter((x) => x.dela.length);
  const muitos = comTurno.reduce((s, x) => s + x.pontos, 0) / comTurno.length + 1;
  // Cada troca diminui o incômodo total; o limite é só para não demorar com muita gente faltando.
  for (let volta = 0; volta < 5; volta++) {
    let trocou = false;
    for (const x of pessoas) {
      for (const t of [...x.dela]) if (x.dela.includes(t) && (x.pontos > muitos || vezes(t, x.dela) > 1)) trocou = passar(x, t) || trocou;
    }
    if (!trocou) return;
  }
}

/** Lugares e pessoas, antes de montar. `semGenero`: de fora dos lugares só de homens ou só de mulheres. */
export function contaDosLugares(e: EscalasDoRetiro, equipe: Pessoa[]) {
  const turnos = turnosLigados(e);
  const podem = equipe.filter((p) => turnos.some((t) => !impedimento(p, t, [], e)));
  return {
    lugares: turnos.reduce((s, t) => s + t.turno.pessoas, 0), pessoas: podem.length,
    semGenero: e.regras.some((r) => r.tipo === 'genero') && turnos.some((t) => t.turno.genero) ? podem.filter((p) => !p.genero).length : 0,
  };
}

export const faltam = (t: TurnoDaEscala) => Math.max(0, t.pessoas - t.quem.length);
/** Gente a mais: o número de pessoas diminuiu depois de montar. */
export const sobram = (t: TurnoDaEscala) => Math.max(0, t.quem.length - t.pessoas);

/** O que não está bom nos turnos de uma pessoa: regra que ela não cumpre (a configuração ou a equipe mudou) e escala repetida. */
export function problemasDaPessoa(p: Pessoa, dela: TurnoCompleto[], e: Regras) {
  const motivos = dela.flatMap((t) => impedimento(p, t, dela.filter((x) => x !== t), e) ?? []);
  return {
    foraDaRegra: motivos[0] ?? null,
    repete: [...new Set(dela.filter((t) => vezes(t, dela) > 1).map((t) => t.escala.nome))],
  };
}

/** Quantos lugares e pessoas ainda não estão bem nas escalas montadas. */
export function problemas(e: EscalasDoRetiro, equipe: Pessoa[]) {
  const turnos = turnosLigados(e);
  const porPessoa = turnosPorPessoa(turnos);
  const cada = equipe.map((p) => problemasDaPessoa(p, porPessoa.get(p.id) ?? [], e));
  return {
    vazios: turnos.reduce((s, t) => s + faltam(t.turno), 0), sobram: turnos.reduce((s, t) => s + sobram(t.turno), 0),
    foraDaRegra: cada.filter((x) => x.foraDaRegra).length, repetem: cada.filter((x) => x.repete.length).length,
  };
}

export interface Candidato { pessoa: Pessoa; pontos: number; repete: boolean }
/** Quem pode entrar no turno, começando por quem não repete e tem menos pontos; e quem não pode, com o motivo. */
export function candidatos(t: TurnoCompleto, e: EscalasDoRetiro, equipe: Pessoa[]): { podem: Candidato[]; naoPodem: { pessoa: Pessoa; motivo: string }[] } {
  const porPessoa = turnosPorPessoa(turnosLigados(e));
  const podem: Candidato[] = [];
  const naoPodem: { pessoa: Pessoa; motivo: string }[] = [];
  for (const pessoa of equipe) {
    const dela = porPessoa.get(pessoa.id) ?? [];
    if (dela.some((x) => x.turno.id === t.turno.id)) continue;
    const motivo = impedimento(pessoa, t, dela, e);
    if (motivo) naoPodem.push({ pessoa, motivo });
    else podem.push({ pessoa, pontos: somaDePontos(dela), repete: vezes(t, dela) > 0 });
  }
  podem.sort((a, b) => Number(a.repete) - Number(b.repete) || a.pontos - b.pontos);
  return { podem, naoPodem };
}
