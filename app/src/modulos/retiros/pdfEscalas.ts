// O PDF das escalas, para imprimir ou mandar no WhatsApp. Só é carregado quando alguém baixa.
import { jsPDF } from 'jspdf';
import autoTable, { type RowInput, type UserOptions } from 'jspdf-autotable';
import { baixarArquivo } from '../../core/arquivos';
import { periodo } from '../../core/datas';
import { nomeDoGrupo, type EscalaDoRetiro, type EscalasDoRetiro, type RetiroComInscritos, type TurnoDaEscala } from '../../core/dados/tipos';
import { deNoite, diaDaSemana, diaDoTurno, diasDoRetiro, faltam, maiuscula, quando, tarefa, turnosLigados, turnosPorPessoa } from './escalas';

const MARGEM = 12;
const TOPO = 34;
/** Letra das folhas de parede, da maior para a menor. */
const LETRAS = [11.5, 10.5, 9.5];
const BASE: UserOptions = { theme: 'plain', rowPageBreak: 'avoid', margin: { top: TOPO, bottom: 16, left: MARGEM, right: MARGEM }, startY: TOPO };

export async function baixarPdf(retiro: RetiroComInscritos, e: EscalasDoRetiro, oQue: 'tudo' | 'pessoas' | string): Promise<void> {
  const doc = new jsPDF({ format: 'a4', compress: true });
  const cores = getComputedStyle(document.documentElement);
  const token = (nome: string) => cores.getPropertyValue(nome).trim();
  const estilo = { cor: token(`--grupo-${retiro.grupo}`), claro: token(`--grupo-${retiro.grupo}-tint`), tinta: token('--ink'), apoio: token('--ink-muted'), linha: token('--border') };
  const logo = await imagem(`${import.meta.env.BASE_URL}marca/fanuel-chamas.png`);
  const nomes = new Map(retiro.equipe.map((p) => [p.id, p.nome]));
  let primeira = true;

  /** Uma parte do PDF: começa em folha nova e repete o título e o cabeçalho em todas as folhas. */
  const folha = (titulo: string, tabela: UserOptions) => {
    if (!primeira) doc.addPage();
    primeira = false;
    autoTable(doc, {
      ...BASE, ...tabela,
      styles: { font: 'helvetica', textColor: estilo.tinta, lineColor: estilo.linha, lineWidth: { bottom: 0.2 }, cellPadding: 2, ...tabela.styles },
      headStyles: { fillColor: estilo.claro, textColor: estilo.cor, fontStyle: 'bold', lineWidth: 0 },
      didDrawPage: () => {
        doc.setFont('helvetica', 'bold').setFontSize(20).setTextColor(estilo.cor).text(titulo, MARGEM, 18);
        doc.setFont('helvetica', 'normal').setFontSize(10).setTextColor(estilo.apoio).text(`${nomeDoGrupo(retiro.grupo)} · ${retiro.nome} · ${periodo(retiro.data, retiro.dataFim)}`, MARGEM, 24.5);
        if (logo) { const altura = 16; const largura = (logo.width / logo.height) * altura; doc.addImage(logo, 'PNG', 210 - MARGEM - largura, 9, largura, altura, 'logo', 'FAST'); }
        doc.setDrawColor(estilo.cor).setLineWidth(0.8).line(MARGEM, 29, 210 - MARGEM, 29);
      },
    });
  };

  if (oQue === 'tudo' || oQue === 'pessoas') folha('Escalas por pessoa', porPessoa(retiro, e));
  for (const x of e.escalas) if (x.ligada && x.turnos.length && (oQue === 'tudo' || oQue === x.id)) folha(x.nome, noTamanhoCerto(daEscala(x, retiro.data, nomes)));

  const paginas = doc.getNumberOfPages();
  for (let i = 1; i <= paginas; i++) doc.setPage(i).setFont('helvetica', 'normal').setFontSize(8).setTextColor(estilo.apoio).text(`Página ${i} de ${paginas}`, 210 - MARGEM, 290, { align: 'right' });
  const parte = oQue === 'tudo' ? 'escalas' : oQue === 'pessoas' ? 'escalas-por-pessoa' : e.escalas.find((x) => x.id === oQue)!.nome;
  const arquivo = `${nomeDoGrupo(retiro.grupo)} ${retiro.nome} ${parte}`.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  baixarArquivo(`${arquivo}.pdf`, doc.output('blob'), 'application/pdf');
}

