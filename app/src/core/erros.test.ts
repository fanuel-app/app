import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { prepararChave } from './google/chave';
import { lerArquivo } from './importacao/planilha';
import { RepositorioPGliteLocal } from './dados/pglite-local';
import { ErroAmigavel } from './dados/tipos';
import { textoDoErro } from './erros';

const falha = (p: Promise<unknown>) => p.then(() => { throw new Error('devia ter falhado'); }, (e: unknown) => e);

describe('texto de erro na tela', () => {
  beforeEach(() => { vi.spyOn(console, 'error').mockImplementation(() => {}); });
  afterEach(() => { vi.restoreAllMocks(); });

  it('mostra as mensagens nossas e troca as técnicas pela frase padrão', () => {
    expect(textoDoErro(new ErroAmigavel('Já existe um encontro nesse dia.'), 'Tente de novo.')).toBe('Já existe um encontro nesse dia.');
    expect(textoDoErro(new RangeError('Offset is outside the bounds of the DataView'), 'Tente de novo.')).toBe('Tente de novo.');
    expect(textoDoErro('x')).toMatch(/Não consegui salvar/);
  });

  it('as explicações da leitura de arquivos, do Google e dos dados continuam chegando à tela', async () => {
    const repo = new RepositorioPGliteLocal();
    await repo.iniciar();
    const encontro = { tipo: 'encontro', grupo: 'crisma', ano: 2026, data: '2026-03-01', formato: 'pregacao', nome: 'Encontro de domingo', conteudo: null } as const;
    const id = await repo.salvarData(encontro);
    const pessoa = await repo.criarPessoa({ nome: 'Pessoa Inventada' }, 'crisma', 2026);
    await repo.marcarPresencas(id, [{ pessoaId: pessoa, status: 'presente', motivo: null }]);
    const casos: [Promise<unknown>, RegExp][] = [
      [repo.salvarData(encontro), /Já existe um encontro/],
      [repo.apagarData(id), /já tem chamada/],
      [repo.voltarParaTurma(crypto.randomUUID(), 'crisma', 2026), /não está na turma/],
      [repo.desfazerImportacao(crypto.randomUUID()), /Importação não encontrada/],
      [lerArquivo(new File([''], 'vazia.csv')), /está vazia/],
      [lerArquivo(new File(['x'], 'antiga.xls')), /salve como .xlsx ou .csv/],
      [prepararChave('isto não é uma chave'), /não é a chave do Google/],
    ];
    for (const [p, texto] of casos) expect(textoDoErro(await falha(p), 'genérica')).toMatch(texto);
  }, 60_000);
});
