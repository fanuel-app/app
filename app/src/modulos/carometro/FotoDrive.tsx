import { useState, type ReactNode } from 'react';
import { enderecoFoto } from './regras';

/**
 * Miniatura da foto que está no Drive. Sem foto, ou sem acesso à pasta, mostra a `reserva`.
 * Use `key={driveId}` quando o código puder mudar na mesma tela.
 */
export function FotoDrive({ driveId, reserva, className }: { driveId: string | null; reserva: ReactNode; className?: string }) {
  const [falhou, setFalhou] = useState(false);
  if (!driveId || falhou) return <>{reserva}</>;
  return <img src={enderecoFoto(driveId)} className={className} alt="" loading="lazy" referrerPolicy="no-referrer" width={160} height={200} onError={() => setFalhou(true)} />;
}