/** A maior letra que não gasta folha a mais. */
function noTamanhoCerto(tabela: UserOptions): UserOptions {
  const tamanhos = LETRAS.map((fontSize) => {
    const teste = new jsPDF({ format: 'a4' });
    const comLetra = { ...tabela, styles: { fontSize } };
    autoTable(teste, { ...BASE, ...comLetra, styles: { cellPadding: 2, fontSize } });
    return { comLetra, folhas: teste.getNumberOfPages() };
  });
  const minimo = Math.min(...tamanhos.map((t) => t.folhas));
  return tamanhos.find((t) => t.folhas === minimo)!.comLetra;
}

/** Uma linha por pessoa, em ordem alfabética, e uma coluna por dia. Quem está de fora de todas não aparece. */
function porPessoa(retiro: RetiroComInscritos, e: EscalasDoRetiro): UserOptions {
  const dela = turnosPorPessoa(turnosLigados(e));
  const dias = Array.from({ length: diasDoRetiro(retiro) }, (_, d) => d);
  return {
    head: [['Nome', ...dias.map((d) => maiuscula(diaDaSemana(retiro.data, d)))]],
    body: retiro.equipe.filter((p) => dela.has(p.id)).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')).map((p) => [p.nome, ...dias.map((d) => dela.get(p.id)!.filter((t) => t.turno.dia === d)
      .map((t) => `${deNoite(t.turno) ? `Noite, ${quando(t.turno)}` : quando(t.turno)}: ${tarefa(t).toLowerCase()}`).join('\n'))]),
    styles: { fontSize: 9 },
    columnStyles: { 0: { fontStyle: 'bold', cellWidth: 42 } },
  };
}

/** Folha de parede. Com lugares: uma coluna por lugar. Sem lugares: uma coluna por dia. */
function daEscala(escala: EscalaDoRetiro, data: string, nomes: Map<string, string>): UserOptions {
  const pessoas = (t: TurnoDaEscala | undefined) => (t ? [...t.quem.map((id) => nomes.get(id)), ...Array.from({ length: faltam(t) }, () => '________________')].join('\n') : '');
  const dias = [...new Set(escala.turnos.map((t) => diaDoTurno(data, t)))];
  const lugares = [...new Set(escala.turnos.map((t) => t.lugar ?? ''))];
  const columnStyles = { 0: { fontStyle: 'bold' as const, cellWidth: 34 } };
  if (lugares.length === 1) {
    const horarios = [...new Map([...escala.turnos].sort((a, b) => a.inicio - b.inicio).map((t) => [quando(t), t])).keys()];
    return { head: [['', ...dias]], columnStyles, body: horarios.map((h) => [h, ...dias.map((d) => pessoas(escala.turnos.find((t) => quando(t) === h && diaDoTurno(data, t) === d)))]) };
  }
  const body = dias.flatMap((d): RowInput[] => {
    const doDia = escala.turnos.filter((t) => diaDoTurno(data, t) === d);
    return [
      [{ content: d, colSpan: lugares.length + 1, styles: { fontStyle: 'bold', fontSize: 14, cellPadding: { top: 5, bottom: 2, left: 2, right: 2 } } }],
      ...[...new Set(doDia.map(quando))].map((h) => [h, ...lugares.map((l) => pessoas(doDia.find((t) => quando(t) === h && (t.lugar ?? '') === l)))]),
    ];
  });
  return { head: [['', ...lugares]], body, columnStyles };
}

/** A imagem do logo, ou null se não carregar: o PDF sai sem ele. */
function imagem(src: string): Promise<HTMLImageElement | null> {
  return new Promise((pronto) => { const i = new Image(); i.onload = () => pronto(i); i.onerror = () => pronto(null); i.src = src; });
}
