// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { ehNucleo, gruposVisiveis, lerPerfilSalvo, PERFIS_DEMONSTRACAO, podeContarNosOnibus, podeCuidarDoTransporte, podeEditarCronograma, podeEditarEquipe, podeEditarEquipeDoRetiro, podeMontarFamilias, podeVerEquipeDoRetiro, podeMontarSalinhas, podeDistribuir, podeFazerChamada, podeUsarFiltros, podeVerEquipe, podeVerContatos, podeVerGrupo, podeVerObservacoes, rotuloPerfil, type Perfil } from './perfis';
import type { SlugGrupo } from '../dados/tipos';

describe('perfis', () => {
  it('coordenação geral de qualquer grupo é do Núcleo e vê todos os grupos', () => {
    const coord = { tipo: 'coord_geral', grupo: 'perse' } as const;
    expect(ehNucleo(coord)).toBe(true);
    expect(gruposVisiveis(coord)).toHaveLength(6);
    expect(podeUsarFiltros(coord)).toBe(true);
    expect(gruposVisiveis({ tipo: 'coord_geral_fanuel' })).toHaveLength(6);
    expect(ehNucleo({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'secretaria' })).toBe(false);
  });
  it('secretaria vê só o próprio grupo', () => {
    const p = { tipo: 'coord_ministerio', grupo: 'perse', ministerio: 'secretaria' } as const;
    expect(podeVerGrupo(p, 'perse')).toBe(true);
    expect(podeVerGrupo(p, 'crisma')).toBe(false);
  });
  it('o perfil antigo “Servo” não existe mais; quem tinha escolhido volta para a escolha do perfil', () => {
    localStorage.setItem('fanuel.perfil', JSON.stringify({ tipo: 'servo', grupo: 'perse' }));
    expect(lerPerfilSalvo()).toBeNull();
    localStorage.removeItem('fanuel.perfil');
  });
  it('secretaria vê contatos; coordenação de células não', () => {
    expect(podeVerContatos({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'secretaria' })).toBe(true);
    expect(podeVerContatos({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'celulas' })).toBe(false);
  });
  it('servos: o Núcleo e a Acolhida do grupo veem, a secretaria não; só a coordenação do próprio grupo (e a do Fanuel) altera', () => {
    const secretaria = { tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'secretaria' } as const;
    const crisma = { tipo: 'coord_geral', grupo: 'crisma' } as const;
    const acolhida = { tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'acolhida' } as const;
    expect(podeVerEquipe(secretaria, 'crisma')).toBe(false);
    expect(podeVerEquipe(crisma, 'crisma')).toBe(true);
    expect([podeVerEquipe(acolhida, 'crisma'), podeVerEquipe(acolhida, 'perse'), podeEditarEquipe(acolhida, 'crisma')]).toEqual([true, false, false]);
    // Inter e Acorda: Servos só para a coordenação
    expect(podeVerEquipe({ ...acolhida, grupo: 'inter' }, 'inter')).toBe(false);
    expect(podeVerEquipe(crisma, 'inter')).toBe(true);
    expect(podeEditarEquipe(secretaria, 'crisma')).toBe(false);
    expect(podeEditarEquipe(crisma, 'crisma')).toBe(true);
    expect(podeEditarEquipe(crisma, 'perse')).toBe(false);
    expect(podeEditarEquipe({ tipo: 'coord_geral_fanuel' }, 'perse')).toBe(true);
  });
  it('só a coordenação geral do próprio grupo e a do Fanuel editam o cronograma', () => {
    expect(podeEditarCronograma({ tipo: 'coord_geral', grupo: 'crisma' }, 'crisma')).toBe(true);
    expect(podeEditarCronograma({ tipo: 'coord_geral', grupo: 'crisma' }, 'goff')).toBe(false);
    expect(podeEditarCronograma({ tipo: 'coord_geral_fanuel' }, 'goff')).toBe(true);
    for (const ministerio of ['secretaria', 'acolhida', 'celulas'] as const) expect(podeEditarCronograma({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio }, 'crisma')).toBe(false);
  });
  it('rótulos usam o vocabulário do grupo', () => {
    expect(rotuloPerfil({ tipo: 'coord_geral_fanuel' })).toBe('Coordenação geral do Fanuel');
    expect(rotuloPerfil({ tipo: 'coord_geral', grupo: 'perse' })).toBe('Coordenação geral · Persê');
  });
  it('distribuir é só da coordenação da secretaria; o servo da secretaria faz o resto', () => {
    const servo = { tipo: 'servo_ministerio', grupo: 'crisma', ministerio: 'secretaria' } as const;
    const coordenacao = { ...servo, tipo: 'coord_ministerio' } as const;
    expect(podeDistribuir(coordenacao, 'crisma')).toBe(true);
    for (const p of [servo, { tipo: 'coord_geral', grupo: 'crisma' }, { tipo: 'coord_geral_fanuel' }, { ...coordenacao, grupo: 'perse' }] as const) expect(podeDistribuir(p, 'crisma')).toBe(false);
    expect(podeFazerChamada(servo, 'crisma')).toBe(true);
    expect(podeVerContatos(servo)).toBe(true);
    expect(podeVerGrupo(servo, 'perse')).toBe(false);
    expect(new Set(PERFIS_DEMONSTRACAO.map((p) => rotuloPerfil(p.perfil))).size).toBe(PERFIS_DEMONSTRACAO.length);
  });
  it('só a Secretaria da Crisma vê a aba Chamada (chamada e faltas)', () => {
    expect(podeFazerChamada({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'secretaria' }, 'crisma')).toBe(true);
    expect(podeFazerChamada({ tipo: 'coord_geral', grupo: 'crisma' }, 'crisma')).toBe(false);
    expect(podeFazerChamada({ tipo: 'coord_geral_fanuel' }, 'crisma')).toBe(false);
    expect(podeFazerChamada({ tipo: 'coord_ministerio', grupo: 'perse', ministerio: 'secretaria' }, 'perse')).toBe(false);
  });
});

