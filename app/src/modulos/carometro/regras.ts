// Regras do carômetro, sem tela: quem aparece, como separar em seções e o endereço da miniatura no Drive.
import type { FotoAjuste, PessoaCarometro } from '../../core/dados/tipos';

export type Separacao = 'casa' | 'salinha' | 'celula' | 'ministerio' | 'alfabetica';
export type QuemAparece = 'turma' | 'equipe' | 'todos';

/** Pessoas escolhidas em outra tela (lista de Pessoas filtrada, Filtros do Núcleo). Vai no estado da navegação. */
export interface ListaEscolhida { ids: string[]; origem: string; por?: Separacao }

export interface Secao { chave: string; titulo: string; cor: string | null; pessoas: PessoaCarometro[] }

/** Turma sem quem saiu; equipe; ou os dois. Quem só foi a um retiro não entra. */
export function quemAparece(pessoas: PessoaCarometro[], quem: QuemAparece): PessoaCarometro[] {
  const daTurma = (p: PessoaCarometro) => p.vinculos.includes('turma') && p.situacao !== 'saiu';
  const daEquipe = (p: PessoaCarometro) => p.vinculos.includes('equipe');
  return pessoas.filter((p) => (quem === 'turma' ? daTurma(p) : quem === 'equipe' ? daEquipe(p) : daTurma(p) || daEquipe(p)));
}

/** Separações que fazem sentido para estas pessoas. A primeira é a escolha inicial; a casa importa pouco e fica por último. */
export function separacoesPossiveis(pessoas: PessoaCarometro[]): Separacao[] {
  const s: Separacao[] = [];
  if (pessoas.some((p) => p.salinha)) s.push('salinha');
  if (pessoas.some((p) => p.celula)) s.push('celula');
  if (pessoas.some((p) => p.ministerios.length)) s.push('ministerio');
  s.push('alfabetica');
  if (pessoas.some((p) => p.casa)) s.push('casa');
  return s;
}

const SEM: Record<Exclude<Separacao, 'alfabetica'>, string> = { casa: 'Sem casa', salinha: 'Sem salinha', celula: 'Sem célula', ministerio: 'Sem ministério' };
const comparar = (a: string, b: string) => a.localeCompare(b, 'pt-BR', { numeric: true });

/**
 * Seções em ordem (quem não tem divisão fica por último). Dentro de cada seção, ordem alfabética.
 * Por ministério, quem serve em mais de um aparece em cada um deles.
 */
export function secoes(pessoas: PessoaCarometro[], por: Separacao): Secao[] {
  const mapa = new Map<string, Secao>();
  for (const p of [...pessoas].sort((a, b) => comparar(a.nomeBusca, b.nomeBusca))) {
    let titulos: string[]; let cor: string | null = null;
    if (por === 'alfabetica') titulos = [(p.nomeBusca[0] ?? '#').toUpperCase()];
    else if (por === 'casa') { titulos = [p.casa?.nome ?? SEM.casa]; cor = p.casa?.cor ?? null; }
    else if (por === 'ministerio') titulos = p.ministerios.length ? p.ministerios : [SEM.ministerio];
    else titulos = [p[por] ?? SEM[por]];
    for (const titulo of titulos) {
      if (!mapa.has(titulo)) mapa.set(titulo, { chave: '', titulo, cor, pessoas: [] });
      mapa.get(titulo)!.pessoas.push(p);
    }
  }
  const sem = por === 'alfabetica' ? null : SEM[por];
  return [...mapa.values()]
    .sort((a, b) => Number(a.titulo === sem) - Number(b.titulo === sem) || comparar(a.titulo, b.titulo))
    .map((s, i) => ({ ...s, chave: `secao-${i}` }));
}

/**
 * Miniatura do Drive. Carrega com o login do Google do próprio navegador: quem não tem acesso
 * à pasta de fotos recebe erro e vê a inicial. Testado no Chrome do Mac; celulares a validar.
 */
export const enderecoFoto = (driveId: string, largura = 320) =>
  `https://drive.google.com/thumbnail?id=${encodeURIComponent(driveId)}&sz=w${largura}`;

export const ZOOM_MAXIMO = 4;
export const SEM_AJUSTE: FotoAjuste = { zoom: 1, x: 50, y: 50 };
const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export const comZoom = (a: FotoAjuste, zoom: number): FotoAjuste => ({ ...a, zoom: limitar(zoom, 1, ZOOM_MAXIMO) });

/**
 * Novo enquadramento depois de arrastar a foto `dx`, `dy` pixels dentro da moldura.
 * A foto cobre a moldura (`object-fit: cover`) e depois recebe o zoom; `natural` é o tamanho do arquivo.
 */
export function arrastar(a: FotoAjuste, dx: number, dy: number, moldura: { l: number; a: number }, natural: { l: number; a: number }): FotoAjuste {
  const escala = Math.max(moldura.l / natural.l, moldura.a / natural.a);
  const eixo = (pos: number, d: number, lado: number, imagem: number) => {
    const folga = imagem * escala * a.zoom - lado;
    return folga < 0.5 ? pos : limitar(pos - (d / folga) * 100, 0, 100);
  };
  return { zoom: a.zoom, x: eixo(a.x, dx, moldura.l, natural.l), y: eixo(a.y, dy, moldura.a, natural.a) };
}

/** Largura pedida ao Drive: com zoom, uma miniatura maior para não ficar borrada. */
export const larguraMiniatura = (zoom: number) => (zoom > 2 ? 1280 : zoom > 1 ? 640 : 320);
