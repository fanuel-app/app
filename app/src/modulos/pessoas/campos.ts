// Como as colunas de uma planilha (respostas de Google Form) viram campos da ficha.
// O app reconhece sozinho os nomes mais comuns; a pessoa confere no passo 2 da importação.
import { digitos, normalizar, observacaoRelevante } from '../../core/importacao/texto';
import type { CampoConferido, DadoNaoLido, PessoaEntrada, RespostaInscricao, ResponsavelEntrada, TipoFormulario } from '../../core/dados/tipos';
import { cpfValido, validarPessoa } from './schemas';

export type CampoFicha =
  | 'nome' | 'apelido' | 'dataNascimento' | 'telefone' | 'cpf' | 'genero' | 'escola' | 'bairro' | 'rua' | 'paroquia' | 'observacoes' | 'foto'
  | 'sacramentos' | 'batizado' | 'batismoParoquia' | 'primeiraComunhao' | 'comunhaoParoquia'
  | 'resp1Nome' | 'resp1Parentesco' | 'resp1Telefone'
  | 'resp2Nome' | 'resp2Parentesco' | 'resp2Telefone'
  | 'consentimentoDados' | 'consentimentoImagem'
  | 'anoEscolar'
  /** Guardada na inscrição, com a pergunta original. Várias colunas podem ir para cá. */
  | 'resposta'
  | 'ignorar';

export const CAMPOS: { chave: Exclude<CampoFicha, 'ignorar' | 'resposta'>; rotulo: string; parte: string }[] = [
  { chave: 'nome', rotulo: 'Nome completo', parte: 'Pessoa' },
  { chave: 'apelido', rotulo: 'Como gosta de ser chamado', parte: 'Pessoa' },
  { chave: 'dataNascimento', rotulo: 'Data de nascimento', parte: 'Pessoa' },
  { chave: 'telefone', rotulo: 'Celular', parte: 'Pessoa' },
  { chave: 'cpf', rotulo: 'CPF', parte: 'Pessoa' },
  { chave: 'genero', rotulo: 'Gênero', parte: 'Pessoa' },
  { chave: 'escola', rotulo: 'Escola', parte: 'Pessoa' },
  { chave: 'bairro', rotulo: 'Bairro', parte: 'Pessoa' },
  { chave: 'rua', rotulo: 'Rua e número', parte: 'Pessoa' },
  { chave: 'paroquia', rotulo: 'Paróquia', parte: 'Pessoa' },
  { chave: 'observacoes', rotulo: 'Observações', parte: 'Pessoa' },
  { chave: 'foto', rotulo: 'Foto (link do Drive)', parte: 'Pessoa' },
  { chave: 'sacramentos', rotulo: 'Batismo e Primeira Comunhão (uma resposta)', parte: 'Sacramentos' },
  { chave: 'batizado', rotulo: 'É batizado', parte: 'Sacramentos' },
  { chave: 'batismoParoquia', rotulo: 'Paróquia do batismo', parte: 'Sacramentos' },
  { chave: 'primeiraComunhao', rotulo: 'Fez a Primeira Comunhão', parte: 'Sacramentos' },
  { chave: 'comunhaoParoquia', rotulo: 'Paróquia da Primeira Comunhão', parte: 'Sacramentos' },
  { chave: 'resp1Nome', rotulo: 'Nome', parte: 'Responsável 1' },
  { chave: 'resp1Parentesco', rotulo: 'Parentesco', parte: 'Responsável 1' },
  { chave: 'resp1Telefone', rotulo: 'Celular', parte: 'Responsável 1' },
  { chave: 'resp2Nome', rotulo: 'Nome', parte: 'Responsável 2' },
  { chave: 'resp2Parentesco', rotulo: 'Parentesco', parte: 'Responsável 2' },
  { chave: 'resp2Telefone', rotulo: 'Celular', parte: 'Responsável 2' },
  { chave: 'consentimentoDados', rotulo: 'Autoriza o uso dos dados', parte: 'Autorizações' },
  { chave: 'consentimentoImagem', rotulo: 'Autoriza o uso de imagem', parte: 'Autorizações' },
  { chave: 'anoEscolar', rotulo: 'Ano escolar', parte: 'Inscrição' },
];

