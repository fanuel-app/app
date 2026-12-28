// Leitura de planilhas do Google com a conta de serviço. Só leitura: o escopo não permite escrever.
import { ErroAmigavel } from '../dados/tipos';
import { montar, type Planilha } from '../importacao/planilha';
import type { ChaveGoogle } from './chave';

const TOKEN = 'https://oauth2.googleapis.com/token'; // fixo de propósito: não usamos o endereço que vem no arquivo
const ESCOPO = 'https://www.googleapis.com/auth/spreadsheets.readonly';

/** `temporario`: vale tentar de novo sozinho (sem internet, Google ocupado). */
class ErroGoogle extends ErroAmigavel {
  temporario: boolean;
  constructor(m: string, temporario = false) { super(m); this.temporario = temporario; }
}

const b64url = (x: Uint8Array | string) => {
  const b = typeof x === 'string' ? new TextEncoder().encode(x) : x;
  return btoa(Array.from(b, (c) => String.fromCharCode(c)).join('')).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};

async function buscar(url: string, opcoes?: RequestInit): Promise<Response> {
  try { return await fetch(url, opcoes); } catch { throw new ErroGoogle('Sem conexão com o Google. Confira a internet.', true); }
}

let guardado: { email: string; token: string; ate: number } | null = null;
export const esquecerToken = () => { guardado = null; };

async function token(c: ChaveGoogle): Promise<string> {
  if (guardado && guardado.email === c.email && guardado.ate > Date.now() + 60_000) return guardado.token;
  const agora = Math.floor(Date.now() / 1000);
  const corpo = `${b64url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }))}.${b64url(JSON.stringify({ iss: c.email, scope: ESCOPO, aud: TOKEN, iat: agora, exp: agora + 3600 }))}`;
  const ass = await crypto.subtle.sign('RSASSA-PKCS1-v1_5', c.chave, new TextEncoder().encode(corpo));
  const r = await buscar(TOKEN, {
    method: 'POST',
    body: new URLSearchParams({ grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: `${corpo}.${b64url(new Uint8Array(ass))}` }),
  });
  if (r.status >= 500 || r.status === 429) throw new ErroGoogle('O Google está ocupado. Tente de novo em alguns minutos.', true);
  if (!r.ok) throw new ErroGoogle('O Google não aceitou a chave. Ela pode ter sido cancelada, ou a hora deste aparelho está errada.');
  const j = (await r.json()) as { access_token: string; expires_in: number };
  guardado = { email: c.email, token: j.access_token, ate: Date.now() + j.expires_in * 1000 };
  return j.access_token;
}

async function api<T>(c: ChaveGoogle, caminho: string): Promise<T> {
  const r = await buscar(`https://sheets.googleapis.com/v4/spreadsheets/${caminho}`, { headers: { Authorization: `Bearer ${await token(c)}` } });
  if (r.ok) return (await r.json()) as T;
  const corpo = await r.text();
  if (r.status === 401) { esquecerToken(); throw new ErroGoogle('A conexão com o Google expirou. Tente de novo.', true); }
  if (r.status === 403 && /SERVICE_DISABLED|accessNotConfigured/.test(corpo)) throw new ErroGoogle('Falta ligar a “Google Sheets API” no projeto do Google Cloud.');
  if (r.status === 403) throw new ErroGoogle(`Esta planilha ainda não foi compartilhada com ${c.email}. No Google Planilhas, toque em Compartilhar e inclua esse e-mail como Leitor.`);
  if (r.status === 404) throw new ErroGoogle('Planilha não encontrada. Confira o link.');
  if (r.status === 400 && /not supported/i.test(corpo)) throw new ErroGoogle('Este link é de um arquivo do Excel. No Google Planilhas, use Arquivo › Salvar como Planilhas Google e copie o link novo.');
  if (r.status === 429 || r.status >= 500) throw new ErroGoogle('O Google está ocupado. Tente de novo em alguns minutos.', true);
  throw new ErroGoogle('Não consegui ler a planilha.');
}

type Celula = string | number | boolean | null;
/** Datas vêm como número de dias, então não dependem do país configurado na planilha. */
const texto = (v: Celula) => (v == null ? '' : typeof v === 'boolean' ? (v ? 'Sim' : 'Não') : String(v));

export async function lerPlanilhaGoogle(c: ChaveGoogle, googleId: string, gid: number | null): Promise<{ nome: string; planilha: Planilha }> {
  const id = encodeURIComponent(googleId);
  const meta = await api<{ properties: { title: string }; sheets: { properties: { sheetId: number; title: string } }[] }>(c, `${id}?fields=properties.title,sheets.properties(sheetId,title)`);
  const aba = gid == null ? meta.sheets[0] : meta.sheets.find((s) => s.properties.sheetId === gid);
  if (!aba) throw new ErroGoogle('A aba desta planilha foi apagada. Abra a aba das respostas e copie o link de novo.');
  const titulo = aba.properties.title;
  const faixa = encodeURIComponent(`'${titulo.replace(/'/g, "''")}'`);
  const v = await api<{ values?: Celula[][] }>(c, `${id}/values/${faixa}?valueRenderOption=UNFORMATTED_VALUE&dateTimeRenderOption=SERIAL_NUMBER`);
  return { nome: `${meta.properties.title} · ${titulo}`, planilha: montar((v.values ?? []).map((l) => l.map(texto))) };
}
