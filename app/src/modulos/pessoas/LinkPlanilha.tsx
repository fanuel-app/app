import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { lerChave, type ChaveGoogle } from '../../core/google/chave';
import type { SlugGrupo } from '../../core/dados/tipos';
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

/** Cola o link da planilha do Google e lê uma vez só, sem ficar acompanhando. */
export function LerPeloLink({ grupo, link, setLink, desabilitado, aoLer }: {
  grupo: SlugGrupo; link: string; setLink: (v: string) => void; desabilitado?: boolean;
  aoLer: (chave: ChaveGoogle, googleId: string, gid: number | null) => void;
}) {
  const [chave, setChave] = useState<ChaveGoogle | null | undefined>(undefined);
  useEffect(() => { lerChave().then(setChave, () => setChave(null)); }, []);
  const l = link.trim() ? lerLinkPlanilha(link) : null;
  if (chave === undefined) return null;
  if (chave === null) {
    return <p className="apoio">Antes, ligue o Google neste aparelho em <Link to={`/dados/${grupo}/planilhas`}>Planilhas conectadas</Link>.</p>;
  }
  return (
    <>
      <p className="apoio">Compartilhe a planilha com este e-mail, como <strong>Leitor</strong>:</p>
      <p className="planilha__email">{chave.email}</p>
      <div className="linha-botoes"><CopiarEmail email={chave.email} /></div>
      <CampoLinkPlanilha valor={link} aoMudar={setLink} ajuda="Abra a aba que você quer trazer e copie o endereço lá do alto." />
      <Botao variante="secundario" className="importar__baixar" disabled={desabilitado || !l?.ok} onClick={() => { if (l?.ok) aoLer(chave, l.googleId, l.gid); }}>Ler planilha</Botao>
    </>
  );
}
