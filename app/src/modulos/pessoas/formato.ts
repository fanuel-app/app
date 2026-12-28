// Pequenos formatos e peças da área de Pessoas.
import { plural } from '../../core/plural';
/** "31999998888" → "(31) 99999-8888" */
export function formatarTelefone(t: string | null | undefined): string {
  if (!t) return '';
  const m = /^(\d{2})(\d{4,5})(\d{4})$/.exec(t);
  return m ? `(${m[1]}) ${m[2]}-${m[3]}` : t;
}

/** CPF mascarado: só os dígitos do meio aparecem ("***.982.247-**"). */
export function mascararCpf(c: string | null | undefined): string {
  if (!c || c.length !== 11) return '';
  return `***.${c.slice(3, 6)}.${c.slice(6, 9)}-**`;
}

/** "2009-03-05" → "05/03/2009" */
export function formatarData(d: string | null | undefined): string {
  if (!d) return '';
  const [a, m, dia] = d.split('-');
  return `${dia}/${m}/${a}`;
}

/** 1 → "1 ano"; 16 → "16 anos". */
export const formatarIdade = (i: number) => plural(i, 'ano', 'anos');

/** Código do arquivo → link que abre a foto no Drive (o mesmo que `lerDriveId` entende). */
export const linkDrive = (id: string | null) => (id ? `https://drive.google.com/file/d/${id}/view` : '');

/** Link de WhatsApp para um celular (abre a conversa, não envia nada). */
export const linkWhatsapp = (t: string) => `https://wa.me/55${t}`;
