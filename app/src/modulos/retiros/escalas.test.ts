import { describe, expect, it } from 'vitest';
import type { EscalasDoRetiro, FuncaoNoRetiro, MinisterioEquipe, RegraDaEscala, ServoNoRetiro } from '../../core/dados/tipos';
import { abrirEscala, adicionarHorarios, adicionarLugar, banhosDoRetiro, candidatos, contaDosLugares, copiarEscalas, diaDoTurno, escalasIniciais, fecharEscala, hora, impedimento, juntarBanho, montarEscalas, mudarTurnos, novaEscala, novaRegra, problemas, quando, somaDePontos, turnoDoMomento, turnosLigados, turnosPorPessoa, turnosSeguidos, valorDoLugar } from './escalas';

const MINISTERIOS: MinisterioEquipe[] = [['coordenacao', 'Coordenação'], ['secretaria', 'Secretaria'], ['braco', 'Braço'], ['musica', 'Música'], ['acolhida', 'Acolhida']]
  .map(([tipo, nome]) => ({ id: `m-${tipo}`, nome, tipo, encerrado: false, fixo: false }));
const funcao = (tipo: string): FuncaoNoRetiro => { const m = MINISTERIOS.find((x) => x.tipo === tipo)!; return { ministerioId: m.id, nome: m.nome }; };
/** A cada 12: um da coordenação, um da secretaria, um do Braço e um da Música; o resto é da Acolhida. */
const equipe = (n: number): ServoNoRetiro[] => Array.from({ length: n }, (_, i) => ({
  id: `p${i}`, nome: `Pessoa ${i}`, idade: 20, genero: i % 2 ? 'feminino' : 'masculino', convidado: false, serveEm: ['crisma'],
  funcoes: [funcao(['coordenacao', 'secretaria', 'braco', 'musica'][Math.floor(i / 2) % 12] ?? 'acolhida')],
}));
const sorteio = () => { let k = 7; return () => (k = (k * 16807) % 2147483647) / 2147483647; };
const kerigma = (n: number) => ({ grupo: 'crisma' as const, data: '2027-04-09', dataFim: '2027-04-11', equipe: equipe(n) });
/** O banho de todos os dias no almoço. */
const comBanho = (e: EscalasDoRetiro): EscalasDoRetiro => ({ ...e, escalas: banhosDoRetiro(e).reduce((s, b) => juntarBanho(s, b, 'Almoço'), e.escalas) });
const montar = (n: number, mudar = (e: EscalasDoRetiro) => e) => {
  const r = kerigma(n);
  return { equipe: r.equipe, e: montarEscalas(mudar(comBanho(escalasIniciais(r, MINISTERIOS))), r.equipe, { sorte: sorteio() }) };
};
const regra = (tipo: string, r: Partial<RegraDaEscala>): RegraDaEscala => ({ id: 'r', funcao: funcao(tipo), dia: null, tipo: 'fora', escalaId: null, outraEscalaId: null, valor: null, ...r });

