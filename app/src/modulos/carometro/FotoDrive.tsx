import { useState, type ImgHTMLAttributes, type ReactNode } from 'react';
import type { FotoAjuste } from '../../core/dados/tipos';
import { enderecoFoto, larguraMiniatura, SEM_AJUSTE } from './regras';

interface ImagemProps extends ImgHTMLAttributes<HTMLImageElement> { driveId: string; ajuste: FotoAjuste; largura: number }

/** A imagem do Drive no enquadramento pedido. A moldura precisa da classe `foto`, que esconde o que passa dela. */
export function ImagemDrive({ driveId, ajuste: { zoom, x, y }, largura, ...resto }: ImagemProps) {
  const ponto = `${x}% ${y}%`;
  return <img {...resto} src={enderecoFoto(driveId, largura)} alt="" referrerPolicy="no-referrer" draggable={false}
    style={{ objectPosition: ponto, transformOrigin: ponto, transform: `scale(${zoom})` }} />;
}

/**
 * Miniatura da foto que está no Drive. Sem foto, ou sem acesso à pasta, mostra a `reserva`.
 * A moldura (tamanho e cantos) vem da `className`. Use `key={driveId}` quando o código puder mudar na mesma tela.
 */
export function FotoDrive({ driveId, ajuste, reserva, className }: { driveId: string | null; ajuste?: FotoAjuste | null; reserva: ReactNode; className?: string }) {
  const [falhou, setFalhou] = useState(false);
  if (!driveId || falhou) return <>{reserva}</>;
  const a = ajuste ?? SEM_AJUSTE;
  return (
    <span className={className ? `foto ${className}` : 'foto'}>
      <ImagemDrive driveId={driveId} ajuste={a} largura={larguraMiniatura(a.zoom)} loading="lazy" onError={() => setFalhou(true)} />
    </span>
  );
}
