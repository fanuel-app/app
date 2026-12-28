import { useLocation, useParams } from 'react-router-dom';
import type { SlugGrupo } from '../../core/dados/tipos';
import { NomeDaPessoa } from '../../core/layout/NomeDaPessoa';

/** O nome leva à ficha, e a ficha volta para as salinhas como estavam, na altura da pessoa (`marcar`: é este o lugar dela na lista). */
export function Nome({ pessoaId, nome, marcar = true }: { pessoaId: string; nome: string; marcar?: boolean }) {
  const { grupo } = useParams();
  const { pathname, search } = useLocation();
  const volta = new URLSearchParams(search);
  if (marcar) volta.set('pessoa', pessoaId); else volta.delete('pessoa');
  return <NomeDaPessoa id={marcar ? `pessoa-${pessoaId}` : undefined} grupo={grupo as SlugGrupo} pessoaId={pessoaId} nome={nome} voltar={{ para: `${pathname}?${volta}`, rotulo: 'Salinhas' }} />;
}