describe('configuração das escalas', () => {
  it('a noite passa da meia-noite e continua sendo daquele dia', () => {
    const ronda = turnosSeguidos(0, 23 * 60, 7 * 60, 120, {});
    expect(ronda.map(quando)).toEqual(['23:00 às 01:00', '01:00 às 03:00', '03:00 às 05:00', '05:00 às 07:00']);
    expect(ronda.map((t) => diaDoTurno('2027-04-09', t))).toEqual(Array(4).fill('Noite de sexta'));
    expect(diaDoTurno('2027-04-09', turnosSeguidos(1, 840, 900, 60, {})[0])).toBe('Sábado');
    expect(hora(1560)).toBe('02:00');
  });

  it('cada grupo começa com o seu padrão, no tamanho da equipe', () => {
    const crisma = escalasIniciais(kerigma(110), MINISTERIOS);
    expect(crisma.escalas.map((x) => [x.nome, x.ligada])).toEqual([['Limpeza', true], ['Refeitório', true], ['Banho', true], ['Intercessão nas refeições', true], ['Intercessão noturna', true]]);
    expect(crisma.regras).toHaveLength(9);
    const perse = (data: string, dataFim: string) => escalasIniciais({ grupo: 'perse', data, dataFim, equipe: equipe(20) }, MINISTERIOS).escalas.filter((x) => x.ligada).map((x) => x.nome);
    expect(perse('2027-04-09', '2027-04-11')).toEqual(['Limpeza', 'Refeitório', 'Banho', 'Intercessão nas refeições', 'Ronda noturna']);
    expect(perse('2027-10-08', '2027-10-10')).not.toContain('Ronda noturna');
    expect(contaDosLugares(escalasIniciais(kerigma(30), MINISTERIOS), equipe(30)).lugares).toBeLessThan(contaDosLugares(crisma, equipe(110)).lugares / 2);
  });

  it('só a noite tem hora marcada; o resto acontece em momentos', () => {
    const { escalas } = escalasIniciais(kerigma(110), MINISTERIOS);
    for (const x of escalas) expect(x.turnos.every((t) => (t.nome === null) === (x.nome === 'Intercessão noturna'))).toBe(true);
    expect(escalas[2].turnos.filter((t) => t.genero === 'feminino').map((t) => [t.dia, quando(t)])).toEqual([[1, 'Banho'], [2, 'Banho']]);
  });

  it('o banho é durante uma refeição, escolhida em cada retiro, e ninguém fica nos dois', () => {
    const e = escalasIniciais(kerigma(110), MINISTERIOS);
    expect(banhosDoRetiro(e).map((b) => [b.dia, b.refeicao])).toEqual([[1, null], [2, null]]);
    const junto = { ...e, escalas: juntarBanho(e.escalas, banhosDoRetiro(e)[0], 'Jantar') };
    expect(banhosDoRetiro(junto).map((b) => [b.dia, b.refeicao])).toEqual([[1, 'Jantar'], [2, null]]);
    const turnos = turnosLigados({ escalas: junto.escalas });
    const banho = turnos.find((t) => t.escala.nome === 'Banho')!;
    const no = (nome: string) => turnos.find((t) => t.escala.nome === 'Refeitório' && t.turno.dia === 1 && t.turno.nome === nome)!;
    const pessoa = equipe(1)[0];
    expect(quando(banho.turno)).toBe('Banho no jantar');
    expect(impedimento(pessoa, no('Jantar'), [banho], { ...junto, regras: [] })).toBe('Nesse momento está em: banho, masculino');
    expect(impedimento(pessoa, no('Almoço'), [banho], { ...junto, regras: [] })).toBeNull();
    expect(impedimento(pessoa, no('Almoço'), [banho], { ...junto, regras: [novaRegra('seguidas')] })).toBeNull();
    expect(banhosDoRetiro(copiarEscalas(junto, 3)).every((b) => b.refeicao === null)).toBe(true);
  });

  it('retiro de quatro dias tem uma noite a mais, e o de um dia não tem noite', () => {
    const noites = (dataFim: string | null) => new Set(escalasIniciais({ grupo: 'goff', data: '2027-03-18', dataFim, equipe: equipe(40) }, MINISTERIOS).escalas.find((x) => x.nome === 'Intercessão noturna')?.turnos.map((t) => t.dia)).size;
    expect(noites('2027-03-21')).toBe(3);
    expect(noites(null)).toBe(0);
  });

  it('copiar de outro retiro leva os turnos e as regras, sem as pessoas', () => {
    const { e } = montar(110);
    const c = copiarEscalas(e, 2);
    expect(c.montada).toBe(false);
    expect(c.escalas.flatMap((x) => x.turnos).every((t) => t.dia < 2 && t.quem.length === 0)).toBe(true);
    const ids = new Set(c.escalas.map((x) => x.id));
    expect(c.regras.every((r) => !r.escalaId || ids.has(r.escalaId))).toBe(true);
    expect(e.escalas.some((x) => ids.has(x.id))).toBe(false);
  });
});

