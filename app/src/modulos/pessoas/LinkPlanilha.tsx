import { useState } from 'react';
import { Botao } from '../../design-system/componentes';
import { lerLinkPlanilha } from '../../core/importacao/linkGoogle';

/** Campo "Link da planilha", que já avisa quando o endereço colado não é de uma planilha. */
export function CampoLinkPlanilha({ valor, aoMudar, ajuda, desabilitado }: { valor: string; aoMudar: (v: string) => void; ajuda: string; desabilitado?: boolean }) {
  const l = valor.trim() ? lerLinkPlanilha(valor) : null;
  return (
    <div className={`fnl-campo importar__link${l && !l.ok ? ' fnl-campo--erro' : ''}`}>
      <label className="fnl-campo__rotulo" htmlFor="link-planilha">Link da planilha</label>
      <input id="link-planilha" className="fnl-campo__entrada" type="url" inputMode="url" autoComplete="off" value={valor} disabled={desabilitado}
        placeholder="https://docs.google.com/spreadsheets/…" onChange={(e) => aoMudar(e.target.value)} />
      <span className="fnl-campo__ajuda" role={l && !l.ok ? 'alert' : undefined}>{l && !l.ok ? l.erro : ajuda}</span>
    </div>
  );
}

/** Copia o e-mail da chave do Google, para colar no "Compartilhar" da planilha. */
export function CopiarEmail({ email }: { email: string }) {
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => { try { await navigator.clipboard.writeText(email); setCopiado(true); } catch { setCopiado(false); } };
  return <Botao variante="secundario" onClick={copiar}>{copiado ? 'Copiado' : 'Copiar e-mail'}</Botao>;
}