/** Campos que fazem sentido em cada formulário. Sacramentos e ano escolar são só da inscrição no grupo. */
export const camposDoTipo = (tipo: TipoFormulario) =>
  (tipo === 'turma' ? CAMPOS : CAMPOS.filter((c) => c.parte !== 'Sacramentos' && c.chave !== 'anoEscolar'));

export const ROTULO_RESPOSTA = 'Guardar como resposta da inscrição';
/** Explicação curta das duas opções que não são campo da ficha. */
export const TEXTO_COLUNAS = `“${ROTULO_RESPOSTA}” aparece na ficha, com a pergunta do formulário. “Não importar” fica de fora.`;

export const rotuloCampo = (c: CampoFicha) => {
  if (c === 'ignorar') return 'Não importar';
  if (c === 'resposta') return ROTULO_RESPOSTA;
  const x = CAMPOS.find((k) => k.chave === c)!;
  return x.parte === 'Pessoa' || x.parte === 'Sacramentos' || x.parte === 'Inscrição' ? x.rotulo : `${x.parte}: ${x.rotulo}`;
};

/** As colunas da planilha, normalizadas: identifica "o mesmo formulário" para lembrar o mapeamento. */
export const assinatura = (cabecalhos: string[]) => cabecalhos.map(normalizar).join('|');

const tem = (h: string, ...partes: string[]) => partes.some((p) => h.includes(p));

/** Adivinha o campo de uma coluna pelo nome dela. O que não é da ficha fica como resposta da inscrição. */
export function reconhecer(cabecalho: string): CampoFicha {
  const h = ` ${normalizar(cabecalho)} `;
  if (tem(h, 'carimbo', 'timestamp', 'data hora', 'comprovante', 'foto', 'certidao', 'pagamento')) {
    if (tem(h, 'autoriz', 'consent', 'uso de imagem') && tem(h, 'imagem', 'foto')) return 'consentimentoImagem';
    // Foto da pessoa (upload no Form). Comprovante e certidão ficam de fora mesmo se falarem em foto.
    return tem(h, 'foto') && !tem(h, 'comprovante', 'certidao', 'pagamento') ? 'foto' : 'ignorar';
  }
  // Só conta como autorização se falar de dados ou de imagem. "Concordo com o limite de faltas" é compromisso, não autorização de dados.
  if (tem(h, 'autoriz', 'consent', 'lgpd', 'concordo', 'termo', 'ciente', 'compromet', 'veracidade', 'declaro')) {
    if (tem(h, 'imagem', 'video')) return 'consentimentoImagem';
    return tem(h, 'lgpd', ' dados ') ? 'consentimentoDados' : 'ignorar';
  }

  const batismo = tem(h, 'batism', 'batiz');
  const comunhao = tem(h, 'eucarist', 'comunhao');
  if (batismo || comunhao) {
    if (tem(h, 'paroquia', 'igreja ')) return batismo && !comunhao ? 'batismoParoquia' : comunhao && !batismo ? 'comunhaoParoquia' : 'ignorar';
    if (batismo && comunhao) return 'sacramentos';
    return batismo ? 'batizado' : 'primeiraComunhao';
  }
  const responsavel = tem(h, 'respons', ' mae ', ' pai ', 'genitor');
  if (responsavel) {
    const n = tem(h, ' 2 ', '2)', 'segundo', ' pai ') ? 2 : 1;
    if (tem(h, 'parentesco', 'grau', 'relacao')) return `resp${n}Parentesco`;
    if (tem(h, 'mail')) return 'ignorar'; // o app não guarda e-mail de ninguém
    if (tem(h, 'celular', 'telefone', 'whats', 'contato', 'fone')) return `resp${n}Telefone`;
    if (tem(h, 'nome') || h.trim().split(' ').length <= 3) return `resp${n}Nome`;
    return 'ignorar';
  }
  if (tem(h, 'nascimento', 'data de nasc', 'aniversario')) return 'dataNascimento';
  // Antes de "escola": "ano escolar" também contém "escola".
  if (tem(h, 'ano escolar', ' serie ', 'ano que cursa', 'ano que esta cursando', 'ano da escola', 'ano na escola', 'escolaridade')) return 'anoEscolar';
  if (tem(h, ' cpf ')) return 'cpf';
  if (tem(h, 'mail')) return 'ignorar';
  if (tem(h, 'celular', 'telefone', 'whats', 'fone')) return 'telefone';
  if (tem(h, 'apelido', 'gosta de ser chamad', 'nome social')) return 'apelido';
  if (tem(h, ' sexo ', 'genero')) return 'genero';
  if (tem(h, 'escola', 'colegio')) return 'escola';
  if (tem(h, 'bairro')) return 'bairro';
  if (tem(h, ' rua ', 'endereco', 'logradouro')) return 'rua';
  if (tem(h, 'paroquia')) return 'paroquia';
  if (tem(h, 'observ')) return 'observacoes';
  if (tem(h, ' nome ') || h === ' crismando ') return 'nome';
  return 'resposta';
}

