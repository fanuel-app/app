import { expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { RepositorioPGliteLocal } from './pglite-local';

it('toda transação é copiada para o aparelho antes de terminar', async () => {
  const copia = vi.spyOn(PGlite.prototype, 'syncToFs');
  const repo = new RepositorioPGliteLocal();
  await repo.iniciar();
  copia.mockClear();
  const db = (repo as unknown as { db: PGlite }).db;
  let dentro = -1;
  await db.transaction(async (tx) => { await tx.query('select 1'); dentro = copia.mock.calls.length; });
  expect(copia.mock.calls.length).toBeGreaterThan(dentro);
  copia.mockRestore();
}, 60_000);
