// Perfis de acesso (docs/acessos/perfis-de-acesso.md).
// Fase A: o perfil é só simulado pelo "Ver como". Esconder um botão NÃO é segurança:
// na fase B a regra real fica no banco (RLS). Aqui decidimos apenas o que a tela mostra.
import { CONFIG, temInscricoes, temSalinhas } from '../dados/base';
import { GRUPOS, TURMA_DO_GRUPO, nomeDoGrupo, soServos, temChamada, type SlugGrupo } from '../dados/tipos';

// O Núcleo = todas as coordenações gerais dos grupos + o coordenador geral do Fanuel.
// Por isso não existe um perfil "Núcleo" separado: quem é coordenação geral de um grupo já é do Núcleo.
// Quem serve aparece na equipe, mas só as coordenações e os servos da secretaria entram no app.
export type Perfil =
  | { tipo: 'coord_geral_fanuel' }
  | { tipo: 'coord_geral'; grupo: SlugGrupo }
  | { tipo: 'coord_ministerio'; grupo: SlugGrupo; ministerio: 'secretaria' | 'celulas' | 'acolhida' }
  | { tipo: 'servo_ministerio'; grupo: SlugGrupo; ministerio: 'secretaria' };

export const PERFIS_DEMONSTRACAO: { perfil: Perfil; descricao: string }[] = [
  { perfil: { tipo: 'coord_geral', grupo: 'crisma' }, descricao: 'Tudo da Crisma e as páginas do Núcleo' },
  { perfil: { tipo: 'coord_geral_fanuel' }, descricao: 'Núcleo: todos os grupos, servos e filtros' },
  { perfil: { tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'secretaria' }, descricao: 'Chamada, faltas e distribuir os crismandos' },
  { perfil: { tipo: 'servo_ministerio', grupo: 'crisma', ministerio: 'secretaria' }, descricao: 'Chamada e faltas' },
  { perfil: { tipo: 'coord_ministerio', grupo: 'crisma', ministerio: 'acolhida' }, descricao: 'Salinhas, participantes, servos e retiros' },
  { perfil: { tipo: 'coord_ministerio', grupo: 'perse', ministerio: 'secretaria' }, descricao: 'Participantes e retiros do grupo' },
];

const NOME_COORDENACAO = { secretaria: 'Coordenação da secretaria', celulas: 'Células', acolhida: 'Acolhida' } as const;

export function rotuloPerfil(p: Perfil): string {
  switch (p.tipo) {
    case 'coord_geral_fanuel': return 'Coordenação geral do Fanuel';
    case 'coord_geral': return `Coordenação geral · ${nomeDoGrupo(p.grupo)}`;
    case 'coord_ministerio': return `${NOME_COORDENACAO[p.ministerio]} · ${nomeDoGrupo(p.grupo)}`;
    case 'servo_ministerio': return `Secretaria · ${nomeDoGrupo(p.grupo)}`;
  }
}

/** Papel curto mostrado no CabecalhoGrupo. */
export function papelNoGrupo(p: Perfil): string {
  switch (p.tipo) {
    case 'coord_geral_fanuel': return 'Coordenação geral do Fanuel';
    case 'coord_geral': return 'Coordenação geral';
    case 'coord_ministerio': return NOME_COORDENACAO[p.ministerio];
    case 'servo_ministerio': return 'Secretaria';
  }
}

/** Faz parte do Núcleo: coordenação geral de qualquer grupo ou coordenação geral do Fanuel. */
export function ehNucleo(p: Perfil): boolean {
  return p.tipo === 'coord_geral_fanuel' || p.tipo === 'coord_geral';
}

/** O Núcleo vê todos os grupos; os demais perfis, só o próprio. */
export function gruposVisiveis(p: Perfil): SlugGrupo[] {
  return ehNucleo(p) ? GRUPOS.map((g) => g.slug) : [(p as { grupo: SlugGrupo }).grupo];
}

export function podeVerGrupo(p: Perfil, grupo: SlugGrupo): boolean {
  return gruposVisiveis(p).includes(grupo);
}

/** Aba Chamada (fazer a chamada, acompanhar as faltas e registrar contatos): a Secretaria do grupo (coordenação e servos), e só em grupos que têm
 *  chamada (hoje, só a Crisma). As coordenações veem os números no Início e no painel (`podeVerPresenca`). */
export function podeFazerChamada(p: Perfil, grupo: SlugGrupo): boolean {
  return temChamada(grupo) && ehSecretariaDo(p, grupo);
}

