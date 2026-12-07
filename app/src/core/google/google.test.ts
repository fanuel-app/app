import { afterEach, describe, expect, it, vi } from 'vitest';
import { prepararChave } from './chave';
import { esquecerToken, lerPlanilhaGoogle } from './planilhas';

/** Chave gerada na hora, só para o teste. */
async function chaveDeTeste() {
  const par = await crypto.subtle.generateKey({ name: 'RSASSA-PKCS1-v1_5', modulusLength: 2048, publicExponent: new Uint8Array([1, 0, 1]), hash: 'SHA-256' }, true, ['sign', 'verify']);
  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey('pkcs8', par.privateKey));
  const pem = `-----BEGIN ${'PRIVATE'} KEY-----\n${btoa(String.fromCharCode(...pkcs8))}\n-----END ${'PRIVATE'} KEY-----\n`;
  return { json: JSON.stringify({ type: 'service_account', client_email: 'teste@projeto.iam.gserviceaccount.com', private_key: pem, token_uri: 'https://exemplo.invalid' }), publica: par.publicKey };
}
afterEach(() => { vi.unstubAllGlobals(); esquecerToken(); });
const resposta = (corpo: unknown, status = 200) => new Response(JSON.stringify(corpo), { status });
const bytes = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

describe('Google', () => {
  it('recusa arquivo errado e guarda a chave sem poder ser lida de volta', async () => {
    await expect(prepararChave('oi')).rejects.toThrow(/não é a chave/);
    await expect(prepararChave('{"type":"outro"}')).rejects.toThrow(/conta de serviço/);
    const { json } = await chaveDeTeste();
    const c = await prepararChave(json);
    expect(c.chave.extractable).toBe(false);
    await expect(crypto.subtle.exportKey('pkcs8', c.chave)).rejects.toThrow();
  });

  it('assina certo, só para o Google, só leitura, e lê a aba do link', async () => {
    const { json, publica } = await chaveDeTeste();
    const c = await prepararChave(json);
    const urls: string[] = [];
    let jwt = '';
    vi.stubGlobal('fetch', async (u: string, o?: RequestInit) => {
      urls.push(u);
      if (u === 'https://oauth2.googleapis.com/token') { jwt = (o!.body as URLSearchParams).get('assertion')!; return resposta({ access_token: 't', expires_in: 3600 }); }
      if (u.includes('/values/')) return resposta({ values: [['Nome', 'Nascimento', 'Ok'], ['Ana Inventada', 40000, true]] });
      return resposta({ properties: { title: 'Inscrições' }, sheets: [{ properties: { sheetId: 0, title: 'Outra' } }, { properties: { sheetId: 9, title: "D'ávila" } }] });
    });
    const r = await lerPlanilhaGoogle(c, 'abc', 9);
    expect(r).toMatchObject({ nome: "Inscrições · D'ávila", planilha: { cabecalhos: ['Nome', 'Nascimento', 'Ok'], linhas: [['Ana Inventada', '40000', 'Sim']] } });
    expect(decodeURIComponent(urls[2])).toContain("values/'D''ávila'");
    expect(urls.every((u) => /^https:\/\/(oauth2|sheets)\.googleapis\.com\//.test(u))).toBe(true);
    const [h, p, s] = jwt.split('.');
    expect(await crypto.subtle.verify('RSASSA-PKCS1-v1_5', publica, bytes(s), new TextEncoder().encode(`${h}.${p}`))).toBe(true);
    expect(JSON.parse(new TextDecoder().decode(bytes(p))).scope).toMatch(/spreadsheets\.readonly$/);
  });

  it('explica os problemas em linguagem simples', async () => {
    const c = await prepararChave((await chaveDeTeste()).json);
    const com = (status: number, corpo: unknown) => vi.stubGlobal('fetch', async (u: string) => (u.includes('/token') ? resposta({ access_token: 't', expires_in: 3600 }) : resposta(corpo, status)));
    com(403, {}); await expect(lerPlanilhaGoogle(c, 'a', null)).rejects.toThrow(/compartilhada com teste@/);
    com(403, { reason: 'SERVICE_DISABLED' }); await expect(lerPlanilhaGoogle(c, 'a', null)).rejects.toThrow(/Sheets API/);
    com(404, {}); await expect(lerPlanilhaGoogle(c, 'a', null)).rejects.toThrow(/não encontrada/);
    vi.stubGlobal('fetch', async () => { throw new TypeError(); });
    await expect(lerPlanilhaGoogle(c, 'a', null)).rejects.toThrow(/internet/);
  });
});
