import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Botao } from '../../design-system/componentes';
import { useApp } from '../../core/contexto';
import type { FotoAjuste } from '../../core/dados/tipos';
import { ImagemDrive } from './FotoDrive';
import { arrastar, comZoom, SEM_AJUSTE, ZOOM_MAXIMO } from './regras';

const SETAS: Record<string, [number, number]> = { ArrowLeft: [-10, 0], ArrowRight: [10, 0], ArrowUp: [0, -10], ArrowDown: [0, 10] };
const PASSO_ZOOM = 0.25;

interface Props { pessoa: { id: string; nome: string; fotoDriveId: string; fotoAjuste: FotoAjuste | null }; aoFechar: () => void }

/** Janela para aproximar e arrastar a foto até centralizar o rosto. Muda só o enquadramento, não o arquivo no Drive. */
export function AjustarFoto({ pessoa, aoFechar }: Props) {
  const { dados, atualizarEstado } = useApp();
  const janela = useRef<HTMLDialogElement>(null);
  const [ajuste, setAjuste] = useState(pessoa.fotoAjuste ?? SEM_AJUSTE);
  const [natural, setNatural] = useState<{ l: number; a: number } | null>(null);
  const [falhou, setFalhou] = useState(false);
  const [erro, setErro] = useState(false);
  const dedos = useRef(new Map<number, { x: number; y: number }>());

  useEffect(() => { janela.current?.showModal(); }, []);

  const mover = (dx: number, dy: number, moldura: HTMLElement) => {
    if (natural) setAjuste((a) => arrastar(a, dx, dy, { l: moldura.clientWidth, a: moldura.clientHeight }, natural));
  };

  // Um dedo (ou o mouse) arrasta; dois dedos aproximam e afastam.
  const aoMover = (e: PointerEvent<HTMLDivElement>) => {
    const antes = dedos.current.get(e.pointerId);
    if (!antes) return;
    const agora = { x: e.clientX, y: e.clientY };
    const outro = [...dedos.current].find(([id]) => id !== e.pointerId)?.[1];
    dedos.current.set(e.pointerId, agora);
    if (!outro) return mover(agora.x - antes.x, agora.y - antes.y, e.currentTarget);
    const distancia = (p: { x: number; y: number }) => Math.hypot(p.x - outro.x, p.y - outro.y);
    const razao = distancia(agora) / distancia(antes);
    if (Number.isFinite(razao)) setAjuste((a) => comZoom(a, a.zoom * razao));
  };
  const soltar = (e: PointerEvent) => dedos.current.delete(e.pointerId);

  const aoTeclar = (e: KeyboardEvent<HTMLDivElement>) => {
    const seta = SETAS[e.key];
    if (!seta) return;
    e.preventDefault();
    mover(...seta, e.currentTarget);
  };

  const salvar = async () => {
    try {
      const original = ajuste.zoom === SEM_AJUSTE.zoom && ajuste.x === SEM_AJUSTE.x && ajuste.y === SEM_AJUSTE.y;
      await dados.ajustarFoto(pessoa.id, original ? null : ajuste);
      await atualizarEstado();
      aoFechar();
    } catch {
      setErro(true);
    }
  };

  return (
    <dialog ref={janela} className="ajuste-foto" aria-labelledby="ajuste-foto-titulo" onClose={aoFechar}>
      <h2 id="ajuste-foto-titulo" className="titulo-3">Ajustar foto de {pessoa.nome}</h2>
      {falhou ? (
        <p className="apoio">A foto não apareceu aqui. Confira se este aparelho tem acesso à pasta de fotos.</p>
      ) : (
        <>
          <div className="foto ajuste-foto__moldura" tabIndex={0} role="group" aria-label="Posição da foto. Arraste, ou use as setas do teclado."
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); dedos.current.set(e.pointerId, { x: e.clientX, y: e.clientY }); }}
            onPointerMove={aoMover} onPointerUp={soltar} onPointerCancel={soltar} onKeyDown={aoTeclar}>
            <ImagemDrive driveId={pessoa.fotoDriveId} ajuste={ajuste} largura={1280}
              onLoad={(e) => setNatural({ l: e.currentTarget.naturalWidth, a: e.currentTarget.naturalHeight })} onError={() => setFalhou(true)} />
          </div>
          <p className="apoio">Arraste a foto para centralizar o rosto.</p>
          <div className="ajuste-foto__zoom">
            <Botao variante="secundario" aria-label="Afastar" onClick={() => setAjuste((a) => comZoom(a, a.zoom - PASSO_ZOOM))}>−</Botao>
            <label className="fnl-campo" htmlFor="ajuste-zoom"><span className="fnl-campo__rotulo">Zoom</span>
              <input id="ajuste-zoom" type="range" min={1} max={ZOOM_MAXIMO} step={0.05} value={ajuste.zoom} onChange={(e) => setAjuste((a) => comZoom(a, Number(e.target.value)))} /></label>
            <Botao variante="secundario" aria-label="Aproximar" onClick={() => setAjuste((a) => comZoom(a, a.zoom + PASSO_ZOOM))}>+</Botao>
          </div>
        </>
      )}
      {erro && <p className="apoio" role="alert">Não foi possível salvar. Tente de novo.</p>}
      <div className="linha-botoes">
        {!falhou && <Botao onClick={salvar} disabled={!natural}>Salvar foto</Botao>}
        <Botao variante="discreto" onClick={aoFechar}>Cancelar</Botao>
        {!falhou && <Botao variante="discreto" onClick={() => setAjuste(SEM_AJUSTE)}>Voltar ao original</Botao>}
      </div>
    </dialog>
  );
}