/** Distribuir a turma entre a secretaria e trocar quem acompanha alguém: só a coordenação da secretaria do grupo. */
export function podeDistribuir(p: Perfil, grupo: SlugGrupo): boolean {
  return podeFazerChamada(p, grupo) && p.tipo === 'coord_ministerio';
}

/** Páginas do Núcleo (todos os grupos, Servos, Filtros prontos). */
export function podeUsarFiltros(p: Perfil): boolean {
  return ehNucleo(p);
}

/** Aba Financeiro (consolidado do grupo): a coordenação geral do grupo e a coordenação geral do Fanuel. */
export function podeVerFinanceiro(p: Perfil, grupo: SlugGrupo): boolean {
  return p.tipo === 'coord_geral_fanuel' || (p.tipo === 'coord_geral' && p.grupo === grupo);
}
/** Aba Orçamento (do próprio ministério): coordenação de ministério. */
export function podeFazerOrcamento(p: Perfil, grupo: SlugGrupo): boolean {
  return p.tipo === 'coord_ministerio' && p.grupo === grupo;
}

/** Contatos sensíveis (telefones, responsáveis, CPF mascarado): coordenações, secretaria e Núcleo. */
export function podeVerContatos(p: Perfil): boolean {
  return ehNucleo(p) || ehSecretaria(p);
}

/** Observações da ficha (podem falar de saúde): quem vê contatos, e a Acolhida do próprio grupo (participantes e equipe). */
export function podeVerObservacoes(p: Perfil, grupo: SlugGrupo): boolean {
  return podeVerContatos(p) || (p.tipo === 'coord_ministerio' && p.ministerio === 'acolhida' && p.grupo === grupo);
}

/** Secretaria: a coordenação dela e os servos. */
const ehSecretaria = (p: Perfil) => (p.tipo === 'coord_ministerio' || p.tipo === 'servo_ministerio') && p.ministerio === 'secretaria';
const ehSecretariaDo = (p: Perfil, grupo: SlugGrupo) => ehSecretaria(p) && p.tipo !== 'coord_geral_fanuel' && p.grupo === grupo;

const ehCoordSecretariaDo = (p: Perfil, grupo: SlugGrupo) => p.tipo === 'coord_ministerio' && ehSecretariaDo(p, grupo);

/** Criar, editar e apagar fichas e conferir repetidas: todas as coordenações gerais (o Núcleo), em qualquer grupo,
 *  e a secretaria do próprio grupo. */
export function podeEditarPessoas(p: Perfil, grupo: SlugGrupo): boolean {
  return ehNucleo(p) || ehSecretariaDo(p, grupo);
}

/** A tela Dados (importar arquivo, histórico, planilhas conectadas, cópia do app e apagar) do grupo:
 *  as coordenações gerais, em qualquer grupo, e a coordenação da secretaria do próprio grupo. Os servos da secretaria não entram. */
export function podeUsarDados(p: Perfil, grupo: SlugGrupo): boolean {
  return ehNucleo(p) || ehCoordSecretariaDo(p, grupo);
}
export const podeVerDados = (p: Perfil) => GRUPOS.some((g) => podeUsarDados(p, g.slug));

/** Marcar que saiu da turma (e voltar): só a secretaria do grupo, e só onde a turma é matrícula da Crisma. */
export function podeMarcarSaida(p: Perfil, grupo: SlugGrupo): boolean {
  return TURMA_DO_GRUPO[grupo] === 'matricula_crisma' && ehSecretariaDo(p, grupo);
}

/** Números de presença (painel do Início) e o aviso de quem saiu da turma: secretaria e coordenação geral do grupo, e coordenação geral do Fanuel. */
export function podeVerPresenca(p: Perfil, grupo: SlugGrupo): boolean {
  return temChamada(grupo) && (p.tipo === 'coord_geral_fanuel' || (p.tipo === 'coord_geral' && p.grupo === grupo) || ehSecretariaDo(p, grupo));
}

/** Inscrições (ver, decidir e mudar a regra de idade): secretaria e coordenação geral do grupo, e coordenação geral do Fanuel. */
export function podeVerInscricoes(p: Perfil, grupo: SlugGrupo): boolean {
  return temInscricoes(grupo) && (p.tipo === 'coord_geral_fanuel' || (p.tipo === 'coord_geral' && p.grupo === grupo) || ehSecretariaDo(p, grupo));
}