describe('editar pessoas', () => {
  it('todas as coordenações gerais e a secretaria do próprio grupo editam; outros ministérios e a secretaria de outro grupo não', async () => {
    const { podeEditarPessoas } = await import('./perfis');
    expect(podeEditarPessoas({ tipo: 'coord_geral', grupo: 'crisma' }, 'crisma')).toBe(true);
    expect(podeEditarPessoas({ tipo: 'coord_geral', grupo: 'crisma' }, 'perse')).toBe(true);
    expect(podeEditarPessoas({ tipo: 'coord_geral_fanuel' }, 'goff')).toBe(true);
    expect(podeEditarPessoas({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'secretaria' }, 'crisma')).toBe(true);
    expect(podeEditarPessoas({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'acolhida' }, 'crisma')).toBe(false);
    expect(podeEditarPessoas({ tipo: 'coord_ministerio', grupo: 'perse', ministerio: 'secretaria' }, 'crisma')).toBe(false);
  });
});

describe('Dados', () => {
  it('coordenações gerais e coordenação da secretaria do próprio grupo; servos da secretaria e outros ministérios não', async () => {
    const { podeUsarDados, podeVerDados } = await import('./perfis');
    expect(podeUsarDados({ tipo: 'coord_geral', grupo: 'crisma' }, 'perse')).toBe(true);
    expect(podeUsarDados({ tipo: 'coord_geral_fanuel' }, 'goff')).toBe(true);
    expect(podeUsarDados({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'secretaria' }, 'crisma')).toBe(true);
    expect(podeUsarDados({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'secretaria' }, 'perse')).toBe(false);
    expect(podeVerDados({ tipo: 'servo_ministerio', grupo: 'crisma', ministerio: 'secretaria' })).toBe(false);
    expect(podeVerDados({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'acolhida' })).toBe(false);
  });
});

describe('marcar que saiu', () => {
  it('só a secretaria da Crisma', async () => {
    const { podeMarcarSaida } = await import('./perfis');
    expect(podeMarcarSaida({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'secretaria' }, 'crisma')).toBe(true);
    expect(podeMarcarSaida({ tipo: 'coord_geral', grupo: 'crisma' }, 'crisma')).toBe(false);
    expect(podeMarcarSaida({ tipo: 'coord_geral_fanuel' }, 'crisma')).toBe(false);
    expect(podeMarcarSaida({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'acolhida' }, 'crisma')).toBe(false);
    expect(podeMarcarSaida({ tipo: 'coord_ministerio', grupo: 'perse', ministerio: 'secretaria' }, 'perse')).toBe(false);
  });
  it('o painel e o aviso de saída ficam com a coordenação geral do próprio grupo, a do Fanuel e a secretaria', async () => {
    const { podeVerPresenca } = await import('./perfis');
    expect(podeVerPresenca({ tipo: 'coord_geral', grupo: 'goff' }, 'crisma')).toBe(false);
    expect(podeVerPresenca({ tipo: 'coord_geral_fanuel' }, 'crisma')).toBe(true);
  });
});

