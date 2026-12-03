// Lê o link de uma planilha do Google: qual planilha e qual aba (ADR-0007).
export type LinkPlanilha = { ok: true; googleId: string; gid: number | null } | { ok: false; erro: string };

export function lerLinkPlanilha(texto: string): LinkPlanilha {
  const nao = (erro: string): LinkPlanilha => ({ ok: false, erro });
  let url: URL;
  try {
    const t = texto.trim();
    url = new URL(/^https?:\/\//i.test(t) ? t : `https://${t}`);
  } catch {
    return nao('Isto não parece um link. Copie o endereço que aparece no alto da planilha.');
  }
  if (url.hostname === 'forms.gle' || (url.hostname === 'docs.google.com' && url.pathname.startsWith('/forms/'))) {
    return nao('Este é o link do formulário. Abra o formulário, vá em Respostas › Ver no Planilhas e copie o link da planilha.');
  }
  if (url.hostname === 'drive.google.com') return nao('Este é um link do Drive. Abra a planilha e copie o endereço que aparece no alto dela.');
  if (url.hostname !== 'docs.google.com') return nao('Só funciona com planilhas do Google. O link começa com docs.google.com/spreadsheets.');
  if (/^\/spreadsheets\/(u\/\d+\/)?d\/e\//.test(url.pathname)) return nao('Este é o link de uma planilha publicada na web. Abra a planilha original e copie o link dela.');
  const m = /^\/spreadsheets\/(?:u\/\d+\/)?d\/([A-Za-z0-9_-]{20,})(?:\/|$)/.exec(url.pathname);
  if (!m) return nao('Este link não é de uma planilha. Abra a planilha e copie o endereço que aparece no alto dela.');
  const gid = /[#&?]gid=(\d+)/.exec(url.hash)?.[1] ?? /^\d+$/.exec(url.searchParams.get('gid') ?? '')?.[0];
  return { ok: true, googleId: m[1], gid: gid ? Number(gid) : null };
}
