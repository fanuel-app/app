import { describe, expect, it } from 'vitest';
import { RepositorioPGliteLocal } from '../../core/dados/pglite-local';
import { converterLinha, mapearColunas } from './campos';
import { MODELO_RETIRO } from './modelo-retiro';

describe('modelo de formulário de retiro', () => {
  const cab = ['Carimbo de data/hora', ...MODELO_RETIRO.map((p) => p.pergunta)];

  it('o app reconhece cada pergunta do modelo sozinho', () => {
    const m = mapearColunas(cab, null, 'retiro');
    expect(m['Carimbo de data/hora']).toBe('ignorar');
    for (const p of MODELO_RETIRO) expect([p.pergunta, m[p.pergunta]]).toEqual([p.pergunta, p.campo]);
  });

  it('numa inscrição de retiro, sacramentos e ano escolar viram resposta da inscrição', () => {
    const m = mapearColunas(['Nome completo', 'É batizado?', 'Ano escolar'], null, 'retiro');
    expect(m).toEqual({ 'Nome completo': 'nome', 'É batizado?': 'resposta', 'Ano escolar': 'resposta' });
    expect(mapearColunas(['É batizado?'], null, 'turma')['É batizado?']).toBe('batizado');
  });

  it('conecta a um retiro novo, criado junto, importa uma resposta inventada e desfaz', async () => {
    const m = mapearColunas(cab, null, 'retiro');
    const valores = ['x', 'Pessoa Inventada Retiro', '', '01/02/2010', '(31) 90000-1111', '', 'Feminino', 'Centro', '', 'Persê', '', 'Nenhuma', 'Mãe Inventada', 'Mãe', '31900002222', '', '', 'Sim', 'Não', ''];
    const l = converterLinha(valores, cab, m, 2);
    expect(l.erro).toBeNull();
    expect(l.respostas.map((r) => r.pergunta)).toEqual(['Participa de qual grupo do Fanuel?', 'Alergia, restrição alimentar ou remédio de uso contínuo']);

    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    await repo.conectarPlanilha({
      grupo: 'perse', ano: 2027, nome: 'x', googleId: 'x', gid: 0, mapeamento: {}, tipo: 'retiro', retiro: null,
      retiroNovo: { nome: 'Retiro Inventado', data: '2027-04-10', tipo: 'participante' },
    });
    const eventoId = (await repo.planilhasConectadas('perse'))[0].retiro!.eventoId;
    const r = await repo.importar({
      grupo: 'perse', ano: 2027, arquivo: 'x', assinatura: 'x', mapeamento: {}, tipo: 'retiro', retiro: { eventoId, tipo: 'participante' },
      linhas: [{ linha: 2, dados: l.dados, decisao: { tipo: 'nova' }, respostas: l.respostas }],
    });
    expect(r).toMatchObject({ tipo: 'retiro', retiro: 'Retiro Inventado', criadas: 1 });
    expect((await repo.retiros()).find((x) => x.nome === 'Retiro Inventado')).toMatchObject({ participantes: 1, ano: 2027 });
    await repo.desfazerImportacao(r.id);
    expect((await repo.retiros()).find((x) => x.nome === 'Retiro Inventado')).toMatchObject({ participantes: 0 });
  }, 120_000);

  it('inscrição de servos põe a pessoa na equipe do ano, sem ministério', async () => {
    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    const r = await repo.importar({
      grupo: 'goff', ano: 2027, arquivo: 'x', assinatura: 'x', mapeamento: {}, tipo: 'servos',
      linhas: [{ linha: 2, dados: { nome: 'Servo Inventado Silva' }, decisao: { tipo: 'nova' } }],
    });
    expect(r.tipo).toBe('servos');
    const [p] = await repo.pessoasDoGrupo('goff', 2027);
    expect(p.vinculos).toEqual(['equipe']);
    await repo.desfazerImportacao(r.id);
    expect(await repo.pessoasDoGrupo('goff', 2027)).toEqual([]);
  }, 120_000);
});
