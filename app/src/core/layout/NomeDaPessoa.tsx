import { Link } from 'react-router-dom';
import type { SlugGrupo } from '../dados/tipos';

/** O nome abre a ficha, sem parecer um link. `voltar`: para onde a ficha volta (sem ele, para Pessoas). */
export function NomeDaPessoa({ grupo, pessoaId, nome, voltar, id }: {
  grupo: SlugGrupo; pessoaId: string; nome: string; voltar?: { para: string; rotulo: string }; id?: string;
}) {
  return <Link id={id} className="fnl-chamada__nome nome-pessoa" to={`/g/${grupo}/pessoas/${pessoaId}`} state={voltar && { voltar }} title="Ver a ficha">{nome}</Link>;
}