describe('mudar uma escala', () => {
  const limpeza = escalasIniciais(kerigma(110), MINISTERIOS).escalas[0];
  const aberta = abrirEscala(limpeza);

  it('abrir e fechar sem mudar nada deixa igual', () => {
    expect(fecharEscala(aberta, true)).toEqual(limpeza);
    expect(aberta.lugares.map((l) => l.nome)).toEqual(['Banheiro masculino', 'Banheiro feminino', 'Cozinha', 'Refeitório']);
  });

  it('muda um lugar em todos os horários ou só em um', () => {
    const cozinha = aberta.lugares[2].chave;
    const todos = mudarTurnos(aberta, cozinha, { pessoas: 9 });
    expect(valorDoLugar(todos, cozinha, 'pessoas')).toBe(9);
    const um = mudarTurnos(todos, cozinha, { pessoas: 5 }, aberta.horarios[0].chave);
    expect(valorDoLugar(um, cozinha, 'pessoas')).toBeNull();
    expect(fecharEscala(um, true).turnos.filter((t) => t.pessoas === 9)).toHaveLength(aberta.horarios.length - 1);
  });

  it('lugar novo entra em todos os horários, e horário novo tem todos os lugares', () => {
    const maior = adicionarHorarios(adicionarLugar(aberta), [turnoDoMomento(1, 'Manhã')]);
    expect(fecharEscala(maior, true).turnos).toHaveLength((aberta.horarios.length + 1) * 5);
    const nova = adicionarHorarios(abrirEscala(novaEscala('Ronda', [])), turnosSeguidos(0, 23 * 60, 7 * 60, 120, {}));
    expect(fecharEscala(nova, true).turnos).toHaveLength(4);
  });
});