describe('salinhas', () => {
  const de = (ministerio: 'secretaria' | 'acolhida' | 'celulas') => ({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio }) as const;
  it('coordenação geral, Secretaria e Acolhida montam, e só onde há salinhas', () => {
    expect(podeMontarSalinhas({ tipo: 'coord_geral', grupo: 'crisma' }, 'crisma')).toBe(true);
    expect(podeMontarSalinhas({ tipo: 'coord_geral_fanuel' }, 'crisma')).toBe(true);
    expect(podeMontarSalinhas(de('secretaria'), 'crisma')).toBe(true);
    expect(podeMontarSalinhas(de('acolhida'), 'crisma')).toBe(true);
    expect(podeMontarSalinhas(de('celulas'), 'crisma')).toBe(false);
    expect(podeMontarSalinhas({ tipo: 'coord_geral', grupo: 'goff' }, 'crisma')).toBe(false);
    expect(podeMontarSalinhas({ tipo: 'coord_geral_fanuel' }, 'perse')).toBe(false);
  });
  it('a Acolhida lê as observações só do próprio grupo, sem ver os contatos', () => {
    expect(podeVerObservacoes(de('acolhida'), 'crisma')).toBe(true);
    expect(podeVerObservacoes(de('acolhida'), 'perse')).toBe(false);
    expect(podeVerContatos(de('acolhida'))).toBe(false);
    expect(podeVerObservacoes(de('celulas'), 'crisma')).toBe(false);
  });
});

it('equipe do retiro: a coordenação da secretaria monta, a Acolhida só vê, e o servo da secretaria não vê', () => {
  const pode = (p: Perfil, g: SlugGrupo = 'crisma') => [podeVerEquipeDoRetiro(p, g), podeEditarEquipeDoRetiro(p, g)];
  expect(pode({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'secretaria' })).toEqual([true, true]);
  expect(pode({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'secretaria' }, 'perse')).toEqual([false, false]);
  expect(pode({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'acolhida' })).toEqual([true, false]);
  expect(pode({ tipo: 'servo_ministerio', grupo: 'crisma', ministerio: 'secretaria' })).toEqual([false, false]);
  expect(pode({ tipo: 'coord_geral', grupo: 'crisma' })).toEqual([true, true]);
  expect(pode({ tipo: 'coord_geral', grupo: 'crisma' }, 'perse')).toEqual([true, false]);
  expect(pode({ tipo: 'coord_geral_fanuel' })).toEqual([true, true]);
});

it('famílias do retiro: a Acolhida também monta, além de quem monta a equipe', () => {
  const pode = (p: Perfil, g: SlugGrupo = 'crisma') => podeMontarFamilias(p, g);
  expect(pode({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'acolhida' })).toBe(true);
  expect(pode({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'acolhida' }, 'perse')).toBe(false);
  expect(pode({ tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'secretaria' })).toBe(true);
  expect(pode({ tipo: 'coord_geral', grupo: 'crisma' }, 'perse')).toBe(false);
  expect(pode({ tipo: 'servo_ministerio', grupo: 'crisma', ministerio: 'secretaria' })).toBe(false);
});

describe('ônibus do retiro', () => {
  const secretaria: Perfil = { tipo: 'servo_ministerio', grupo: 'crisma', ministerio: 'secretaria' };
  const acolhida: Perfil = { tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'acolhida' };
  it('servo da secretaria conta e marca a saída, mas não mexe nos ônibus nem nos carros', () => {
    expect([podeContarNosOnibus(secretaria, 'crisma'), podeCuidarDoTransporte(secretaria, 'crisma')]).toEqual([true, false]);
    expect(podeContarNosOnibus(secretaria, 'perse')).toBe(false);
  });
  it('a coordenação da Acolhida faz as duas coisas', () => {
    expect([podeContarNosOnibus(acolhida, 'crisma'), podeCuidarDoTransporte(acolhida, 'crisma')]).toEqual([true, true]);
  });
  it('a coordenação da célula não faz nenhuma', () => {
    const celulas: Perfil = { tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'celulas' };
    expect([podeContarNosOnibus(celulas, 'crisma'), podeCuidarDoTransporte(celulas, 'crisma')]).toEqual([false, false]);
  });
});