/** Mapeamento inicial: o lembrado (mesmas colunas de antes) ou o reconhecido. Cada campo só uma vez. */
export function mapearColunas(cabecalhos: string[], lembrado?: Record<string, string> | null, tipo: TipoFormulario = 'turma'): Record<string, CampoFicha> {
  const usados = new Set<CampoFicha>();
  const validos = new Set<string>(camposDoTipo(tipo).map((k) => k.chave));
  const mapa: Record<string, CampoFicha> = {};
  for (const c of cabecalhos) {
    const salvo = lembrado?.[c];
    // Campo lembrado que não existe mais (ex.: e-mail) é reconhecido de novo.
    let campo = salvo && (salvo === 'ignorar' || salvo === 'resposta' || CAMPOS.some((k) => k.chave === salvo)) ? (salvo as CampoFicha) : reconhecer(c);
    // Campo que não é deste formulário (ex.: sacramentos numa inscrição de retiro) fica como resposta.
    if (campo !== 'ignorar' && campo !== 'resposta' && !validos.has(campo)) campo = 'resposta';
    if (campo !== 'ignorar' && campo !== 'resposta' && usados.has(campo)) campo = 'resposta';
    usados.add(campo);
    mapa[c] = campo;
  }
  return mapa;
}

// ---------------- Conversão dos valores ----------------

/** Aceita 05/03/2009, 5/3/09, 2009-03-05 e o número de dias do Excel. Devolve AAAA-MM-DD. */
export function lerData(v: string): string | null {
  const s = v.trim();
  if (!s) return null;
  let a: number, m: number, d: number;
  let r = /^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2}|\d{4})(?:\s.*)?$/.exec(s);
  if (r) {
    d = +r[1]; m = +r[2]; a = +r[3];
    if (a < 100) a += a > new Date().getFullYear() % 100 ? 1900 : 2000;
  } else if ((r = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(s))) {
    a = +r[1]; m = +r[2]; d = +r[3];
  } else if (/^\d{4,5}(\.\d+)?$/.test(s)) {
    const dt = new Date(Date.UTC(1899, 11, 30) + Math.floor(+s) * 86400000); // data do Excel
    return dt.toISOString().slice(0, 10);
  } else return null;
  const dt = new Date(Date.UTC(a, m - 1, d));
  if (dt.getUTCFullYear() !== a || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  return dt.toISOString().slice(0, 10);
}

/** Só dígitos, sem +55 e sem 0 do DDD. */
export function lerTelefone(v: string): string | null {
  let d = digitos(v);
  if (!d) return null;
  if ((d.length === 12 || d.length === 13) && d.startsWith('55')) d = d.slice(2);
  if (d.length === 11 && d.startsWith('0')) d = d.slice(1);
  if (d.length === 12 && d.startsWith('0')) d = d.slice(1);
  return d;
}

