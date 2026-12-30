// Cria uma planilha no Google Drive de quem está usando o app (ADR-0016).
// A permissão vale só para os arquivos que o próprio app criar. O acesso fica na memória e some ao fechar a página.
import { ErroAmigavel } from '../dados/tipos';
import { ID_DO_CLIENTE } from './cliente';

const SCRIPT = 'https://accounts.google.com/gsi/client';
const ESCOPO = 'https://www.googleapis.com/auth/drive.file';
const ENVIO = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=webViewLink';
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

interface Resposta { access_token?: string; expires_in?: number | string; scope?: string; error?: string }
interface Google {
  accounts: { oauth2: { initTokenClient: (c: { client_id: string; scope: string; callback: (r: Resposta) => void; error_callback: (e: { type: string }) => void }) => { requestAccessToken: () => void } } };
}
const google = () => (window as unknown as { google?: Google }).google;

let carregando: Promise<void> | null = null;
/** Busca o programa de entrada do Google. Chame ao abrir a tela: se demorar depois do toque, o navegador barra a janela. */
export function prepararGoogle(): Promise<void> {
  carregando ??= new Promise<void>((ok, erro) => {
    const s = document.createElement('script');
    s.src = SCRIPT;
    s.onload = () => ok();
    s.onerror = () => { s.remove(); carregando = null; erro(new ErroAmigavel('Sem conexão com o Google. Confira a internet.')); };
    document.head.append(s);
  });
  return carregando;
}

let guardado: { token: string; ate: number } | null = null;

async function pedirAcesso(): Promise<string> {
  if (guardado && guardado.ate > Date.now() + 60_000) return guardado.token;
  await prepararGoogle();
  const oauth = google()?.accounts.oauth2;
  if (!oauth) throw new ErroAmigavel('Não consegui abrir a entrada do Google. Recarregue a página e tente de novo.');
  const r = await new Promise<Resposta>((ok, erro) => oauth.initTokenClient({
    client_id: ID_DO_CLIENTE, scope: ESCOPO, callback: ok,
    error_callback: (e) => erro(new ErroAmigavel(e.type === 'popup_failed_to_open'
      ? 'O navegador bloqueou a janela do Google. Permita janelas para este site e tente de novo.'
      : 'A janela do Google foi fechada antes de terminar. Tente de novo.')),
  }).requestAccessToken());
  if (!r.access_token || !r.scope?.split(' ').includes(ESCOPO)) throw new ErroAmigavel('Sem a sua permissão no Google, não dá para criar a planilha. Tente de novo e autorize.');
  guardado = { token: r.access_token, ate: Date.now() + Number(r.expires_in ?? 0) * 1000 };
  return guardado.token;
}

/** Envia o arquivo .xlsx, que o Google transforma em planilha. Devolve o link dela. */
export async function criarPlanilhaGoogle(nome: string, arquivo: Uint8Array<ArrayBuffer>): Promise<string> {
  const token = await pedirAcesso();
  const limite = `fanuel-${crypto.randomUUID()}`;
  const dados = JSON.stringify({ name: nome, mimeType: 'application/vnd.google-apps.spreadsheet' });
  const corpo = new Blob([`--${limite}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${dados}\r\n--${limite}\r\nContent-Type: ${XLSX}\r\n\r\n`, arquivo, `\r\n--${limite}--`]);
  let r: Response;
  try {
    r = await fetch(ENVIO, { method: 'POST', headers: { Authorization: `Bearer ${token}`, 'Content-Type': `multipart/related; boundary=${limite}` }, body: corpo });
  } catch { throw new ErroAmigavel('Sem conexão com o Google. Confira a internet.'); }
  if (r.ok) return ((await r.json()) as { webViewLink: string }).webViewLink;
  const erro = await r.text();
  if (r.status === 401) { guardado = null; throw new ErroAmigavel('A conexão com o Google expirou. Tente de novo.'); }
  if (/SERVICE_DISABLED|accessNotConfigured/.test(erro)) throw new ErroAmigavel('Falta ligar a “Google Drive API” no projeto do Google Cloud.');
  if (/storageQuotaExceeded/.test(erro)) throw new ErroAmigavel('O Google Drive desta conta está cheio.');
  if (r.status === 429 || r.status >= 500) throw new ErroAmigavel('O Google está ocupado. Tente de novo em alguns minutos.');
  throw new ErroAmigavel('O Google não deixou criar a planilha. Tente de novo.');
}
