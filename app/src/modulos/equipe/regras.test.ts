import { describe, expect, it } from 'vitest';
import type { EquipeDoGrupo } from '../../core/dados/tipos';
import { filtrarMontagem, passoDoAno, type Lista, resumo, secoes, vemMarcado } from './regras';

const min = (id: string, nome: string, encerrado = false) => ({ id, nome, tipo: 'outro', encerrado, fixo: false });
const membro = (id: string, pessoaId: string, ministerioId: string | null) => ({ id, pessoaId, nome: pessoaId, idade: 20, papel: 'servo' as const, ministerioId });

describe('regras da equipe', () => {
  const eq: EquipeDoGrupo = {
    ministerios: [min('a', 'Mídia'), min('b', 'Teatro', true), min('c', 'Música', true)],
    membros: [membro('1', 'ana', null), membro('2', 'ana2', 'a'), membro('3', 'bia', 'a'), membro('4', 'bia', 'c')],
  };
  it('põe "Sem ministério" primeiro e esconde encerrado vazio', () => {
    expect(secoes(eq).map((s) => s.nome)).toEqual(['Sem ministério', 'Mídia', 'Música (encerrado)']);
  });
  it('conta pessoas, não linhas', () => {
    expect(resumo(eq)).toEqual({ servos: 3, semMinisterio: 1, ministerios: 1 });
  });
  it('não marca quem foi recomendado pausar ou trocar de grupo', () => {
    const c = { pessoaId: 'x', nome: 'X', linhas: [], recomendacao: null };
    expect(vemMarcado(c)).toBe(true);
    expect(vemMarcado({ ...c, recomendacao: 'continuar' })).toBe(true);
    expect(vemMarcado({ ...c, recomendacao: 'pausar' })).toBe(false);
    expect(vemMarcado({ ...c, recomendacao: 'trocar_grupo' })).toBe(false);
  });
  it('filtra a montagem do ano por aba, equipe atual, grupo e nome', () => {
    const base = { idade: 20, conduziuCelula: false, novo: false, agora: [], antes: [] };
    const lista = [
      { ...base, pessoaId: '1', nome: 'Ana Lúcia', antes: [{ grupo: 'perse' as const, papel: 'servo' as const, recomendacao: null }] },
      { ...base, pessoaId: '2', nome: 'Davi', conduziuCelula: true, novo: true, antes: [{ grupo: 'crisma' as const, papel: 'servo' as const, recomendacao: null }] },
      { ...base, pessoaId: '3', nome: 'Rebeca', antes: [{ grupo: 'goff' as const, papel: 'servo' as const, recomendacao: null }], agora: [{ grupo: 'goff' as const, semMinisterio: true }] },
    ];
    const f = { listas: ['serviram'] as Lista[], busca: '', soSemEquipe: true, grupoAntes: 'todos' as const };
    expect(filtrarMontagem(lista, f).map((p) => p.pessoaId)).toEqual(['1']);
    expect(filtrarMontagem(lista, { ...f, soSemEquipe: false }).map((p) => p.pessoaId)).toEqual(['1', '3']);
    expect(filtrarMontagem(lista, { ...f, soSemEquipe: false, grupoAntes: 'goff' }).map((p) => p.pessoaId)).toEqual(['3']);
    expect(filtrarMontagem(lista, { ...f, listas: ['novos'] as Lista[] }).map((p) => p.pessoaId)).toEqual(['2']);
    expect(filtrarMontagem(lista, { ...f, busca: 'lucia' }).map((p) => p.pessoaId)).toEqual(['1']);
    // Mesma busca das outras telas: aceita letra errada.
    expect(filtrarMontagem(lista, { ...f, busca: 'Lucya' }).map((p) => p.pessoaId)).toEqual(['1']);
    expect(filtrarMontagem(lista, { ...f, listas: ['serviram', 'novos'] }).map((p) => p.pessoaId)).toEqual(['1', '2']);
    expect(filtrarMontagem(lista, { ...f, listas: ['filtro'], doFiltro: ['2', '3'], soSemEquipe: false }).map((p) => p.pessoaId)).toEqual(['2', '3']);
    expect(filtrarMontagem(lista, { ...f, listas: [] })).toEqual([]);
  });
  it('a página do Núcleo: começar em dezembro, montar até março, nada no resto do ano', () => {
    expect(passoDoAno(2026, new Date(2026, 11, 10), false)).toEqual({ acao: 'comecar', ano: 2027 });
    expect(passoDoAno(2026, new Date(2026, 11, 10), true)).toEqual({ acao: 'comecar', ano: 2027 });
    expect(passoDoAno(2027, new Date(2026, 11, 10), false)).toEqual({ acao: 'montar', ano: 2027 });
    // Sem prazo: o atalho fica até concluir a montagem.
    expect(passoDoAno(2027, new Date(2027, 5, 1), false)).toEqual({ acao: 'montar', ano: 2027 });
    expect(passoDoAno(2027, new Date(2027, 1, 1), true)).toBeNull();
    expect(passoDoAno(2026, new Date(2027, 1, 1), false)).toBeNull();
  });
});
