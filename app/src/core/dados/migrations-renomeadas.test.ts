import { expect, it, vi } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { RepositorioPGliteLocal } from './pglite-local';

const SQL = import.meta.glob('../../../../db/migrations/*.sql', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;
const ID = '00000000-0000-4000-8000-000000000001';

// Como ficou o banco de quem abriu o carômetro antes de a migration da foto mudar de nome.
async function bancoComNomeAntigo(): Promise<PGlite> {
  const db = await PGlite.create();
  await db.exec(`create table _migrations (nome text primary key, aplicada_em timestamptz not null default now())`);
  for (const caminho of Object.keys(SQL).sort()) {
    const arquivo = caminho.split('/').pop()!;
    const fotoAjuste = arquivo === '20261218000002_foto_ajuste.sql';
    if (arquivo >= '20261218' && !fotoAjuste) continue;
    await db.exec(SQL[caminho]);
    await db.query(`insert into _migrations (nome) values ($1)`, [fotoAjuste ? '20261218000001_foto_ajuste.sql' : arquivo]);
  }
  await db.query(`insert into pessoas (id, nome, nome_busca, foto_zoom) values ($1, 'Pessoa Fictícia', 'pessoa ficticia', 2)`, [ID]);
  return db;
}

it('abre o banco que aplicou a migration da foto com o nome antigo, sem apagar nada', async () => {
  const db = await bancoComNomeAntigo();
  const abrir = vi.spyOn(PGlite, 'create').mockResolvedValueOnce(db as Awaited<ReturnType<typeof PGlite.create>>);
  await new RepositorioPGliteLocal().iniciar();
  abrir.mockRestore();
  const r = await db.query(`select nome, foto_zoom from pessoas where id = $1`, [ID]);
  expect(r.rows).toEqual([{ nome: 'Pessoa Fictícia', foto_zoom: 2 }]);
  // As migrations que vieram depois foram aplicadas.
  await expect(db.query(`select 1 from inscricoes`)).resolves.toBeDefined();
}, 60_000);
