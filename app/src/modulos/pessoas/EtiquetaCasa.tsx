import type { PessoaLista } from '../../core/dados/tipos';

/** Etiqueta de casa da Crisma: cor + nome + subcasa (nunca só a cor). */
export function EtiquetaCasa({ casa }: { casa: NonNullable<PessoaLista['casa']> }) {
  return (
    <span className="fnl-casa">
      <span className="fnl-casa__cor" style={{ background: `var(--${casa.cor})` }} aria-hidden="true" />
      {casa.nome}{casa.subdivisao ? ` · ${casa.subdivisao === 'claro' ? 'Claro' : 'Escuro'}` : ''}
    </span>
  );
}
