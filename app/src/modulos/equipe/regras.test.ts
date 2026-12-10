import { describe, expect, it } from 'vitest';
import type { EquipeDoGrupo } from '../../core/dados/tipos';
import { resumo, secoes, vemMarcado } from './regras';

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
});