/** Montar as salinhas: coordenação geral do grupo, coordenação geral do Fanuel e os ministérios da configuração do grupo (Secretaria e Acolhida). */
export function podeMontarSalinhas(p: Perfil, grupo: SlugGrupo): boolean {
  if (!temSalinhas(grupo)) return false;
  if (p.tipo === 'coord_geral_fanuel') return true;
  return p.grupo === grupo && (p.tipo === 'coord_geral' || !!CONFIG[grupo].salinhas_montadas_por?.includes(p.ministerio));
}

/** Ver a aba Servos: as coordenações gerais (o Núcleo) e a Acolhida do próprio grupo (menos na Inter e no Acorda). A secretaria e as outras coordenações não veem. */
export function podeVerEquipe(p: Perfil, grupo: SlugGrupo): boolean {
  return ehNucleo(p) || (!soServos(grupo) && p.tipo === 'coord_ministerio' && p.ministerio === 'acolhida' && p.grupo === grupo);
}
/** Montar a equipe e os ministérios do grupo: coordenação geral do próprio grupo e coordenação geral do Fanuel. As outras coordenações gerais só veem. */
export function podeEditarEquipe(p: Perfil, grupo: SlugGrupo): boolean {
  return p.tipo === 'coord_geral_fanuel' || (p.tipo === 'coord_geral' && p.grupo === grupo);
}

/** Ver a equipe de um retiro: quem vê a aba Servos e a coordenação da secretaria do grupo. */
export function podeVerEquipeDoRetiro(p: Perfil, grupo: SlugGrupo): boolean {
  return podeVerEquipe(p, grupo) || ehCoordSecretariaDo(p, grupo);
}
/** Montar a equipe de um retiro: quem monta a equipe do grupo e a coordenação da secretaria. */
export function podeEditarEquipeDoRetiro(p: Perfil, grupo: SlugGrupo): boolean {
  return podeEditarEquipe(p, grupo) || ehCoordSecretariaDo(p, grupo);
}

/** Montar as famílias de um retiro: quem monta a equipe dele e a coordenação da Acolhida do grupo. */
export function podeMontarFamilias(p: Perfil, grupo: SlugGrupo): boolean {
  return podeEditarEquipeDoRetiro(p, grupo) || (p.tipo === 'coord_ministerio' && p.ministerio === 'acolhida' && p.grupo === grupo);
}

/** Configurar e montar as escalas de um retiro: os mesmos que montam as famílias. */
export const podeMontarEscalas = podeMontarFamilias;

/** Marcar o credenciamento de um retiro e dividir as mesas: os mesmos que cancelam uma inscrição. */
export const podeFazerCredenciamento = podeEditarPessoas;

/** Ônibus e carros de um retiro: os mesmos que montam as famílias. */
export const podeCuidarDoTransporte = podeMontarFamilias;

/** Contar quem entra num ônibus e marcar a saída: quem cuida do transporte e quem faz o credenciamento. */
export const podeContarNosOnibus = (p: Perfil, grupo: SlugGrupo): boolean => podeCuidarDoTransporte(p, grupo) || podeFazerCredenciamento(p, grupo);

/** Criar, mudar e apagar datas do Cronograma: só a coordenação geral do próprio grupo e a do Fanuel. Todos os perfis do grupo veem. */
export function podeEditarCronograma(p: Perfil, grupo: SlugGrupo): boolean {
  return p.tipo === 'coord_geral_fanuel' || (p.tipo === 'coord_geral' && p.grupo === grupo);
}

export function grupoInicial(p: Perfil): SlugGrupo | null {
  return p.tipo === 'coord_geral_fanuel' ? null : p.grupo;
}

const CHAVE = 'fanuel.perfil';
export function lerPerfilSalvo(): Perfil | null {
  try {
    const v = localStorage.getItem(CHAVE);
    if (!v) return null;
    const p = JSON.parse(v) as Perfil | { tipo: 'nucleo' } | { tipo: 'servo' };
    // Perfil antigo "Servo" do protótipo: não existe mais, então volta para a escolha do perfil.
    if (p.tipo === 'servo') return null;
    // Perfil antigo "Núcleo" do protótipo: hoje é a coordenação geral do Fanuel.
    return p.tipo === 'nucleo' ? { tipo: 'coord_geral_fanuel' } : (p as Perfil);
  } catch {
    return null;
  }
}
export function salvarPerfil(p: Perfil | null): void {
  try {
    if (p) localStorage.setItem(CHAVE, JSON.stringify(p));
    else localStorage.removeItem(CHAVE);
  } catch {
    /* navegador sem armazenamento: o perfil vale só nesta visita */
  }
}