describe('montar as escalas', () => {
  it.each([110, 200])('com %i pessoas: tudo preenchido, ninguém em dois lugares, regras respeitadas e pontos parecidos', (n) => {
    const { e, equipe } = montar(n);
    expect(problemas(e, equipe)).toEqual({ vazios: 0, sobram: 0, foraDaRegra: 0, repetem: 0 });
    const todos = turnosLigados(e);
    const porPessoa = turnosPorPessoa(todos);
    for (const p of equipe) {
      const dela = porPessoa.get(p.id) ?? [];
      for (const t of dela) expect(impedimento(p, t, dela.filter((x) => x !== t), e)).toBeNull();
    }
    const livres = equipe.filter((p) => p.funcoes[0].nome === 'Acolhida').map((p) => somaDePontos(porPessoa.get(p.id) ?? []));
    expect(Math.max(...livres) - Math.min(...livres)).toBeLessThanOrEqual(3);
  });

  it('faltando gente, repete e avisa; sem ninguém que possa, o lugar fica vazio', () => {
    const { e, equipe: todos } = montar(110, (x) => ({ ...x, escalas: x.escalas.map((s) => ({ ...s, turnos: s.turnos.map((t) => ({ ...t, pessoas: t.pessoas * 3 })) })) }));
    expect(problemas(e, todos).repetem).toBeGreaterThan(0);
    const homens = equipe(40).filter((p) => p.genero === 'masculino');
    const so = montarEscalas(escalasIniciais(kerigma(40), MINISTERIOS), homens, { sorte: sorteio() });
    expect(turnosLigados(so).filter((t) => t.turno.genero === 'feminino').every((t) => t.turno.quem.length === 0)).toBe(true);
    expect(problemas(so, homens).vazios).toBeGreaterThan(0);
  });

  it('preencher só os vazios não mexe em quem já está; mudar uma regra só avisa', () => {
    const { e, equipe } = montar(110);
    const saiu = turnosLigados(e)[0].turno.quem[0];
    const semUm = { ...e, escalas: e.escalas.map((s) => ({ ...s, turnos: s.turnos.map((t) => ({ ...t, quem: t.quem.filter((id) => id !== saiu) })) })) };
    const ficaram = equipe.filter((p) => p.id !== saiu);
    expect(problemas(semUm, ficaram).vazios).toBeGreaterThan(0);
    const cheia = montarEscalas(semUm, ficaram, { sorte: sorteio(), soVazios: true });
    expect(problemas(cheia, ficaram).vazios).toBe(0);
    const depois = new Map(turnosLigados(cheia).map((t) => [t.turno.id, t.turno.quem]));
    for (const { turno } of turnosLigados(semUm)) expect(depois.get(turno.id)).toEqual(expect.arrayContaining(turno.quem));
    const menor = { ...e, escalas: e.escalas.map((s) => ({ ...s, turnos: s.turnos.map((t) => ({ ...t, pessoas: 1 })) })) };
    expect(problemas(menor, equipe).sobram).toBe(contaDosLugares(e, equipe).lugares - contaDosLugares(menor, equipe).lugares);
    expect(problemas({ ...e, regras: [...e.regras, regra('acolhida', {})] }, equipe).foraDaRegra).toBeGreaterThan(0);
  });

  it('regra para todos nunca é quebrada: faltando gente, o lugar fica vazio', () => {
    const { e, equipe } = montar(110, (x) => ({ ...x, regras: [...x.regras, novaRegra('max_retiro', { valor: 2 }), novaRegra('seguidas')] }));
    const p = problemas(e, equipe);
    expect(p.foraDaRegra).toBe(0);
    expect(p.vazios).toBeGreaterThan(0);
    expect(Math.max(...[...turnosPorPessoa(turnosLigados(e)).values()].map((d) => d.length))).toBe(2);
  });

  it('escala que o retiro não tem não recebe ninguém', () => {
    const { e } = montar(110, (x) => ({ ...x, escalas: x.escalas.map((s) => ({ ...s, ligada: s.nome !== 'Banho' })) }));
    expect(e.escalas.find((x) => x.nome === 'Banho')!.turnos.every((t) => t.quem.length === 0)).toBe(true);
  });
});