/**
 * Código do arquivo no Drive, a partir do link do upload do Form (open?id=…, uc?id=…, /file/d/…/view).
 * Com vários links, vale o primeiro. Link que não é do Drive: null.
 */
export function lerDriveId(v: string): string | null {
  const link = v.split(/[\s,;]+/).find((x) => /^https?:\/\//i.test(x));
  if (!link || !/^https?:\/\/(drive|docs)\.google\.com\//i.test(link)) return null;
  const r = /[?&]id=([\w-]{10,})/.exec(link) ?? /\/d\/([\w-]{10,})/.exec(link);
  return r ? r[1] : null;
}

/** Só dígitos. Planilhas costumam perder o zero da frente: completa até 11. */
export function lerCpf(v: string): string | null {
  const d = digitos(v);
  if (!d) return null;
  return d.length >= 9 && d.length < 11 ? d.padStart(11, '0') : d;
}

export function lerSimNao(v: string): boolean | null {
  const s = normalizar(v);
  if (!s) return null;
  if (/^(nao|n|no|false|0)\b/.test(s) || s.includes('nao autorizo') || s.includes('nao concordo')) return false;
  if (/^(sim|s|yes|true|1|x|ok)\b/.test(s) || /autorizo|concordo|aceito|li e/.test(s)) return true;
  return null;
}

function lerGenero(v: string): 'feminino' | 'masculino' | null {
  const s = normalizar(v);
  if (/^(f|fem|feminino|mulher|menina)/.test(s)) return 'feminino';
  if (/^(m|masc|masculino|homem|menino)/.test(s)) return 'masculino';
  return null;
}

/** Resposta única sobre os dois sacramentos: "ambos", "apenas o Batismo" ou "não recebeu". */
function lerSacramentos(v: string): { batizado: boolean; primeiraComunhao: boolean } | null {
  const s = normalizar(v);
  if (/ambos|os dois/.test(s)) return { batizado: true, primeiraComunhao: true };
  if (/(apenas|somente|so) o batismo/.test(s)) return { batizado: true, primeiraComunhao: false };
  if (/^nao recebeu o batismo/.test(s)) return { batizado: false, primeiraComunhao: false };
  return null;
}

/** "MARIA DA SILVA" ou "maria da silva" → "Maria da Silva". Nomes já com maiúsculas e minúsculas ficam como estão. */
export function arrumarNome(v: string): string {
  const s = v.trim().replace(/\s+/g, ' ');
  if (s !== s.toUpperCase() && s !== s.toLowerCase()) return s;
  return s.toLowerCase().split(' ').map((p) => (['da', 'de', 'do', 'das', 'dos', 'e'].includes(p) ? p : p.charAt(0).toUpperCase() + p.slice(1))).join(' ');
}

export interface LinhaConvertida {
  linha: number;
  dados: PessoaEntrada;
  /** Avisos em linguagem simples. A linha ainda pode ser importada sem o campo com problema. */
  avisos: string[];
  /** Data, celular ou CPF que a pessoa escreveu e não deu para aproveitar. */
  lidos: DadoNaoLido[];
  /** Erro que impede importar a linha (ex.: sem nome). */
  erro: string | null;
  /** O que fica na inscrição, fora da ficha (ano escolar e as outras perguntas). */
  respostas: RespostaInscricao[];
}

/** Converte uma linha da planilha para o formato da ficha, com avisos do que não deu para ler. */
export function converterLinha(valores: string[], cabecalhos: string[], mapa: Record<string, CampoFicha>, linha: number): LinhaConvertida {
  const v: Partial<Record<CampoFicha, string>> = {};
  const respostas: RespostaInscricao[] = [];
  cabecalhos.forEach((c, i) => {
    const campo = mapa[c];
    const valor = valores[i]?.trim();
    if (!campo || campo === 'ignorar' || !valor) return;
    if (campo === 'anoEscolar') respostas.push({ campo: 'ano_escolar', pergunta: c.trim(), resposta: valor });
    else if (campo === 'resposta') respostas.push({ campo: null, pergunta: c.trim(), resposta: valor });
    else v[campo] = valor;
  });
  const avisos: string[] = [];
  const lidos: DadoNaoLido[] = [];
  const naoLeu = (campo: CampoConferido) => { if (v[campo] && !lidos.some((x) => x.campo === campo)) lidos.push({ campo, valor: v[campo] }); };
  const d: PessoaEntrada = { nome: v.nome ? arrumarNome(v.nome) : '' };
  if (v.apelido) d.apelido = v.apelido;
  if (v.dataNascimento) {
    d.dataNascimento = lerData(v.dataNascimento);
    if (!d.dataNascimento) { avisos.push(`Não entendi a data de nascimento "${v.dataNascimento}".`); naoLeu('dataNascimento'); }
  }
  const fone = (campo: 'telefone' | 'resp1Telefone' | 'resp2Telefone', quem: string) => {
    const t = v[campo] ? lerTelefone(v[campo]!) : null;
    if (t && !/^\d{10,11}$/.test(t)) { avisos.push(`O celular ${quem}"${v[campo]}" não tem DDD + número.`); naoLeu(campo); return null; }
    return t;
  };
  d.telefone = fone('telefone', '');
  if (v.cpf) {
    const c = lerCpf(v.cpf);
    if (c && cpfValido(c)) d.cpf = c;
    else { avisos.push(`O CPF "${v.cpf}" não existe. A ficha entra sem CPF.`); naoLeu('cpf'); }
  }
  if (v.genero) d.genero = lerGenero(v.genero);
  if (v.foto) {
    d.fotoDriveId = lerDriveId(v.foto);
    if (!d.fotoDriveId) avisos.push('O link da foto não é do Google Drive. A ficha entra sem foto.');
  }
  for (const k of ['escola', 'bairro', 'rua', 'paroquia', 'batismoParoquia', 'comunhaoParoquia'] as const) if (v[k]) d[k] = v[k];
  const observacoes = observacaoRelevante(v.observacoes);
  if (observacoes) d.observacoes = observacoes;
  if (v.sacramentos) {
    const s = lerSacramentos(v.sacramentos);
    if (s) Object.assign(d, s);
    else avisos.push(`Não entendi a resposta sobre os sacramentos: "${v.sacramentos}".`);
  }
  // Coluna própria de cada sacramento vale mais que a resposta única.
  for (const k of ['batizado', 'primeiraComunhao'] as const) {
    const r = v[k] ? lerSimNao(v[k]!) : null;
    if (r != null) d[k] = r;
  }
  const responsaveis: ResponsavelEntrada[] = [];
  for (const n of [1, 2] as const) {
    const nome = v[`resp${n}Nome`];
    if (!nome) continue;
    responsaveis.push({
      nome: arrumarNome(nome), parentesco: v[`resp${n}Parentesco`] ?? null,
      telefone: fone(`resp${n}Telefone`, `do responsável ${n} `),
    });
  }
  if (responsaveis.length) d.responsaveis = responsaveis;
  if (v.consentimentoDados) d.consentimentoDados = lerSimNao(v.consentimentoDados);
  if (v.consentimentoImagem) d.consentimentoImagem = lerSimNao(v.consentimentoImagem);

  // Validação final com o mesmo schema do formulário. Campo com problema sai da linha (com aviso); sem nome, a linha não entra.
  let erro: string | null = null;
  const r = validarPessoa(d);
  if (!r.ok) {
    for (const [campo, msg] of Object.entries(r.erros)) {
      if (campo === 'nome') { erro = v.nome ? `Nome incompleto: "${v.nome}".` : 'Linha sem nome.'; continue; }
      avisos.push(msg!);
      const [raiz, i, sub] = campo.split('.');
      if (raiz === 'dataNascimento') naoLeu('dataNascimento');
      if (raiz === 'responsaveis' && d.responsaveis) (d.responsaveis[+i] as unknown as Record<string, unknown>)[sub] = null;
      else (d as unknown as Record<string, unknown>)[raiz] = null;
    }
  }
  return { linha, dados: d, avisos, lidos, erro, respostas };
}
