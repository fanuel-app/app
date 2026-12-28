// Chave da conta de serviço do Google, guardada SÓ neste aparelho (ADR-0007).
// O arquivo é lido uma vez. Guardamos a chave como CryptoKey não exportável: o navegador assina com ela,
// mas não devolve o conteúdo. Ela não vai para o banco, para o "Exportar tudo" nem para o código.

import { ErroAmigavel } from '../dados/tipos';

export interface ChaveGoogle { email: string; chave: CryptoKey }

const BANCO = 'fanuel-google';
const LOJA = 'chaves';

function abrir(): Promise<IDBDatabase> {
  return new Promise((ok, erro) => {
    const r = indexedDB.open(BANCO, 1);
    r.onupgradeneeded = () => r.result.createObjectStore(LOJA);
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
}
async function operar<T>(modo: IDBTransactionMode, f: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const db = await abrir();
  try {
    return await new Promise<T>((ok, erro) => {
      const tx = db.transaction(LOJA, modo);
      const r = f(tx.objectStore(LOJA));
      tx.oncomplete = () => ok(r.result as T);
      tx.onerror = () => erro(tx.error);
      tx.onabort = () => erro(tx.error);
    });
  } finally { db.close(); }
}

/** Confere o arquivo baixado do Google Cloud e prepara a chave para uso. */
export async function prepararChave(json: string): Promise<ChaveGoogle> {
  let d: { type?: string; client_email?: string; private_key?: string };
  try { d = JSON.parse(json); } catch { throw new ErroAmigavel('Este arquivo não é a chave do Google. Ele termina em .json.'); }
  if (d?.type !== 'service_account' || !d.private_key || !/^[^@\s]+@[^@\s]+\.gserviceaccount\.com$/.test(d.client_email ?? '')) {
    throw new ErroAmigavel('Este arquivo não é a chave de uma conta de serviço do Google.');
  }
  try {
    const bin = atob(d.private_key.replace(/-----[^-]+-----/g, '').replace(/\s+/g, ''));
    const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
    const chave = await crypto.subtle.importKey('pkcs8', bytes, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['sign']);
    return { email: d.client_email!, chave };
  } catch { throw new ErroAmigavel('A chave dentro deste arquivo está incompleta. Baixe o arquivo de novo.'); }
}

export const guardarChave = (c: ChaveGoogle) => operar<void>('readwrite', (s) => s.put(c, 'atual'));
export const lerChave = async () => (await operar<ChaveGoogle | undefined>('readonly', (s) => s.get('atual'))) ?? null;
export const esquecerChave = () => operar<void>('readwrite', (s) => s.delete('atual'));
