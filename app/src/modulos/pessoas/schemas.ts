// Regras da ficha da pessoa. O MESMO schema valida o formulário e cada linha da importação.
import { z } from 'zod';
import { hojeIso } from '../../core/datas';
import { digitos } from '../../core/importacao/texto';

/** CPF com os dois dígitos verificadores certos. */
export function cpfValido(cpf: string): boolean {
  const d = digitos(cpf);
  if (d.length !== 11 || /^(\d)\1{10}$/.test(d)) return false;
  const n = d.split('').map(Number);
  const dv = (k: number) => {
    const s = n.slice(0, k).reduce((acc, x, i) => acc + x * (k + 1 - i), 0);
    return ((s * 10) % 11) % 10;
  };
  return n[9] === dv(9) && n[10] === dv(10);
}

const opcional = <T extends z.ZodTypeAny>(s: T) => z.preprocess((v) => (typeof v === 'string' && v.trim() === '' ? null : v), s.nullish());

const telefone = opcional(z.string().regex(/^\d{10,11}$/, 'Use o celular com DDD, só números. Ex.: 31999998888'));
const email = opcional(z.string().email('Este e-mail parece incompleto. Ex.: nome@gmail.com'));

const esquemaResponsavel = z.object({
  nome: z.string().trim(),
  parentesco: opcional(z.string().trim()),
  telefone,
  email,
});

const esquemaPessoa = z.object({
  nome: z.string().trim().min(3, 'Escreva o nome completo.').refine((n) => n.split(/\s+/).length >= 2, 'Escreva nome e sobrenome.'),
  apelido: opcional(z.string().trim()),
  dataNascimento: opcional(z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida.')
    .refine((d) => d <= hojeIso(), 'A data de nascimento está no futuro.')
    .refine((d) => d >= '1930-01-01', 'Confira o ano de nascimento.')),
  telefone,
  genero: z.enum(['feminino', 'masculino']).nullish(),
  escola: opcional(z.string().trim()),
  bairro: opcional(z.string().trim()),
  rua: opcional(z.string().trim()),
  paroquia: opcional(z.string().trim()),
  batizado: z.boolean().nullish(),
  batismoParoquia: opcional(z.string().trim()),
  primeiraComunhao: z.boolean().nullish(),
  comunhaoParoquia: opcional(z.string().trim()),
  observacoes: opcional(z.string().trim()),
  cpf: opcional(z.string().refine(cpfValido, 'Este CPF não existe. Confira os números.')),
  responsaveis: z.array(esquemaResponsavel).max(2).optional(),
  consentimentoDados: z.boolean().nullish(),
  consentimentoImagem: z.boolean().nullish(),
});

export type ErrosPessoa = Partial<Record<string, string>>;

/** Valida e devolve os erros por campo (ex.: { nome: 'Escreva o nome completo.', 'responsaveis.0.telefone': '...' }). */
export function validarPessoa(dados: unknown): { ok: true; dados: z.infer<typeof esquemaPessoa> } | { ok: false; erros: ErrosPessoa } {
  const r = esquemaPessoa.safeParse(dados);
  if (r.success) return { ok: true, dados: r.data };
  const erros: ErrosPessoa = {};
  for (const e of r.error.issues) erros[e.path.join('.')] ??= e.message;
  return { ok: false, erros };
}