describe('quem pode ficar no turno', () => {
  const [ana, beto] = [{ ...equipe(2)[1], nome: 'Ana', funcoes: [funcao('braco')] }, { ...equipe(2)[0], nome: 'Beto', funcoes: [funcao('musica')] }];
  const limpeza = novaEscala('Limpeza', turnosSeguidos(1, 480, 540, 60, {}));
  const noite = novaEscala('Ronda', turnosSeguidos(0, 23 * 60, 7 * 60, 120, {}));
  const base: EscalasDoRetiro = { escalas: [limpeza, noite], regras: [], montada: true };
  const [t, ...ronda] = turnosLigados(base);

  it('cada tipo de regra', () => {
    const com = (r: Partial<RegraDaEscala>, turno = t) => impedimento(ana, turno, [], { ...base, regras: [regra('braco', r)] });
    expect(com({})).toBe('Braço fica fora das escalas');
    expect(com({ dia: 0 })).toBeNull();
    expect(com({ tipo: 'nao', escalaId: limpeza.id })).toBe('Braço não faz limpeza');
    expect(com({ tipo: 'so', escalaId: noite.id })).toBe('Braço só faz ronda nesse dia');
    expect(com({ tipo: 'so', escalaId: limpeza.id })).toBeNull();
    expect(ronda.map((x) => com({ tipo: 'sem_madrugada' }, x) === null)).toEqual([false, false, false, true]);
    expect(impedimento(beto, t, [], { ...base, regras: [regra('braco', {})] })).toBeNull();
  });

  it('gênero e horário', () => {
    const feminino = { ...t, turno: { ...t.turno, genero: 'feminino' as const } };
    const comGenero = { ...base, regras: [novaRegra('genero')] };
    expect(impedimento(ana, feminino, [], comGenero)).toBeNull();
    expect(impedimento(beto, feminino, [], comGenero)).toBe('Lugar só para mulheres');
    expect(impedimento({ ...ana, genero: null }, feminino, [], comGenero)).toBe('Falta o gênero na ficha');
    expect(impedimento(beto, feminino, [], base)).toBeNull();
    const outra = { escala: noite, turno: { ...t.turno, id: 'x' } };
    expect(impedimento(ana, t, [outra], base)).toBe('Nesse momento está em: ronda');
  });

  it('cada regra que vale para todos', () => {
    const com = (r: Parameters<typeof novaRegra>, turno: typeof t, dela: (typeof t)[]) => impedimento(ana, turno, dela, { ...base, regras: [novaRegra(...r)] });
    expect(ronda.map((x) => com(['descanso'], t, [x]))).toEqual([null, ...Array(3).fill('Sem descanso da madrugada')]);
    expect(com(['descanso'], ronda[0], [ronda[2]])).toBe('Sem descanso da madrugada');
    expect(com(['max_retiro', { valor: 2 }], t, [ronda[0]])).toBeNull();
    expect(com(['max_retiro', { valor: 2 }], t, ronda.slice(0, 2))).toBe('Passa de 2 escalas no retiro');
    expect(com(['max_dia', { valor: 1 }], t, [ronda[0]])).toBeNull();
    expect(com(['max_dia', { valor: 1 }], ronda[2], [ronda[0]])).toBe('Passa de 1 escala por dia');
    const exclui: Parameters<typeof novaRegra> = ['exclui', { escalaId: limpeza.id, outraEscalaId: noite.id }];
    expect(com(exclui, t, [ronda[0]])).toBe('Não combina com ronda');
    expect(com(exclui, ronda[0], [t])).toBe('Não combina com limpeza');
    expect(com(exclui, ronda[2], [ronda[0]])).toBeNull();
    // A ronda acaba às 7h e a limpeza começa às 8h.
    expect(com(['seguidas'], t, [ronda[3]])).toBeNull();
    expect(com(['seguidas'], ronda[1], [ronda[0]])).toBe('Dois momentos seguidos');
    const no = (dia: number, nome: string) => ({ escala: limpeza, turno: turnoDoMomento(dia, nome) });
    expect(com(['seguidas'], no(1, 'Lanche'), [no(1, 'Almoço')])).toBe('Dois momentos seguidos');
    expect(com(['seguidas'], no(1, 'Almoço'), [no(1, 'Café da manhã'), no(1, 'Jantar'), no(0, 'Manhã')])).toBeNull();
  });

  it('a regra de um ministério não vale para os outros, e as duas juntas somam', () => {
    const regras = [regra('braco', { tipo: 'max_retiro', valor: 1 }), novaRegra('max_retiro', { valor: 2 })];
    expect(impedimento(ana, t, [ronda[0]], { ...base, regras })).toBe('Passa de 1 escala no retiro');
    expect(impedimento(beto, t, [ronda[0]], { ...base, regras })).toBeNull();
  });

  it('sugere primeiro quem não repete e tem menos pontos, e diz por que os outros não podem', () => {
    const pessoas = equipe(6);
    const cheia: EscalasDoRetiro = { ...base, regras: [regra('secretaria', {})], escalas: [{ ...limpeza, turnos: [{ ...t.turno, quem: ['p0'] }] }, { ...noite, turnos: noite.turnos.map((x, i) => ({ ...x, quem: i === 1 ? ['p1'] : [] })) }] };
    const c = candidatos(turnosLigados(cheia)[0], cheia, pessoas);
    expect(c.podem.map((x) => [x.pessoa.id, x.pontos])).toEqual([['p4', 0], ['p5', 0], ['p1', 1]]);
    expect(c.naoPodem.map((x) => [x.pessoa.id, x.motivo])).toEqual([['p2', 'Secretaria fica fora das escalas'], ['p3', 'Secretaria fica fora das escalas']]);
  });
});
